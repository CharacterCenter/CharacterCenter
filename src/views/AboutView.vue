<template>
  <div class="about">
    <div class="a-head">
      <button class="btn ghost" @click="back()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="a-title">软件信息</div>
    </div>

    <div class="a-scroll scroll">
      <div class="a-wrap">
        <section class="hero">
          <svg class="hero-logo" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill="#0078d4" />
            <circle cx="12" cy="9.2" r="3.2" fill="#fff" opacity="0.95" />
            <path d="M5.6 19c1-3.3 3.4-5 6.4-5s5.4 1.7 6.4 5z" fill="#fff" opacity="0.95" />
          </svg>
          <div class="hero-main">
            <div class="hero-name">
              CharacterCenter
              <span class="hero-zh">角色中心</span>
            </div>
            <div class="hero-desc">AI 角色中心 —— 通过参考图与参数搭配，生成角色设定图、三视图等美术资产（本地 ComfyUI 引擎）。</div>
            <div class="hero-tags">
              <span class="htag">版本 {{ state.info.version || '1.0.0' }}</span>
              <span class="htag">Electron {{ state.info.electron || '-' }}</span>
              <span class="htag">GPL-3.0 License</span>
            </div>
          </div>
        </section>

        <section class="panel">
          <h2 class="p-title">基本信息</h2>
          <div class="kv">
            <div class="krow">
              <span class="k">软件名称</span>
              <span class="v">CharacterCenter · 角色中心</span>
            </div>
            <div class="krow">
              <span class="k">当前版本</span>
              <span class="v mono">{{ state.info.version || '-' }}</span>
            </div>
            <div class="krow">
              <span class="k">运行环境</span>
              <span class="v mono">Electron {{ state.info.electron || '-' }}</span>
            </div>
            <div class="krow">
              <span class="k">开源协议</span>
              <span class="v">GPL-3.0 License（GNU General Public License v3.0）</span>
            </div>
            <div class="krow">
              <span class="k">数据目录</span>
              <span class="v mono path">{{ state.info.dataRoot || '-' }}</span>
            </div>
            <div class="krow">
              <span class="k">预设目录</span>
              <span class="v mono path">{{ state.info.predefinedDir || '-' }}</span>
            </div>
          </div>
        </section>

        <section class="panel">
          <h2 class="p-title">相关链接</h2>
          <div class="links">
            <button class="lrow" @click="open(LINKS.project)">
              <span class="l-main">
                <span class="l-name">项目主页</span>
                <span class="l-url mono">{{ LINKS.project }}</span>
              </span>
              <svg class="l-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
                <path d="M6.2 3.5h6.3v6.3M12.5 3.5L3.6 12.4" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <button class="lrow" @click="open(LINKS.presetRepo)">
              <span class="l-main">
                <span class="l-name">预设仓库</span>
                <span class="l-url mono">{{ LINKS.presetRepo }}</span>
              </span>
              <svg class="l-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
                <path d="M6.2 3.5h6.3v6.3M12.5 3.5L3.6 12.4" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <button class="lrow" @click="open(LINKS.git)">
              <span class="l-main">
                <span class="l-name">作者 Git</span>
                <span class="l-url mono">{{ LINKS.git }}</span>
              </span>
              <svg class="l-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
                <path d="M6.2 3.5h6.3v6.3M12.5 3.5L3.6 12.4" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <button class="lrow" @click="open(LINKS.bilibili)">
              <span class="l-main">
                <span class="l-name">作者 Bilibili</span>
                <span class="l-url mono">{{ LINKS.bilibili }}</span>
              </span>
              <svg class="l-ico" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
                <path d="M6.2 3.5h6.3v6.3M12.5 3.5L3.6 12.4" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </section>

        <section class="panel">
          <h2 class="p-title">说明</h2>
          <p class="p">
            本软件负责管理角色工程、整理提示词与参考图，并将生成任务交给本地或局域网内的 ComfyUI 执行；预设参考图统一由预设仓库分发，
            首次安装后需在「编辑 → 设置 → 高级设置 → ⑦ 预设仓库」中拉取。
          </p>
          <p class="p">
            软件基于 Electron 与 Vue 3 构建，遵循 GPL-3.0 开源协议，欢迎在项目主页反馈问题或参与改进。
          </p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { state, back } from '../store';
import { LINKS as BASE_LINKS } from '../lib/links';

const cc = window.cc;

const LINKS = computed(() => ({
  ...BASE_LINKS,
  presetRepo:
    (state.settings && state.settings.presets && state.settings.presets.repoUrl) ||
    'https://github.com/CharacterCenter/CharacterCenter-Preset'
}));

function open(url) {
  if (url) cc.app.openExternal(url);
}
</script>

<style scoped>
.about {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 14px 22px 0;
  overflow: hidden;
}
.a-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 0 12px;
  border-bottom: 1px solid var(--border-soft);
  flex: none;
}
.a-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.a-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.a-wrap {
  max-width: 900px;
  width: 100%;
  margin: 0 auto;
  padding: 16px 0 30px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hero {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  background: #252526;
  border: 1px solid var(--border-soft);
  border-top: 3px solid var(--accent);
  border-radius: 3px;
  padding: 18px 20px;
}
.hero-logo {
  width: 46px;
  height: 46px;
  flex: none;
  margin-top: 2px;
}
.hero-main {
  min-width: 0;
}
.hero-name {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 20px;
  font-weight: 600;
  color: #f0f0f0;
  letter-spacing: 0.2px;
}
.hero-zh {
  font-size: 14px;
  font-weight: 500;
  color: #9a9a9a;
  letter-spacing: 0.5px;
}
.hero-desc {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--text-2);
}
.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.htag {
  height: 22px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  border: 1px solid #3c3c3c;
  border-radius: 2px;
  background: #1e1e1e;
  color: var(--text-2);
  font-size: 11.5px;
  font-family: var(--mono);
}
.panel {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 16px 18px;
}
.p-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.kv {
  display: flex;
  flex-direction: column;
}
.krow {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 8px 0;
  border-top: 1px solid #2d2d2d;
  font-size: 12.5px;
}
.krow:first-child {
  border-top: none;
}
.k {
  flex: none;
  width: 88px;
  color: var(--text-3);
}
.v {
  flex: 1;
  min-width: 0;
  color: #d5d5d5;
  line-height: 1.6;
  word-break: break-all;
}
.path {
  font-size: 12px;
  color: #bdbdbd;
}
.links {
  display: flex;
  flex-direction: column;
}
.lrow {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 4px;
  border: none;
  border-top: 1px solid #2d2d2d;
  background: transparent;
  color: #cccccc;
  text-align: left;
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.lrow:first-child {
  border-top: none;
}
.lrow:hover {
  background: var(--bg-hover);
  color: #fff;
}
.lrow:hover .l-ico {
  color: var(--link);
}
.l-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.l-name {
  flex: none;
  width: 104px;
  font-size: 12.5px;
  color: #d5d5d5;
}
.l-url {
  flex: 1;
  min-width: 0;
  font-size: 11.5px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.l-ico {
  flex: none;
  color: #6f6f6f;
}
.p {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.9;
}
.p + .p {
  margin-top: 8px;
}
</style>
