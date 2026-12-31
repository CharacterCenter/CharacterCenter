'use strict';
/**
 * CharacterCenter - 动作库数据层
 * 动作存放在 CharacterCenterData/poses/ 下：
 *   poses.json              动作索引（名称、时间、关节角度、镜头参数、缩略图路径）
 *   <id>/preview.png        保存时由 3D 交互窗口生成的预览图
 */
const fs = require('fs');
const path = require('path');

let root = '';
let dataRoot = '';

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

function init(dataRootPath) {
  dataRoot = dataRootPath;
  root = path.join(dataRoot, 'poses');
  fs.mkdirSync(root, { recursive: true });
}

function dir() {
  return root;
}

function indexFile() {
  return path.join(root, 'poses.json');
}

function readIndex() {
  try {
    if (!fs.existsSync(indexFile())) return [];
    const raw = JSON.parse(fs.readFileSync(indexFile(), 'utf8'));
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((p) => p && typeof p === 'object' && p.id)
      .map((p) => ({
        id: String(p.id),
        name: String(p.name || '未命名动作'),
        createdAt: p.createdAt || '',
        updatedAt: p.updatedAt || p.createdAt || '',
        preview: p.preview || '',
        desc: cleanDesc(p.desc),
        joints: p.joints && typeof p.joints === 'object' ? p.joints : {},
        camera: p.camera && typeof p.camera === 'object' ? p.camera : {}
      }));
  } catch (e) {
    return [];
  }
}

function writeIndex(list) {
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(indexFile(), JSON.stringify(list, null, 2), 'utf8');
}

/** 动作描述（可选，写进生成提示词，帮助模型还原复杂动作） */
function cleanDesc(s) {
  const v = String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  return v.slice(0, 120);
}

function cleanName(name) {
  const s = String(name == null ? '' : name).replace(/[\r\n\t]+/g, ' ').trim();
  return s.slice(0, 30) || '未命名动作';
}

function num(v, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(-360, Math.min(360, Math.round(n * 10) / 10));
}

function cleanJoints(joints) {
  const out = {};
  if (!joints || typeof joints !== 'object') return out;
  for (const key of Object.keys(joints)) {
    const j = joints[key];
    if (!j || typeof j !== 'object') continue;
    out[String(key)] = { x: num(j.x), y: num(j.y), z: num(j.z) };
  }
  return out;
}

function cleanCamera(camera) {
  const c = camera && typeof camera === 'object' ? camera : {};
  return {
    yaw: num(c.yaw, 0),
    pitch: Math.max(-60, Math.min(85, num(c.pitch, 6))),
    dist: Math.max(2, Math.min(8, Number.isFinite(Number(c.dist)) ? Number(c.dist) : 4.25))
  };
}

function newId() {
  return 'pose_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function writePreview(id, thumb) {
  if (!thumb || typeof thumb !== 'string') return '';
  const m = /^data:image\/(png|jpeg);base64,(.+)$/.exec(thumb);
  if (!m) return '';
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) return '';
  const d = path.join(root, id);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'preview.png'), buf);
  return 'poses/' + id + '/preview.png';
}

function list() {
  return readIndex();
}

/** 按 id 查找动作，并附带预览图的绝对路径（无预览图时 abs 为空） */
function find(id) {
  const key = String(id || '');
  if (!key) return null;
  const item = readIndex().find((x) => x.id === key);
  if (!item) return null;
  const abs = path.join(root, item.id, 'preview.png');
  return Object.assign({}, item, { abs: fs.existsSync(abs) ? abs : '' });
}

/** 新建或更新动作（带 id 为更新，否则新建） */
function save(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const items = readIndex();
  const now = fmtTime(new Date());
  let item = p.id ? items.find((x) => x.id === String(p.id)) : null;
  if (!item) {
    item = { id: newId(), createdAt: now };
    items.unshift(item);
  }
  item.name = cleanName(p.name);
  item.updatedAt = now;
  if (p.desc !== undefined) item.desc = cleanDesc(p.desc);
  item.joints = cleanJoints(p.joints);
  item.camera = cleanCamera(p.camera);
  const prev = writePreview(item.id, p.thumb);
  if (prev) item.preview = prev;
  if (!item.preview) item.preview = '';
  writeIndex(items);
  return { ok: true, pose: item, poses: items };
}

function rename(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const items = readIndex();
  const item = items.find((x) => x.id === String(p.id));
  if (!item) return { ok: false, message: '动作不存在或已被删除' };
  item.name = cleanName(p.name);
  writeIndex(items);
  return { ok: true, pose: item, poses: items };
}

async function remove(id) {
  const items = readIndex();
  const idx = items.findIndex((x) => x.id === String(id));
  if (idx < 0) return { ok: false, message: '动作不存在或已被删除' };
  const item = items[idx];
  const d = path.join(root, item.id);
  try {
    if (fs.existsSync(d)) {
      try {
        await fs.promises.rm(d, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
      } catch (e) {
        await fs.promises.rm(d, { recursive: true, force: true, maxRetries: 6, retryDelay: 160 });
      }
    }
  } catch (e) {
    return { ok: false, message: '预览图被占用，未能删除：' + (e.code || e.message || String(e)) };
  }
  items.splice(idx, 1);
  writeIndex(items);
  return { ok: true, poses: items };
}

module.exports = {
  init,
  dir,
  list,
  find,
  save,
  rename,
  remove
};
