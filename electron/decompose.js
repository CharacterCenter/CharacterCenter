'use strict';
/**
 * CharacterCenter - 本地 AI 拆解参考图
 * 流程（纯本地 ComfyUI，无需外部 API）：
 *   1. 上传原图到 ComfyUI
 *   2. 用本地视觉语言模型（TextGenerate + qwen3.5 9B）识别角色属性与各部件描述/边界框
 *   3. 用 MiniMax H3 Image 以原图为参考，逐部件重绘成干净的单品素材图（失败时按边界框裁切兜底）
 *   4. 素材先写入工程目录下的 ai_assets 暂存区，不自动填充进工程；用户在弹窗中逐张点击「应用到当前工程」后再插入对应上传目录并选中
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const data = require('./data');
const comfy = require('./comfy');

const SCHEMA = data.CATS;
const CATS = SCHEMA.categories;

const VLM_DEFAULTS = {
  model: 'qwen3.5_9b_w4a8_gptq.safetensors',
  clipType: 'qwen_image'
};

/** 可拆解的图片类参数（顺序即重绘顺序） */
const PART_KEYS = ['face', 'hairstyle', 'headwear', 'top', 'bottom', 'skirt', 'legsWear', 'shoes'];

const ANALYSIS_PROMPT = `You are a senior character-asset analyst for a character design tool. Analyze the provided character image and output ONLY one valid minified JSON object. No markdown, no extra text.

JSON schema:
{"apparentAge":integer perceived age in years (example: 8 for a child, 22 for a young adult, 45 for a middle-aged adult, 72 for an elderly person),"gender":"女|男","race":"不指定|白人|黑人|黄种人","skin":0-100 integer (0=very pale porcelain, 50=natural light tan, 100=very dark black),"region":"不指定|亚洲|中东|欧洲|非洲|北美|拉丁美洲|大洋洲","height":integer cm realistic estimate,"outfitType":"上下服装|连体服装|裸体","legs":"有腿部可视|无腿部可视","parts":{"headwear":{"present":bool,"desc":"","sam":"","box":[x1,y1,x2,y2]},"hairstyle":{...},"face":{...},"top":{...},"bottom":{...},"skirt":{...},"legsWear":{...},"shoes":{...}},"pose":{"desc":""}}

Rules:
- apparentAge is the perceived age of the character in the image; judge carefully from facial features and body proportions. A young adult woman is usually 18-30, not elderly.
- outfitType: 上下服装 = separate top and bottom (including a skirt or pants as the bottom); 连体服装 = one-piece dress; 裸体 = naked with no clothes.
- top and bottom only when 上下服装; skirt only when 连体服装; legsWear when stockings, socks, pantyhose or tights are visible.
- For each part, "present" is true only if visible on the character. "desc" = English comma-separated generation tags describing color, fabric, style and details, e.g. "cream ribbed knit long-sleeve turtleneck sweater". Empty when present is false.
- "sam" = concise English noun phrase naming the part, e.g. "the cream turtleneck sweater".
- "box" = tight bounding box around that single part on the main character, as [x1,y1,x2,y2] integers on a 0-1000 scale (0,0 = top-left corner of image, 1000,1000 = bottom-right). Use [0,0,0,0] when present is false.
- face is the visible face/head skin area; hairstyle is the hair only; do not include other parts.
- pose.desc = short English phrase describing the body pose, e.g. "standing straight facing forward".
- Return valid JSON only.`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function optValues(key) {
  const c = CATS[key];
  return ((c && c.options) || []).map((o) => o.value);
}

/* =============================== ComfyUI 通用 =============================== */
async function waitForEntry(cfg, promptId, timeoutMs, onTick) {
  const t0 = Date.now();
  let netFails = 0;
  while (Date.now() - t0 < timeoutMs) {
    await sleep(1500);
    let res;
    try {
      res = await fetch(`http://${cfg.host}:${cfg.port}/history/${promptId}`);
    } catch (e) {
      netFails += 1;
      if (netFails >= 5) throw new Error('无法连接到 ComfyUI 服务器，请检查服务器地址与端口');
      continue;
    }
    netFails = 0;
    if (!res.ok) continue;
    let h;
    try {
      h = await res.json();
    } catch (e) {
      continue;
    }
    const entry = h && h[promptId];
    if (!entry) {
      if (onTick) onTick(Date.now() - t0);
      continue;
    }
    const st = (entry.status && entry.status.status_str) || '';
    if (st === 'error') {
      const m = (entry.status.messages || []).find((x) => x[0] === 'execution_error');
      const d = (m && m[1]) || {};
      const msg = String(d.exception_message || d.message || '').trim().split('\n')[0];
      throw new Error((d.node_type ? d.node_type + ' 执行出错：' : 'ComfyUI 执行失败：') + (msg || '未知错误'));
    }
    if (st === 'success' || entry.outputs) return entry;
    if (onTick) onTick(Date.now() - t0);
  }
  throw new Error('等待 ComfyUI 执行超时，请检查服务器状态');
}

function joinTextOutputs(entry) {
  const outputs = (entry && entry.outputs) || {};
  const chunks = [];
  for (const nid of Object.keys(outputs)) {
    const o = outputs[nid] || {};
    if (Array.isArray(o.text)) {
      for (const t of o.text) if (typeof t === 'string') chunks.push(t);
    }
  }
  return chunks.join('').trim();
}

function findOutputImage(entry) {
  const outputs = (entry && entry.outputs) || {};
  for (const nid of Object.keys(outputs)) {
    const imgs = outputs[nid] && outputs[nid].images;
    if (Array.isArray(imgs) && imgs.length) return imgs[imgs.length - 1];
  }
  return null;
}

/* =============================== 视觉识别 =============================== */
function buildVlmWorkflow({ model, type, sourceName }) {
  return {
    '1': { class_type: 'CLIPLoader', inputs: { clip_name: model, type, device: 'default' } },
    '2': { class_type: 'LoadImage', inputs: { image: sourceName } },
    '3': {
      class_type: 'TextGenerate',
      inputs: {
        clip: ['1', 0],
        prompt: ANALYSIS_PROMPT,
        max_length: 1800,
        sampling_mode: 'off',
        thinking: false,
        use_default_template: true,
        system_prompt: '',
        image: ['2', 0]
      }
    },
    '4': { class_type: 'SaveText', inputs: { text: ['3', 0], filename_prefix: 'CharacterCenter/cc_ai_analysis', format: 'txt' } }
  };
}

async function runVlm(cfg, { model, type, sourceName }) {
  const clientId = crypto.randomUUID();
  const sub = await comfy.submitPrompt(cfg, buildVlmWorkflow({ model, type, sourceName }), clientId);
  if (!sub || !sub.prompt_id) throw new Error('提交视觉识别任务失败');
  const entry = await waitForEntry(cfg, sub.prompt_id, 4 * 60 * 1000);
  const text = joinTextOutputs(entry);
  if (!text) throw new Error('视觉模型没有返回识别结果');
  return text;
}

/* =============================== 结果解析与归一化 =============================== */
function parseJsonLoose(text) {
  let s = String(text || '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
  let start = s.indexOf('{');
  let end = s.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('视觉模型返回的内容不是 JSON');
  const slice = s.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch (e) {
    // 容忍轻微格式问题：去掉尾逗号、中文引号
    const fixed = slice.replace(/[\u201c\u201d]/g, '"').replace(/,\s*([}\]])/g, '$1');
    try {
      return JSON.parse(fixed);
    } catch (e2) {
      throw new Error('无法解析视觉模型返回的识别结果');
    }
  }
}

function pickOption(key, value, fallback) {
  const list = optValues(key);
  const raw = String(value == null ? '' : value).trim();
  if (list.includes(raw)) return raw;
  if (!raw) return fallback;
  const v = raw.toLowerCase();
  if (key === 'age') {
    const n = parseInt(raw.replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(n)) {
      if (n <= 12) return '1-12岁';
      if (n <= 17) return '13-17岁';
      if (n <= 35) return '18-35岁';
      if (n <= 59) return '36-59岁';
      return '60-100岁';
    }
  }
  if (key === 'gender') {
    if (/男|male|man|boy/.test(v)) return '男';
    if (/女|female|woman|girl/.test(v)) return '女';
  }
  if (key === 'race') {
    if (/黄|asian|east|mongol/.test(v)) return '黄种人';
    if (/白|caucas|white/.test(v)) return '白人';
    if (/黑|black|african/.test(v)) return '黑人';
    return '不指定';
  }
  if (key === 'region') {
    if (/中东|middle|arab/.test(v)) return '中东';
    if (/欧洲|euro/.test(v)) return '欧洲';
    if (/非洲|africa/.test(v)) return '非洲';
    if (/北美|north america/.test(v)) return '北美';
    if (/拉丁|拉美|latin|south america/.test(v)) return '拉丁美洲';
    if (/大洋|oceania|australia/.test(v)) return '大洋洲';
    if (/亚洲|asia/.test(v)) return '亚洲';
    return '不指定';
  }
  if (key === 'outfitType') {
    if (/裸|nude|naked/.test(v)) return '裸体';
    if (/连体|裙|dress|one.?piece/.test(v)) return '连体服装';
    return '上下服装';
  }
  if (key === 'legs') {
    if (/无|covered|hidden|long|pants/.test(v)) return '无腿部可视';
    return '有腿部可视';
  }
  return fallback;
}

function emptyPart() {
  return { present: false, desc: '', sam: '', box: null };
}

function cleanPart(raw) {
  const p = emptyPart();
  if (!raw || typeof raw !== 'object') return p;
  const desc = typeof raw.desc === 'string' ? raw.desc.trim() : '';
  const present = raw.present === true || (raw.present === undefined && !!desc);
  p.present = present;
  p.desc = desc;
  p.sam = typeof raw.sam === 'string' ? raw.sam.trim() : '';
  if (Array.isArray(raw.box) && raw.box.length >= 4) {
    const box = raw.box.slice(0, 4).map((n) => {
      const v = Number(n);
      return Number.isFinite(v) ? clamp(Math.round(v), 0, 1000) : 0;
    });
    if (box[2] - box[0] >= 20 && box[3] - box[1] >= 20) p.box = box;
  }
  if (!present) {
    p.desc = '';
    p.sam = '';
    p.box = null;
  }
  return p;
}

function normalizeAnalysis(text, project) {
  const raw = parseJsonLoose(text);
  const partsRaw = (raw && raw.parts && typeof raw.parts === 'object') ? raw.parts : {};
  const parts = {};
  for (const key of PART_KEYS) parts[key] = cleanPart(partsRaw[key]);
  // 兼容部分模型把裙子部件放在 bottom / 把连衣裙放在 skirt 的情况
  const outfitType = pickOption('outfitType', raw.outfitType, (project.outfitType && project.outfitType.项) || '上下服装');
  if (outfitType === '上下服装') {
    if (!parts.bottom.present && parts.skirt.present) {
      parts.bottom = Object.assign({}, parts.skirt);
    }
    parts.skirt = emptyPart();
  } else if (outfitType === '连体服装') {
    if (!parts.skirt.present && parts.bottom.present) {
      parts.skirt = Object.assign({}, parts.bottom);
    }
    parts.top = emptyPart();
    parts.bottom = emptyPart();
  } else {
    parts.top = emptyPart();
    parts.bottom = emptyPart();
    parts.skirt = emptyPart();
  }

  // 年龄段：优先用视觉模型估计的视觉年龄（数字）换算成软件内的年龄段
  let age;
  const hasApparent = raw.apparentAge !== undefined && raw.apparentAge !== null && raw.apparentAge !== '';
  const ageNum = parseInt(String(hasApparent ? raw.apparentAge : raw.age).replace(/[^\d]/g, ''), 10);
  if (hasApparent && Number.isFinite(ageNum)) {
    age = ageNum <= 12 ? '1-12岁' : ageNum <= 17 ? '13-17岁' : ageNum <= 35 ? '18-35岁' : ageNum <= 59 ? '36-59岁' : '60-100岁';
  } else {
    age = pickOption('age', raw.age, '18-35岁');
  }
  const gender = pickOption('gender', raw.gender, '女');
  const race = pickOption('race', raw.race, '不指定');
  const region = pickOption('region', raw.region, '不指定');
  let skin = Number(raw.skin);
  skin = Number.isFinite(skin) ? clamp(Math.round(skin), 0, 100) : 50;
  let height = Number(raw.height);
  height = Number.isFinite(height) && height > 0 ? clamp(Math.round(height), 30, 220) : 170;
  let legs = pickOption('legs', raw.legs, '有腿部可视');
  if (outfitType === '裸体') legs = '有腿部可视'; // 裸体时腿部参数隐藏，供腿部穿着可见性判断使用
  if (legs !== '有腿部可视' && outfitType !== '裸体') {
    parts.legsWear = emptyPart();
  }
  const ageOpt = ((CATS.age && CATS.age.options) || []).find((o) => o.value === age);
  const minor = !!(ageOpt && ageOpt.minor);
  let finalOutfit = outfitType;
  if (minor && finalOutfit === '裸体') {
    finalOutfit = '上下服装';
    parts.top = emptyPart();
    parts.bottom = emptyPart();
    parts.skirt = emptyPart();
  }

  const poseDesc = raw && raw.pose && typeof raw.pose.desc === 'string' ? raw.pose.desc.trim() : '';
  return {
    age,
    gender,
    race,
    skin,
    region,
    height,
    outfitType: finalOutfit,
    legs,
    parts,
    poseDesc
  };
}

/* =============================== 单品重绘 =============================== */
function buildRedrawWorkflow({ h, sourceName, prompt, megapixels }) {
  const seed = Math.floor(Math.random() * 2147483647);
  return {
    '1': { class_type: 'UNETLoader', inputs: { unet_name: h.unet, weight_dtype: 'default' } },
    '2': { class_type: 'CLIPLoader', inputs: { clip_name: h.clip, type: 'minimax', device: 'default' } },
    '3': { class_type: 'VAELoader', inputs: { vae_name: h.vae } },
    '4': { class_type: 'ResolutionSelector', inputs: { aspect_ratio: '1:1 (Square)', megapixels: Number(megapixels) || 1, multiple: 32 } },
    '5': { class_type: 'LoadImage', inputs: { image: sourceName } },
    '6': {
      class_type: 'MiniMaxH3ImageConditioning',
      inputs: { clip: ['2', 0], vae: ['3', 0], prompt, width: ['4', 0], height: ['4', 1], 'images.image_1': ['5', 0] }
    },
    '7': { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['6', 0] } },
    '8': {
      class_type: 'KSampler',
      inputs: {
        model: ['1', 0],
        seed,
        steps: h.steps,
        cfg: 1,
        sampler_name: h.samplerName,
        scheduler: h.scheduler,
        positive: ['6', 0],
        negative: ['7', 0],
        latent_image: ['6', 1],
        denoise: 1
      }
    },
    '9': { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['3', 0] } },
    '10': { class_type: 'SaveImage', inputs: { images: ['9', 0], filename_prefix: 'CharacterCenter/cc_ai_asset' } }
  };
}

/** 按部件类型生成重绘提示词；desc 来自视觉模型，为英文外观描述 */
function buildRedrawPrompt(key, desc, kind) {
  const d = String(desc || '').trim().replace(/[.。]+$/, '');
  const isCg = kind === 'cg';
  const style = isCg
    ? 'clean anime illustration, cel shading, crisp lineart, vibrant colors, flat clean light gray background, high detail, no text, no watermark, no label'
    : 'photorealistic studio photograph, natural materials and textures, soft even studio lighting, plain light gray background, sharp focus, high detail, no text, no watermark, no label';
  const noPerson = 'no person, no body, no face, no hands, no mannequin head';
  if (key === 'top') {
    return `Clean isolated product photo of the ${d} only, the exact top garment from the reference image, ${noPerson}, displayed as a ghost mannequin product shot, centered in frame, ${style}.`;
  }
  if (key === 'bottom') {
    return `Clean isolated product photo of the ${d} only, the exact bottom garment from the reference image, ${noPerson}, displayed as a ghost mannequin product shot, centered in frame, ${style}.`;
  }
  if (key === 'skirt') {
    return `Clean isolated product photo of the ${d} only, the exact dress from the reference image, ${noPerson}, displayed as a ghost mannequin product shot, centered in frame, ${style}.`;
  }
  if (key === 'headwear') {
    return `Clean isolated product photo of the ${d} only, the exact accessory from the reference image, ${noPerson}, single item centered in frame, ${style}.`;
  }
  if (key === 'shoes') {
    return `Clean isolated product photo of a pair of ${d} only, the exact shoes from the reference image, no person, no feet, no legs, three-quarter front view, centered in frame, ${style}.`;
  }
  if (key === 'legsWear') {
    return `Clean isolated product photo of ${d} only, the exact legwear from the reference image, displayed on a pair of white shop mannequin legs, no upper body, no person, centered in frame, ${style}.`;
  }
  if (key === 'face') {
    return `Close-up headshot portrait of the same character from the reference image, focus on the face: ${d}, neutral expression looking straight at the camera, head and shoulders framing, ${isCg ? 'anime illustration, cel shading, clean lineart, ' : 'natural skin texture, '}${style}.`;
  }
  if (key === 'hairstyle') {
    return `Close-up headshot portrait of the same character from the reference image, focus on the hairstyle: ${d}, hair fully visible framing the face, slight three-quarter view, ${isCg ? 'anime illustration, cel shading, clean lineart, ' : 'natural hair texture, '}${style}.`;
  }
  return `Clean isolated reference image of ${d}, ${style}`;
}

async function redrawPart(cfg, { h, sourceName, key, desc, kind, megapixels, onTick }) {
  const prompt = buildRedrawPrompt(key, desc, kind);
  const clientId = crypto.randomUUID();
  const sub = await comfy.submitPrompt(cfg, buildRedrawWorkflow({ h, sourceName, prompt, megapixels }), clientId);
  if (!sub || !sub.prompt_id) throw new Error('提交重绘任务失败');
  const entry = await waitForEntry(cfg, sub.prompt_id, 6 * 60 * 1000, onTick);
  const img = findOutputImage(entry);
  if (!img) throw new Error('重绘任务没有返回图片');
  const buf = await comfy.downloadImage(cfg, img);
  if (!(buf[0] === 0x89 && buf[1] === 0x50) && !(buf[0] === 0xff && buf[1] === 0xd8)) {
    throw new Error('重绘结果不是有效的图片');
  }
  return buf;
}

/** 重绘失败兜底：按视觉模型给出的边界框从原图裁切（依赖 Electron nativeImage，node 环境下自动跳过） */
function cropFallback(imageAbs, box, dest) {
  if (!box) return false;
  let nativeImage;
  try {
    nativeImage = require('electron').nativeImage;
  } catch (e) {
    return false;
  }
  try {
    if (!nativeImage || !nativeImage.createFromPath) return false;
    const img = nativeImage.createFromPath(imageAbs);
    if (!img || img.isEmpty()) return false;
    const { width, height } = img.getSize();
    if (!width || !height) return false;
    const [x1, y1, x2, y2] = box;
    const padX = (x2 - x1) * 0.06;
    const padY = (y2 - y1) * 0.08;
    const nx1 = clamp(x1 - padX, 0, 1000);
    const ny1 = clamp(y1 - padY, 0, 1000);
    const nx2 = clamp(x2 + padX, 0, 1000);
    const ny2 = clamp(y2 + padY, 0, 1000);
    let rx = Math.round((nx1 / 1000) * width);
    let ry = Math.round((ny1 / 1000) * height);
    let rw = Math.round(((nx2 - nx1) / 1000) * width);
    let rh = Math.round(((ny2 - ny1) / 1000) * height);
    rx = clamp(rx, 0, width - 1);
    ry = clamp(ry, 0, height - 1);
    rw = clamp(rw, Math.min(16, width - rx), width - rx);
    rh = clamp(rh, Math.min(16, height - ry), height - ry);
    if (rw < 8 || rh < 8) return false;
    const cropped = img.crop({ x: rx, y: ry, width: rw, height: rh }).toPNG();
    fs.writeFileSync(dest, cropped);
    return true;
  } catch (e) {
    return false;
  }
}

/* =============================== 主流程 =============================== */
async function decompose({ project, imageAbs, sourceLabel, settings, onEvent }) {
  const t0 = Date.now();
  const emit = (ev) => {
    try {
      if (onEvent) onEvent(ev);
    } catch (e) { /* ignore */ }
  };
  const projectId = String(project.工程ID);
  const cfg = settings.comfy || {};
  if (!cfg.host || !cfg.port) throw new Error('尚未配置 ComfyUI 服务器地址');
  const aiCfg = (settings.ai && typeof settings.ai === 'object') ? settings.ai : {};
  const vlmModel = aiCfg.vlmModel || VLM_DEFAULTS.model;
  const vlmType = aiCfg.vlmClipType || VLM_DEFAULTS.clipType;
  const megapixels = Number(aiCfg.assetMegapixels) || 1;

  // 先检查服务器能力，给出明确的中文提示
  emit({ type: 'progress', phase: '检查 ComfyUI 服务器', percent: 1 });
  let models;
  try {
    models = await comfy.getModels(cfg);
  } catch (e) {
    throw new Error('无法连接到 ComfyUI 服务器（' + cfg.host + ':' + cfg.port + '），请确认服务已启动');
  }
  if (!models.classes || !models.classes.includes('TextGenerate') || !models.classes.includes('SaveText')) {
    throw new Error('当前 ComfyUI 服务器不支持本地视觉识别（缺少 TextGenerate / SaveText 节点），请升级 ComfyUI 或更换服务器');
  }
  if (!(models.clips || []).includes(vlmModel)) {
    throw new Error('ComfyUI 服务器上找不到视觉模型「' + vlmModel + '」，请确认 text_encoders 目录下存在该模型');
  }
  const h = comfy.h3Settings(settings);
  const h3Ready = comfy.isH3Available(models, settings);

  emit({ type: 'progress', phase: '上传参考图到 ComfyUI', percent: 4 });
  const sourceName = await comfy.uploadImage(cfg, imageAbs, `cc_ai_src_${projectId}_${Date.now().toString(36)}.png`);

  emit({ type: 'progress', phase: '视觉模型正在识别角色与部件…', percent: 8 });
  const rawText = await runVlm(cfg, { model: vlmModel, type: vlmType, sourceName });

  emit({ type: 'progress', phase: '解析识别结果', percent: 20 });
  const analysis = normalizeAnalysis(rawText, project);
  emit({ type: 'analysis', analysis });
  emit({ type: 'progress', phase: '识别完成，准备生成素材', percent: 24 });

  const kind = project.角色类型 === 'cg' ? 'cg' : 'person';
  const partsToDraw = PART_KEYS.filter((k) => analysis.parts[k] && analysis.parts[k].present);
  const projectAbsDir = data.projectDir(projectId);
  // 素材暂存目录：生成结果先放这里，不写入各上传目录，也不改动工程的部件参数
  const assetsDir = path.join(projectAbsDir, 'ai_assets');
  try { fs.rmSync(assetsDir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  data.ensureDir(assetsDir);
  const stamp = Date.now().toString(36);
  const assets = [];
  const warnings = [];
  const totalParts = partsToDraw.length;
  const basePct = 24;
  const spanPct = 72;

  for (let i = 0; i < totalParts; i++) {
    const key = partsToDraw[i];
    const part = analysis.parts[key];
    const c = CATS[key];
    const zh = (c && c.zh) || key;
    const desc = part.desc || '';
    const startPct = basePct + (spanPct * i) / totalParts;
    const endPct = basePct + (spanPct * (i + 1)) / totalParts;
    emit({ type: 'progress', phase: `重绘「${zh}」素材（${i + 1}/${totalParts}）`, percent: Math.round(startPct), part: key, index: i + 1, total: totalParts });

    const fileName = `ai_${key}_${stamp}${i}.png`;
    const dest = path.join(assetsDir, fileName);
    const rel = `ai_assets/${fileName}`;
    let usedFallback = false;
    let ok = false;

    if (!h3Ready) {
      warnings.push(`服务器缺少 MiniMax H3 Image 模型，跳过「${zh}」重绘`);
    } else {
      let lastTickPct = startPct;
      try {
        const buf = await redrawPart(cfg, {
          h,
          sourceName,
          key,
          desc: desc || `the ${zh} from the reference image`,
          kind,
          megapixels,
          onTick: (waited) => {
            // 依据单张约 24 秒的耗时平滑推进进度
            const f = Math.min(0.9, waited / 24000);
            const pct = startPct + (endPct - startPct) * f;
            if (pct - lastTickPct >= 1) {
              lastTickPct = pct;
              emit({ type: 'progress', phase: `重绘「${zh}」素材（${i + 1}/${totalParts}）`, percent: Math.round(pct), part: key, index: i + 1, total: totalParts });
            }
          }
        });
        fs.writeFileSync(dest, buf);
        ok = true;
      } catch (e) {
        warnings.push(`「${zh}」重绘失败：${(e && e.message) || e}`);
      }
    }

    if (!ok) {
      usedFallback = cropFallback(imageAbs, part.box, dest);
      if (usedFallback) warnings.push(`「${zh}」已改为按原图区域裁切`);
    }

    if (ok || usedFallback) {
      const asset = {
        key,
        zh,
        file: rel,
        rel: `projects/${projectId}/${rel}`,
        desc,
        fallback: usedFallback
      };
      assets.push(asset);
      emit({ type: 'asset', asset });
    } else if (totalParts) {
      warnings.push(`「${zh}」没有生成素材图片，已仅写入描述文字`);
    }
    emit({ type: 'progress', phase: `${zh} 素材完成`, percent: Math.round(endPct), part: key, index: i + 1, total: totalParts });
  }

  // 写回角色属性参数；部件素材不自动写入工程，由「应用到当前工程」逐张插入
  emit({ type: 'progress', phase: '保存识别出的角色属性', percent: 98 });
  const p = JSON.parse(JSON.stringify(project));
  p.age = analysis.age;
  p.gender = analysis.gender;
  p.race = analysis.race;
  p.skin = analysis.skin;
  p.region = analysis.region;
  p.height = analysis.height;
  p.outfitType = { 类型: '选项', 项: analysis.outfitType };
  p.legs = { 类型: '选项', 项: analysis.legs };
  p.pose = { 类型: '无', 项: '', 微调: analysis.poseDesc || '' };
  const saved = data.writeProject(p);
  const elapsed = (Date.now() - t0) / 1000;
  const finishedAt = Date.now();
  const summaryAnalysis = {
    age: analysis.age,
    gender: analysis.gender,
    race: analysis.race,
    skin: analysis.skin,
    region: analysis.region,
    height: analysis.height,
    outfitType: analysis.outfitType,
    legs: analysis.legs,
    poseDesc: analysis.poseDesc,
    parts: PART_KEYS.map((key) => ({
      key,
      zh: (CATS[key] && CATS[key].zh) || key,
      present: !!(analysis.parts[key] && analysis.parts[key].present),
      desc: (analysis.parts[key] && analysis.parts[key].desc) || ''
    }))
  };
  const summaryAssets = assets.map((a) => ({ key: a.key, zh: a.zh, rel: a.rel, file: a.file, desc: a.desc, fallback: a.fallback }));
  const elapsedSec = Math.round(elapsed * 10) / 10;
  const warningsOut = warnings.slice();

  // 保存来源图片副本与生成记录，下次打开工程/对话框时仍可查看上次结果
  let sourceRel = '';
  try {
    const srcExt = ['.jpg', '.jpeg'].includes(path.extname(imageAbs).toLowerCase()) ? '.jpg' : '.png';
    const srcFileName = 'ai_source' + srcExt;
    for (const old of ['ai_source.png', 'ai_source.jpg']) {
      try { fs.unlinkSync(path.join(projectAbsDir, old)); } catch (e) { /* ignore */ }
    }
    fs.copyFileSync(imageAbs, path.join(projectAbsDir, srcFileName));
    sourceRel = `projects/${projectId}/${srcFileName}`;
  } catch (e) {
    warningsOut.push('未能保存参考图副本，下次打开对话框可能看不到上次使用的图片');
  }
  try {
    data.writeAiRecord(projectId, {
      version: 1,
      generatedAt: finishedAt,
      sourceRel,
      sourceName: sourceLabel || '参考图片',
      analysis: summaryAnalysis,
      assets: summaryAssets,
      warnings: warningsOut,
      elapsed: elapsedSec
    });
  } catch (e) {
    warningsOut.push('未能保存生成记录，下次打开对话框可能看不到本次结果');
  }

  emit({ type: 'progress', phase: '生成完成', percent: 100 });
  return {
    ok: true,
    project: saved,
    analysis: summaryAnalysis,
    assets: summaryAssets,
    warnings: warningsOut,
    elapsed: elapsedSec,
    finishedAt,
    sourceRel
  };
}

/**
 * 把某一张素材应用到当前工程：
 * 复制到对应上传目录，并把该部件的参数设为「上传 + 微调描述」，随后保存工程。
 */
function applyAsset({ projectId, key }) {
  const pid = String(projectId || '');
  if (!pid) throw new Error('缺少工程信息');
  if (!key || !CATS[key] || !PART_KEYS.includes(key)) throw new Error('未知的素材类型');
  const c = CATS[key];
  const rec = data.readAiRecord(pid);
  if (!rec || !Array.isArray(rec.assets)) throw new Error('没有找到生成记录，请先生成素材');
  const asset = rec.assets.find((a) => a.key === key);
  if (!asset || !asset.file) throw new Error('没有找到对应的素材，请重新生成');
  const projectAbsDir = data.projectDir(pid);
  const srcRel = String(asset.file).replace(/\\/g, '/');
  const fileName = path.posix.basename(srcRel);
  if (!fileName) throw new Error('素材路径无效，请重新生成');
  const destRel = `${c.dir}/${fileName}`;
  const srcAbs = path.join(projectAbsDir, srcRel);
  const destAbs = path.join(projectAbsDir, destRel);
  // 暂存区素材（ai_assets/...）复制到上传目录；旧记录或重复应用时源目的一致则只需写入参数
  if (srcAbs !== destAbs) {
    if (!srcRel.startsWith('ai_assets/') && !srcRel.startsWith(`${c.dir}/`)) {
      throw new Error('素材路径无效，请重新生成');
    }
    if (!fs.existsSync(srcAbs) || !fs.statSync(srcAbs).isFile()) {
      throw new Error('素材文件已不存在，请重新生成');
    }
    data.ensureDir(path.join(projectAbsDir, c.dir));
    fs.copyFileSync(srcAbs, destAbs);
  }
  const project = data.readProject(pid);
  project[key] = { 类型: '上传', 项: destRel, 微调: asset.desc || '' };
  const saved = data.writeProject(project);
  return {
    ok: true,
    project: saved,
    applied: {
      key,
      zh: asset.zh || c.zh || key,
      file: destRel,
      rel: `projects/${pid}/${destRel}`
    }
  };
}

module.exports = {
  PART_KEYS,
  VLM_DEFAULTS,
  decompose,
  applyAsset,
  normalizeAnalysis,
  buildRedrawPrompt
};
