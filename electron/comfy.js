'use strict';
/**
 * CharacterCenter - ComfyUI 客户端 + 提示词/工作流构建 + 生成编排
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const WebSocket = require('ws');
const data = require('./data');
const presets = require('./presets');
const posesLib = require('./poses');
const poseDesc = require('./pose-desc');

const CATS = data.CATS;
const GEN_TIMEOUT = 10 * 60 * 1000;

/* =============================== HTTP 基础 =============================== */
function baseUrl(cfg) {
  return `http://${cfg.host}:${cfg.port}`;
}

async function fetchWithTimeout(url, opts, timeout) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout || 15000);
  try {
    return await fetch(url, { ...(opts || {}), signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function httpJson(url, opts, timeout) {
  let res;
  try {
    res = await fetchWithTimeout(url, opts, timeout);
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('请求 ComfyUI 超时，请检查服务器地址与端口');
    throw new Error('无法连接到 ComfyUI 服务器（' + url.replace(/^https?:\/\//, '').split('/')[0] + '），请确认服务已启动');
  }
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { json = null; }
  if (!res.ok) {
    const msg = (json && json.error && (json.error.message || json.error)) || text.slice(0, 300) || res.statusText;
    const err = new Error(String(msg));
    err.httpStatus = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

async function testConnection(cfg) {
  const t0 = Date.now();
  const stats = await httpJson(`${baseUrl(cfg)}/system_stats`, {}, 6000);
  return {
    ok: true,
    latency: Date.now() - t0,
    version: stats?.system?.comfyui_version || '',
    python: (stats?.system?.python_version || '').split(' ')[0],
    devices: (stats?.devices || []).map((d) => ({ name: d.name, vram: d.vram_total }))
  };
}

const objectInfoCache = new Map();
async function getObjectInfo(cfg, force) {
  const key = baseUrl(cfg);
  const hit = objectInfoCache.get(key);
  if (!force && hit && Date.now() - hit.t < 30000) return hit.v;
  const v = await httpJson(`${baseUrl(cfg)}/object_info`, {}, 20000);
  objectInfoCache.set(key, { t: Date.now(), v });
  return v;
}

async function getModels(cfg) {
  const o = await getObjectInfo(cfg);
  const pick = (cls, field) => {
    const req = o[cls] && o[cls].input && o[cls].input.required && o[cls].input.required[field];
    const arr = req && req[0];
    return Array.isArray(arr) ? arr : [];
  };
  return {
    checkpoints: pick('CheckpointLoaderSimple', 'ckpt_name'),
    controlNets: pick('ControlNetLoader', 'control_net_name'),
    samplers: pick('KSampler', 'sampler_name'),
    schedulers: pick('KSampler', 'scheduler'),
    unets: pick('UNETLoader', 'unet_name'),
    clips: pick('CLIPLoader', 'clip_name'),
    vaes: pick('VAELoader', 'vae_name'),
    nodes: {
      openpose: !!o.OpenposePreprocessor,
      canny: !!o.Canny,
      h3image: !!o.MiniMaxH3ImageConditioning && !!o.ResolutionSelector
    },
    classes: Object.keys(o)
  };
}

/* =============================== 生成方案 =============================== */
const H3_DEFAULTS = {
  unet: 'minimax_h3_image_pruned_int8_convrot.safetensors',
  clip: 'qwen3vl_32b_minimax_h3_int8_convrot.safetensors',
  vae: 'minimax_h3_image_vae_fp16.safetensors',
  aspectRatio: '3:4 (Portrait Standard)',
  megapixels: 2,
  steps: 6,
  samplerName: 'euler',
  scheduler: 'simple'
};

function h3Settings(settings) {
  const h = (settings.engine && settings.engine.h3) || {};
  const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  return {
    unet: h.unet || H3_DEFAULTS.unet,
    clip: h.clip || H3_DEFAULTS.clip,
    vae: h.vae || H3_DEFAULTS.vae,
    aspectRatio: h.aspectRatio || H3_DEFAULTS.aspectRatio,
    megapixels: num(h.megapixels, H3_DEFAULTS.megapixels),
    steps: num(h.steps, H3_DEFAULTS.steps),
    samplerName: h.samplerName || H3_DEFAULTS.samplerName,
    scheduler: h.scheduler || H3_DEFAULTS.scheduler
  };
}

/** 当前服务器是否具备 MiniMax H3 Image 本地推理条件 */
function isH3Available(models, settings) {
  const h = h3Settings(settings);
  const nodes = models.nodes || {};
  const has = (list, v) => Array.isArray(list) && list.includes(v);
  return !!nodes.h3image && has(models.unets, h.unet) && has(models.clips, h.clip) && has(models.vaes, h.vae);
}

/** 决定本次实际使用的生成方案：'h3' | 'sd15' */
function resolveScheme(settings, models) {
  const scheme = (settings.engine && settings.engine.scheme) || 'auto';
  if (scheme === 'sd15') return 'sd15';
  const h = h3Settings(settings);
  if (scheme === 'h3') {
    if (!models.nodes || !models.nodes.h3image) {
      throw new Error('当前 ComfyUI 缺少 MiniMax H3 Image 所需节点（MiniMaxH3ImageConditioning / ResolutionSelector），请把 ComfyUI 升级到 0.50 以上，或在「软件 → 设置」把生成方案改为「自动」或「SD1.5」');
    }
    if (!isH3Available(models, settings)) {
      const miss = [];
      if (!(models.unets || []).includes(h.unet)) miss.push('UNet 模型 ' + h.unet);
      if (!(models.clips || []).includes(h.clip)) miss.push('文本编码器 ' + h.clip);
      if (!(models.vaes || []).includes(h.vae)) miss.push('VAE ' + h.vae);
      throw new Error('ComfyUI 服务器上找不到 MiniMax H3 Image 需要的模型：' + miss.join('、') + '。请在「软件 → 设置 → 生成方案」中重新选择，或按「帮助 → 模型文件与新手引导」补齐模型');
    }
    return 'h3';
  }
  return isH3Available(models, settings) ? 'h3' : 'sd15';
}

async function uploadImage(cfg, absPath, name) {
  const buf = fs.readFileSync(absPath);
  const isPng = path.extname(absPath).toLowerCase() === '.png';
  const form = new FormData();
  form.append('image', new Blob([buf], { type: isPng ? 'image/png' : 'image/jpeg' }), name);
  form.append('overwrite', 'true');
  form.append('type', 'input');
  let res;
  try {
    res = await fetchWithTimeout(`${baseUrl(cfg)}/upload/image`, { method: 'POST', body: form }, 30000);
  } catch (e) {
    throw new Error('上传参考图到 ComfyUI 失败：' + e.message);
  }
  const text = await res.text();
  if (!res.ok) throw new Error('上传参考图到 ComfyUI 失败：' + text.slice(0, 200));
  const j = JSON.parse(text);
  return j.subfolder ? `${j.subfolder}/${j.name}` : j.name;
}

function formatPromptError(body) {
  if (!body) return '';
  const err = body.error;
  let msg = err ? (typeof err === 'string' ? err : err.message || '未知错误') : '';
  if (err && err.details) msg += '：' + err.details;
  const parts = [];
  const ne = body.node_errors || {};
  for (const nid of Object.keys(ne)) {
    const info = ne[nid] || {};
    for (const e of info.errors || []) {
      parts.push(`${info.class_type || nid}：${e.message || ''}${e.details ? '（' + e.details + '）' : ''}`);
    }
  }
  if (parts.length) msg += (msg ? '\n' : '') + parts.join('\n');
  return msg || 'ComfyUI 拒绝了该工作流';
}

async function submitPrompt(cfg, workflow, clientId) {
  const res = await fetchWithTimeout(
    `${baseUrl(cfg)}/prompt`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: workflow, client_id: clientId })
    },
    30000
  );
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* ignore */ }
  if (!res.ok) {
    const e = new Error(formatPromptError(json) || text.slice(0, 300));
    e.body = json;
    throw e;
  }
  return json;
}

async function fetchHistoryEntry(cfg, promptId) {
  try {
    const h = await httpJson(`${baseUrl(cfg)}/history/${promptId}`, {}, 8000);
    return (h && h[promptId]) || null;
  } catch (e) {
    return null;
  }
}

function extractHistoryError(entry) {
  try {
    if (entry.status && entry.status.status_str === 'error') {
      const msgs = entry.status.messages || [];
      for (const m of msgs) {
        if (m[0] === 'execution_error') {
          const d = m[1] || {};
          return `${d.node_type || '节点'} 执行出错：${String(d.exception_message || '').trim().split('\n')[0]}`;
        }
      }
      return 'ComfyUI 执行失败';
    }
  } catch (e) { /* ignore */ }
  return null;
}

function findOutputImage(entry) {
  const outputs = (entry && entry.outputs) || {};
  for (const nid of Object.keys(outputs)) {
    const imgs = outputs[nid] && outputs[nid].images;
    if (Array.isArray(imgs) && imgs.length) return imgs[imgs.length - 1];
  }
  return null;
}

async function downloadImage(cfg, info) {
  const q = `filename=${encodeURIComponent(info.filename)}&subfolder=${encodeURIComponent(info.subfolder || '')}&type=${encodeURIComponent(info.type || 'output')}`;
  let res;
  try {
    res = await fetchWithTimeout(`${baseUrl(cfg)}/view?${q}`, {}, 30000);
  } catch (e) {
    throw new Error('下载生成结果失败：' + e.message);
  }
  if (!res.ok) throw new Error('下载生成结果失败：HTTP ' + res.status);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * 等待任务完成：WebSocket 监听实时进度 + 轮询 /history 兜底
 */
function waitForPrompt(cfg, promptId, clientId, onUpdate) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let ws = null;
    let pollTimer = null;
    let timeoutTimer = null;
    let lastPhase = '';
    let lastPercent = -1;

    const emit = (phase, percent) => {
      const p = Math.max(0, Math.min(100, Math.round(percent)));
      if (phase === lastPhase && p === lastPercent) return;
      lastPhase = phase;
      lastPercent = p;
      try { onUpdate({ phase, percent: p }); } catch (e) { /* ignore */ }
    };

    const cleanup = () => {
      clearInterval(pollTimer);
      clearTimeout(timeoutTimer);
      try { if (ws) ws.close(); } catch (e) { /* ignore */ }
    };

    const fail = (msg) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(msg));
    };

    const finish = async () => {
      if (settled) return;
      const entry = await fetchHistoryEntry(cfg, promptId);
      if (!entry) return;
      const errMsg = extractHistoryError(entry);
      if (errMsg) return fail(errMsg);
      const img = findOutputImage(entry);
      if (!img) return; // 还没写出结果，继续轮询
      settled = true;
      cleanup();
      emit('生成完成', 100);
      resolve({ entry, image: img });
    };

    timeoutTimer = setTimeout(() => fail('生成超时（超过 10 分钟），请检查 ComfyUI 服务器状态'), GEN_TIMEOUT);
    emit('排队中', 2);

    try {
      ws = new WebSocket(`ws://${cfg.host}:${cfg.port}/ws?clientId=${encodeURIComponent(clientId)}`);
      ws.on('message', (raw) => {
        let m;
        try { m = JSON.parse(raw.toString()); } catch (e) { return; }
        const d = m.data || {};
        if (d.prompt_id && d.prompt_id !== promptId) return;
        if (m.type === 'execution_start') emit('开始执行', 4);
        else if (m.type === 'execution_cached') emit('加载缓存', 5);
        else if (m.type === 'progress') {
          const pct = 5 + (95 * Number(d.value || 0)) / Math.max(1, Number(d.max || 1));
          emit('采样生成中', pct);
        } else if (m.type === 'executed') {
          emit('解码与保存', 98);
        } else if (m.type === 'execution_success') {
          finish();
        } else if (m.type === 'execution_error') {
          fail(`${d.node_type || '节点'} 执行出错：${String(d.exception_message || '').trim().split('\n')[0]}`);
        } else if (m.type === 'execution_interrupted') {
          fail('任务被中断');
        }
      });
      ws.on('error', () => { /* 依靠轮询兜底 */ });
    } catch (e) { /* 忽略 ws 创建失败 */ }

    pollTimer = setInterval(async () => {
      if (settled) return;
      try {
        const entry = await fetchHistoryEntry(cfg, promptId);
        if (entry) {
          const errMsg = extractHistoryError(entry);
          if (errMsg) return fail(errMsg);
          if (findOutputImage(entry)) return finish();
          return;
        }
        const q = await httpJson(`${baseUrl(cfg)}/queue`, {}, 6000).catch(() => null);
        if (!q) return;
        const running = q.queue_running || [];
        const pending = q.queue_pending || [];
        const isRunning = running.some((item) => Array.isArray(item) && item[1] === promptId);
        if (isRunning) {
          emit('执行中', Math.max(4, lastPercent < 4 ? 4 : lastPercent));
        } else {
          const idx = pending.findIndex((item) => Array.isArray(item) && item[1] === promptId);
          if (idx >= 0) emit(`排队中（前面还有 ${idx} 个任务）`, 2);
        }
      } catch (e) { /* 网络抖动，继续轮询 */ }
    }, 1500);
  });
}

/* =============================== 提示词构建 =============================== */
function isDependencyMet(project, dep) {
  if (!dep) return true;
  if (Array.isArray(dep)) return dep.some((d) => isDependencyMet(project, d));
  const v = project[dep.key];
  const cur = v && typeof v === 'object' ? v.项 : v;
  return cur === dep.value;
}

function activeKeys(project) {
  return CATS.order.filter((key) => {
    const c = CATS.categories[key];
    if (c.hideWhen && isDependencyMet(project, c.hideWhen)) return false;
    if (c.alsoShowWhen && isDependencyMet(project, c.alsoShowWhen)) return true;
    if (c.dependsOn && !isDependencyMet(project, c.dependsOn)) return false;
    return true;
  });
}

/** 解析某个图片参数当前的素材（路径 / 预设 tags / 来源文字） */
function resolveImageParam(project, key) {
  const c = CATS.categories[key];
  const v = project[key] || { 类型: '无', 项: '', 微调: '' };
  const res = { source: 'none', tags: '', negativeTags: '', refine: v.微调 || '', abs: '', name: '', presetId: '' };
  if (v.类型 === '预设' && v.项) {
    const p = presets.resolvePreset(project.角色类型, key, v.项);
    if (p) {
      res.source = 'preset';
      res.tags = p.tags || '';
      res.abs = p.abs;
      res.name = p.name;
      res.presetId = String(v.项);
    } else {
      res.source = 'missing';
      res.name = '预设已丢失';
    }
  } else if (v.类型 === '上传' && v.项) {
    const abs = path.join(data.projectDir(project.工程ID), v.项);
    res.source = 'upload';
    res.abs = fs.existsSync(abs) ? abs : '';
    res.name = path.basename(v.项);
    if (!res.abs) res.name = '素材文件缺失';
  } else if (v.类型 === '动作库' && v.项) {
    const p = posesLib.find(v.项);
    res.source = 'poseLib';
    res.presetId = String(v.项);
    res.name = p ? p.name : '动作已删除';
    res.abs = p && p.abs ? p.abs : '';
    if (p) res.poseItem = { name: p.name || '', desc: p.desc || '', joints: p.joints || {} };
    if (p && !p.abs) res.name = '动作缺少预览图';
  } else {
    res.source = 'none';
    res.tags = c.noneTags || '';
    res.name = v.类型 === '无' ? (c.noneLabel || '无') : '';
  }
  return res;
}

const APPEARANCE_PRIORITY = ['skirt', 'top', 'bottom', 'hairstyle', 'headwear', 'face', 'legsWear', 'shoes'];

// MiniMax H3 参考图：排列顺序与在提示词中的用途说明（<Picture n>）
const H3_REF_PRIORITY = ['face', 'hairstyle', 'headwear', 'top', 'bottom', 'skirt', 'legsWear', 'shoes', 'pose'];
const H3_REF_LABELS = {
  face: 'face and facial features reference',
  hairstyle: 'hairstyle reference',
  headwear: 'headwear reference',
  top: 'top clothing reference',
  bottom: 'bottom clothing reference',
  skirt: 'dress / skirt reference',
  legsWear: 'legwear reference',
  shoes: 'shoes reference',
  pose: "pose reference (a 3D pose mannequin; copy its exact body pose, action, torso lean, arm and leg positions only; ignore the mannequin material, style and background, and do not copy the mannequin's identity or clothing)"
};

/** 工程「输出尺寸」预设（2K / 1K）对应的目标像素面积（MP） */
function projectMegapixels(project, fallback) {
  const v = project && project.输出尺寸;
  if (v === '1K') return 1;
  if (v === '2K') return 2;
  return Number(fallback) > 0 ? Number(fallback) : 2;
}

/** 三视图使用 16:9 宽画幅；角色卡按模板使用 3:2 横版画幅 */
function effectiveAspectRatio(project, h) {
  if (project) {
    if (project.输出选择 === '三视图') return '16:9 (Widescreen)';
    if (project.输出选择 === '角色卡') return '3:2 (Photo)';
  }
  return h.aspectRatio;
}

/** SD1.5 分辨率：三视图 / 角色卡时确保为横向画幅 */
function effectiveSamplerDims(project, s) {
  let w = Number(s.width) || 512;
  let h = Number(s.height) || 512;
  const out = project && project.输出选择;
  if (out === '三视图' && w <= h) {
    if (w === h) w = Math.round((w * 1.5) / 64) * 64;
    else [w, h] = [h, w];
  } else if (out === '角色卡') {
    if (w === h) w = Math.round((w * 1.5) / 64) * 64;
    else if (w < h) [w, h] = [h, w];
  }
  return { w, h };
}

/** 角色卡（多格设定卡）右侧细节面板的文字描述，按服装类型与已选素材调整标签 */
function cardLayoutPrompt(project, details) {
  const outfit = project.outfitType && typeof project.outfitType === 'object' ? project.outfitType.项 : project.outfitType;
  const has = (key) => details[key] && details[key].source !== 'none' && details[key].source !== 'missing' && details[key].name;
  let layout;

  if (outfit === '裸体') {
    const legPanel = has('legsWear')
      ? '「腿部穿着 正面」 the legwear product shown neat and flat, 「腿部穿着 背面」 the back view of the legwear, 「腿部穿着材质」 macro close-up of the legwear fabric and its sheen'
      : '「面部特写」 clean close-up portrait of the face, 「发型 背面」 back view of the hairstyle, 「头饰细节」 close-up of the headwear if any';
    layout =
      `Row 1: 「面部特写」 a clean close-up portrait of the face, 「发型 背面」 back view of the hairstyle, 「头饰细节」 close-up of the headwear and accessories. ` +
      `Row 2: ${legPanel}. ` +
      'Row 3: one wide panel spanning all three columns labeled 「配色色卡」 with five vertical rectangular color swatches in a single row showing the exact main colors of the character styling.';
  } else if (outfit === '连体服装') {
    layout =
      'Row 1: 「连衣裙 正面」 front view of the dress shown as a clean product cutout without the character, 「连衣裙 背面」 back view of the same dress, 「裙摆细节」 close-up of the hem and fabric detail. ' +
      'Row 2: 「腰部细节」 close-up of the waist and belt detail, 「面料纹理」 macro close-up of the dress fabric texture, 「配饰材质」 close-up of the accessory material if any. ' +
      'Row 3: a wide panel spanning two columns showing the shoes side by side like a clean product shot with the label 「鞋子」, and one panel labeled 「配色色卡」 with five vertical rectangular color swatches in a single row showing the exact main colors of the outfit.';
  } else {
    const accKey = has('headwear') ? 'headwear' : has('legsWear') ? 'legsWear' : '';
    const accLabel = accKey === 'headwear' ? '头饰材质' : accKey === 'legsWear' ? '腿部穿着材质' : '面料纹理';
    const accDesc =
      accKey === 'headwear'
        ? 'macro close-up of the headwear material and texture'
        : accKey === 'legsWear'
          ? 'macro close-up of the legwear material and fabric texture'
          : 'macro close-up of the lower garment fabric texture';
    layout =
      'Row 1: 「上装 正面」 front view of the top garment shown as a clean product cutout without the character, 「上装 背面」 back view of the same top garment, 「袖口细节」 close-up of the sleeve cuff, buttons and fabric detail. ' +
      `Row 2: 「下装 正面」 front view of the lower garment shown as a clean product cutout, 「下装 背面」 back view of the same lower garment, 「${accLabel}」 ${accDesc}. ` +
      'Row 3: a wide panel spanning two columns showing the shoes side by side like a clean product shot with the label 「鞋子」, and one panel labeled 「配色色卡」 with five vertical rectangular color swatches in a single row showing the exact main colors of the outfit.';
  }

  const hasPoseRef = !!(details.pose && details.pose.abs);
  const poseText = hasPoseRef ? 'same body pose as the pose reference picture (not a neutral standing pose)' : 'same relaxed standing pose';
  return (
    'ONE landscape character reference card in a clean editorial layout, divided into a large LEFT section and a narrower RIGHT section. ' +
    `LEFT section (about 56% of the width): three equal-scale full-body views of the same character standing side by side on a plain light gray background, entire figure visible from head to toe: front view on the left, side profile view in the middle, back view on the right, same outfit, same hairstyle, ${poseText}, consistent proportions. ` +
    'RIGHT section (about 44% of the width): a neat 3-column grid of rectangular detail panels with thin light gray borders and small dark gray Chinese labels in the top-left corner of each panel. ' +
    layout +
    ' All right-side items are cleanly isolated on the same plain light gray background, matching exactly the character on the left with consistent colors, materials, patterns and details in every panel. ' +
    'Only the short Chinese labels listed above, no extra text, no watermark, no logo, no signature.'
  );
}

/**
 * 生成提示词 + 生成工作流所需的参考图
 * engine: 'h3' | 'sd15'
 */
function buildPrompt({ project, settings, engine, poseBootstrap }) {
  const type = project.角色类型 === 'cg' ? 'cg' : 'person';
  const isH3 = engine === 'h3';
  const isTurnaround = project.输出选择 === '三视图';
  const isCard = project.输出选择 === '角色卡';
  const keys = activeKeys(project);
  const details = {};
  const usedParams = {};
  const refs = { pose: null, appearance: null };

  let quality;
  if (isCard) {
    if (type === 'cg') {
      quality = isH3
        ? 'character reference card, character design sheet, anime style, clean cel shading, clean lineart, vibrant colors, detailed eyes, plain light gray background, full-body character visible from head to toe, clean product-detail presentation'
        : 'masterpiece, best quality, anime style illustration, cel shading, clean lineart, vibrant colors, detailed eyes, character reference card, character design sheet, full body, simple light gray background';
    } else {
      quality = isH3
        ? 'character reference card, character design sheet, photorealistic, natural skin texture, soft even studio lighting, plain light gray background, full-body character visible from head to toe, sharp focus, ultra detailed, clean product-detail presentation'
        : 'masterpiece, best quality, photorealistic, realistic photo, raw photo, natural skin texture, soft studio lighting, character reference card, character design sheet, full body, simple light gray background, 8k, ultra detailed';
    }
  } else if (isTurnaround) {
    if (type === 'cg') {
      quality = isH3
        ? 'character turnaround reference sheet, three full-body views of the same character side by side from left to right: front view, side profile view and back view, anime style, clean cel shading, clean lineart, vibrant colors, detailed eyes, plain light gray background, consistent character design, entire figures visible from head to toe, no text, no labels, no watermark'
        : 'masterpiece, best quality, anime style illustration, cel shading, clean lineart, vibrant colors, detailed eyes, character turnaround sheet, three views of the same character side by side: front view, side view, back view, full body, simple background';
    } else {
      quality = isH3
        ? 'character turnaround reference sheet, three full-body views of the same character side by side from left to right: front view, side profile view and back view, photorealistic, natural skin texture, soft even studio lighting, plain light gray studio background, consistent identity and outfit, entire figures visible from head to toe, sharp focus, ultra detailed, no text, no labels, no watermark'
        : 'masterpiece, best quality, photorealistic, realistic photo, raw photo, natural skin texture, soft studio lighting, character turnaround sheet, three views of the same character side by side: front view, side view, back view, full body, simple gray background, 8k, ultra detailed';
    }
  } else if (type === 'cg') {
    quality = isH3
      ? 'full-body character reference illustration, anime style, clean cel shading, clean lineart, vibrant colors, detailed eyes, plain light gray background, entire figure visible from head to toe, no text, no watermark'
      : 'masterpiece, best quality, anime style illustration, cel shading, clean lineart, vibrant colors, detailed eyes, full body, simple background';
  } else {
    quality = isH3
      ? 'full-body character reference photograph, photorealistic, natural skin texture, soft even studio lighting, plain light gray studio background, entire figure visible from head to toe, sharp focus, ultra detailed, no text, no watermark'
      : 'masterpiece, best quality, photorealistic, realistic photo, raw photo, natural skin texture, soft studio lighting, full body, simple gray background, 8k, ultra detailed';
  }

  const parts = [quality];
  const lookBits = [];
  const outfitVal = project.outfitType && typeof project.outfitType === 'object' ? project.outfitType.项 : project.outfitType;
  const isNude = outfitVal === '裸体';

  for (const key of keys) {
    const c = CATS.categories[key];
    const value = project[key];
    if (c.kind === 'image') {
      const r = resolveImageParam(project, key);
      details[key] = r;
      let tagsText = [r.tags, r.refine].filter((s) => s && s.trim()).join(', ');
      // 裸体搭配腿部穿着（如连裤袜、丝袜）时，明确只穿腿部衣物
      if (key === 'legsWear' && isNude && r.source !== 'none' && tagsText) {
        tagsText = `wearing only legwear, ${tagsText}`;
      }
      if (tagsText) parts.push(tagsText);
      if (tagsText && key !== 'pose') lookBits.push(tagsText);
      usedParams[c.zh] = {
        类型: (value && value.类型) || '无',
        项: (value && value.项) || '',
        名称: r.name || '',
        微调: r.refine || '',
        提示词片段: tagsText
      };
      if (key === 'pose' && r.abs) refs.pose = { abs: r.abs, category: key, name: r.name, source: r.source };
      if (APPEARANCE_PRIORITY.includes(key) && r.abs) {
        if (!refs.appearance || APPEARANCE_PRIORITY.indexOf(key) < APPEARANCE_PRIORITY.indexOf(refs.appearance.category)) {
          refs.appearance = { abs: r.abs, category: key, name: r.name };
        }
      }
    } else if (c.kind === 'select') {
      const opt = c.options.find((o) => o.value === value) || c.options[0];
      if (opt && opt.tags) parts.push(opt.tags);
      usedParams[c.zh] = value || '';
    } else if (c.kind === 'mode') {
      const cur = value && typeof value === 'object' ? value.项 : value;
      const opt = c.options.find((o) => o.value === cur) || c.options[0];
      if (opt && opt.tags) parts.push(opt.tags);
      usedParams[c.zh] = { 类型: '选项', 项: cur };
    } else if (c.kind === 'range') {
      const n = Number(value);
      const h = Number.isFinite(n) ? n : Number(c.default);
      const label = c.promptLabel || '';
      if (label && Number.isFinite(h)) parts.push(`${label} ${h}${c.unit ? ' ' + c.unit : ''}`);
      const rules = Array.isArray(c.tags) ? c.tags : [];
      for (const rule of rules) {
        const minOk = rule.min === undefined || h >= Number(rule.min);
        const maxOk = rule.max === undefined || h <= Number(rule.max);
        if (minOk && maxOk && rule.text) {
          parts.push(rule.text);
          break;
        }
      }
      usedParams[c.zh] = { 值: h, 单位: c.unit || '' };
    }
  }

  // 动作库动作：把关节角度换算成英文姿态描述，写进提示词（复杂动作只靠一张预览图容易跟不准）
  let poseText = '';
  const poseLibItem = details.pose && details.pose.poseItem;
  if (poseLibItem) {
    const userDesc = String(poseLibItem.desc || '').replace(/\s+/g, ' ').trim();
    const autoDesc = poseDesc.describe(poseLibItem.joints || {});
    poseText = [userDesc, autoDesc].filter(Boolean).join('; ').slice(0, 400);
  }

  // MiniMax H3：有实际图片文件的参考图按固定顺序接入工作流（对应提示词里的 <Picture n>）
  const bootAbs =
    poseBootstrap && poseBootstrap.abs && fs.existsSync(poseBootstrap.abs) ? String(poseBootstrap.abs) : '';
  const bootDescRaw = poseBootstrap && poseBootstrap.desc ? String(poseBootstrap.desc).replace(/\s+/g, ' ').trim() : '';
  const bootDesc = bootDescRaw
    ? bootDescRaw
        .replace(/^the person\b/i, 'the character')
        // 去掉「从侧面看到」之类的朝向描述，否则模型只会把动作套到对应那一个视图
        .replace(/\b(the character|the person|they|she|he)?\s*(is|are)?\s*(seen|viewed|shot)\s+(from|in)\s+(the\s+)?(side|front|back|behind|profile)[^,.;]*[,;]?\s*/gi, '')
        .replace(/\b(in|a)\s+(side|profile|front|back)\s+(view|angle)\b[,;]?\s*/gi, '')
        .replace(/\.\s+/g, ', ')
        .replace(/,\s+([A-Z])/g, (m, ch) => ', ' + ch.toLowerCase())
        .replace(/\.+$/, '')
        .replace(/^[,;\s]+/, '')
        .replace(/^./, (ch) => ch.toLowerCase())
    : '';
  const h3Refs = [];
  if (isH3) {
    if (bootAbs) {
      // 两阶段模式：第 1 步已经用全部素材生成了摆好动作的角色图，第 2 步只以它作参考，避免多图稀释动作约束
      h3Refs.push({
        key: 'poseBoot',
        category: 'pose',
        zh: '动作',
        name: (poseBootstrap && poseBootstrap.name) || '动作参考图',
        source: 'poseBootstrap',
        abs: bootAbs
      });
    } else {
      for (const key of keys) {
        const c = CATS.categories[key];
        if (c.kind !== 'image') continue;
        const d = details[key];
        if (d && d.abs && fs.existsSync(d.abs)) {
          h3Refs.push({ key, category: key, zh: c.zh, name: d.name || '', source: d.source, abs: d.abs });
        }
      }
      h3Refs.sort((a, b) => {
        const ia = H3_REF_PRIORITY.indexOf(a.key);
        const ib = H3_REF_PRIORITY.indexOf(b.key);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
    }
  }

  const extraPos = (settings.prompt && settings.prompt.extraPositive) || '';
  if (extraPos.trim()) parts.push(extraPos.trim());
  if (isTurnaround) {
    parts.push('single horizontal image, exactly three full-body views of the same character arranged side by side from left to right: front view on the left, side profile view in the middle, back view on the right, equal scale, same outfit and hairstyle in all three views, consistent proportions, plain background, no text, no labels');
  }
  if (isCard) {
    parts.push(cardLayoutPrompt(project, details));
  }

  if (poseText && !h3Refs.some((r) => r.key === 'pose' || r.key === 'poseBoot')) parts.push('pose details: ' + poseText);
  let positive = parts.join(', ').replace(/\s*,\s*/g, ', ').replace(/(,\s*)+/g, ', ').trim();
  if (h3Refs.length) {
    const poseIdx = h3Refs.findIndex((r) => r.key === 'pose');
    const bootIdx = h3Refs.findIndex((r) => r.key === 'poseBoot');
    const posePic = poseIdx >= 0 ? poseIdx + 1 : 0;
    const bootPic = bootIdx >= 0 ? bootIdx + 1 : 0;
    const desc = h3Refs
      .map((r, i) => {
        if (r.key === 'poseBoot') {
          const tail = `${bootDesc ? `: ${bootDesc}` : ''}${poseText ? ` (pose details: ${poseText})` : ''}`;
          if (isTurnaround || isCard) {
            return `<Picture ${i + 1}> is the character (same identity, hairstyle and outfit) in the EXACT body pose required for all three full-body views${tail}; copy that exact body pose, torso lean and limb positions into the output views; do not change it to a neutral standing pose`;
          }
          return `<Picture ${i + 1}> is the character (same identity, hairstyle and outfit) in the EXACT body pose required for the output image${tail}; copy that exact body pose, torso lean and limb positions into the output image; do not change it to a neutral standing pose`;
        }
        if (r.key === 'pose') {
          // 三视图 / 角色卡自带多机位，不能要求参考图机位一致，只约束姿势本身
          const cam = !isTurnaround && !isCard ? ' and camera angle' : '';
          const what =
            r.source === 'poseLib'
              ? 'a 3D pose mannequin used ONLY as the body pose reference (ignore its mannequin material, style and background)'
              : 'the pose reference picture';
          return `<Picture ${i + 1}> is ${what}: copy its exact body pose, action, torso lean and limb positions${cam}${poseText ? ` (pose details: ${poseText})` : ''}; do not copy its identity or clothing`;
        }
        return `<Picture ${i + 1}> is the ${H3_REF_LABELS[r.key] || r.zh + ' reference'}`;
      })
      .join('; ');
    // 选了动作（尤其是动作库的 3D 人偶）时，必须压过「三视图 = 自然站立」的默认倾向
    let poseRule = '';
    if (bootPic) {
      const dText = bootDesc ? ` (${bootDesc})` : '';
      poseRule = isTurnaround
        ? ` All three views must reproduce the EXACT body pose of the character in <Picture ${bootPic}>${dText} (same action, torso lean and arm/leg positions in the front, side and back view); do not replace it with a neutral standing pose.`
        : isCard
          ? ` In the three full-body views on the left of the card, the character must reproduce the EXACT body pose of the character in <Picture ${bootPic}>${dText} (same action, torso lean and limb positions); do not replace it with a neutral standing pose.`
          : ` The character must reproduce the EXACT body pose of the character in <Picture ${bootPic}>${dText} (same action, torso lean and limb positions); do not replace it with a neutral standing pose.`;
    } else if (posePic) {
      poseRule = isTurnaround
        ? ` All three views must use the EXACT SAME body pose shown in <Picture ${posePic}> as the character (same action, torso lean and arm/leg positions in the front, side and back view); do not replace it with a neutral standing pose.`
        : isCard
          ? ` In every full-body view the character must use the EXACT SAME body pose shown in <Picture ${posePic}> (same action, torso lean and limb positions); do not replace it with a neutral standing pose.`
          : ` The character must hold the exact body pose and action shown in <Picture ${posePic}> (same torso lean and limb positions), not a neutral standing pose.`;
    }
    if (isTurnaround) {
      positive =
        `Generate a new character turnaround reference sheet guided by the attached reference pictures: ${desc}. ` +
        `The output is ONE landscape image containing exactly three full-body views of the same character side by side from left to right: front view (left), side profile view (middle), back view (right).` +
        poseRule +
        ` Keep the character's identity, hairstyle, clothing and accessories consistent across all three views and with the reference pictures. Follow this description: ` +
        positive;
    } else if (isCard) {
      positive =
        `Generate a new multi-panel character reference card guided by the attached reference pictures: ${desc}. ` +
        `The output is ONE landscape 3:2 image following the exact character-card layout and panel content described below.` +
        poseRule +
        ` Keep the character's identity, hairstyle, clothing and accessories consistent with the reference pictures and across the full-body views and detail panels. Follow this description: ` +
        positive;
    } else {
      positive =
        `Generate a new full-body character reference image guided by the attached reference pictures: ${desc}.` +
        poseRule +
        ` Keep the character's identity, hairstyle, clothing and accessories consistent with the reference pictures and follow this description: ` +
        positive;
    }
    if (bootPic && isTurnaround) {
      // 用已经摆好动作的人物图生成三视图时，改用更短、动作约束更集中的提示词（模型对长提示词里的动作约束遵循较差）
      const look = lookBits
        .filter((s) => s && !/^no\s/i.test(s.trim()))
        .slice(0, 4)
        .join(', ');
      positive =
        `Create a character turnaround reference sheet of the exact character in <Picture ${bootPic}>: three full-body views side by side from left to right on a plain light gray studio background, front view on the left, side profile view in the middle, back view on the right. ` +
        `All three views must show the same character in the EXACT same body pose as <Picture ${bootPic}>${bootDesc ? ': ' + bootDesc : ''}. ` +
        `Keep the same face, hairstyle, body proportions and outfit as <Picture ${bootPic}>${look ? ' (' + look + ')' : ''}. ` +
        (type === 'cg'
          ? 'Anime style, clean cel shading, clean lineart, vibrant colors, detailed eyes, '
          : 'Photorealistic, natural skin texture, soft even studio lighting, ') +
        'entire figures visible from head to toe, no text, no labels, no watermark. ' +
        `Do not make the character stand straight; keep the dynamic pose in every view — the front, side and back views must all repeat the same body pose as <Picture ${bootPic}>.`;
    }
    if (bootPic && !isTurnaround && !isCard) {
      // 单张全身图两阶段：第 2 步以动作参考图为唯一参考重绘，用短提示词把姿势约束压到最强
      const look = lookBits
        .filter((s) => s && !/^no\s/i.test(s.trim()))
        .slice(0, 4)
        .join(', ');
      positive =
        `Create a full-body character reference image of the exact character in <Picture ${bootPic}>: copy the character's exact body pose, action, torso lean and limb positions from <Picture ${bootPic}>${bootDesc ? ': ' + bootDesc : ''}${poseText ? ` (pose details: ${poseText})` : ''}. ` +
        `Keep the same face, hairstyle, body proportions and outfit as <Picture ${bootPic}>${look ? ' (' + look + ')' : ''}. ` +
        (type === 'cg'
          ? 'Anime style, clean cel shading, clean lineart, vibrant colors, detailed eyes, '
          : 'Photorealistic, natural skin texture, soft even studio lighting, ') +
        'entire figure visible from head to toe, plain light gray background, no text, no labels, no watermark. ' +
        `Do not change the pose to a neutral standing pose; keep the exact dynamic pose of <Picture ${bootPic}>.`;
    }
  }
  let negative = '';
  // MiniMax H3 Image 以 CFG=1 采样，没有负面提示词，避免的内容已写进正向提示词
  if (!isH3) {
    const textNeg = isCard ? 'watermark, signature, username, blurry text' : 'text, watermark, signature, username';
    negative = `lowres, bad anatomy, bad hands, extra fingers, missing fingers, extra limbs, deformed, disfigured, mutated hands, poorly drawn face, ${textNeg}, worst quality, low quality, jpeg artifacts, blurry, cropped, out of frame, nsfw`;
    const extraNeg = (settings.prompt && settings.prompt.extraNegative) || '';
    if (extraNeg.trim()) negative += ', ' + extraNeg.trim();
  }

  return { positive, negative, details, usedParams, refs, keys, h3Refs };
}

/* =============================== 工作流构建 =============================== */
function buildWorkflow({ prompt, settings, project, uploads, seed }) {
  const m = settings.model;
  const s = settings.sampler;
  const wf = {};
  let nextId = 10;
  const add = (cls, inputs) => {
    const id = String(nextId++);
    wf[id] = { class_type: cls, inputs };
    return id;
  };

  wf['1'] = { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: m.checkpoint } };
  wf['2'] = { class_type: 'CLIPTextEncode', inputs: { text: prompt.positive, clip: ['1', 1] } };
  wf['3'] = { class_type: 'CLIPTextEncode', inputs: { text: prompt.negative, clip: ['1', 1] } };
  const sdDims = effectiveSamplerDims(project, s);
  wf['4'] = { class_type: 'EmptyLatentImage', inputs: { width: sdDims.w, height: sdDims.h, batch_size: 1 } };

  let pos = ['2', 0];
  let neg = ['3', 0];

  // 外观参考控制（Canny 边缘）
  if (m.refControl && uploads.ref) {
    const cnet = add('ControlNetLoader', { control_net_name: m.refControlNet });
    const img = add('LoadImage', { image: uploads.ref });
    const edges = add('Canny', { image: [img, 0], low_threshold: 0.4, high_threshold: 0.8 });
    const apply = add('ControlNetApplyAdvanced', {
      positive: pos,
      negative: neg,
      control_net: [cnet, 0],
      image: [edges, 0],
      strength: Number(m.refStrength),
      start_percent: 0,
      end_percent: 1.0,
      vae: ['1', 2]
    });
    pos = [apply, 0];
    neg = [apply, 1];
  }

  // 姿势控制（OpenPose）
  if (m.poseControl && uploads.pose) {
    const cnet = add('ControlNetLoader', { control_net_name: m.poseControlNet });
    const img = add('LoadImage', { image: uploads.pose });
    let imgOut = [img, 0];
    if (m.posePreprocess) {
      const pp = add('OpenposePreprocessor', {
        image: imgOut,
        detect_hand: 'enable',
        detect_body: 'enable',
        detect_face: 'enable',
        resolution: 512
      });
      imgOut = [pp, 0];
    }
    const apply = add('ControlNetApplyAdvanced', {
      positive: pos,
      negative: neg,
      control_net: [cnet, 0],
      image: imgOut,
      strength: Number(m.poseStrength),
      start_percent: 0,
      end_percent: 1.0,
      vae: ['1', 2]
    });
    pos = [apply, 0];
    neg = [apply, 1];
  }

  wf['5'] = {
    class_type: 'KSampler',
    inputs: {
      model: ['1', 0],
      seed: seed,
      steps: Number(s.steps),
      cfg: Number(s.cfg),
      sampler_name: s.samplerName,
      scheduler: s.scheduler,
      positive: pos,
      negative: neg,
      latent_image: ['4', 0],
      denoise: 1
    }
  };
  wf['6'] = { class_type: 'VAEDecode', inputs: { samples: ['5', 0], vae: ['1', 2] } };
  wf['7'] = { class_type: 'SaveImage', inputs: { images: ['6', 0], filename_prefix: 'CharacterCenter/' + project.工程ID } };

  // 按 id 排序，便于阅读
  const ordered = {};
  for (const k of Object.keys(wf).sort((a, b) => Number(a) - Number(b))) ordered[k] = wf[k];
  return ordered;
}
/* =============================== 生成编排 =============================== */
function assertRequiredParams(project) {
  const missing = CATS.order.filter((k) => {
    const c = CATS.categories[k];
    if (!c.required) return false;
    const v = project[k];
    if (c.kind === 'image') return !(v && v.类型 && v.类型 !== '无' && v.项);
    if (c.kind === 'mode') return !(v && typeof v === 'object' ? v.项 : v);
    return !String(v == null ? '' : v).trim();
  });
  if (missing.length) {
    throw new Error(`请先选择「${CATS.categories[missing[0]].zh}」后再生成`);
  }
}

/** MiniMax H3 Image（本地）工作流：DiT + Qwen3-VL 文本编码器 + H3 Image VAE，6 步 CFG=1 */
function buildH3Workflow({ prompt, settings, project, seed, uploads = [], megapixels }) {
  const h = h3Settings(settings);
  const mp = projectMegapixels(project, megapixels || h.megapixels);
  const condInputs = {
    clip: ['2', 0],
    vae: ['3', 0],
    prompt: prompt.positive,
    width: ['4', 0],
    height: ['4', 1]
  };
  const wf = {
    '1': { class_type: 'UNETLoader', inputs: { unet_name: h.unet, weight_dtype: 'default' } },
    '2': { class_type: 'CLIPLoader', inputs: { clip_name: h.clip, type: 'minimax', device: 'default' } },
    '3': { class_type: 'VAELoader', inputs: { vae_name: h.vae } },
    '4': { class_type: 'ResolutionSelector', inputs: { aspect_ratio: effectiveAspectRatio(project, h), megapixels: mp, multiple: 32 } }
  };
  // 参考图节点（LoadImage）按顺序挂到 Conditioning 的动态图像输入 images.image_n
  uploads.forEach((up, i) => {
    const id = String(10 + i);
    wf[id] = { class_type: 'LoadImage', inputs: { image: up.image } };
    condInputs[`images.image_${i + 1}`] = [id, 0];
  });
  wf['5'] = { class_type: 'MiniMaxH3ImageConditioning', inputs: condInputs };
  wf['6'] = { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['5', 0] } };
  wf['7'] = {
    class_type: 'KSampler',
    inputs: {
      model: ['1', 0],
      seed: seed,
      steps: h.steps,
      cfg: 1,
      sampler_name: h.samplerName,
      scheduler: h.scheduler,
      positive: ['5', 0],
      negative: ['6', 0],
      latent_image: ['5', 1],
      denoise: 1
    }
  };
  wf['8'] = { class_type: 'VAEDecode', inputs: { samples: ['7', 0], vae: ['3', 0] } };
  wf['9'] = { class_type: 'SaveImage', inputs: { images: ['8', 0], filename_prefix: 'CharacterCenter/' + project.工程ID } };
  return wf;
}

function formatElapsed(ms) {
  const sec = Math.max(0, ms / 1000);
  if (sec < 60) return `${sec.toFixed(1)} 秒`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec - m * 60);
  return s >= 60 ? `${m + 1} 分 0 秒` : `${m} 分 ${s} 秒`;
}

/* =============================== 动作姿势文字描述（视觉模型） =============================== */
const POSE_DESC_PROMPT = `You are given a photo of a person. In ONE concise English sentence (at most 28 words), describe ONLY the body mechanics of the pose: torso lean, both arm positions, both legs (which leg is raised or bent and which foot supports the body), and the overall action such as running, stepping, jumping, sitting, kneeling or standing. Do not mention which way the body faces the camera, whether it is seen from the front, side or back, clothing, colors, background, hairstyle or identity. Output only the sentence.`;

/**
 * 用本地视觉模型（TextGenerate + qwen3.5 9B）读一张人物图并给出姿势的英文描述
 * 失败或服务器不满足条件时返回空字符串（不影响主流程）
 */
async function describePoseImage(cfg, models, settings, imageName) {
  try {
    const ai = (settings && settings.ai) || {};
    const model = ai.vlmModel || 'qwen3.5_9b_w4a8_gptq.safetensors';
    const type = ai.vlmClipType || 'qwen_image';
    if (!models || !Array.isArray(models.classes)) return '';
    if (!models.classes.includes('TextGenerate') || !models.classes.includes('SaveText')) return '';
    if (!(models.clips || []).includes(model)) return '';
    const wf = {
      '1': { class_type: 'CLIPLoader', inputs: { clip_name: model, type, device: 'default' } },
      '2': { class_type: 'LoadImage', inputs: { image: imageName } },
      '3': {
        class_type: 'TextGenerate',
        inputs: {
          clip: ['1', 0],
          prompt: POSE_DESC_PROMPT,
          max_length: 160,
          sampling_mode: 'off',
          thinking: false,
          use_default_template: true,
          system_prompt: '',
          image: ['2', 0]
        }
      },
      '4': { class_type: 'SaveText', inputs: { text: ['3', 0], filename_prefix: 'CharacterCenter/cc_pose_desc', format: 'txt' } }
    };
    const sub = await submitPrompt(cfg, wf, crypto.randomUUID());
    const pid = sub && sub.prompt_id;
    if (!pid) return '';
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1500));
      const entry = await fetchHistoryEntry(cfg, pid);
      if (!entry) continue;
      const err = extractHistoryError(entry);
      if (err) return '';
      const outputs = entry.outputs || {};
      const chunks = [];
      for (const nid of Object.keys(outputs)) {
        const o = outputs[nid] || {};
        if (Array.isArray(o.text)) {
          for (const t of o.text) if (typeof t === 'string') chunks.push(t);
        }
      }
      const text = chunks.join('').replace(/\s+/g, ' ').trim();
      if (text) return text.slice(0, 300);
      if (entry.status && entry.status.completed) return '';
    }
  } catch (e) {
    /* ignore */
  }
  return '';
}

async function generate({ project, settings, onUpdate }) {
  const genStart = Date.now();
  const notify = (phase, percent) => {
    try { onUpdate({ phase, percent }); } catch (e) { /* ignore */ }
  };

  notify('准备提示词与素材', 1);
  assertRequiredParams(project);

  const cfg = settings.comfy;
  const clientId = crypto.randomUUID();

  notify('读取服务器模型列表', 2);
  const models = await getModels(cfg);
  const scheme = resolveScheme(settings, models);
  let prompt = buildPrompt({ project, settings, engine: scheme });

  // 校验 SD1.5 方案所需节点
  if (scheme === 'sd15') {
    if (!settings.model.checkpoint) throw new Error('尚未在设置中选择 SD1.5 检查点模型');
    if (!models.checkpoints.includes(settings.model.checkpoint)) {
      throw new Error(`ComfyUI 服务器上找不到检查点模型「${settings.model.checkpoint}」，请在“软件 → 设置”中重新选择，或按“帮助 → 模型文件与新手引导”下载`);
    }
    const needPoseCheck = settings.model.poseControl && prompt.refs.pose;
    if (needPoseCheck) {
      if (!models.controlNets.includes(settings.model.poseControlNet)) {
        throw new Error(`找不到姿势控制模型「${settings.model.poseControlNet}」，请在“软件 → 设置”中重新选择 ControlNet 模型`);
      }
      if (settings.model.posePreprocess && !models.nodes.openpose) {
        throw new Error('ComfyUI 缺少 OpenposePreprocessor 节点（来自 comfyui_controlnet_aux 插件），无法从姿势参考图提取骨架。可在设置中关闭「姿势控制」，或把生成方案改成 MiniMax H3 Image');
      }
    }
    const needRefCheck = settings.model.refControl && prompt.refs.appearance;
    if (needRefCheck) {
      if (!models.controlNets.includes(settings.model.refControlNet)) {
        throw new Error(`找不到外观参考控制模型「${settings.model.refControlNet}」，请在“软件 → 设置”中重新选择 ControlNet 模型`);
      }
      if (!models.nodes.canny) throw new Error('ComfyUI 缺少 Canny 节点，无法进行外观参考控制');
    }
  }

  const seed = Number(settings.sampler.seed) >= 0 ? Math.floor(Number(settings.sampler.seed)) : Math.floor(Math.random() * 2147483647);
  let workflow;
  let usedRefs = [];
  let bootstrapNote = '';
  let stage2Tag = '';

  if (scheme === 'h3') {
    let poseBootstrapPath = '';
    const hasPoseRef = !!(prompt.refs && prompt.refs.pose && prompt.refs.pose.abs && fs.existsSync(prompt.refs.pose.abs));
    const isMultiView = project.输出选择 === '三视图';
    const isSingleView = project.输出选择 === '全身正视图';
    const poseSource = prompt.refs && prompt.refs.pose ? prompt.refs.pose.source : '';
    // 三视图：任何动作参考都走两阶段（单张动作图 → 多视图）
    // 单张全身图：仅动作库动作走两阶段（先出单张动作图，再以它为唯一参考重绘）
    const wantsTwoStage = hasPoseRef && (isMultiView || (isSingleView && poseSource === 'poseLib'));
    if (wantsTwoStage) {
      // 第 1 步：先用动作参考图生成一张单张全身图（单图对动作遵循最好）
      notify('第 1/2 步：生成动作参考图', 3);
      const singleProject = Object.assign({}, project, { 输出选择: '全身正视图' });
      const singlePrompt = buildPrompt({ project: singleProject, settings, engine: 'h3' });
      const sRefs = singlePrompt.h3Refs || [];
      const sUploads = [];
      for (let i = 0; i < sRefs.length; i++) {
        const r = sRefs[i];
        notify(`上传动作参考素材 ${i + 1}/${sRefs.length}（${r.zh}）`, 4 + (i * 1.5) / Math.max(1, sRefs.length));
        const name = `cc_${project.工程ID}_boot_${r.key}_${Date.now().toString(36)}${path.extname(r.abs).toLowerCase()}`;
        const up = await uploadImage(cfg, r.abs, name);
        sUploads.push({ image: up, key: r.key });
        usedRefs.push({ 角色: `${r.zh}参考`, 分类: r.category, 名称: r.name, 文件: up });
      }
      const sWorkflow = buildH3Workflow({ prompt: singlePrompt, settings, project: singleProject, seed, uploads: sUploads });
      notify('提交动作参考图任务（1/2）', 8);
      const sub1 = await submitPrompt(cfg, sWorkflow, clientId);
      const w1 = await waitForPrompt(cfg, sub1.prompt_id, clientId, ({ phase, percent }) => {
        onUpdate({ phase: `${phase}（动作参考图 1/2）`, percent: Math.round(8 + (percent * 34) / 100) });
      });
      notify('下载动作参考图', 43);
      const bootBuf = await downloadImage(cfg, w1.image);
      if (!(bootBuf[0] === 0x89 && bootBuf[1] === 0x50) && !(bootBuf[0] === 0xff && bootBuf[1] === 0xd8)) {
        throw new Error('动作参考图生成失败：ComfyUI 返回的不是有效图片');
      }
      poseBootstrapPath = path.join(data.projectDir(project.工程ID), '_pose_bootstrap.png');
      fs.writeFileSync(poseBootstrapPath, bootBuf);
      const poseName = (prompt.refs && prompt.refs.pose && prompt.refs.pose.name) || '动作';
      // 让视觉模型读出这张图的动作内容，作为文字锚点写进第 2 步提示词，显著提高多视图对动作的遵循率
      notify('分析动作姿势…', 44);
      let poseDesc = '';
      try {
        const vlmName = `cc_${project.工程ID}_posedesc_${Date.now().toString(36)}${path.extname(poseBootstrapPath).toLowerCase()}`;
        const upName = await uploadImage(cfg, poseBootstrapPath, vlmName);
        poseDesc = await describePoseImage(cfg, models, settings, upName);
      } catch (e) {
        poseDesc = '';
      }
      // 第 2 步：把这张已经摆好动作的人物图作为人物/姿势参考，生成三视图或角色卡
      prompt = buildPrompt({
        project,
        settings,
        engine: 'h3',
        poseBootstrap: { abs: poseBootstrapPath, name: `${poseName}（动作参考图）`, desc: poseDesc }
      });
      bootstrapNote = isMultiView
        ? '先生成动作参考图（单张全身图），再按该动作生成多视图'
        : '先生成动作参考图（单张全身图），再以它为唯一参考重绘全身图';
      stage2Tag = isMultiView ? '多视图 2/2' : '重绘 2/2';
      notify(isMultiView ? '第 2/2 步：生成多视图' : '第 2/2 步：重绘全身图', 45);
    }
    const refs = prompt.h3Refs || [];
    const h3Uploads = [];
    const upBase = poseBootstrapPath ? 46 : 3;
    const upSpan = poseBootstrapPath ? 3 : 4;
    for (let i = 0; i < refs.length; i++) {
      const r = refs[i];
      notify(`上传参考图 ${i + 1}/${refs.length}（${r.zh}）`, upBase + (i * upSpan) / Math.max(1, refs.length));
      const name = `cc_${project.工程ID}_${r.key}_${Date.now().toString(36)}${path.extname(r.abs).toLowerCase()}`;
      const up = await uploadImage(cfg, r.abs, name);
      h3Uploads.push({ image: up, key: r.key });
      usedRefs.push({ 角色: `${r.zh}参考`, 分类: r.category, 名称: r.name, 文件: up });
    }
    if (poseBootstrapPath) {
      try { fs.unlinkSync(poseBootstrapPath); } catch (e) { /* ignore */ }
    }
    workflow = buildH3Workflow({ prompt, settings, project, seed, uploads: h3Uploads });
  } else {
    const needPose = settings.model.poseControl && prompt.refs.pose;
    const needRef = settings.model.refControl && prompt.refs.appearance;
    // 上传参考图
    const uploads = { pose: null, ref: null };
    if (needPose) {
      notify('上传姿势参考图', 3);
      const name = `cc_${project.工程ID}_pose_${Date.now().toString(36)}${path.extname(prompt.refs.pose.abs).toLowerCase()}`;
      uploads.pose = await uploadImage(cfg, prompt.refs.pose.abs, name);
      usedRefs.push({ 角色: '姿势参考', 分类: prompt.refs.pose.category, 名称: prompt.refs.pose.name, 文件: uploads.pose });
    }
    if (needRef) {
      notify('上传外观参考图', 5);
      const name = `cc_${project.工程ID}_ref_${Date.now().toString(36)}${path.extname(prompt.refs.appearance.abs).toLowerCase()}`;
      uploads.ref = await uploadImage(cfg, prompt.refs.appearance.abs, name);
      usedRefs.push({ 角色: '外观参考', 分类: prompt.refs.appearance.category, 名称: prompt.refs.appearance.name, 文件: uploads.ref });
    }
    workflow = buildWorkflow({ prompt, settings, project, uploads, seed });
  }

  notify(
    scheme === 'h3' ? (bootstrapNote ? `提交任务到 ComfyUI（${stage2Tag}）` : '提交任务到 ComfyUI（MiniMax H3 Image）') : '提交任务到 ComfyUI（SD1.5）',
    bootstrapNote ? 51 : 7
  );
  const submitted = await submitPrompt(cfg, workflow, clientId);
  const promptId = submitted.prompt_id;

  const { image } = await waitForPrompt(cfg, promptId, clientId, ({ phase, percent }) => {
    if (bootstrapNote) onUpdate({ phase: `${phase}（${stage2Tag}）`, percent: Math.round(52 + (percent * 46) / 100) });
    else onUpdate({ phase, percent });
  });

  notify('下载生成结果', 99);
  const buffer = await downloadImage(cfg, image);
  if (!(buffer[0] === 0x89 && buffer[1] === 0x50) && !(buffer[0] === 0xff && buffer[1] === 0xd8)) {
    throw new Error('ComfyUI 返回的结果不是有效的图片数据');
  }

  let samplerMeta;
  if (scheme === 'h3') {
    const h = h3Settings(settings);
    const mp = projectMegapixels(project, h.megapixels);
    samplerMeta = {
      生成方案: 'MiniMax H3 Image（本地）',
      种子: seed,
      步数: h.steps,
      CFG: 1,
      画幅比例: effectiveAspectRatio(project, h),
      输出尺寸: `${project.输出尺寸 || '2K'}（${mp} MP）`,
      采样器: h.samplerName,
      调度器: h.scheduler,
      UNet模型: h.unet,
      文本编码器: h.clip,
      VAE: h.vae,
      参考图: usedRefs.length ? usedRefs.map((r) => `${r.角色}：${r.名称 || r.文件}`).join('、') : '无',
      任务ID: promptId
    };
    if (bootstrapNote) samplerMeta['动作处理'] = bootstrapNote;
  } else {
    const needPose = settings.model.poseControl && prompt.refs.pose;
    const needRef = settings.model.refControl && prompt.refs.appearance;
    const dims = effectiveSamplerDims(project, settings.sampler);
    samplerMeta = {
      生成方案: 'SD1.5 + ControlNet',
      种子: seed,
      步数: settings.sampler.steps,
      CFG: settings.sampler.cfg,
      宽度: dims.w,
      高度: dims.h,
      采样器: settings.sampler.samplerName,
      调度器: settings.sampler.scheduler,
      检查点: settings.model.checkpoint,
      姿势控制: needPose ? `OpenPose (${settings.model.poseStrength})` : '未启用',
      外观参考控制: needRef ? `${settings.model.refControlNet} (${settings.model.refStrength})` : '未启用',
      任务ID: promptId
    };
  }

  const elapsedMs = Date.now() - genStart;
  const record = data.writeHistory(project.工程ID, buffer, {
    角色名: project.角色名,
    params: prompt.usedParams,
    prompts: { 正向提示词: prompt.positive, 负向提示词: prompt.negative },
    sampler: samplerMeta,
    图片: image.filename,
    refs: usedRefs,
    耗时: formatElapsed(elapsedMs),
    耗时秒: Math.round(elapsedMs / 100) / 10
  });

  return { record, prompt, workflow, seed, scheme, elapsedMs };
}

module.exports = {
  testConnection,
  getModels,
  getObjectInfo,
  buildPrompt,
  buildWorkflow,
  buildH3Workflow,
  h3Settings,
  isH3Available,
  resolveScheme,
  resolveImageParam,
  activeKeys,
  generate,
  uploadImage,
  submitPrompt,
  downloadImage
};
