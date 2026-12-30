import { reactive, computed } from 'vue';
import { CATS, ORDER, imageValue, isMissing, isMinorAge } from './lib/params';

const cc = window.cc;

export const state = reactive({
  view: 'welcome',
  prevView: 'welcome',
  info: { dataRoot: '', predefinedDir: '', version: '' },
  settings: null,
  presets: { person: { type: 'person', categories: {} }, cg: { type: 'cg', categories: {} } },
  recent: [],
  project: null,
  snapshot: '',
  history: [],
  uploads: {},
  activeParam: null,
  generating: false,
  job: { phase: '', percent: 0 },
  genError: '',
  toast: { text: '', kind: 'info', visible: false },
  modal: null,
  historyFocus: null,
  booted: false,
  poses: [],
  poseEditing: null,
  ai: {
    open: false,
    running: false,
    phase: '',
    percent: 0,
    source: { path: '', rel: '', url: '', persisted: false, name: '' },
    analysis: null,
    assets: [],
    result: null,
    error: '',
    restored: false,
    sourceDirty: false,
    applying: '',
    applied: {}
  }
});

const MAIN_VIEWS = ['welcome', 'new', 'project', 'history'];

export const dirty = computed(() => {
  if (!state.project) return false;
  return JSON.stringify(state.project) !== state.snapshot;
});

/** 当前预览图（dataRoot 相对路径） */
export const previewRel = computed(() => {
  if (!state.project) return '';
  if (state.project.预览图) return state.project.预览图;
  const latest = state.history.find((h) => h.图片);
  return latest ? latest.图片 : '';
});

/* =============================== 通知 / 弹窗 =============================== */
let toastTimer = null;
export function notify(text, kind = 'info') {
  state.toast.text = text;
  state.toast.kind = kind;
  state.toast.visible = true;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toast.visible = false;
  }, 3000);
}

export function dialog(opts) {
  return new Promise((resolve) => {
    state.modal = {
      title: '',
      text: '',
      okText: '确定',
      cancelText: '取消',
      altText: '',
      danger: false,
      ...opts,
      resolve
    };
  });
}

export function closeModal(result) {
  const m = state.modal;
  state.modal = null;
  if (m && m.resolve) m.resolve(result);
}

/* =============================== 导航 =============================== */
export function go(view) {
  if (state.view !== view) state.prevView = state.view;
  state.view = view;
}

export function back() {
  const prev = state.prevView;
  state.view = prev && prev !== state.view ? prev : 'welcome';
}

/* =============================== 启动 =============================== */
let eventsBound = false;

export async function bootstrap() {
  if (state.booted) return;
  state.info = await cc.app.info();
  state.settings = await cc.settings.get();
  state.presets = await cc.presets.getAll();
  state.poses = await cc.poses.list();
  state.recent = await cc.projects.list();
  if (!eventsBound) {
    eventsBound = true;
    cc.generate.onEvent(onJobEvent);
    cc.ai.onEvent(onAiEvent);
  }
  state.booted = true;
}

export async function refreshRecent() {
  state.recent = await cc.projects.list();
}

export async function refreshPresets() {
  state.presets = await cc.presets.getAll();
}

export async function refreshHistory() {
  if (!state.project) return;
  state.history = await cc.history.list(state.project.工程ID);
}

/* =============================== 工程 =============================== */
export async function createProject(name, type) {
  const r = await cc.projects.create({ name, type });
  if (!r.ok) {
    notify(r.message || '创建工程失败', 'error');
    return false;
  }
  state.project = r.project;
  state.snapshot = JSON.stringify(r.project);
  state.history = [];
  state.uploads = {};
  state.activeParam = null;
  state.generating = false;
  state.genError = '';
  state.job = { phase: '', percent: 0 };
  state.view = 'project';
  notify('工程创建成功', 'success');
  return true;
}

export async function openProject(id) {
  const r = await cc.projects.open(id);
  if (!r.ok) {
    notify(r.message || '打开工程失败', 'error');
    return false;
  }
  state.project = r.project;
  state.snapshot = JSON.stringify(r.project);
  state.history = r.history || [];
  state.uploads = {};
  state.activeParam = null;
  state.generating = false;
  state.genError = '';
  state.job = { phase: '', percent: 0 };
  state.view = 'project';
  return true;
}

/** 在资源管理器中打开某个角色工程的文件夹 */
export async function openProjectDir(id) {
  const err = await cc.app.openPath('projects/' + id);
  if (err) notify('无法打开工程文件夹：' + err, 'error');
}

/** 删除角色工程（含工程文件夹与全部生成记录），二次确认 */
export async function deleteProjectCard(p) {
  if (!p) return false;
  const r = await dialog({
    title: '删除角色工程',
    text: '确定要删除「' + p.角色名 + '」吗？将同时删除工程文件夹 ' + p.工程ID + ' 里的全部参数、生成记录与图片，删除后无法恢复。',
    okText: '删除工程',
    cancelText: '取消',
    danger: true
  });
  if (r !== true) return false;
  const res = await cc.projects.remove(p.工程ID);
  if (!res || !res.ok) {
    notify('删除失败：' + ((res && res.message) || '未知错误'), 'error');
    return false;
  }
  if (state.project && state.project.工程ID === p.工程ID) {
    state.project = null;
    state.snapshot = '';
  }
  await refreshRecent();
  notify('已删除角色工程「' + p.角色名 + '」', 'success');
  return true;
}

export async function importProject() {
  const r = await cc.projects.importFolder();
  if (r.canceled) return;
  if (!r.ok) {
    notify(r.message || '打开工程失败', 'error');
    return;
  }
  state.project = r.project;
  state.snapshot = JSON.stringify(r.project);
  state.history = r.history || [];
  state.uploads = {};
  state.activeParam = null;
  state.view = 'project';
  notify('已打开工程「' + r.project.角色名 + '」', 'success');
}

export async function saveProject(silent = false) {
  if (!state.project) return false;
  // IPC 结构化克隆不支持 Vue 响应式代理，先还原为普通对象再传给主进程
  const plain = JSON.parse(JSON.stringify(state.project));
  const r = await cc.projects.save(plain);
  if (r.ok) {
    state.project = r.project;
    state.snapshot = JSON.stringify(r.project);
    if (!silent) notify('保存成功', 'success');
    return true;
  }
  notify('保存失败：' + (r.message || '未知错误'), 'error');
  return false;
}

export async function closeProject(labels = {}) {
  if (!state.project) return true;
  if (dirty.value && !labels.skipConfirm) {
    const r = await dialog({
      title: '未保存的修改',
      text: labels.text || '当前工程有尚未保存的修改，关闭前是否保存？',
      okText: labels.okText || '保存并关闭',
      altText: labels.altText || '不保存，直接关闭',
      cancelText: '取消'
    });
    if (r === false) return false;
    if (r === true) {
      const ok = await saveProject(true);
      if (!ok) return false;
    }
  }
  state.project = null;
  state.snapshot = '';
  state.history = [];
  state.uploads = {};
  state.activeParam = null;
  state.generating = false;
  state.genError = '';
  state.view = 'welcome';
  await refreshRecent();
  return true;
}

/* =============================== 参数编辑 =============================== */
export async function startEdit(key) {
  state.activeParam = key;
  await loadUploads(key);
}

export function cancelEdit() {
  state.activeParam = null;
}

export async function loadUploads(key) {
  if (!state.project) return [];
  const list = await cc.presets.uploads(state.project.工程ID, key);
  state.uploads[key] = list;
  return list;
}

export async function pickUpload(key) {
  if (!state.project) return null;
  const r = await cc.presets.pickUpload(state.project.工程ID, key);
  if (r.ok) {
    await loadUploads(key);
    notify('参考图已上传并重命名保存', 'success');
    return r.file;
  }
  if (!r.canceled) notify(r.message || '上传失败', 'error');
  return null;
}

/** 确认单项参数（写入工程内存状态，由标题栏保存状态提示手动保存） */
export async function confirmParam(key, value) {
  if (!state.project) return;
  const c = CATS[key];
  if (c.kind === 'image') {
    state.project[key] = { 类型: value.类型 || '无', 项: value.项 || '', 微调: value.微调 || '' };
  } else if (c.kind === 'mode') {
    state.project[key] = { 类型: '选项', 项: value };
  } else {
    state.project[key] = value;
  }
  // 未成年角色不允许使用仅限成年的服装类型，自动回退到上下服装
  if (key === 'age' && isMinorAge(state.project.age)) {
    const cur = state.project.outfitType && state.project.outfitType.项;
    const opt = CATS.outfitType.options.find((o) => o.value === cur);
    if (opt && opt.adultOnly) state.project.outfitType = { 类型: '选项', 项: '上下服装' };
  }
  state.activeParam = null;
}

/** 无需进入配置页的快捷修改（选项类参数，不自动保存） */
export async function setQuickValue(key, value) {
  if (!state.project) return;
  const c = CATS[key];
  if (c.kind === 'mode') {
    if (key === 'outfitType' && isMinorAge(state.project.age)) {
      const opt = c.options.find((o) => o.value === value);
      if (opt && opt.adultOnly) {
        notify('当前年龄段不允许选择「' + value + '」，请先选择成年年龄段', 'error');
        return;
      }
    }
    state.project[key] = { 类型: '选项', 项: value };
  } else {
    state.project[key] = value;
  }
}

/** 设置工程级输出预设（输出尺寸，不自动保存） */
export async function setOutputPreset(field, value) {
  if (!state.project || state.project[field] === value) return;
  state.project[field] = value;
}

/** 确认输出选择（侧边栏参数修改页，不自动保存） */
export async function confirmOutput(value) {
  if (!state.project) return;
  state.project.输出选择 = value;
  state.activeParam = null;
}

/* =============================== 使用图片生成角色参数 =============================== */
function revokeAiSourceUrl() {
  const url = state.ai.source && state.ai.source.url;
  if (url && url.startsWith('blob:')) {
    try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ }
  }
}

function emptyAiSource() {
  return { path: '', rel: '', url: '', persisted: false, name: '' };
}

function resetAiDialog() {
  revokeAiSourceUrl();
  state.ai.open = false;
  state.ai.running = false;
  state.ai.phase = '';
  state.ai.percent = 0;
  state.ai.source = emptyAiSource();
  state.ai.analysis = null;
  state.ai.assets = [];
  state.ai.result = null;
  state.ai.error = '';
  state.ai.restored = false;
  state.ai.sourceDirty = false;
  state.ai.applying = '';
  state.ai.applied = {};
}

/** 根据工程当前参数判断哪些素材已经应用过（类型=上传 且 选中文件与该素材一致） */
function computeAiApplied(rec) {
  const out = {};
  const project = state.project;
  if (!rec || !Array.isArray(rec.assets) || !project) return out;
  for (const a of rec.assets) {
    const c = CATS[a.key];
    if (!c || !a.file) continue;
    const fileName = String(a.file).replace(/\\/g, '/').split('/').pop();
    const cur = project[a.key];
    if (cur && cur.类型 === '上传' && (cur.项 === `${c.dir}/${fileName}` || cur.项 === a.file)) {
      out[a.key] = true;
    }
  }
  return out;
}

/** 用工程里缓存的生成记录回填对话框（不动当前参考图） */
function applyAiRecord(rec) {
  state.ai.restored = true;
  state.ai.analysis = rec.analysis;
  state.ai.assets = rec.assets;
  state.ai.phase = '上次生成结果';
  state.ai.percent = 100;
  state.ai.result = {
    ok: true,
    restored: true,
    analysis: rec.analysis,
    assets: rec.assets,
    warnings: Array.isArray(rec.warnings) ? rec.warnings : [],
    elapsed: rec.elapsed || 0,
    finishedAt: rec.generatedAt || 0,
    sourceRel: rec.sourceRel || ''
  };
}

export async function openAiDialog() {
  if (!state.project) return;
  resetAiDialog();
  state.activeParam = null;
  state.ai.open = true;
  const projectId = state.project.工程ID;
  let rec = null;
  let sel = null;
  try {
    rec = await cc.ai.getRecord(projectId);
  } catch (e) {
    rec = null;
  }
  try {
    sel = await cc.ai.getSelected(projectId);
  } catch (e) {
    sel = null;
  }
  // 加载期间对话框已关闭、切换工程或开始运行：放弃回填
  if (!state.ai.open || !state.project || state.project.工程ID !== projectId || state.ai.running) return;
  const hasRecord = !!(rec && rec.analysis && Array.isArray(rec.assets));
  if (hasRecord) {
    applyAiRecord(rec);
    state.ai.applied = computeAiApplied(rec);
  }
  // 参考图：优先展示已选择的图片（未重新选择前一直保留）；旧记录只有记录自带参考图时回退使用
  if (sel && sel.sourceRel) {
    state.ai.source = {
      path: '',
      rel: sel.sourceRel,
      url: cc.fileUrl(sel.sourceRel, sel.updatedAt || ''),
      persisted: true,
      name: sel.sourceName || '参考图'
    };
    state.ai.sourceDirty = hasRecord && (sel.updatedAt || 0) > (rec.generatedAt || 0);
  } else if (hasRecord && rec.sourceRel) {
    state.ai.source = {
      path: '',
      rel: rec.sourceRel,
      url: cc.fileUrl(rec.sourceRel, rec.generatedAt || ''),
      persisted: true,
      name: rec.sourceName || '上次使用的图片'
    };
    state.ai.sourceDirty = false;
  }
}

export function closeAiDialog() {
  if (state.ai.running) return;
  resetAiDialog();
}

/** 参考图路径失效（文件被删除或不是有效图片）时清空选择，避免拿失效路径继续生成 */
export function clearAiSource() {
  revokeAiSourceUrl();
  state.ai.source = emptyAiSource();
  state.ai.sourceDirty = false;
}

/** 选择图片：调用系统原生选图窗口，立即存入工程并记住，未重新选择前一直保留 */
export async function pickAiSource() {
  if (!state.project || state.ai.running) return;
  const projectId = state.project.工程ID;
  let sel;
  try {
    sel = await cc.ai.pickSource(projectId);
  } catch (e) {
    notify('打开选图窗口失败：' + ((e && e.message) || '未知错误'), 'error');
    return;
  }
  if (!state.project || state.project.工程ID !== projectId) return;
  if (!sel || sel.canceled) return;
  if (!sel.ok) {
    notify('无法保存所选图片：' + ((sel && sel.message) || '未知错误'), 'error');
    return;
  }
  revokeAiSourceUrl();
  state.ai.source = {
    path: '',
    rel: sel.sourceRel,
    url: cc.fileUrl(sel.sourceRel, sel.updatedAt || Date.now()),
    persisted: true,
    name: sel.sourceName || '参考图'
  };
  state.ai.sourceDirty = !!state.ai.result;
  state.ai.error = '';
}

function onAiEvent(ev) {
  if (!state.project || !state.ai.open || !ev) return;
  if (ev.projectId && ev.projectId !== state.project.工程ID) return;
  if (ev.type === 'progress') {
    state.ai.phase = ev.phase || state.ai.phase;
    if (typeof ev.percent === 'number') state.ai.percent = ev.percent;
  } else if (ev.type === 'analysis') {
    state.ai.analysis = ev.analysis || null;
  } else if (ev.type === 'asset' && ev.asset) {
    state.ai.assets = [...state.ai.assets, ev.asset];
  }
}

export async function runAiDecompose() {
  if (!state.project || state.ai.running) return;
  const src = state.ai.source || {};
  if (!src.path && !src.rel) {
    notify('请先点击「选择图片」选择一张角色参考图', 'error');
    return;
  }
  if (!state.settings) return;
  state.ai.running = true;
  state.ai.error = '';
  state.ai.phase = '准备中…';
  state.ai.percent = 0;
  state.ai.result = null;
  state.ai.analysis = null;
  state.ai.assets = [];
  state.ai.restored = false;
  const r = await cc.ai.decompose({
    projectId: state.project.工程ID,
    imagePath: src.path || '',
    imageRel: src.path ? '' : (src.rel || ''),
    sourceName: src.name || ''
  });
  state.ai.running = false;
  if (!r || !r.ok) {
    state.ai.error = (r && r.message) || '生成失败';
    state.ai.phase = '';
    state.ai.percent = 0;
    // 生成失败：工程里缓存的旧记录仍然保留，重新读回展示（不覆盖当前所选图片，方便重试）
    try {
      const rec = await cc.ai.getRecord(state.project.工程ID);
      if (rec && rec.analysis && Array.isArray(rec.assets)) {
        applyAiRecord(rec);
        state.ai.applied = computeAiApplied(rec);
        state.ai.sourceDirty = true;
      }
    } catch (e) { /* ignore */ }
    notify('生成角色参数失败：' + state.ai.error, 'error');
    return;
  }
  state.project = r.project;
  state.snapshot = JSON.stringify(r.project);
  state.uploads = {};
  state.ai.result = r;
  state.ai.phase = '生成完成';
  state.ai.percent = 100;
  state.ai.assets = r.assets || [];
  state.ai.sourceDirty = false;
  state.ai.applied = {};
  notify(`已生成角色参数：识别结果已更新，可逐个素材点击「应用到当前工程」`, 'success');
}

/** 把一张素材应用到当前工程：写入对应上传目录并设为该部件的上传项，随后保存工程 */
export async function applyAiAsset(key) {
  if (!state.project || state.ai.running) return false;
  if (state.ai.applying) return false;
  const projectId = state.project.工程ID;
  state.ai.applying = key;
  try {
    const r = await cc.ai.applyAsset({ projectId, key });
    if (!state.project || state.project.工程ID !== projectId) return false;
    if (!r || !r.ok) {
      notify('应用素材失败：' + ((r && r.message) || '未知错误'), 'error');
      return false;
    }
    state.project = r.project;
    state.snapshot = JSON.stringify(r.project);
    state.uploads = {};
    state.ai.applied = { ...state.ai.applied, [key]: true };
    notify(`「${(r.applied && r.applied.zh) || key}」素材已应用到当前工程`, 'success');
    return true;
  } catch (e) {
    notify('应用素材失败：' + ((e && e.message) || '未知错误'), 'error');
    return false;
  } finally {
    state.ai.applying = '';
  }
}

/* =============================== 生成 =============================== */
export async function generate() {
  if (!state.project || state.generating) return;
  if (!state.settings) return;
  // 必选参数（年龄）未选择时，提示并直接打开该项配置
  const missing = ORDER.filter((k) => isMissing(state.project, k));
  if (missing.length) {
    const k = missing[0];
    notify('请先选择「' + CATS[k].zh + '」', 'error');
    await startEdit(k);
    return;
  }
  if (dirty.value) {
    const ok = await saveProject(true);
    if (!ok) return;
  }
  state.generating = true;
  state.genError = '';
  state.job = { phase: '准备中…', percent: 0, startedAt: Date.now() };
  const r = await cc.generate.start(state.project.工程ID);
  if (!r.ok) {
    state.generating = false;
    state.genError = r.message || '无法开始生成';
    notify('生成失败：' + state.genError, 'error');
  }
}

async function onJobEvent(ev) {
  if (!state.project || ev.projectId !== state.project.工程ID) return;
  if (ev.type === 'progress') {
    state.job = { phase: ev.phase, percent: ev.percent, startedAt: state.job.startedAt || Date.now() };
  } else if (ev.type === 'done') {
    state.job = { phase: '生成完成', percent: 100, startedAt: state.job.startedAt, elapsedMs: Date.now() - (state.job.startedAt || Date.now()) };
    state.generating = false;
    state.genError = '';
    // 重新读取工程与历史，保持与磁盘一致
    const r = await cc.projects.open(state.project.工程ID);
    if (r.ok) {
      state.project = r.project;
      state.snapshot = JSON.stringify(r.project);
      state.history = r.history || [];
    }
    notify('生成成功，已保存到 history', 'success');
  } else if (ev.type === 'error') {
    state.generating = false;
    state.genError = ev.message || '生成失败';
    state.job = { phase: '', percent: 0 };
    notify('生成失败', 'error');
  }
}

/* =============================== 历史导出 / 删除 =============================== */
export async function removeHistoryItem(item) {
  if (!state.project || !item) return false;
  const r = await cc.history.remove({ projectId: state.project.工程ID, id: item.id });
  if (!r || !r.ok) {
    notify('删除失败：' + ((r && r.message) || '未知错误'), 'error');
    return false;
  }
  state.history = r.history || [];
  if (r.preview !== undefined) {
    state.project.预览图 = r.preview;
    try {
      const snap = JSON.parse(state.snapshot);
      snap.预览图 = r.preview;
      state.snapshot = JSON.stringify(snap);
    } catch (e) { /* ignore */ }
  }
  if (state.historyFocus === item.id) {
    const next = state.history.find((h) => h.图片) || state.history[0];
    state.historyFocus = next ? next.id : null;
  }
  notify('历史记录已删除', 'success');
  return true;
}

export async function exportHistoryImage(item) {
  const name = `${state.project.角色名}_${item.id}.png`;
  const r = await cc.history.exportImage({ rel: item.图片, name });
  if (r.ok) notify('已导出图片：' + r.path, 'success');
  else if (!r.canceled) notify('导出失败：' + (r.message || ''), 'error');
}

export async function exportHistoryJson(item) {
  const name = `${state.project.角色名}_${item.id}.json`;
  const r = await cc.history.exportJson({ rel: item.文件, name });
  if (r.ok) notify('已导出参数信息：' + r.path, 'success');
  else if (!r.canceled) notify('导出失败：' + (r.message || ''), 'error');
}

export async function exportCurrentImage() {
  const rel = previewRel.value;
  if (!rel) return;
  const stem = rel.split('/').pop();
  const r = await cc.history.exportImage({ rel, name: `${state.project.角色名}_${stem}` });
  if (r.ok) notify('已导出图片：' + r.path, 'success');
  else if (!r.canceled) notify('导出失败：' + (r.message || ''), 'error');
}

/* =============================== 设置 =============================== */
export async function saveSettings(patch) {
  try {
    // IPC 结构化克隆不支持 Vue 响应式代理，先还原为普通对象
    state.settings = await cc.settings.save(JSON.parse(JSON.stringify(patch)));
    notify('设置已保存', 'success');
    return true;
  } catch (e) {
    notify('设置保存失败：' + e.message, 'error');
    return false;
  }
}

/* =============================== 预设管理 =============================== */
export async function addPreset(type, categoryKey) {
  const r = await cc.presets.add(type, categoryKey);
  if (r.ok) {
    await refreshPresets();
    notify('预设参考图已添加', 'success');
  } else if (!r.canceled) notify(r.message || '添加失败', 'error');
}

export async function updatePreset(payload) {
  const r = await cc.presets.update(payload);
  if (r.ok) {
    await refreshPresets();
    notify('预设已更新', 'success');
    return true;
  }
  notify(r.message || '更新失败', 'error');
  return false;
}

export async function removePreset(payload) {
  const r = await cc.presets.remove(payload);
  if (r.ok) {
    await refreshPresets();
    notify('预设已删除', 'success');
    return true;
  }
  notify(r.message || '删除失败', 'error');
  return false;
}

/** 从预设仓库拉取并同步到本地（成功后刷新设置里的仓库地址与本地预设列表） */
export async function pullPresetRepo(url) {
  const r = await cc.presets.pull(url);
  if (r.ok) {
    state.settings = await cc.settings.get();
    await refreshPresets();
  }
  return r;
}

/* =============================== 动作库 =============================== */
export async function refreshPoses() {
  state.poses = await cc.poses.list();
  return state.poses;
}

/** 进入动作编辑页：传 null 为新建，传动作对象为编辑 */
export function openPoseEditor(pose) {
  state.poseEditing = pose || null;
  go('pose-edit');
}

/** 离开动作编辑页回到动作库（不改变返回目标） */
export async function leavePoseEditor(refresh = false) {
  state.poseEditing = null;
  state.view = 'poses';
  if (refresh) await refreshPoses();
}

/** 保存当前编辑的动作（新建或更新），成功后同步列表并返回动作库 */
export async function savePose(payload) {
  const r = await cc.poses.save(payload);
  if (r && r.ok) {
    state.poses = r.poses || state.poses;
    state.poseEditing = null;
    state.view = 'poses';
    notify(payload && payload.id ? '动作已更新' : '动作已保存到动作库', 'success');
    return r.pose;
  }
  notify('保存失败：' + ((r && r.message) || '未知错误'), 'error');
  return null;
}

export async function renamePose(id, name) {
  const r = await cc.poses.rename({ id, name });
  if (r && r.ok) {
    state.poses = r.poses || state.poses;
    notify('动作已重命名', 'success');
    return true;
  }
  notify('重命名失败：' + ((r && r.message) || '未知错误'), 'error');
  return false;
}

export async function removePose(id) {
  const r = await cc.poses.remove(id);
  if (r && r.ok) {
    state.poses = r.poses || state.poses;
    notify('动作已删除', 'success');
    return true;
  }
  notify('删除失败：' + ((r && r.message) || '未知错误'), 'error');
  return false;
}

/* =============================== 小工具 =============================== */
export function paramDraft(key) {
  if (!state.project) return { 类型: '无', 项: '', 微调: '' };
  return imageValue(state.project, key);
}

export { CATS, ORDER };
