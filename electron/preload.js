'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

function toUrl(rel, version) {
  if (!rel) return '';
  const clean = String(rel).replace(/\\/g, '/').replace(/^\/+/, '');
  const encoded = clean.split('/').map(encodeURIComponent).join('/');
  return 'ccfile://local/' + encoded + (version ? '?v=' + encodeURIComponent(version) : '');
}

const api = {
  fileUrl: toUrl,
  win: {
    minimize: () => ipcRenderer.send('win:minimize'),
    toggleMaximize: () => ipcRenderer.send('win:toggle-max'),
    close: () => ipcRenderer.send('win:close'),
    onMaxState: (cb) => {
      const fn = (_e, v) => cb(v);
      ipcRenderer.on('win:max-state', fn);
      return () => ipcRenderer.removeListener('win:max-state', fn);
    }
  },
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
    showItem: (rel) => ipcRenderer.invoke('app:showItem', rel),
    openPath: (rel) => ipcRenderer.invoke('app:openPath', rel),
    copyText: (text) => ipcRenderer.invoke('app:copyText', text)
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    save: (patch) => ipcRenderer.invoke('settings:save', patch)
  },
  comfy: {
    test: (cfg) => ipcRenderer.invoke('comfy:test', cfg),
    models: (cfg) => ipcRenderer.invoke('comfy:models', cfg)
  },
  projects: {
    list: () => ipcRenderer.invoke('projects:list'),
    create: (payload) => ipcRenderer.invoke('projects:create', payload),
    open: (id) => ipcRenderer.invoke('projects:open', id),
    save: (project) => ipcRenderer.invoke('projects:save', project),
    importFolder: () => ipcRenderer.invoke('projects:import'),
    remove: (id) => ipcRenderer.invoke('projects:delete', id)
  },
  presets: {
    getAll: () => ipcRenderer.invoke('presets:get'),
    add: (type, categoryKey) => ipcRenderer.invoke('presets:add', { type, categoryKey }),
    update: (payload) => ipcRenderer.invoke('presets:update', payload),
    remove: (payload) => ipcRenderer.invoke('presets:remove', payload),
    openFolder: () => ipcRenderer.invoke('presets:openFolder'),
    repoStatus: () => ipcRenderer.invoke('presets:repoStatus'),
    pull: (url) => ipcRenderer.invoke('presets:pull', { url }),
    uploads: (projectId, categoryKey) => ipcRenderer.invoke('presets:uploads', { projectId, categoryKey }),
    pickUpload: (projectId, categoryKey) => ipcRenderer.invoke('presets:pickUpload', { projectId, categoryKey })
  },
  prompt: {
    preview: (payload) => ipcRenderer.invoke('prompt:preview', payload)
  },
  poses: {
    list: () => ipcRenderer.invoke('poses:list'),
    save: (payload) => ipcRenderer.invoke('poses:save', payload),
    rename: (payload) => ipcRenderer.invoke('poses:rename', payload),
    remove: (id) => ipcRenderer.invoke('poses:remove', id),
    openFolder: () => ipcRenderer.invoke('poses:openFolder')
  },
  generate: {
    start: (projectId) => ipcRenderer.invoke('generate:start', projectId),
    onEvent: (cb) => {
      const fn = (_e, payload) => cb(payload);
      ipcRenderer.on('cc:job', fn);
      return () => ipcRenderer.removeListener('cc:job', fn);
    }
  },
  ai: {
    getPath: (file) => {
      try {
        return webUtils.getPathForFile(file) || '';
      } catch (e) {
        return '';
      }
    },
    decompose: (payload) => ipcRenderer.invoke('ai:decompose', payload),
    applyAsset: (payload) => ipcRenderer.invoke('ai:applyAsset', payload),
    getRecord: (projectId) => ipcRenderer.invoke('ai:getRecord', projectId),
    getSelected: (projectId) => ipcRenderer.invoke('ai:getSelected', projectId),
    pickSource: (projectId) => ipcRenderer.invoke('ai:pickSource', projectId),
    selectSource: (payload) => ipcRenderer.invoke('ai:selectSource', payload),
    onEvent: (cb) => {
      const fn = (_e, payload) => cb(payload);
      ipcRenderer.on('cc:ai', fn);
      return () => ipcRenderer.removeListener('cc:ai', fn);
    }
  },
  history: {
    list: (projectId) => ipcRenderer.invoke('history:list', projectId),
    remove: (payload) => ipcRenderer.invoke('history:remove', payload),
    exportImage: (payload) => ipcRenderer.invoke('history:exportImage', payload),
    exportJson: (payload) => ipcRenderer.invoke('history:exportJson', payload)
  }
};

contextBridge.exposeInMainWorld('cc', api);
