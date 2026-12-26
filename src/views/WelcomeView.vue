<template>
  <div class="welcome scroll">
    <section class="hero">
      <div class="hero-left">
        <div class="eyebrow">AI 角色中心 · CHARACTER CENTER</div>
        <h1>欢迎使用 CharacterCenter</h1>
        <p class="sub">
          通过自定义参考图或预设参考图，完成角色外观的搭配与调整，把参数与素材转成提示词与工作流，
          交由 ComfyUI 引擎生成角色参考图，同样适合作为游戏角色图素材。
        </p>
        <div class="hero-actions">
          <button class="btn primary lg" @click="go('new')">
            <svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
            新建角色工程
          </button>
          <button class="btn lg" @click="importProject()">打开角色工程</button>
        </div>
      </div>
      <div class="hero-art">
        <div class="hero-card author-card">
          <div class="ac-kicker">关于作者</div>
          <div class="ac-sub">关注作者，获取软件更新与使用教程</div>
          <button class="ac-link" :title="LINKS.git" @click="open(LINKS.git)">
            <span class="ac-ico">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.7 7.7 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
            </span>
            <span class="ac-text">
              <span class="ac-label">作者 Git</span>
              <span class="ac-url ellipsis">{{ LINKS.git }}</span>
            </span>
            <span class="ac-go">打开 ↗</span>
          </button>
          <button class="ac-link" :title="LINKS.bilibili" @click="open(LINKS.bilibili)">
            <span class="ac-ico">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 5.2l1.7-1.7a.7.7 0 0 0-1-1L16.4 4.6c-1.4-.5-2.9-.8-4.4-.8s-3 .3-4.4.8L5.5 2.5a.7.7 0 0 0-1 1L6.2 5.2C3.9 6.6 2.4 9 2.4 12v5.2c0 2.6 2.1 4.6 4.6 4.6h10c2.6 0 4.6-2.1 4.6-4.6V12c0-3-1.5-5.4-3.8-6.8zM8 15.7a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8zm8 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8z" /></svg>
            </span>
            <span class="ac-text">
              <span class="ac-label">作者 Bilibili</span>
              <span class="ac-url ellipsis">{{ LINKS.bilibili }}</span>
            </span>
            <span class="ac-go">打开 ↗</span>
          </button>
        </div>
      </div>
    </section>

    <section class="recent">
      <div class="sec-head">
        <div class="sec-title">最近的工程</div>
        <span class="tag" v-if="state.recent.length">{{ state.recent.length }} 个</span>
        <span class="spacer"></span>
        <span class="muted small" v-if="state.recent.length">封面取自每个工程最新生成的一张角色图</span>
      </div>

      <div v-if="!state.recent.length" class="empty">
        <div class="empty-icon">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="9" cy="10" r="1.7" />
            <path d="M4 17l5-4 4 3 3-2 4 3" />
          </svg>
        </div>
        <div class="empty-title">还没有角色工程</div>
        <div class="muted">点击「新建角色工程」，输入角色名并选择类型（真人 / CG）即可开始</div>
      </div>

      <div v-else class="grid">
        <button class="proj" v-for="p in state.recent" :key="p.工程ID" @click="openProject(p.工程ID)">
          <div class="cover">
            <img
              v-if="p.封面 && !broken[p.工程ID]"
              :src="cc.fileUrl(p.封面, p.更新时间)"
              :alt="p.角色名"
              loading="lazy"
              @error="broken[p.工程ID] = true"
            />
            <div v-else class="cover-fallback">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="12" cy="10" r="2.4" />
                <path d="M7 17.5c1.2-2.4 3-3.6 5-3.6s3.8 1.2 5 3.6" />
              </svg>
              <span>尚未生成角色图</span>
            </div>
            <div class="cover-top">
              <span class="tag" :class="p.角色类型 === 'cg' ? 'purple' : 'accent'">{{ TYPE_TEXT[p.角色类型] }}</span>
            </div>
            <div class="cover-bottom">
              <div class="proj-name ellipsis">{{ p.角色名 }}</div>
              <div class="proj-meta">
                <span>{{ p.图片数量 }} 张图</span>
                <span>·</span>
                <span>{{ p.创建时间 }}</span>
              </div>
            </div>
          </div>
        </button>
      </div>
    </section>

    <footer class="foot">
      <div class="ver muted">
        数据目录：<span class="mono">{{ state.info.dataRoot }}</span> · v{{ state.info.version }}
      </div>
    </footer>
  </div>
</template>

<script setup>
import { reactive } from 'vue';
import { state, go, openProject, importProject } from '../store';
import { TYPE_TEXT } from '../lib/params';
import { LINKS } from '../lib/links';

const cc = window.cc;
const broken = reactive({});

function open(url) {
  cc.app.openExternal(url);
}
</script>

<style scoped>
.welcome {
  height: 100%;
  overflow-y: auto;
  padding: 22px 30px 0;
  background: var(--bg);
  display: flex;
  flex-direction: column;
}
.hero {
  display: flex;
  align-items: center;
  gap: 28px;
  padding: 26px 28px;
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  background: #252526;
  position: relative;
  overflow: hidden;
}
.hero-left {
  flex: 1;
  min-width: 0;
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 1.4px;
  color: var(--accent-2);
  font-weight: 600;
  margin-bottom: 10px;
}
.hero h1 {
  margin: 0 0 10px;
  font-size: 26px;
  font-weight: 600;
  letter-spacing: 0;
  color: #e7e7e7;
}
.sub {
  margin: 0 0 20px;
  max-width: 620px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.8;
}
.hero-actions {
  display: flex;
  gap: 8px;
}
.hero-art {
  width: 330px;
  flex: none;
  align-self: stretch;
  display: flex;
}
.hero-card {
  flex: 1;
  min-width: 0;
  background: #1f1f1f;
  border: 1px solid #3c3c3c;
  border-radius: 4px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ac-kicker {
  font-size: 10.5px;
  letter-spacing: 1.2px;
  font-weight: 600;
  color: var(--accent-2);
  padding: 0 2px;
}
.ac-sub {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.55;
  padding: 0 2px 2px;
}
.ac-link {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 9px;
  border: 1px solid #333333;
  border-radius: 3px;
  background: #252526;
  color: var(--text);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.1s, background 0.1s;
}
.ac-link:hover {
  border-color: var(--focus);
  background: #2a2d2e;
}
.ac-ico {
  width: 26px;
  height: 26px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  background: rgba(0, 120, 212, 0.16);
  color: #75beff;
}
.ac-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.ac-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #e7e7e7;
}
.ac-url {
  font-size: 11px;
  color: var(--link);
}
.ac-go {
  flex: none;
  font-size: 11px;
  color: var(--text-3);
}
.ac-link:hover .ac-go {
  color: #e7e7e7;
}

.recent {
  margin-top: 24px;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.sec-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}
.sec-title {
  font-size: 14px;
  font-weight: 600;
  color: #cccccc;
}
.small {
  font-size: 12px;
}

.empty {
  border: 1px dashed #3c3c3c;
  border-radius: 4px;
  padding: 44px 20px;
  text-align: center;
  color: var(--text-2);
  background: transparent;
}
.empty-icon {
  color: #5a5a5a;
  margin-bottom: 10px;
}
.empty-title {
  font-size: 13.5px;
  color: var(--text);
  margin-bottom: 5px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
  padding-bottom: 8px;
}
.proj {
  padding: 0;
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  background: #252526;
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.12s ease;
}
.proj:hover {
  border-color: var(--accent-border);
}
.cover {
  position: relative;
  aspect-ratio: 4 / 5;
  background: #1b1b1b;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cover-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #6b6b6b;
  font-size: 12px;
}
.cover-top {
  position: absolute;
  top: 8px;
  left: 8px;
}
.cover-bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 26px 11px 9px;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.8));
}
.proj-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #fff;
}
.proj-meta {
  display: flex;
  gap: 6px;
  font-size: 11.5px;
  color: #a0a0a0;
  margin-top: 2px;
}

.foot {
  margin-top: 24px;
  padding: 14px 2px 12px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  flex-wrap: wrap;
  border-top: 1px solid var(--border-soft);
}
.ver {
  font-size: 11.5px;
}
</style>
