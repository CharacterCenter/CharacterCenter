'use strict';
/**
 * CharacterCenter - 预设参考图管理（predefined/）
 * 结构：
 *   predefined/
 *     manifest.json
 *     person/{头饰,发型,脸,上装,下装,裙子,腿部,鞋子,动作}/xxx.png
 *     cg/{...同上}
 */
const fs = require('fs');
const path = require('path');

let ctx = null; // { dataRoot, bundledDir, categories }
let manifestCache = null;
let manifestMtime = 0;

function predefinedDir() {
  return path.join(ctx.dataRoot, 'predefined');
}
function manifestPath() {
  return path.join(predefinedDir(), 'manifest.json');
}
function typeDir(type) {
  return path.join(predefinedDir(), type === 'cg' ? 'cg' : 'person');
}

function ensureTypeStructure(type) {
  for (const key of ctx.categories.order) {
    const c = ctx.categories.categories[key];
    if (c.preset && c.dir) fs.mkdirSync(path.join(typeDir(type), c.dir), { recursive: true });
  }
}

function copyMissingDir(src, dst, skip, rel) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (skip && skip.has(relPath)) continue; // 用户已删除的默认预设不再补回
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyMissingDir(s, d, skip, relPath);
    else if (!fs.existsSync(d)) fs.copyFileSync(s, d);
  }
}

function emptyManifest() {
  return { version: 1, types: { person: {}, cg: {} } };
}

function writeManifest(m) {
  fs.writeFileSync(manifestPath(), JSON.stringify(m, null, 2), 'utf8');
  manifestCache = m;
  manifestMtime = fs.statSync(manifestPath()).mtimeMs;
}

function loadManifest() {
  const file = manifestPath();
  if (manifestCache && fs.existsSync(file) && fs.statSync(file).mtimeMs === manifestMtime) return manifestCache;
  let m = emptyManifest();
  if (fs.existsSync(file)) {
    try {
      m = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      m = emptyManifest();
    }
  }
  if (!m.types) m.types = { person: {}, cg: {} };
  if (!m.types.person) m.types.person = {};
  if (!m.types.cg) m.types.cg = {};
  manifestCache = m;
  manifestMtime = fs.existsSync(file) ? fs.statSync(file).mtimeMs : 0;
  return m;
}

/**
 * 首次运行或内置预设更新时，把内置 manifest 中尚未登记的条目合并进用户数据目录的 manifest。
 * 用 bundledRevision 标记已合并的版本：用户在预设管理里删除过的默认项不会在下次启动时被重新加回。
 */
function mergeBundledManifest() {
  if (!ctx.bundledDir) return;
  const bundledFile = path.join(ctx.bundledDir, 'manifest.json');
  if (!fs.existsSync(bundledFile)) return;
  let bm;
  try {
    bm = JSON.parse(fs.readFileSync(bundledFile, 'utf8'));
  } catch (e) {
    return;
  }
  const rev = String(bm.revision || '');
  const m = loadManifest();
  if (!rev || m.bundledRevision === rev) return;
  const removed = new Set(m.removed || []);
  for (const t of ['person', 'cg']) {
    const srcTypes = (bm.types && bm.types[t]) || {};
    for (const key of Object.keys(srcTypes)) {
      const entries = Array.isArray(srcTypes[key]) ? srcTypes[key] : [];
      if (!entries.length) continue;
      if (!Array.isArray(m.types[t][key])) m.types[t][key] = [];
      const existing = m.types[t][key];
      for (const e of entries) {
        if (!e || !e.file) continue;
        if (removed.has(`${t}/${e.file}`)) continue;
        if (existing.some((x) => x && (String(x.id) === String(e.id) || x.file === e.file))) continue;
        if (!fs.existsSync(path.join(typeDir(t), e.file))) continue;
        existing.push({
          id: String(e.id || e.file),
          name: e.name || path.basename(e.file, path.extname(e.file)),
          tags: e.tags || '',
          file: e.file
        });
      }
    }
  }
  m.bundledRevision = rev;
  writeManifest(m);
}

function init(context) {
  ctx = context;
  fs.mkdirSync(predefinedDir(), { recursive: true });
  if (!fs.existsSync(manifestPath())) writeManifest(emptyManifest());
  const m = loadManifest();
  if (ctx.bundledDir && fs.existsSync(ctx.bundledDir)) {
    // 首次运行或新增资源时补齐内置预设（不覆盖已存在的文件，也不补回用户删除过的默认预设）
    copyMissingDir(ctx.bundledDir, predefinedDir(), new Set(m.removed || []), '');
  }
  ensureTypeStructure('person');
  ensureTypeStructure('cg');
  mergeBundledManifest();
  loadManifest();
}

/** 列出某类型下全部预设（manifest 项 + 目录内自动发现的图片） */
function getPresets(type) {
  const t = type === 'cg' ? 'cg' : 'person';
  const m = loadManifest();
  const cats = {};
  for (const key of ctx.categories.order) {
    const c = ctx.categories.categories[key];
    if (!c.preset || !c.dir) continue;
    const list = [];
    const seen = new Set();
    const entries = Array.isArray(m.types[t][key]) ? m.types[t][key] : [];
    for (const e of entries) {
      if (!e || !e.file) continue;
      seen.add(e.file);
      list.push({
        id: String(e.id || e.file),
        name: e.name || path.basename(e.file, path.extname(e.file)),
        tags: e.tags || '',
        file: e.file,
        rel: `predefined/${t}/${e.file}`,
        auto: false
      });
    }
    // 自动发现：文件夹里存在但 manifest 未登记的文件
    const dir = path.join(typeDir(t), c.dir);
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
      for (const f of files) {
        const file = `${c.dir}/${f}`;
        if (seen.has(file)) continue;
        list.push({
          id: 'auto:' + file,
          name: path.basename(f, path.extname(f)),
          tags: '',
          file,
          rel: `predefined/${t}/${file}`,
          auto: true
        });
      }
    }
    cats[key] = list;
  }
  return { type: t, categories: cats };
}

/** 列出所有分类的预设（一次返回 person 与 cg） */
function getAllPresets() {
  return { person: getPresets('person'), cg: getPresets('cg') };
}

/** 解析单个预设（用于生成时取 tags / 文件路径） */
function resolvePreset(type, categoryKey, presetId) {
  if (!presetId) return null;
  const t = type === 'cg' ? 'cg' : 'person';
  const all = getPresets(t).categories[categoryKey] || [];
  const found = all.find((p) => p.id === String(presetId));
  if (!found) return null;
  return { ...found, abs: path.join(ctx.dataRoot, found.rel) };
}

function addPreset({ type, categoryKey, srcPath }) {
  const data = require('./data');
  const t = type === 'cg' ? 'cg' : 'person';
  const c = ctx.categories.categories[categoryKey];
  if (!c || !c.preset) throw new Error('该参数不支持预设');
  const check = data.inspectImage(srcPath);
  if (!check.ok) throw new Error(check.error);
  const dir = path.join(typeDir(t), c.dir);
  fs.mkdirSync(dir, { recursive: true });
  const base = path.basename(srcPath, path.extname(srcPath)).replace(/[\\/:*?"<>|]/g, '_').slice(0, 30) || categoryKey;
  const fname = `${categoryKey}_${Date.now().toString(36)}${check.ext}`;
  fs.copyFileSync(srcPath, path.join(dir, fname));
  const m = loadManifest();
  if (!Array.isArray(m.types[t][categoryKey])) m.types[t][categoryKey] = [];
  const entry = {
    id: 'p' + Date.now().toString(36),
    name: base,
    tags: '',
    file: `${c.dir}/${fname}`
  };
  m.types[t][categoryKey].push(entry);
  writeManifest(m);
  return entry;
}

function updatePreset({ type, categoryKey, id, name, tags }) {
  const t = type === 'cg' ? 'cg' : 'person';
  const m = loadManifest();
  if (!Array.isArray(m.types[t][categoryKey])) m.types[t][categoryKey] = [];
  const list = m.types[t][categoryKey];
  let entry = list.find((e) => String(e.id) === String(id));
  if (!entry) {
    // 自动发现项：登记进 manifest
    const cur = (getPresets(t).categories[categoryKey] || []).find((p) => p.id === id);
    if (!cur) throw new Error('预设不存在');
    entry = { id: 'p' + Date.now().toString(36), name: cur.name, tags: cur.tags, file: cur.file };
    list.push(entry);
  }
  if (typeof name === 'string' && name.trim()) entry.name = name.trim();
  if (typeof tags === 'string') entry.tags = tags.trim();
  writeManifest(m);
  return entry;
}

function removePreset({ type, categoryKey, id }) {
  const t = type === 'cg' ? 'cg' : 'person';
  const c = ctx.categories.categories[categoryKey];
  const m = loadManifest();
  const list = Array.isArray(m.types[t][categoryKey]) ? m.types[t][categoryKey] : [];
  let file = '';
  const idx = list.findIndex((e) => String(e.id) === String(id));
  if (idx >= 0) {
    file = list[idx].file;
    list.splice(idx, 1);
    m.types[t][categoryKey] = list;
  } else if (String(id).startsWith('auto:')) {
    file = String(id).slice(5);
  }
  if (!file) throw new Error('预设不存在');
  // 只允许删除 predefined 目录内的文件
  const abs = path.resolve(typeDir(t), file);
  const root = path.resolve(predefinedDir());
  if (abs.startsWith(root) && fs.existsSync(abs)) fs.unlinkSync(abs);
  // 若删除的是内置默认预设，记录墓碑，避免下次启动时被内置资源重新补回
  const relKey = `${t}/${String(file).replace(/\\/g, '/')}`;
  if (ctx.bundledDir && fs.existsSync(path.join(ctx.bundledDir, relKey))) {
    if (!Array.isArray(m.removed)) m.removed = [];
    if (!m.removed.includes(relKey)) m.removed.push(relKey);
  }
  writeManifest(m);
  return true;
}

module.exports = {
  init,
  predefinedDir,
  getPresets,
  getAllPresets,
  resolvePreset,
  addPreset,
  updatePreset,
  removePreset
};
