'use strict';
/**
 * CharacterCenter - 数据层：运行目录、设置、工程、历史记录
 * 所有对外暴露给渲染进程的路径均为“相对 dataRoot”的正斜杠路径。
 */
const fs = require('fs');
const path = require('path');
const CATS = require('../shared/categories.json');

let dataRoot = '';
let runDir = '';

const DEFAULT_SETTINGS = {
  comfy: { host: '10.10.0.11', port: 8188 },
  model: {
    checkpoint: 'majicmixRealistic_v7.safetensors',
    poseControl: true,
    posePreprocess: true,
    poseControlNet: 'control_v11p_sd15_openpose_fp16.safetensors',
    poseStrength: 0.8,
    refControl: false,
    refControlNet: 'control_v11p_sd15_canny_fp16.safetensors',
    refStrength: 0.45
  },
  sampler: {
    width: 512,
    height: 768,
    steps: 25,
    cfg: 6.5,
    samplerName: 'dpmpp_2m',
    scheduler: 'karras',
    seed: -1
  },
  // 生成方案：auto = 优先 MiniMax H3 Image，服务器不可用时回退 SD1.5；h3 = 只用 H3；sd15 = 只用 SD1.5
  engine: {
    scheme: 'auto',
    h3: {
      unet: 'minimax_h3_image_pruned_int8_convrot.safetensors',
      clip: 'qwen3vl_32b_minimax_h3_int8_convrot.safetensors',
      vae: 'minimax_h3_image_vae_fp16.safetensors',
      aspectRatio: '3:4 (Portrait Standard)',
      megapixels: 2,
      steps: 6,
      samplerName: 'euler',
      scheduler: 'simple'
    }
  },
  prompt: {
    extraPositive: '',
    extraNegative: ''
  },
  // 预设仓库：预设统一存放在远程仓库（软件默认不附带预设，首次使用需在设置页拉取）
  presets: {
    repoUrl: 'https://github.com/CharacterCenter/CharacterCenter-Preset'
  },
  // 本地 AI 拆解参考图：视觉模型（ComfyUI TextGenerate）与单品素材重绘参数
  ai: {
    vlmModel: 'qwen3.5_9b_w4a8_gptq.safetensors',
    vlmClipType: 'qwen_image',
    assetMegapixels: 1
  }
};

function pad(n) {
  return String(n).padStart(2, '0');
}

function fmtTime(d) {
  const t = d instanceof Date ? d : new Date(d);
  return (
    t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()) + ' ' +
    pad(t.getHours()) + ':' + pad(t.getMinutes()) + ':' + pad(t.getSeconds())
  );
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function init(app) {
  // 便携版 exe 运行时会设置 PORTABLE_EXECUTABLE_FILE 指向用户实际双击的 exe，
  // 优先以它所在目录为运行目录，保证 CharacterCenterData 与 exe 同目录、数据不随临时解压目录丢失。
  const exePath = process.env.PORTABLE_EXECUTABLE_FILE || app.getPath('exe');
  runDir = app.isPackaged ? path.dirname(exePath) : app.getAppPath();
  dataRoot = path.join(runDir, 'CharacterCenterData');
  ensureDir(path.join(dataRoot, 'projects'));
  ensureDir(path.join(dataRoot, 'predefined'));
  ensureDir(path.join(dataRoot, 'predefined', 'person'));
  ensureDir(path.join(dataRoot, 'predefined', 'cg'));
  // 初始化预设目录结构（软件不附带内置预设，首次使用需从预设仓库拉取）
  require('./presets').init({
    dataRoot,
    categories: CATS
  });
}

function getDataRoot() {
  return dataRoot;
}

/* ---------------- 路径工具 ---------------- */
function toRel(abs) {
  return path.relative(dataRoot, abs).split(path.sep).join('/');
}
function toAbs(rel) {
  const abs = path.resolve(dataRoot, rel || '');
  if (!abs.startsWith(path.resolve(dataRoot))) throw new Error('非法路径: ' + rel);
  return abs;
}
function projectsDir() {
  return path.join(dataRoot, 'projects');
}
function projectDir(id) {
  return path.join(projectsDir(), String(id));
}
function projectFile(id) {
  return path.join(projectDir(id), 'project.json');
}

/* ---------------- 设置 ---------------- */
function mergeDeep(base, patch) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return patch === undefined ? base : patch;
  const out = { ...base };
  if (patch && typeof patch === 'object') {
    for (const k of Object.keys(patch)) {
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = mergeDeep(base[k], patch[k]);
      else if (patch[k] !== undefined) out[k] = patch[k];
    }
  }
  return out;
}

function readSettings() {
  const file = path.join(dataRoot, 'settings.json');
  let raw = {};
  try {
    if (fs.existsSync(file)) raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    raw = {};
  }
  const s = mergeDeep(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), raw);
  s.comfy.port = Number(s.comfy.port) || 8188;
  for (const k of ['width', 'height', 'steps', 'seed']) s.sampler[k] = Number(s.sampler[k]);
  s.sampler.cfg = Number(s.sampler.cfg);
  s.model.poseStrength = Number(s.model.poseStrength);
  s.model.refStrength = Number(s.model.refStrength);
  if (!s.presets || typeof s.presets !== 'object') s.presets = {};
  if (!s.presets.repoUrl) s.presets.repoUrl = DEFAULT_SETTINGS.presets.repoUrl;
  return s;
}

function writeSettings(patch) {
  const s = mergeDeep(readSettings(), patch || {});
  fs.writeFileSync(path.join(dataRoot, 'settings.json'), JSON.stringify(s, null, 2), 'utf8');
  return s;
}

/* ---------------- 参数默认值 ---------------- */
function isMinorAgeValue(age) {
  const opts = (CATS.categories.age && CATS.categories.age.options) || [];
  const opt = opts.find((o) => o.value === age);
  return !!(opt && opt.minor);
}

function defaultParamValue(key) {
  const c = CATS.categories[key];
  if (!c) return '';
  if (c.kind === 'image') return { 类型: '无', 项: '', 微调: '' };
  if (c.kind === 'select') return c.default !== undefined ? c.default : c.options[0].value;
  if (c.kind === 'mode') return { 类型: '选项', 项: c.options[0].value };
  if (c.kind === 'range') return Number(c.default !== undefined ? c.default : c.min || 0);
  return '';
}

/* ---------------- 工程 ---------------- */
function buildProject(id, name, type) {
  const now = new Date();
  const p = {
    角色名: name,
    创建时间: fmtTime(now),
    工程ID: String(id),
    角色类型: type === 'cg' ? 'cg' : 'person'
  };
  for (const key of CATS.order) p[key] = defaultParamValue(key);
  p.输出尺寸 = '2K';
  p.输出选择 = '全身正视图';
  p.预览图 = '';
  p.更新时间 = fmtTime(now);
  return p;
}

/** 工程对象 -> project.json 的存储格式（参数以中文名作为 key，与需求文档一致） */
function projectToFile(p) {
  const out = {};
  for (const k of ['角色名', '创建时间', '工程ID', '角色类型']) out[k] = p[k];
  for (const key of CATS.order) out[CATS.categories[key].zh] = p[key];
  out.输出尺寸 = p.输出尺寸 || '2K';
  out.输出选择 = p.输出选择 || '全身正视图';
  out.预览图 = p.预览图 || '';
  out.更新时间 = p.更新时间 || p.创建时间;
  return out;
}

/** project.json -> 工程对象（参数 key 映射回内部英文 key） */
function projectFromFile(raw) {
  const p = {};
  for (const k of ['角色名', '创建时间', '工程ID', '角色类型', '输出尺寸', '输出选择', '预览图', '更新时间']) p[k] = raw[k];
  for (const key of CATS.order) {
    const zh = CATS.categories[key].zh;
    p[key] = raw[zh] !== undefined ? raw[zh] : raw[key];
    if (p[key] === undefined) delete p[key];
  }
  return normalizeProject(p);
}

function ensureProjectDirs(id) {  const dir = projectDir(id);
  const dirs = ['history'];
  for (const key of CATS.order) {
    const c = CATS.categories[key];
    if (c.dir) dirs.push(c.dir);
  }
  for (const d of new Set(dirs)) ensureDir(path.join(dir, d));
}

function normalizeProject(p) {
  p.角色类型 = p.角色类型 === 'cg' ? 'cg' : 'person';
  for (const key of CATS.order) {
    const c = CATS.categories[key];
    if (p[key] === undefined || p[key] === null) p[key] = defaultParamValue(key);
    if (c.kind === 'image' && typeof p[key] !== 'object') p[key] = defaultParamValue(key);
    if (c.kind === 'image') {
      const v = p[key];
      p[key] = {
        类型: ['预设', '上传', '动作库', '无'].includes(v.类型) ? v.类型 : '无',
        项: typeof v.项 === 'string' ? v.项 : (typeof v.项 === 'number' ? String(v.项) : ''),
        微调: typeof v.微调 === 'string' ? v.微调 : ''
      };
    }
    if (c.kind === 'mode' && typeof p[key] !== 'object') p[key] = { 类型: '选项', 项: String(p[key]) };
    // 旧版选项值（如年龄的 幼年/少年/…）自动换算为新版选项值
    if (c.kind === 'select' && c.legacy && c.legacy[p[key]] !== undefined) p[key] = c.legacy[p[key]];
    if (c.kind === 'range') {
      let n = Number(p[key]);
      if (!Number.isFinite(n)) n = Number(c.default !== undefined ? c.default : c.min || 0);
      if (c.min !== undefined) n = Math.max(Number(c.min), n);
      if (c.max !== undefined) n = Math.min(Number(c.max), n);
      p[key] = Math.round(n);
    }
  }
  // 未成年角色不允许使用仅限成年的服装类型
  if (isMinorAgeValue(p.age)) {
    const cur = p.outfitType && p.outfitType.项;
    const opt = ((CATS.categories.outfitType && CATS.categories.outfitType.options) || []).find((o) => o.value === cur);
    if (opt && opt.adultOnly) p.outfitType = { 类型: '选项', 项: '上下服装' };
  }
  if (p.预览图 === undefined) p.预览图 = '';
  if (!p.更新时间) p.更新时间 = p.创建时间;
  if (!['2K', '1K'].includes(p.输出尺寸)) p.输出尺寸 = '2K';
  if (!['全身正视图', '三视图', '角色卡'].includes(p.输出选择)) p.输出选择 = '全身正视图';
  return p;
}

function createProject({ name, type }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('角色名不能为空');
  let id = Date.now();
  while (fs.existsSync(projectDir(id))) id += 1;
  ensureProjectDirs(id);
  const p = buildProject(id, cleanName, type);
  fs.writeFileSync(projectFile(id), JSON.stringify(projectToFile(p), null, 2), 'utf8');
  return p;
}

function readProject(id) {
  const file = projectFile(id);
  if (!fs.existsSync(file)) throw new Error('工程不存在: ' + id);
  const p = projectFromFile(JSON.parse(fs.readFileSync(file, 'utf8')));
  ensureProjectDirs(id);
  return p;
}

function writeProject(project) {
  const id = String(project.工程ID);
  if (!fs.existsSync(projectDir(id))) throw new Error('工程不存在: ' + id);
  const p = normalizeProject({ ...project });
  p.工程ID = id;
  p.更新时间 = fmtTime(new Date());
  fs.writeFileSync(projectFile(id), JSON.stringify(projectToFile(p), null, 2), 'utf8');
  return p;
}

/* ---------------- 图片生成角色参数：上次生成记录 ---------------- */
function aiRecordFile(id) {
  return path.join(projectDir(String(id)), 'ai.json');
}

function readAiRecord(id) {
  try {
    const file = aiRecordFile(id);
    if (!fs.existsSync(file)) return null;
    const rec = JSON.parse(fs.readFileSync(file, 'utf8'));
    return rec && typeof rec === 'object' ? rec : null;
  } catch (e) {
    return null;
  }
}

function writeAiRecord(id, record) {
  const dir = projectDir(String(id));
  if (!fs.existsSync(dir)) throw new Error('工程不存在: ' + id);
  fs.writeFileSync(aiRecordFile(id), JSON.stringify(record, null, 2), 'utf8');
  return record;
}

/** 当前已选择的参考图（未重新选择前一直保留） */
function aiSelectedFile(id) {
  return path.join(projectDir(String(id)), 'ai_selected.json');
}

function readAiSelected(id) {
  try {
    const file = aiSelectedFile(id);
    if (!fs.existsSync(file)) return null;
    const sel = JSON.parse(fs.readFileSync(file, 'utf8'));
    return sel && typeof sel === 'object' ? sel : null;
  } catch (e) {
    return null;
  }
}

function writeAiSelected(id, selected) {
  const dir = projectDir(String(id));
  if (!fs.existsSync(dir)) throw new Error('工程不存在: ' + id);
  fs.writeFileSync(aiSelectedFile(id), JSON.stringify(selected, null, 2), 'utf8');
  return selected;
}

/** 递归清理只读属性，便于 Windows 下删除（对不存在的路径静默跳过） */
function clearReadonly(dir) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return;
  }
  for (const ent of entries) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory() && !ent.isSymbolicLink()) {
      clearReadonly(p);
    } else {
      try {
        fs.chmodSync(p, 0o666);
      } catch (e) { /* 忽略单个文件属性修改失败 */ }
    }
  }
  try {
    fs.chmodSync(dir, 0o777);
  } catch (e) { /* 忽略 */ }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 带重试删除单个文件（异步，不阻塞主进程），返回最后的错误 */
async function unlinkWithRetry(p) {
  let err = null;
  for (let i = 0; i < 10; i++) {
    try {
      await fs.promises.chmod(p, 0o666);
    } catch (e) { /* 忽略只读属性修改失败 */ }
    try {
      await fs.promises.unlink(p);
      return null;
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      err = e;
      await delay(120);
    }
  }
  return err;
}

/** 带重试删除空目录（异步），返回最后的错误 */
async function rmdirWithRetry(p) {
  let err = null;
  for (let i = 0; i < 10; i++) {
    try {
      await fs.promises.rmdir(p);
      return null;
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      err = e;
      await delay(120);
    }
  }
  return err;
}

/**
 * 自底向上逐个删除目录内容；返回 true 表示全部删除干净。
 * 与 fs.rm(recursive) 相比，可针对单个被占用文件重试，不因一个文件卡住整个工程。
 * 全部采用异步接口 + await 延时，避免删除期间界面卡死。
 */
async function purgeDir(dir) {
  let entries = [];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch (e) {
    if (e.code === 'ENOENT') return true;
    return false;
  }
  let ok = true;
  for (const ent of entries) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory() && !ent.isSymbolicLink()) {
      if (!(await purgeDir(p))) ok = false;
      if (await rmdirWithRetry(p)) ok = false;
    } else {
      if (await unlinkWithRetry(p)) ok = false;
    }
  }
  if (!ok) return false;
  return !(await rmdirWithRetry(dir));
}

/**
 * 删除工程目录（异步）。
 * Windows 下预览图/记录文件可能被图片缓存短暂占用：
 * 先用 fs.promises.rm 带重试快速删除，失败再逐个文件清理重试；最终失败给出可读的中文提示。
 */
async function deleteProject(id) {
  const dir = projectDir(id);
  if (!fs.existsSync(dir)) throw new Error('工程不存在');
  let lastErr = null;
  try {
    await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 120 });
  } catch (e) {
    lastErr = e;
  }
  if (fs.existsSync(dir)) {
    clearReadonly(dir);
    const ok = await purgeDir(dir);
    if (!ok && fs.existsSync(dir)) {
      const detail = lastErr ? (lastErr.code || lastErr.message || String(lastErr)) : '';
      const err = new Error(`工程文件被占用，未能完全删除${detail ? `（${detail}）` : ''}，请关闭正在预览的图片或资源管理器窗口后重试`);
      err.code = lastErr && lastErr.code;
      throw err;
    }
  }
  return true;
}

function listHistory(id) {
  const dir = path.join(projectDir(id), 'history');
  if (!fs.existsSync(dir)) return [];
  const items = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const stem = f.replace(/\.json$/, '');
      const imgFile = j.图片 && fs.existsSync(path.join(dir, j.图片))
        ? j.图片
        : (fs.existsSync(path.join(dir, stem + '.png')) ? stem + '.png' : '');
      items.push({
        id: stem,
        时间: j.时间 || '',
        时间戳: Number(j.时间戳 || stem) || 0,
        耗时: j.耗时 || '',
        图片: imgFile ? `projects/${id}/history/${imgFile}` : '',
        文件: `projects/${id}/history/${f}`,
        数据: j
      });
    } catch (e) { /* 忽略损坏的记录 */ }
  }
  items.sort((a, b) => b.时间戳 - a.时间戳);
  return items;
}

/** 删除单条生成历史（图片 + 参数 JSON），并在需要时更新工程预览图 */
async function deleteHistoryItem(projectId, id) {
  if (!projectId) throw new Error('缺少工程 ID');
  const dir = path.join(projectDir(projectId), 'history');
  const stem = path.basename(String(id || ''));
  if (!stem || stem === '.' || stem === '..' || stem !== String(id || '')) throw new Error('无效的历史记录');
  const jsonPath = path.join(dir, stem + '.json');
  if (!fs.existsSync(jsonPath)) throw new Error('历史记录不存在或已被删除');

  const imgNames = new Set([stem + '.png']);
  try {
    const j = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    if (j && j.图片) {
      const b = path.basename(String(j.图片));
      if (b) imgNames.add(b);
    }
  } catch (e) { /* 参数文件损坏时仍允许删除 */ }

  const errJson = await unlinkWithRetry(jsonPath);
  if (errJson) throw new Error('历史记录文件被占用，无法删除，请稍后重试');
  for (const name of imgNames) {
    const p = path.join(dir, name);
    if (fs.existsSync(p)) {
      const errImg = await unlinkWithRetry(p);
      if (errImg) throw new Error('历史记录图片被占用，无法删除，请稍后重试');
    }
  }

  let preview = '';
  try {
    const p = readProject(projectId);
    const removedRels = new Set([...imgNames].map((n) => `projects/${projectId}/history/${n}`));
    if (p.预览图 && removedRels.has(p.预览图)) {
      const latest = listHistory(projectId).find((h) => h.图片);
      p.预览图 = latest ? latest.图片 : '';
      writeProject(p);
    }
    preview = p.预览图 || '';
  } catch (e) { /* 工程文件异常时忽略预览更新 */ }

  return { ok: true, history: listHistory(projectId), preview };
}

function listProjects() {
  const dir = projectsDir();
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const pf = path.join(dir, name, 'project.json');
    if (!fs.existsSync(pf)) continue;
    try {
      const p = projectFromFile(JSON.parse(fs.readFileSync(pf, 'utf8')));
      const history = listHistory(p.工程ID);
      const latest = history.find((h) => h.图片);
      const cover = latest ? latest.图片 : '';
      out.push({
        工程ID: p.工程ID,
        角色名: p.角色名,
        角色类型: p.角色类型,
        创建时间: p.创建时间,
        更新时间: p.更新时间,
        封面: cover,
        图片数量: history.length,
        预览图: p.预览图 || ''
      });
    } catch (e) { /* 跳过损坏工程 */ }
  }
  out.sort((a, b) => Number(b.工程ID) - Number(a.工程ID));
  return out;
}

/* ---------------- 上传素材 ---------------- */
function inspectImage(file) {
  const ext = path.extname(file).toLowerCase();
  if (!['.jpg', '.jpeg', '.png'].includes(ext)) return { ok: false, error: '仅支持 jpg / png 格式的图片' };
  let buf;
  try {
    const fd = fs.openSync(file, 'r');
    buf = Buffer.alloc(8);
    fs.readSync(fd, buf, 0, 8, 0);
    fs.closeSync(fd);
  } catch (e) {
    return { ok: false, error: '无法读取该文件' };
  }
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (!isJpg && !isPng) return { ok: false, error: '文件内容不是有效的 jpg / png 图片' };
  return { ok: true, ext: isPng ? '.png' : (ext === '.jpeg' ? '.jpg' : ext) };
}

function rand(n) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/** 把外部图片拷贝进工程对应参数文件夹，自动重命名，返回相对工程的路径 */
function saveUpload(projectId, categoryKey, srcPath) {
  const c = CATS.categories[categoryKey];
  if (!c || !c.dir) throw new Error('该参数不支持上传参考图');
  const check = inspectImage(srcPath);
  if (!check.ok) throw new Error(check.error);
  const dir = path.join(projectDir(projectId), c.dir);
  ensureDir(dir);
  const name = `${categoryKey}_${Date.now().toString(36)}_${rand(3)}${check.ext}`;
  fs.copyFileSync(srcPath, path.join(dir, name));
  return `${c.dir}/${name}`;
}

function listUploads(projectId, categoryKey) {
  const c = CATS.categories[categoryKey];
  if (!c || !c.dir) return [];
  const dir = path.join(projectDir(projectId), c.dir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png)$/i.test(f))
    .map((f) => {
      const full = path.join(dir, f);
      const st = fs.statSync(full);
      return { 文件: `${c.dir}/${f}`, 名称: f, mtime: st.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

/* ---------------- 历史记录写入 ---------------- */
function writeHistory(projectId, imageBuffer, meta) {
  const dir = path.join(projectDir(projectId), 'history');
  ensureDir(dir);
  let ts = Date.now();
  while (fs.existsSync(path.join(dir, ts + '.png')) || fs.existsSync(path.join(dir, ts + '.json'))) ts += 1;
  const imgName = ts + '.png';
  fs.writeFileSync(path.join(dir, imgName), imageBuffer);
  const record = {
    时间: fmtTime(ts),
    时间戳: ts,
    角色名: meta.角色名 || '',
    工程ID: String(projectId),
    图片: imgName,
    耗时: meta.耗时 || '',
    耗时秒: meta.耗时秒 || 0,
    使用的参数项: meta.params || {},
    提示词: meta.prompts || {},
    生成参数: meta.sampler || {},
    使用的素材: meta.refs || []
  };
  fs.writeFileSync(path.join(dir, ts + '.json'), JSON.stringify(record, null, 2), 'utf8');
  // 更新工程预览图
  try {
    const p = readProject(projectId);
    p.预览图 = `projects/${projectId}/history/${imgName}`;
    writeProject(p);
  } catch (e) { /* ignore */ }
  return { id: String(ts), 图片: `projects/${projectId}/history/${imgName}`, 时间: record.时间, 耗时: record.耗时 };
}

module.exports = {
  CATS,
  DEFAULT_SETTINGS,
  init,
  fmtTime,
  ensureDir,
  getDataRoot,
  toRel,
  toAbs,
  projectsDir,
  projectDir,
  projectFile,
  readSettings,
  writeSettings,
  defaultParamValue,
  normalizeProject,
  createProject,
  readProject,
  writeProject,
  readAiRecord,
  writeAiRecord,
  readAiSelected,
  writeAiSelected,
  deleteProject,
  listProjects,
  listHistory,
  deleteHistoryItem,
  inspectImage,
  saveUpload,
  listUploads,
  writeHistory
};
