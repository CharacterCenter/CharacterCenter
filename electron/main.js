'use strict';
const { app, BrowserWindow, ipcMain, dialog, protocol, net, shell, clipboard, Menu, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const data = require('./data');
const presets = require('./presets');
const presetRepo = require('./presetRepo');
const comfy = require('./comfy');
const posesLib = require('./poses');
const decompose = require('./decompose');

const DEV_URL = process.env.VITE_DEV_SERVER_URL || '';
let mainWindow = null;
const jobs = new Map(); // projectId -> jobId

// 兼容性：部分 Windows 机器（如装有向日葵等虚拟显示器驱动）下，Chromium 沙箱会导致
// GPU 进程反复崩溃、渲染进程被终止，窗口启动后一直黑屏。本应用只加载本地内容，
// 默认关闭 Chromium 沙箱以规避该问题；如需恢复沙箱，设置环境变量 CC_KEEP_SANDBOX=1 即可。
if (process.env.CC_KEEP_SANDBOX !== '1') {
  app.commandLine.appendSwitch('no-sandbox');
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'ccfile',
    privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, stream: true }
  }
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function createWindow() {
  const iconFile = path.join(__dirname, '..', 'build', 'icon.ico');
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1180,
    minHeight: 740,
    frame: false,
    show: false,
    backgroundColor: '#1e1e1e',
    title: 'CharacterCenter',
    ...(fs.existsSync(iconFile) ? { icon: iconFile } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('maximize', () => mainWindow.webContents.send('win:max-state', true));
  mainWindow.on('unmaximize', () => mainWindow.webContents.send('win:max-state', false));
  mainWindow.on('closed', () => { mainWindow = null; });

  // F12 打开/关闭开发者工具（开发调试用）
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  if (DEV_URL) {
    mainWindow.loadURL(DEV_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

/* =============================== 协议 =============================== */
function registerFileProtocol() {
  protocol.handle('ccfile', async (request) => {
    try {
      const u = new URL(request.url);
      let rel = decodeURIComponent(u.pathname || '').replace(/^\/+/, '');
      if (u.host && u.host !== 'local') rel = u.host + '/' + rel;
      const root = path.resolve(data.getDataRoot());
      const abs = path.resolve(root, rel);
      if (abs !== root && !abs.startsWith(root + path.sep)) {
        return new Response('forbidden', { status: 403 });
      }
      if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
        return new Response('not found', { status: 404 });
      }
      return net.fetch(pathToFileURL(abs).toString());
    } catch (e) {
      return new Response('error', { status: 500 });
    }
  });
}

/* =============================== 工具 =============================== */
function toDataRel(absPath) {
  return data.toRel(absPath);
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

const IMAGE_FILTERS = [
  { name: '参考图 (jpg / png)', extensions: ['jpg', 'jpeg', 'png'] },
  { name: '所有文件', extensions: ['*'] }
];

/**
 * 校验某个路径确实是可读的图片文件：
 * 存在、是普通文件、非空、扩展名为 png/jpg/jpeg、且能被解码为图片。
 * 通过返回空字符串，否则返回可直接展示给用户的错误原因。
 */
function imageFileError(abs) {
  if (!abs) return '未选择图片';
  let st;
  try {
    st = fs.statSync(abs);
  } catch (e) {
    return '找不到选择的图片文件，请重新选择';
  }
  if (!st.isFile()) return '选择的路径不是图片文件，请重新选择';
  if (st.size <= 0) return '选择的图片文件为空，请重新选择';
  const ext = path.extname(abs).toLowerCase();
  if (!['.png', '.jpg', '.jpeg'].includes(ext)) return '仅支持 png / jpg 格式的图片';
  try {
    const img = nativeImage.createFromPath(abs);
    if (!img || img.isEmpty()) return '选择的文件不是有效的图片，请重新选择';
  } catch (e) {
    return '选择的文件无法解析为图片，请重新选择';
  }
  return '';
}

/* =============================== IPC =============================== */
function registerIpc() {
  /* ---- 窗口控制 ---- */
  ipcMain.on('win:minimize', () => mainWindow && mainWindow.minimize());
  ipcMain.on('win:toggle-max', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('win:close', () => mainWindow && mainWindow.close());

  /* ---- 应用信息 ---- */
  ipcMain.handle('app:info', () => ({
    dataRoot: data.getDataRoot(),
    predefinedDir: presets.predefinedDir(),
    version: app.getVersion(),
    electron: process.versions.electron,
    isDev: !!DEV_URL
  }));
  ipcMain.handle('app:openExternal', async (_e, url) => {
    if (/^https?:\/\//i.test(String(url))) await shell.openExternal(url);
    return true;
  });
  ipcMain.handle('app:showItem', (_e, rel) => {
    const abs = data.toAbs(rel);
    if (fs.existsSync(abs)) shell.showItemInFolder(abs);
    return true;
  });
  ipcMain.handle('app:openPath', async (_e, rel) => {
    const abs = data.toAbs(rel);
    if (!fs.existsSync(abs)) return '目录不存在';
    return shell.openPath(abs);
  });
  ipcMain.handle('app:copyText', (_e, text) => {
    clipboard.writeText(String(text || ''));
    return true;
  });

  /* ---- 设置 ---- */
  ipcMain.handle('settings:get', () => data.readSettings());
  ipcMain.handle('settings:save', (_e, patch) => data.writeSettings(patch));

  /* ---- ComfyUI ---- */
  ipcMain.handle('comfy:test', async (_e, cfg) => {
    try {
      const r = await comfy.testConnection(cfg);
      return { ok: true, ...r };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });
  ipcMain.handle('comfy:models', async (_e, cfg) => {
    try {
      const m = await comfy.getModels(cfg);
      return { ok: true, ...m };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  /* ---- 工程 ---- */
  ipcMain.handle('projects:list', () => data.listProjects());

  ipcMain.handle('projects:create', (_e, payload) => {
    try {
      const project = data.createProject(payload || {});
      return { ok: true, project };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.handle('projects:open', (_e, id) => {
    try {
      const project = data.readProject(id);
      return { ok: true, project, history: data.listHistory(id) };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.handle('projects:save', (_e, project) => {
    try {
      const saved = data.writeProject(project);
      return { ok: true, project: saved };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.handle('projects:delete', async (_e, id) => {
    try {
      await data.deleteProject(id);
      return { ok: true };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.handle('projects:import', async () => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: '打开角色工程（选择工程文件夹）',
      properties: ['openDirectory']
    });
    if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
    try {
      const src = r.filePaths[0];
      const pf = path.join(src, 'project.json');
      if (!fs.existsSync(pf)) return { ok: false, message: '该文件夹不是有效的 CharacterCenter 工程（缺少 project.json）' };
      const raw = JSON.parse(fs.readFileSync(pf, 'utf8'));
      const id = String(raw.工程ID || path.basename(src));
      const dst = data.projectDir(id);
      if (path.resolve(src) !== path.resolve(dst)) {
        if (!fs.existsSync(dst)) copyDir(src, dst);
      }
      const project = data.readProject(id);
      return { ok: true, project, history: data.listHistory(id) };
    } catch (e) {
      return { ok: false, message: '打开工程失败：' + e.message };
    }
  });

  /* ---- 预设 ---- */
  ipcMain.handle('presets:get', () => presets.getAllPresets());

  ipcMain.handle('presets:add', async (_e, { type, categoryKey }) => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: '选择预设参考图',
      properties: ['openFile'],
      filters: IMAGE_FILTERS
    });
    if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
    try {
      const entry = presets.addPreset({ type, categoryKey, srcPath: r.filePaths[0] });
      return { ok: true, entry };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.handle('presets:update', (_e, payload) => {
    try {
      const entry = presets.updatePreset(payload || {});
      return { ok: true, entry };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.handle('presets:remove', (_e, payload) => {
    try {
      presets.removePreset(payload || {});
      return { ok: true };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  /* ---- 预设仓库（远程拉取更新） ---- */
  ipcMain.handle('presets:repoStatus', () => {
    const s = data.readSettings();
    return {
      repoUrl: (s.presets && s.presets.repoUrl) || presetRepo.DEFAULT_REPO_URL,
      source: presets.getRepoStatus()
    };
  });

  ipcMain.handle('presets:pull', async (_e, payload) => {
    try {
      const raw = payload && typeof payload === 'object' ? payload.url : payload;
      const url = presetRepo.normalizeRepoUrl(raw);
      if (!url) {
        return { ok: false, message: '预设仓库地址格式不正确，请填写类似 https://github.com/CharacterCenter/CharacterCenter-Preset 的地址' };
      }
      const r = await presetRepo.pull(url, presets);
      data.writeSettings({ presets: { repoUrl: url } });
      return { ok: true, url, ...r };
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  ipcMain.handle('presets:openFolder', () => shell.openPath(presets.predefinedDir()));

  ipcMain.handle('presets:uploads', (_e, { projectId, categoryKey }) => {
    return data.listUploads(projectId, categoryKey).map((u) => ({
      ...u,
      rel: `projects/${projectId}/${u.文件}`
    }));
  });

  ipcMain.handle('presets:pickUpload', async (_e, { projectId, categoryKey }) => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: '选择要上传的参考图（jpg / png）',
      properties: ['openFile'],
      filters: IMAGE_FILTERS
    });
    if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
    try {
      const file = data.saveUpload(projectId, categoryKey, r.filePaths[0]);
      return { ok: true, file, rel: `projects/${projectId}/${file}` };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  /* ---- 动作库 ---- */
  ipcMain.handle('poses:list', () => posesLib.list());

  ipcMain.handle('poses:save', (_e, payload) => {
    try {
      return posesLib.save(payload || {});
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  ipcMain.handle('poses:rename', (_e, payload) => {
    try {
      return posesLib.rename(payload || {});
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  ipcMain.handle('poses:remove', async (_e, id) => {
    try {
      return await posesLib.remove(id);
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  ipcMain.handle('poses:openFolder', () => shell.openPath(posesLib.dir()));

  /* ---- 历史 ---- */
  ipcMain.handle('history:list', (_e, projectId) => data.listHistory(projectId));
  ipcMain.handle('history:remove', async (_e, { projectId, id }) => {
    try {
      return await data.deleteHistoryItem(projectId, id);
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  /* ---- 实时提示词预览（按当前参数构建，与生成时完全一致） ---- */
  let promptModelsCache = { key: '', at: 0, models: null };
  ipcMain.handle('prompt:preview', async (_e, payload) => {
    try {
      const project = payload && payload.project;
      if (!project) return { ok: false, message: '缺少工程数据' };
      const settings = data.readSettings();
      const rawScheme = (settings.engine && settings.engine.scheme) || 'auto';
      let scheme = rawScheme === 'sd15' ? 'sd15' : rawScheme === 'h3' ? 'h3' : 'auto';
      if (scheme === 'auto') {
        const cfg = settings.comfy || {};
        const key = `${cfg.host}:${cfg.port}`;
        try {
          if (!promptModelsCache.models || promptModelsCache.key !== key || Date.now() - promptModelsCache.at > 30000) {
            promptModelsCache = { key, at: Date.now(), models: await comfy.getModels(cfg) };
          }
          scheme = comfy.resolveScheme(settings, promptModelsCache.models);
        } catch (e) {
          // 服务器不可达时按默认方案（H3）展示
          scheme = 'h3';
        }
      }
      const prompt = comfy.buildPrompt({ project, settings, engine: scheme });
      return {
        ok: true,
        scheme,
        positive: prompt.positive,
        negative: prompt.negative,
        keys: prompt.keys,
        usedParams: prompt.usedParams,
        h3Refs: (prompt.h3Refs || []).map((r, i) => ({ index: i + 1, key: r.key, zh: r.zh, name: r.name, source: r.source }))
      };
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  ipcMain.handle('history:exportImage', async (_e, { projectId, rel, name }) => {
    try {
      const abs = data.toAbs(rel);
      if (!rel || !fs.existsSync(abs)) return { ok: false, message: '文件不存在' };
      const r = await dialog.showSaveDialog(mainWindow, {
        title: '导出图片',
        defaultPath: path.join(app.getPath('pictures'), name || path.basename(abs)),
        filters: [{ name: 'PNG 图片', extensions: ['png'] }]
      });
      if (r.canceled || !r.filePath) return { ok: false, canceled: true };
      fs.copyFileSync(abs, r.filePath);
      return { ok: true, path: r.filePath };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.handle('history:exportJson', async (_e, { projectId, rel, name }) => {
    try {
      const abs = data.toAbs(rel);
      if (!fs.existsSync(abs)) return { ok: false, message: '文件不存在' };
      const r = await dialog.showSaveDialog(mainWindow, {
        title: '导出参数信息',
        defaultPath: path.join(app.getPath('documents'), name || path.basename(abs)),
        filters: [{ name: 'JSON 文件', extensions: ['json'] }]
      });
      if (r.canceled || !r.filePath) return { ok: false, canceled: true };
      fs.copyFileSync(abs, r.filePath);
      return { ok: true, path: r.filePath };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  /* ---- 使用图片生成角色参数（本地 ComfyUI：视觉识别 + H3 重绘单品素材） ---- */
  ipcMain.handle('ai:getRecord', async (_e, projectId) => {
    try {
      if (!projectId) return null;
      const pid = String(projectId);
      const rec = data.readAiRecord(pid);
      if (!rec) return null;
      // 记录里的参考图路径若已不存在或不是有效图片，不再带回前端冒充可用参考图
      if (rec.sourceRel) {
        const ok = String(rec.sourceRel).startsWith(`projects/${pid}/`) && !imageFileError(data.toAbs(String(rec.sourceRel)));
        if (!ok) rec.sourceRel = '';
      }
      return rec;
    } catch (e) {
      return null;
    }
  });
  ipcMain.handle('ai:getSelected', async (_e, projectId) => {
    try {
      if (!projectId) return null;
      const pid = String(projectId);
      const sel = data.readAiSelected(pid);
      if (!sel || !sel.sourceRel) return null;
      const rel = String(sel.sourceRel);
      // 只认本工程目录下真实存在且可解码的图片，否则视为未选择
      if (!rel.startsWith(`projects/${pid}/`)) return null;
      if (imageFileError(data.toAbs(rel))) return null;
      return sel;
    } catch (e) {
      return null;
    }
  });
  // 选择参考图：先校验路径确实是图片，再复制到工程目录并记住，未重新选择前一直使用这张图
  function saveAiSelectedSource(projectId, abs, sourceName) {
    if (!projectId) return { ok: false, message: '缺少工程信息' };
    const pid = String(projectId);
    data.readProject(pid);
    const err = imageFileError(abs);
    if (err) return { ok: false, message: err };
    const ext = path.extname(abs).toLowerCase();
    const dir = data.projectDir(pid);
    const fileName = ['.jpg', '.jpeg'].includes(ext) ? 'ai_selected.jpg' : 'ai_selected.png';
    const dest = path.join(dir, fileName);
    // 先复制到目标文件并校验写入结果，再清理另一扩展名的旧文件，避免复制失败时丢掉原参考图
    fs.copyFileSync(abs, dest);
    if (imageFileError(dest)) {
      try { fs.unlinkSync(dest); } catch (e) { /* ignore */ }
      return { ok: false, message: '保存参考图失败，请重新选择' };
    }
    const other = fileName === 'ai_selected.png' ? 'ai_selected.jpg' : 'ai_selected.png';
    try { fs.unlinkSync(path.join(dir, other)); } catch (e) { /* ignore */ }
    const selected = {
      sourceRel: `projects/${pid}/${fileName}`,
      sourceName: sourceName ? String(sourceName) : path.basename(abs),
      updatedAt: Date.now()
    };
    data.writeAiSelected(pid, selected);
    return { ok: true, ...selected };
  }

  // 原生系统选图窗口（与软件内其他「选择图片」一致）
  ipcMain.handle('ai:pickSource', async (_e, projectId) => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: '选择角色参考图（jpg / png）',
      properties: ['openFile'],
      filters: IMAGE_FILTERS
    });
    if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
    try {
      return saveAiSelectedSource(projectId, r.filePaths[0], path.basename(r.filePaths[0]));
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  ipcMain.handle('ai:selectSource', async (_e, payload) => {
    try {
      const { projectId, imagePath, sourceName } = payload || {};
      return saveAiSelectedSource(projectId, imagePath ? String(imagePath) : '', sourceName);
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });
  ipcMain.handle('ai:applyAsset', async (_e, payload) => {
    try {
      const { projectId, key } = payload || {};
      return decompose.applyAsset({ projectId, key });
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });
  ipcMain.handle('ai:decompose', async (_e, payload) => {
    try {
      const { projectId, imagePath, imageRel, sourceName } = payload || {};
      if (!projectId) return { ok: false, message: '缺少工程信息' };
      let abs = '';
      if (imageRel) abs = data.toAbs(String(imageRel));
      else if (imagePath) abs = String(imagePath);
      const err = imageFileError(abs);
      if (err) return { ok: false, message: err };
      const project = data.readProject(String(projectId));
      const settings = data.readSettings();
      const result = await decompose.decompose({
        project,
        imageAbs: abs,
        sourceLabel: sourceName ? String(sourceName) : '',
        settings,
        onEvent: (ev) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('cc:ai', { projectId: String(projectId), ...ev });
          }
        }
      });
      return result;
    } catch (e) {
      return { ok: false, message: (e && e.message) || String(e) };
    }
  });

  /* ---- 生成 ---- */
  ipcMain.handle('generate:start', async (_e, projectId) => {
    const pid = String(projectId);
    if (jobs.has(pid)) return { ok: false, message: '当前工程正在生成中，请等待完成' };
    const jobId = crypto.randomUUID();
    jobs.set(pid, jobId);
    const send = (payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('cc:job', { jobId, projectId: pid, ...payload });
      }
    };
    (async () => {
      try {
        const project = data.readProject(pid);
        const settings = data.readSettings();
        const { record } = await comfy.generate({
          project,
          settings,
          onUpdate: ({ phase, percent }) => send({ type: 'progress', phase, percent })
        });
        send({ type: 'done', record });
      } catch (e) {
        send({ type: 'error', message: e && e.message ? e.message : String(e) });
      } finally {
        jobs.delete(pid);
      }
    })();
    return { ok: true, jobId };
  });
}

/* =============================== 启动 =============================== */
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // 预设仓库下载使用 Electron 标准网络栈（跟随操作系统网络设置）
  presetRepo.setFetcher(async (url, { timeout = 30000, headers = {} } = {}) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await net.fetch(url, { headers, signal: ctrl.signal });
      const body = Buffer.from(await res.arrayBuffer());
      const h = {};
      res.headers.forEach((v, k) => { h[k] = v; });
      return { status: res.status, headers: h, body };
    } finally {
      clearTimeout(timer);
    }
  });
  data.init(app);
  posesLib.init(data.getDataRoot());
  registerFileProtocol();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((e) => {
  // 启动初始化失败时不能静默退出：把真实错误弹出来，方便定位问题
  try {
    dialog.showErrorBox('CharacterCenter 启动失败', (e && e.stack) || String(e));
  } catch (_) { /* 对话框不可用时忽略 */ }
  app.exit(1);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
