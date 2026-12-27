'use strict';
/**
 * CharacterCenter - 预设仓库（远程预设库）拉取
 *
 * 仓库结构（与本地 predefined 目录一致）：
 *   manifest.json
 *   person/<分类目录>/xxx.jpg
 *   cg/<分类目录>/xxx.jpg
 * 也兼容把上述内容放在仓库的 predefined/ 或 presets/ 子目录中。
 *
 * 支持 GitHub / Gitee / GitLab 的仓库主页地址，直接下载源码归档（tar.gz）解压后同步到本地。
 * 在 Electron 主进程中通过 setFetcher 注入基于 net 模块的标准下载器（跟随操作系统网络设置，软件不配置代理）；
 * 独立运行（node 脚本/测试）时回退到内置的 Node https 实现。
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const http = require('http');
const https = require('https');

const DEFAULT_REPO_URL = 'https://github.com/CharacterCenter/CharacterCenter-Preset';

/** 解析仓库地址，返回 { host, owner, repo, branch, url }，无效则返回 null */
function parseRepoUrl(input) {
  let raw = String(input || '').trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) {
    if (/^(github\.com|gitee\.com|gitlab\.com)\//i.test(raw)) raw = 'https://' + raw;
    else return null;
  }
  let u;
  try {
    u = new URL(raw);
  } catch (e) {
    return null;
  }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  const segs = u.pathname.split('/').filter(Boolean);
  if (segs.length < 2) return null;
  const owner = segs[0];
  const repo = segs[1].replace(/\.git$/i, '');
  if (!owner || !repo) return null;
  const scheme = u.protocol.replace(':', '') || 'https';
  const hostPart = u.port ? `${host}:${u.port}` : host;
  let branch = '';
  if (segs[2] === 'tree' && segs[3]) branch = decodeURIComponent(segs[3]);
  return { host, owner, repo, branch, url: `${scheme}://${hostPart}/${owner}/${repo}` };
}

function normalizeRepoUrl(input) {
  const p = parseRepoUrl(input);
  return p ? p.url : '';
}

/* ---------------- HTTP ---------------- */
let customFetcher = null; // 由主进程注入：() => ({ status, headers, body: Buffer })

/** 注入下载实现（Electron 主进程用 net.fetch，跟随操作系统网络设置） */
function setFetcher(fn) {
  customFetcher = typeof fn === 'function' ? fn : null;
}

function request(url, { timeout = 30000, headers = {} } = {}) {
  if (customFetcher) {
    return Promise.resolve()
      .then(() => customFetcher(url, { timeout, headers }))
      .catch((e) => {
        const err = e && e.name === 'AbortError' ? new Error('请求超时') : e;
        throw err || new Error('网络请求失败');
      });
  }
  return new Promise((resolve, reject) => {
    let u;
    try {
      u = new URL(url);
    } catch (e) {
      reject(new Error('无效地址：' + url));
      return;
    }
    const mod = u.protocol === 'http:' ? http : https;
    const req = mod.get(
      u,
      {
        headers: {
          'User-Agent': 'CharacterCenter-PresetFetcher',
          Accept: '*/*',
          ...headers
        }
      },
      (res) => {
        const status = res.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          resolve({ status, headers: res.headers, body: Buffer.alloc(0), redirect: next });
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
        res.on('error', reject);
      }
    );
    req.on('error', reject);
    req.setTimeout(timeout, () => req.destroy(new Error('请求超时')));
  });
}

async function get(url, opts = {}) {
  let cur = url;
  let redirects = 0;
  while (true) {
    const r = await request(cur, opts);
    if (r.redirect && redirects < 5) {
      cur = r.redirect;
      redirects++;
      continue;
    }
    if (r.redirect && redirects >= 5) throw new Error('重定向次数过多');
    return r;
  }
}

/* ---------------- 分支 / 归档地址 ---------------- */
async function detectDefaultBranch(info) {
  try {
    let api = '';
    if (info.host === 'github.com') api = `https://api.github.com/repos/${info.owner}/${info.repo}`;
    else if (info.host === 'gitee.com') api = `https://gitee.com/api/v5/repos/${info.owner}/${info.repo}`;
    else if (info.host === 'gitlab.com') api = `https://gitlab.com/api/v4/projects/${encodeURIComponent(info.owner + '/' + info.repo)}`;
    if (!api) return '';
    const r = await get(api, { timeout: 8000, headers: { Accept: 'application/json' } });
    if (r.status === 200) {
      const j = JSON.parse(r.body.toString('utf8'));
      return j.default_branch || j.defaultBranch || '';
    }
  } catch (e) {
    /* 忽略：回退到 main / master */
  }
  return '';
}

function archiveCandidates(info, branch) {
  const b = encodeURIComponent(branch);
  if (info.host === 'github.com') {
    return [`https://codeload.github.com/${info.owner}/${info.repo}/tar.gz/refs/heads/${b}`];
  }
  if (info.host === 'gitee.com') {
    return [`https://gitee.com/${info.owner}/${info.repo}/repository/archive/${b}.tar.gz`];
  }
  if (info.host === 'gitlab.com') {
    return [`https://gitlab.com/${info.owner}/${info.repo}/-/archive/${b}/${info.repo}-${b}.tar.gz`];
  }
  return [`${info.url}/archive/refs/heads/${b}.tar.gz`];
}

async function downloadArchive(info) {
  const detected = info.branch ? '' : await detectDefaultBranch(info);
  const preferred = info.branch || detected || 'main';
  const branches = [...new Set([preferred, 'main', 'master'].filter(Boolean))];
  let last = '';
  for (const br of branches) {
    for (const u of archiveCandidates(info, br)) {
      try {
        const r = await get(u, { timeout: 60000 });
        if (r.status === 200 && r.body.length > 0) {
          return { buffer: r.body, branch: br };
        }
        last = 'HTTP ' + r.status;
      } catch (e) {
        last = (e && (e.code || e.message)) || String(e);
      }
    }
  }
  if (/404/.test(last)) {
    throw new Error('未找到预设仓库（HTTP 404），请检查仓库地址是否正确、仓库是否为公开仓库');
  }
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|超时|socket|network/i.test(last)) {
    throw new Error('无法连接预设仓库（' + last + '），请检查网络或仓库地址');
  }
  throw new Error('下载预设仓库失败（' + last + '）');
}

/* ---------------- tar.gz 解压 ---------------- */
function cstr(buf, start, len) {
  let end = start + len;
  for (let i = start; i < start + len; i++) {
    if (buf[i] === 0) {
      end = i;
      break;
    }
  }
  return buf.subarray(start, end).toString('utf8').trim();
}

function parsePax(buf) {
  const recs = {};
  let i = 0;
  while (i < buf.length) {
    const sp = buf.indexOf(0x20, i);
    if (sp < 0) break;
    const len = parseInt(buf.subarray(i, sp).toString('ascii'), 10);
    if (!len || len <= 0) break;
    const rec = buf.subarray(sp + 1, i + len - 1).toString('utf8');
    const eq = rec.indexOf('=');
    if (eq > 0) recs[rec.slice(0, eq)] = rec.slice(eq + 1);
    i += len;
  }
  return recs;
}

function untar(gzBuffer, destDir) {
  const tar = zlib.gunzipSync(gzBuffer);
  let pos = 0;
  let nextPath = '';
  let paxSize = -1;
  while (pos + 512 <= tar.length) {
    const header = tar.subarray(pos, pos + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) break;

    let name = cstr(header, 0, 100);
    const prefix = cstr(header, 345, 155);
    if (prefix) name = prefix + '/' + name;
    const sizeStr = cstr(header, 124, 12);
    let size = parseInt(sizeStr || '0', 8);
    if (!Number.isFinite(size) || size < 0) size = 0;
    const type = String.fromCharCode(header[156] || 48);
    const dataStart = pos + 512;
    if (paxSize >= 0) {
      size = paxSize;
      paxSize = -1;
    }
    const dataEnd = Math.min(dataStart + size, tar.length);
    const data = tar.subarray(dataStart, dataEnd);
    pos = dataStart + Math.ceil(size / 512) * 512;

    if (type === 'x' || type === 'g') {
      const recs = parsePax(data);
      if (type === 'x') {
        if (recs.path) nextPath = recs.path;
        if (recs.size) paxSize = parseInt(recs.size, 10);
      }
      continue;
    }
    if (type === 'L') {
      nextPath = data.toString('utf8').replace(/\0+$/g, '');
      continue;
    }
    if (nextPath) {
      name = nextPath;
      nextPath = '';
    }
    if (!name) continue;

    const clean = name.replace(/^\.\//, '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean) continue;
    if (clean.split('/').includes('..')) continue;

    const out = path.join(destDir, clean);
    if (type === '5' || clean.endsWith('/')) {
      fs.mkdirSync(out, { recursive: true });
      continue;
    }
    if (type !== '0' && type !== '\0' && type !== '7') continue;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, data);
  }
}

function findManifestIn(dir) {
  for (const rel of ['manifest.json', 'predefined/manifest.json', 'presets/manifest.json']) {
    const p = path.join(dir, rel);
    try {
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return { root: path.dirname(p), manifestPath: p };
    } catch (e) {
      /* ignore */
    }
  }
  return null;
}

function locateManifest(extractDir) {
  const direct = findManifestIn(extractDir);
  if (direct) return direct;
  let entries = [];
  try {
    entries = fs.readdirSync(extractDir, { withFileTypes: true });
  } catch (e) {
    return null;
  }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const r = findManifestIn(path.join(extractDir, ent.name));
    if (r) return r;
  }
  return null;
}

/* ---------------- 对外接口 ---------------- */
/**
 * 从仓库拉取预设并同步到本地
 * @returns {Promise<object>} 同步结果（含 ok、stats、source）
 */
async function pull(url, presets) {
  const info = parseRepoUrl(url);
  if (!info) {
    throw new Error('预设仓库地址格式不正确，请填写类似 https://github.com/CharacterCenter/CharacterCenter-Preset 的地址');
  }
  const { buffer, branch } = await downloadArchive(info);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-preset-'));
  try {
    untar(buffer, tmp);
    const found = locateManifest(tmp);
    if (!found) {
      throw new Error('预设仓库里没有找到 manifest.json，请确认仓库根目录包含 manifest.json 以及 person/、cg/ 预设文件夹');
    }
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(found.manifestPath, 'utf8'));
    } catch (e) {
      throw new Error('仓库里的 manifest.json 不是有效的 JSON：' + e.message);
    }
    if (!manifest || typeof manifest !== 'object' || !manifest.types) {
      throw new Error('仓库里的 manifest.json 格式不正确（缺少 types）');
    }
    const meta = {
      url: info.url,
      host: info.host,
      owner: info.owner,
      repo: info.repo,
      branch
    };
    return presets.applyRepoPresets({ repoRoot: found.root, manifest, meta });
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch (e) {
      /* ignore */
    }
  }
}

module.exports = {
  DEFAULT_REPO_URL,
  parseRepoUrl,
  normalizeRepoUrl,
  setFetcher,
  pull
};
