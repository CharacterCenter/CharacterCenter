<template>
  <div class="welcome scroll">
    <!-- ============ 首屏 ============ -->
    <section class="hero">
      <!-- 装饰性工作流纹理（仅宽屏显示，纯装饰） -->
      <svg class="hero-art" viewBox="0 0 440 220" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="flowLine" x1="0" y1="0" x2="440" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#4fc1ff" stop-opacity="0" />
            <stop offset="0.4" stop-color="#4fc1ff" stop-opacity="0.6" />
            <stop offset="1" stop-color="#c586c0" stop-opacity="0.4" />
          </linearGradient>
        </defs>
        <path d="M20 158 C 80 158 96 70 168 70 S 262 158 332 158 S 404 96 428 96" stroke="url(#flowLine)" stroke-width="1.2" stroke-dasharray="3 6" />
        <circle cx="20" cy="158" r="4" fill="#4fc1ff" fill-opacity="0.65" />
        <g>
          <circle cx="168" cy="70" r="30" stroke="#4fc1ff" stroke-opacity="0.16" stroke-dasharray="2 5" />
          <circle cx="168" cy="70" r="15" fill="#1d242b" stroke="#4fc1ff" stroke-opacity="0.5" />
          <circle cx="168" cy="70" r="4" fill="#4fc1ff" fill-opacity="0.8" />
        </g>
        <g>
          <circle cx="332" cy="158" r="30" stroke="#4fc1ff" stroke-opacity="0.16" stroke-dasharray="2 5" />
          <circle cx="332" cy="158" r="15" fill="#1d242b" stroke="#c586c0" stroke-opacity="0.5" />
          <rect x="325" y="151" width="14" height="14" rx="3" stroke="#c586c0" stroke-opacity="0.75" />
        </g>
        <circle cx="428" cy="96" r="4" fill="#c586c0" fill-opacity="0.55" />
        <g stroke="#ffffff" stroke-opacity="0.10">
          <path d="M250 28h14M257 21v14" />
          <path d="M392 184h12M398 178v12" />
          <path d="M74 44h10M79 39v10" />
        </g>
        <g fill="#4fc1ff" fill-opacity="0.22">
          <circle cx="118" cy="104" r="1.6" />
          <circle cx="270" cy="98" r="1.6" />
          <circle cx="380" cy="42" r="1.6" />
        </g>
      </svg>
      <div class="hero-left">
        <div class="eyebrow">
          <span class="eb-dot"></span>
          <span>AI 角色中心</span>
          <span class="eb-sep"></span>
          <span class="eb-en">CHARACTER CENTER</span>
        </div>
        <h1>欢迎使用 <span class="grad">CharacterCenter</span></h1>
        <p class="sub">
          通过自定义参考图或预设参考图，完成角色外观的搭配与调整，把参数与素材转成提示词与工作流，
          交由 ComfyUI 引擎生成角色参考图，同样适合作为游戏角色图素材。
        </p>
        <div class="hero-actions">
          <button class="btn primary lg cta" @click="go('new')">
            <svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" /></svg>
            新建角色工程
          </button>
          <button class="btn lg cta-ghost" @click="importProject()">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
            </svg>
            打开角色工程
          </button>
        </div>
        <div class="stats">
          <div class="stat">
            <div class="stat-num">{{ state.recent.length }}</div>
            <div class="stat-label">角色工程</div>
          </div>
          <span class="stat-div"></span>
          <div class="stat">
            <div class="stat-num">{{ totalImages }}</div>
            <div class="stat-label">已生成角色图</div>
          </div>
          <span class="stat-div"></span>
          <div class="stat">
            <div class="stat-num scheme">{{ schemeText }}</div>
            <div class="stat-label">当前生成方案</div>
          </div>
        </div>
      </div>

      <aside class="author">
        <div class="author-head">
          <div class="author-mark">CC</div>
          <div class="author-titles">
            <div class="author-kicker">ABOUT THE AUTHOR</div>
            <div class="author-title">关于作者</div>
          </div>
        </div>
        <p class="author-desc">关注作者，获取软件更新与使用教程。</p>
        <div class="author-links">
          <button class="alink" :title="LINKS.git" @click="open(LINKS.git)">
            <span class="alink-ico">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.7 7.7 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
            </span>
            <span class="alink-body">
              <span class="alink-label">作者 Git 仓库</span>
              <span class="alink-url ellipsis">{{ LINKS.git }}</span>
            </span>
            <span class="alink-go">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11.5l7-7M6 4.5h5.5V10" /></svg>
            </span>
          </button>
          <button class="alink" :title="LINKS.bilibili" @click="open(LINKS.bilibili)">
            <span class="alink-ico bili">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 5.2l1.7-1.7a.7.7 0 0 0-1-1L16.4 4.6c-1.4-.5-2.9-.8-4.4-.8s-3 .3-4.4.8L5.5 2.5a.7.7 0 0 0-1 1L6.2 5.2C3.9 6.6 2.4 9 2.4 12v5.2c0 2.6 2.1 4.6 4.6 4.6h10c2.6 0 4.6-2.1 4.6-4.6V12c0-3-1.5-5.4-3.8-6.8zM8 15.7a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8zm8 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8z" /></svg>
            </span>
            <span class="alink-body">
              <span class="alink-label">作者 Bilibili</span>
              <span class="alink-url ellipsis">{{ LINKS.bilibili }}</span>
            </span>
            <span class="alink-go">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11.5l7-7M6 4.5h5.5V10" /></svg>
            </span>
          </button>
        </div>
      </aside>
    </section>

    <!-- ============ 最近的工程 ============ -->
    <section class="recent">
      <div class="sec-head">
        <span class="sec-bar"></span>
        <div class="sec-title">最近的工程</div>
        <span class="count-pill" v-if="state.recent.length">{{ state.recent.length }}</span>
        <span class="spacer"></span>
        <span class="muted small" v-if="state.recent.length">封面取自每个工程最新生成的一张角色图</span>
      </div>

      <div v-if="!state.recent.length" class="empty">
        <div class="empty-icon">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="9" cy="10" r="1.7" />
            <path d="M4 17l5-4 4 3 3-2 4 3" />
          </svg>
        </div>
        <div class="empty-title">还没有角色工程</div>
        <div class="empty-desc">点击「新建角色工程」，输入角色名并选择类型（真人 / CG）即可开始</div>
        <button class="btn primary" @click="go('new')">新建第一个角色工程</button>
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
              <div class="cf-ico">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2">
                  <rect x="3" y="4" width="18" height="16" rx="3" />
                  <circle cx="12" cy="10" r="2.4" />
                  <path d="M7 17.5c1.2-2.4 3-3.6 5-3.6s3.8 1.2 5 3.6" />
                </svg>
              </div>
              <span>尚未生成角色图</span>
            </div>
            <div class="cover-top">
              <span class="type-badge" :class="p.角色类型 === 'cg' ? 'cg' : 'person'">{{ TYPE_TEXT[p.角色类型] }}</span>
            </div>
            <div class="cover-bottom">
              <div class="proj-name ellipsis">{{ p.角色名 }}</div>
              <div class="proj-meta">
                <span>{{ p.图片数量 }} 张图</span>
                <span class="dot">·</span>
                <span>{{ p.创建时间 }}</span>
              </div>
            </div>
          </div>
        </button>
      </div>
    </section>

    <footer class="foot">
      <div class="foot-left">
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" /></svg>
        <span class="muted">数据目录</span>
        <span class="mono ellipsis">{{ state.info.dataRoot }}</span>
      </div>
      <div class="foot-right">
        <span class="mono">v{{ state.info.version }}</span>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { reactive, computed } from 'vue';
import { state, go, openProject, importProject } from '../store';
import { TYPE_TEXT } from '../lib/params';
import { LINKS } from '../lib/links';

const cc = window.cc;
const broken = reactive({});

function open(url) {
  cc.app.openExternal(url);
}

const totalImages = computed(() =>
  state.recent.reduce((sum, p) => sum + (Number(p.图片数量) || 0), 0)
);

const schemeText = computed(() => {
  const scheme = state.settings && state.settings.engine ? state.settings.engine.scheme : 'auto';
  if (scheme === 'h3') return 'MiniMax H3';
  if (scheme === 'sd15') return 'SD1.5';
  return '自动 · 优先 H3';
});
</script>

<style scoped>
.welcome {
  height: 100%;
  overflow-y: auto;
  padding: 24px 32px 0;
  background: var(--bg);
  display: flex;
  flex-direction: column;
}

/* ============================ 首屏 ============================ */
.hero {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  gap: 36px;
  padding: 34px 34px 30px;
  border: 1px solid #2f3033;
  border-radius: 10px;
  background:
    radial-gradient(620px 280px at 0% 100%, rgba(0, 120, 212, 0.16), transparent 70%),
    radial-gradient(480px 260px at 88% 0%, rgba(197, 134, 192, 0.10), transparent 70%),
    linear-gradient(160deg, #26272a 0%, #1f2022 55%, #1c1d1f 100%);
  overflow: hidden;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 12px 34px rgba(0, 0, 0, 0.28);
}
/* 细网格纹理，向下渐隐 */
.hero::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
  background-size: 28px 28px;
  -webkit-mask-image: radial-gradient(720px 420px at 22% 10%, #000 0%, transparent 78%);
  mask-image: radial-gradient(720px 420px at 22% 10%, #000 0%, transparent 78%);
  pointer-events: none;
}
/* 顶部一条亮线 */
.hero::after {
  content: '';
  position: absolute;
  top: 0;
  left: 34px;
  right: 34px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(117, 190, 255, 0.55) 30%, rgba(197, 134, 192, 0.4) 65%, transparent);
  pointer-events: none;
}
.hero-art {
  display: none;
  position: absolute;
  right: 436px;
  top: 50%;
  width: 440px;
  height: 220px;
  transform: translateY(-50%);
  pointer-events: none;
}
@media (min-width: 1720px) {
  .hero-art {
    display: block;
  }
}
.hero-left {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
}
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px 4px 10px;
  margin-bottom: 16px;
  border: 1px solid rgba(117, 190, 255, 0.26);
  border-radius: 999px;
  background: rgba(0, 120, 212, 0.14);
  color: #9cdcfe;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.6px;
}
.eb-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4fc1ff;
  box-shadow: 0 0 0 3px rgba(79, 193, 255, 0.18);
}
.eb-sep {
  width: 1px;
  height: 10px;
  background: rgba(117, 190, 255, 0.35);
}
.eb-en {
  font-size: 10.5px;
  letter-spacing: 1.4px;
  color: #75beff;
  opacity: 0.9;
}
.hero h1 {
  margin: 0 0 12px;
  font-size: 34px;
  line-height: 1.25;
  font-weight: 700;
  letter-spacing: 0.2px;
  color: #f3f3f3;
}
.grad {
  background: linear-gradient(92deg, #ffffff 0%, #9cdcfe 52%, #4fa8f5 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.sub {
  margin: 0 0 24px;
  max-width: 640px;
  color: #a8a8a8;
  font-size: 13.5px;
  line-height: 1.85;
}
.hero-actions {
  display: flex;
  gap: 10px;
  margin-bottom: 26px;
}
.cta {
  height: 36px;
  padding: 0 18px;
  font-size: 13px;
  font-weight: 600;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
}
.btn.primary.cta {
  background: linear-gradient(180deg, #1a8ce8 0%, #0e6bb0 100%);
  border: 1px solid #2e9df0;
  color: #fff;
  box-shadow: 0 6px 16px rgba(0, 120, 212, 0.32);
}
.btn.primary.cta:hover {
  background: linear-gradient(180deg, #2a9bf4 0%, #1678bf 100%);
  box-shadow: 0 8px 20px rgba(0, 120, 212, 0.42);
}
.cta-ghost {
  height: 36px;
  padding: 0 18px;
  font-size: 13px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid #3a3b3f;
  color: #d4d4d4;
  display: inline-flex;
  align-items: center;
  gap: 7px;
}
.cta-ghost:hover {
  background: rgba(255, 255, 255, 0.07);
  border-color: #4d4e53;
  color: #fff;
}
.stats {
  display: flex;
  align-items: center;
  gap: 20px;
  padding-top: 18px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  max-width: 540px;
}
.stat {
  min-width: 0;
}
.stat-num {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
  color: #f0f0f0;
  letter-spacing: 0.2px;
}
.stat-num.scheme {
  font-size: 16px;
  padding-top: 3px;
  color: #75beff;
}
.stat-label {
  margin-top: 3px;
  font-size: 11.5px;
  color: #8a8a8a;
  letter-spacing: 0.3px;
}
.stat-div {
  width: 1px;
  height: 30px;
  background: rgba(255, 255, 255, 0.08);
  flex: none;
}

/* ============================ 作者卡片 ============================ */
.author {
  position: relative;
  z-index: 1;
  width: 348px;
  flex: none;
  padding: 16px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: linear-gradient(180deg, rgba(38, 39, 43, 0.92) 0%, rgba(27, 28, 31, 0.92) 100%);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3), 0 1px 0 rgba(255, 255, 255, 0.04) inset;
  backdrop-filter: blur(8px);
}
.author-head {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 10px;
}
.author-mark {
  width: 34px;
  height: 34px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: linear-gradient(135deg, #1a8ce8 0%, #6b4fd8 100%);
  color: #fff;
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.5px;
  box-shadow: 0 4px 12px rgba(26, 140, 232, 0.35);
}
.author-kicker {
  font-size: 9.5px;
  letter-spacing: 1.3px;
  font-weight: 600;
  color: #7d8590;
}
.author-title {
  font-size: 15px;
  font-weight: 600;
  color: #f0f0f0;
  line-height: 1.35;
}
.author-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: #8f8f8f;
}
.author-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.alink {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.035);
  color: var(--text);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.14s, background 0.14s, transform 0.14s;
}
.alink:hover {
  border-color: rgba(117, 190, 255, 0.45);
  background: rgba(0, 120, 212, 0.12);
}
.alink-ico {
  width: 28px;
  height: 28px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: rgba(0, 120, 212, 0.18);
  color: #75beff;
}
.alink-ico.bili {
  background: rgba(251, 114, 153, 0.16);
  color: #fb7299;
}
.alink-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.alink-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #e7e7e7;
}
.alink-url {
  font-size: 11px;
  color: #6f9fd8;
}
.alink-go {
  flex: none;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6e6e6e;
  transition: color 0.14s, transform 0.14s;
}
.alink:hover .alink-go {
  color: #75beff;
  transform: translate(1px, -1px);
}

/* ============================ 最近的工程 ============================ */
.recent {
  margin-top: 26px;
  flex: 1 0 auto;
}
.sec-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.sec-bar {
  width: 3px;
  height: 15px;
  border-radius: 2px;
  background: linear-gradient(180deg, #4fc1ff, #0078d4);
}
.sec-title {
  font-size: 15.5px;
  font-weight: 600;
  color: #e7e7e7;
  letter-spacing: 0.2px;
}
.count-pill {
  min-width: 20px;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(0, 120, 212, 0.2);
  border: 1px solid rgba(79, 193, 255, 0.25);
  color: #75beff;
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}
.small {
  font-size: 12px;
}

.empty {
  border: 1px dashed #3a3b3f;
  border-radius: 10px;
  padding: 46px 20px 42px;
  text-align: center;
  color: var(--text-2);
  background: linear-gradient(180deg, #212224 0%, #1c1d1f 100%);
}
.empty-icon {
  width: 58px;
  height: 58px;
  margin: 0 auto 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: rgba(0, 120, 212, 0.12);
  border: 1px solid rgba(79, 193, 255, 0.18);
  color: #5a9fd8;
}
.empty-title {
  font-size: 15px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 6px;
}
.empty-desc {
  font-size: 12.5px;
  color: #8f8f8f;
  margin-bottom: 18px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(226px, 1fr));
  gap: 18px;
  padding-bottom: 10px;
}
.proj {
  padding: 0;
  border: 1px solid #2f3033;
  border-radius: 10px;
  background: #232426;
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  position: relative;
  transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}
.proj:hover {
  border-color: rgba(79, 193, 255, 0.55);
  transform: translateY(-3px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(79, 193, 255, 0.12);
}
.cover {
  position: relative;
  aspect-ratio: 4 / 5;
  background: #1a1b1d;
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
  transition: transform 0.35s ease;
}
.proj:hover .cover img {
  transform: scale(1.04);
}
.cover-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #6b6b6b;
  font-size: 12px;
  background:
    radial-gradient(240px 180px at 50% 35%, rgba(0, 120, 212, 0.10), transparent 70%),
    #1c1d1f;
  width: 100%;
  height: 100%;
  justify-content: center;
}
.cf-ico {
  width: 50px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid #313236;
  background: rgba(255, 255, 255, 0.03);
  color: #6f7a85;
}
.cover-top {
  position: absolute;
  top: 10px;
  left: 10px;
}
.type-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.4px;
  backdrop-filter: blur(6px);
}
.type-badge.person {
  background: rgba(0, 120, 212, 0.32);
  border: 1px solid rgba(117, 190, 255, 0.45);
  color: #cce8ff;
}
.type-badge.cg {
  background: rgba(158, 110, 200, 0.34);
  border: 1px solid rgba(197, 134, 192, 0.5);
  color: #f0d9ee;
}
.cover-bottom {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 34px 12px 11px;
  background: linear-gradient(180deg, transparent 0%, rgba(10, 10, 12, 0.72) 55%, rgba(10, 10, 12, 0.92) 100%);
}
.proj-name {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  letter-spacing: 0.2px;
}
.proj-meta {
  display: flex;
  gap: 6px;
  font-size: 11px;
  color: #a6a6a6;
  margin-top: 3px;
}
.proj-meta .dot {
  color: #6e6e6e;
}

/* ============================ 页脚 ============================ */
.foot {
  margin-top: 22px;
  padding: 13px 2px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-top: 1px solid #2a2b2e;
  color: #7a7a7a;
}
.foot-left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  font-size: 11.5px;
}
.foot-left .mono {
  color: #8f8f8f;
  max-width: 62vw;
}
.foot-right {
  font-size: 11px;
  color: #6e6e6e;
}
</style>
