<template>
  <header class="titlebar">
    <div class="brand" @dblclick="noop">
      <svg class="logo" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill="#0078d4" />
        <circle cx="12" cy="9.2" r="3.2" fill="#fff" opacity="0.95" />
        <path d="M5.6 19c1-3.3 3.4-5 6.4-5s5.4 1.7 6.4 5z" fill="#fff" opacity="0.95" />
      </svg>
      <span class="brand-name">CharacterCenter</span>
      <span class="brand-zh">角色中心</span>
      <template v-if="state.project">
        <span class="brand-sep">/</span>
        <span class="brand-project ellipsis">项目·{{ state.project.角色名 }}</span>
        <span class="save-dot" :class="{ dirty: dirty }" :title="dirty ? '有未保存的修改' : '已保存'"></span>
        <button
          class="ai-title-btn"
          :disabled="state.generating || state.ai.running"
          title="选择一张角色图片，自动生成右侧角色参数与上传素材"
          @click="openAiDialog"
        >
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">
            <path d="M8 1.6l1.5 3.7 3.8.4-2.9 2.6.8 3.7L8 10l-3.2 2 .8-3.7-2.9-2.6 3.8-.4z" />
          </svg>
          使用图片生成角色参数
        </button>
      </template>
    </div>

    <nav class="menus">
      <div class="menu-wrap" v-for="m in menus" :key="m.name">
        <button class="menu-btn" :class="{ open: openMenu === m.name }" @click="toggle(m.name)" @mouseenter="hoverMenu(m.name)">
          {{ m.name }}
        </button>
        <Transition name="fade">
          <div class="dropdown" v-if="openMenu === m.name">
            <template v-for="(it, i) in m.items" :key="i">
              <div v-if="it.sep" class="menu-sep"></div>
              <button
                v-else
                class="menu-item"
                :disabled="it.disabled && it.disabled()"
                @click="runItem(it)"
              >
                <span class="mi-label">{{ it.label }}</span>
                <span class="mi-key" v-if="it.key">{{ it.key }}</span>
              </button>
            </template>
          </div>
        </Transition>
      </div>
    </nav>

    <div class="toast-wrap">
      <Transition name="toast">
        <div v-if="state.toast.visible" class="toast" :class="state.toast.kind">
          <span class="toast-dot"></span>
          <span class="ellipsis">{{ state.toast.text }}</span>
        </div>
      </Transition>
    </div>

    <div class="win-notice" title="本软件为开源免费软件，请勿相信任何收费行为">本软件为开源免费软件，请勿相信任何收费行为</div>

    <div class="win-btns">
      <button class="win-btn" title="最小化" @click="win.minimize()">
        <svg width="11" height="11" viewBox="0 0 11 11"><path d="M1 5.5h9" stroke="currentColor" stroke-width="1.1" fill="none" /></svg>
      </button>
      <button class="win-btn" :title="isMax ? '还原' : '最大化'" @click="win.toggleMaximize()">
        <svg v-if="!isMax" width="11" height="11" viewBox="0 0 11 11"><rect x="1.2" y="1.2" width="8.6" height="8.6" rx="1" stroke="currentColor" stroke-width="1.1" fill="none" /></svg>
        <svg v-else width="11" height="11" viewBox="0 0 11 11">
          <rect x="1" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="1.05" fill="none" />
          <path d="M3.4 3V2.2a1 1 0 0 1 1-1h4.4a1 1 0 0 1 1 1v4.4a1 1 0 0 1-1 1H8" stroke="currentColor" stroke-width="1.05" fill="none" />
        </svg>
      </button>
      <button class="win-btn close" title="关闭" @click="win.close()">
        <svg width="11" height="11" viewBox="0 0 11 11"><path d="M1.5 1.5l8 8M9.5 1.5l-8 8" stroke="currentColor" stroke-width="1.15" fill="none" /></svg>
      </button>
    </div>
  </header>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { state, dirty, go, saveProject, closeProject, importProject, notify, dialog, openAiDialog } from '../store';

const win = window.cc.win;
const openMenu = ref('');
const isMax = ref(false);
let offMax = null;

function noop() {}

function toggle(name) {
  openMenu.value = openMenu.value === name ? '' : name;
}
function hoverMenu(name) {
  if (openMenu.value) openMenu.value = name;
}
function closeMenus() {
  openMenu.value = '';
}
function runItem(it) {
  closeMenus();
  if (it.disabled && it.disabled()) return;
  it.action();
}

async function startNew() {
  if (state.project) {
    const ok = await closeProject();
    if (!ok) return;
  }
  go('new');
}

async function openExisting() {
  if (state.project) {
    const ok = await closeProject();
    if (!ok) return;
  }
  await importProject();
}

async function doSave() {
  if (!state.project) return;
  await saveProject(false);
}

async function doClose() {
  await closeProject();
}

async function goHome() {
  if (state.project) {
    const name = state.project.角色名;
    const wasDirty = dirty.value;
    const r = await dialog({
      title: '回到起始页',
      text: wasDirty
        ? '当前工程有尚未保存的修改，回到起始页前是否保存？'
        : '当前工程「' + name + '」的参数已自动保存。是否保存并回到起始页？',
      okText: '保存并回到起始页',
      altText: wasDirty ? '不保存，直接返回' : '直接返回',
      cancelText: '取消'
    });
    if (r === false) return;
    if (r === true) {
      const ok = await saveProject(true);
      if (!ok) return;
    }
    await closeProject({ skipConfirm: true });
    return;
  }
  go('welcome');
}

const menus = [
  {
    name: '工程',
    items: [
      { label: '新建角色工程', action: startNew },
      { label: '打开角色工程', action: openExisting },
      { label: '保存', key: 'Ctrl+S', action: doSave, disabled: () => !state.project },
      { sep: true },
      { label: '回到起始页', action: goHome, disabled: () => !state.project && state.view === 'welcome' },
      { label: '关闭角色工程', action: doClose, disabled: () => !state.project }
    ]
  },
  {
    name: '编辑',
    items: [
      { label: '设置', action: () => go('settings') },
      { label: '预设管理', action: () => go('presets') },
      { label: '动作库', action: () => go('poses') }
    ]
  },
  {
    name: '帮助',
    items: [
      { label: '新手帮助与模型文件', action: () => go('models') }
    ]
  },
  {
    name: '关于',
    items: [
      { label: '软件信息', action: () => go('about') }
    ]
  }
];

function onDocDown(e) {
  if (!e.target.closest('.menu-wrap')) closeMenus();
}

onMounted(() => {
  document.addEventListener('mousedown', onDocDown);
  offMax = win.onMaxState((v) => (isMax.value = v));
});
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocDown);
  if (offMax) offMax();
});
</script>

<style scoped>
.titlebar {
  height: var(--titlebar-h);
  flex: none;
  display: flex;
  align-items: center;
  background: #181818;
  border-bottom: 1px solid #2b2b2b;
  -webkit-app-region: drag;
  position: relative;
  z-index: 50;
}
.brand {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 8px 0 12px;
  min-width: 0;
  flex: none;
}
.logo {
  width: 18px;
  height: 18px;
  flex: none;
}
.brand-name {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1px;
  color: #cccccc;
}
.brand-zh {
  font-size: 12px;
  color: #8b8b8b;
  letter-spacing: 0.3px;
  margin-left: -2px;
}
.brand-sep {
  color: #5a5a5a;
  margin: 0 -2px;
}
.brand-project {
  font-size: 12.5px;
  color: var(--text-2);
  max-width: 200px;
}
.save-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4d4d4d;
  flex: none;
}
.save-dot.dirty {
  background: var(--warn);
}
.ai-title-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  margin-left: 4px;
  padding: 0 7px;
  flex: none;
  border: 1px solid #3c3c3c;
  border-radius: 3px;
  background: #242424;
  color: #d6d6d6;
  font-size: 11.5px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  -webkit-app-region: no-drag;
  transition: background 0.1s, border-color 0.1s, color 0.1s;
}
.ai-title-btn svg {
  color: #e2c08d;
  flex: none;
}
.ai-title-btn:hover:not(:disabled) {
  background: #2d2d2d;
  border-color: rgba(226, 192, 141, 0.55);
  color: #fff;
}
.ai-title-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.menus {
  display: flex;
  align-items: center;
  gap: 0;
  margin-left: 6px;
  -webkit-app-region: no-drag;
}
.menu-wrap {
  position: relative;
}
.menu-btn {
  height: 30px;
  padding: 0 9px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--text-2);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.menu-btn:hover,
.menu-btn.open {
  background: #2a2d2e;
  color: #e7e7e7;
}
.dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  min-width: 236px;
  background: #252526;
  border: 1px solid #454545;
  border-radius: 4px;
  padding: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.36);
  z-index: 100;
}
.menu-item {
  width: 100%;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 0 10px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
}
.menu-item:hover:not(:disabled) {
  background: #0078d4;
  color: #fff;
}
.menu-item:hover:not(:disabled) .mi-key {
  color: rgba(255, 255, 255, 0.8);
}
.menu-item:disabled {
  opacity: 0.4;
  cursor: default;
}
.mi-key {
  font-size: 11px;
  color: var(--text-3);
  font-family: var(--mono);
}
.menu-sep {
  height: 1px;
  background: #3c3c3c;
  margin: 4px 6px;
}

.toast-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: center;
  -webkit-app-region: no-drag;
  padding: 0 12px;
}
.toast {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 520px;
  height: 24px;
  padding: 0 10px;
  border-radius: 3px;
  font-size: 12px;
  background: #252526;
  border: 1px solid #454545;
  border-left: 2px solid var(--accent);
  color: #cccccc;
}
.toast-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
  flex: none;
}
.toast.success {
  border-left-color: var(--ok);
}
.toast.success .toast-dot {
  background: var(--ok);
}
.toast.error {
  border-left-color: var(--err);
  background: #3a1d1d;
}
.toast.error .toast-dot {
  background: var(--err);
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.14s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}

.win-notice {
  flex: none;
  padding: 0 14px 0 10px;
  font-size: 11.5px;
  letter-spacing: 0.2px;
  color: #8f8f8f;
  white-space: nowrap;
  user-select: none;
  -webkit-app-region: drag;
}
.win-notice::before {
  content: '';
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-right: 7px;
  border-radius: 50%;
  background: #4fc1ff;
  vertical-align: 1px;
  opacity: 0.8;
}

.win-btns {
  display: flex;
  height: 100%;
  flex: none;
  -webkit-app-region: no-drag;
}
.win-btn {
  width: 46px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: #b3b3b3;
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.win-btn:hover {
  background: #2a2d2e;
  color: #fff;
}
.win-btn.close:hover {
  background: #c42b1c;
  color: #fff;
}
</style>
