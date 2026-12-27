<template>
  <div class="welcome scroll" :class="{ 'is-empty': !state.recent.length }">
    <div class="layout">
      <!-- ============ 左：工程列表 ============ -->
      <div class="left">
      <section class="projects">
        <div class="sec-head" v-if="state.recent.length">
          <span class="sec-bar"></span>
          <div class="sec-title">最近的工程</div>
          <span class="count-pill">{{ state.recent.length }}</span>
          <span class="spacer"></span>
          <span class="muted small">封面取自每个工程最新生成的一张角色图</span>
          <div class="view-toggle" role="group" aria-label="切换工程视图">
            <button class="vt-btn" :class="{ active: mode === 'grid' }" title="阵列视图" @click="mode = 'grid'">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="2" y="2" width="5.2" height="5.2" rx="1" /><rect x="8.8" y="2" width="5.2" height="5.2" rx="1" /><rect x="2" y="8.8" width="5.2" height="5.2" rx="1" /><rect x="8.8" y="8.8" width="5.2" height="5.2" rx="1" /></svg>
            </button>
            <button class="vt-btn" :class="{ active: mode === 'row' }" title="行视图" @click="mode = 'row'">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.2 4h11.6M2.2 8h11.6M2.2 12h11.6" /></svg>
            </button>
          </div>
        </div>

        <div v-if="!state.recent.length" class="stage">
          <div class="stage-grid" aria-hidden="true"></div>
          <div class="stage-glow g1" aria-hidden="true"></div>
          <div class="stage-glow g2" aria-hidden="true"></div>
          <div class="stage-word w1" aria-hidden="true">创作</div>
          <div class="stage-word w2" aria-hidden="true">角色</div>

          <!-- 人物剪影卡片拼贴（集合效果背景） -->
          <div class="collage" aria-hidden="true">
            <div v-for="(c, i) in collage" :key="i" class="cc-card" :class="'h-' + c.hue" :style="cardStyle(c)">
              <svg viewBox="0 0 80 100" class="cc-avatar">
                <use :href="'#av' + c.v" />
              </svg>
            </div>
          </div>
          <svg width="0" height="0" style="position: absolute" aria-hidden="true">
            <defs>
              <g id="av0">
                <circle cx="40" cy="38" r="14" />
                <path d="M12 100C13 77 25 63 40 63s27 14 28 37Z" />
                <path d="M25.5 35.5c-1-14 30-14 29 0-3-7-7-9-14.5-9s-11.5 2-14.5 9Z" />
              </g>
              <g id="av1">
                <circle cx="40" cy="38" r="14" />
                <path d="M12 100C13 77 25 63 40 63s27 14 28 37Z" />
                <path d="M25.5 35.5c-1-14 30-14 29 0-3-7-7-9-14.5-9s-11.5 2-14.5 9Z" />
                <circle cx="40" cy="19" r="7" />
              </g>
              <g id="av2">
                <circle cx="40" cy="40" r="13" />
                <path d="M12 100C13 78 25 65 40 65s27 13 28 35Z" />
                <rect x="25" y="13" width="30" height="8" rx="3" />
                <rect x="18" y="21" width="44" height="4" rx="2" />
              </g>
              <g id="av3">
                <circle cx="40" cy="38" r="13" />
                <path d="M12 100C13 77 25 64 40 64s27 13 28 36Z" />
                <path d="M25 38c-2-17 5-24 15-24s17 7 15 24l2 38H50l-1-26c-4-6-14-6-18 0l-1 26H23Z" />
              </g>
            </defs>
          </svg>

          <div class="stage-inner">
            <div class="stage-kicker">
              <span class="sk-bar"></span>
              <span>角色中心</span>
              <span class="sk-sep"></span>
              <span class="sk-en">CHARACTER CENTER</span>
            </div>
            <h1 class="stage-title">
              <span class="st-line">开始创作</span>
              <span class="st-line st-grad">你的角色</span>
            </h1>
            <div class="stage-en">START CREATING YOUR CHARACTER</div>
            <p class="stage-desc">
              选择参考图、调整角色属性与参数，交给本地 ComfyUI 引擎生成角色设定图与三视图。
            </p>
            <div class="stage-actions">
              <button class="btn primary s-cta" @click="go('new')">
                <svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
                新建第一个角色工程
              </button>
              <button class="btn s-ghost" @click="importProject()">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
                </svg>
                打开角色工程
              </button>
            </div>
            <div class="stage-tags">
              <span class="stag"><i></i>参考图驱动</span>
              <span class="stag"><i></i>多参数自由搭配</span>
              <span class="stag"><i></i>2K · 1K 输出</span>
              <span class="stag"><i></i>本地 ComfyUI 引擎</span>
            </div>
          </div>
        </div>

        <div v-else-if="mode === 'grid'" class="grid">
          <div
            class="proj"
            v-for="p in state.recent"
            :key="p.工程ID"
            role="button"
            tabindex="0"
            @click="openProject(p.工程ID)"
            @keydown.enter="openProject(p.工程ID)"
          >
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
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <circle cx="12" cy="10" r="2.4" />
                    <path d="M7 17.5c1.2-2.4 3-3.6 5-3.6s3.8 1.2 5 3.6" />
                  </svg>
                </div>
                <span>尚未生成角色图</span>
              </div>
              <span class="type-badge" :class="p.角色类型 === 'cg' ? 'cg' : 'person'">{{ TYPE_TEXT[p.角色类型] }}</span>
              <div class="card-acts">
                <button class="pact sm" title="浏览工程目录" @click.stop="openProjectDir(p.工程ID)">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
                  </svg>
                </button>
                <button class="pact sm danger" title="删除角色工程" @click.stop="deleteProjectCard(p)">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M2.5 4.2h11M6.2 4.2V2.8h3.6v1.4M4 4.2l.7 8.6c.05.6.5 1 1.1 1h4.4c.6 0 1.05-.4 1.1-1l.7-8.6M6.6 6.8v4.4M9.4 6.8v4.4" />
                  </svg>
                </button>
              </div>
            </div>
            <div class="proj-info">
              <div class="proj-name ellipsis">{{ p.角色名 }}</div>
              <div class="proj-id" :title="'工程文件夹 ID：' + p.工程ID">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
                </svg>
                <span class="pid-key">ID</span>
                <span class="pid-val mono ellipsis">{{ p.工程ID }}</span>
              </div>
              <div class="proj-meta">
                <span>{{ p.图片数量 }} 张图</span>
                <span class="dot">·</span>
                <span>{{ p.创建时间 }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="plist">
          <div class="prow" v-for="p in state.recent" :key="p.工程ID" role="button" tabindex="0" @click="openProject(p.工程ID)" @keydown.enter="openProject(p.工程ID)">
            <div class="prow-thumb">
              <img
                v-if="p.封面 && !broken[p.工程ID]"
                :src="cc.fileUrl(p.封面, p.更新时间)"
                :alt="p.角色名"
                loading="lazy"
                @error="broken[p.工程ID] = true"
              />
              <div v-else class="thumb-fallback">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <circle cx="12" cy="10" r="2.4" />
                  <path d="M7 17.5c1.2-2.4 3-3.6 5-3.6s3.8 1.2 5 3.6" />
                </svg>
              </div>
            </div>
            <div class="prow-main">
              <div class="prow-top">
                <span class="prow-name ellipsis">{{ p.角色名 }}</span>
                <span class="type-badge" :class="p.角色类型 === 'cg' ? 'cg' : 'person'">{{ TYPE_TEXT[p.角色类型] }}</span>
              </div>
              <div class="proj-id" :title="'工程文件夹 ID：' + p.工程ID">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
                </svg>
                <span class="pid-key">ID</span>
                <span class="pid-val mono ellipsis">{{ p.工程ID }}</span>
              </div>
            </div>
            <div class="prow-meta">
              <span class="pm-count">{{ p.图片数量 }} 张图</span>
              <span class="pm-dot">·</span>
              <span class="pm-time">{{ p.创建时间 }}</span>
            </div>
            <div class="prow-actions">
              <button class="pact" title="浏览工程目录" @click.stop="openProjectDir(p.工程ID)">
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
                </svg>
              </button>
              <button class="pact danger" title="删除角色工程" @click.stop="deleteProjectCard(p)">
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2.5 4.2h11M6.2 4.2V2.8h3.6v1.4M4 4.2l.7 8.6c.05.6.5 1 1.1 1h4.4c.6 0 1.05-.4 1.1-1l.7-8.6M6.6 6.8v4.4M9.4 6.8v4.4" />
                </svg>
              </button>
            </div>
            <span class="prow-go">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5" /></svg>
            </span>
          </div>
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

      <!-- ============ 右：欢迎 ============ -->
      <aside class="side">
        <div class="side-top">
          <section class="hero">
            <div class="eyebrow">
              <span class="eb-mark"></span>
              <span>AI 角色中心</span>
              <span class="eb-sep"></span>
              <span class="eb-en">CHARACTER CENTER</span>
            </div>
            <h1>欢迎使用 <span class="brand">CharacterCenter</span></h1>
            <p class="sub">
              通过自定义参考图或预设参考图，完成角色外观的搭配与调整，把参数与素材转成提示词与工作流，
              交由 ComfyUI 引擎生成角色参考图，同样适合作为游戏角色图素材。
            </p>
          </section>

          <section class="quick">
            <div class="sec-label">快速开始</div>
            <div class="hero-actions">
              <button class="btn primary cta" @click="go('new')">
                <svg width="15" height="15" viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
                新建角色工程
              </button>
              <div class="actions-row">
                <button class="btn cta-ghost" @click="importProject()">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
                  </svg>
                  打开角色工程
                </button>
                <button class="btn cta-ghost" title="在资源管理器中打开 CharacterCenterData/projects" @click="openProjectsFolder">
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
                    <path d="M1.8 6.6h12.4" />
                  </svg>
                  打开工程文件夹
                </button>
              </div>
            </div>
          </section>

          <div class="hero-spacer"></div>
        </div>

        <section class="author">
          <div class="author-head">
            <div class="author-mark">CC</div>
            <div class="author-titles">
              <div class="author-kicker">ABOUT THE AUTHOR</div>
              <div class="author-title">关于作者</div>
            </div>
          </div>
          <p class="author-desc">关注作者，获取软件更新与使用教程。</p>
          <div class="author-links">
            <button class="alink" :title="LINKS.project" @click="open(LINKS.project)">
              <span class="alink-ico repo">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 7.5L4 12l4.5 4.5" /><path d="M15.5 7.5L20 12l-4.5 4.5" /><path d="M13.2 5L10.8 19" /></svg>
              </span>
              <span class="alink-body">
                <span class="alink-label">项目地址</span>
                <span class="alink-url ellipsis">{{ LINKS.project }}</span>
              </span>
              <span class="alink-go"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5" /></svg></span>
            </button>
            <button class="alink" :title="LINKS.git" @click="open(LINKS.git)">
              <span class="alink-ico git">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.7 7.7 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
              </span>
              <span class="alink-body">
                <span class="alink-label">作者 Git</span>
                <span class="alink-url ellipsis">{{ LINKS.git }}</span>
              </span>
              <span class="alink-go"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5" /></svg></span>
            </button>
            <button class="alink" :title="LINKS.bilibili" @click="open(LINKS.bilibili)">
              <span class="alink-ico bili">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 5.2l1.7-1.7a.7.7 0 0 0-1-1L16.4 4.6c-1.4-.5-2.9-.8-4.4-.8s-3 .3-4.4.8L5.5 2.5a.7.7 0 0 0-1 1L6.2 5.2C3.9 6.6 2.4 9 2.4 12v5.2c0 2.6 2.1 4.6 4.6 4.6h10c2.6 0 4.6-2.1 4.6-4.6V12c0-3-1.5-5.4-3.8-6.8zM8 15.7a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8zm8 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8z" /></svg>
              </span>
              <span class="alink-body">
                <span class="alink-label">作者 Bilibili</span>
                <span class="alink-url ellipsis">{{ LINKS.bilibili }}</span>
              </span>
              <span class="alink-go"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5" /></svg></span>
            </button>
          </div>
        </section>
      </aside>
    </div>

  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { state, go, openProject, importProject, openProjectDir, deleteProjectCard, notify } from '../store';
import { TYPE_TEXT } from '../lib/params';
import { LINKS } from '../lib/links';

const cc = window.cc;
const broken = reactive({});
/** 左侧工程视图：grid 阵列（默认）/ row 行视图 */
const mode = ref('grid');

function open(url) {
  cc.app.openExternal(url);
}

/** 空状态背景拼贴：人物剪影卡片（位置 / 尺寸 / 旋转 / 色调 / 模糊 / 变体） */
const collage = [
  { l: '-3%', t: '6%', w: 192, r: -9, o: 0.55, b: 0, hue: 'blue', v: 0 },
  { l: '7%', t: '50%', w: 150, r: 6, o: 0.42, b: 1, hue: 'violet', v: 1 },
  { l: '1%', t: '74%', w: 126, r: -5, o: 0.34, b: 0, hue: 'teal', v: 2 },
  { l: '84%', t: '4%', w: 188, r: 8, o: 0.52, b: 0, hue: 'rose', v: 1 },
  { l: '90%', t: '34%', w: 150, r: -7, o: 0.42, b: 1, hue: 'blue', v: 0 },
  { l: '80%', t: '66%', w: 176, r: 5, o: 0.46, b: 0, hue: 'violet', v: 3 },
  { l: '42%', t: '-8%', w: 130, r: 4, o: 0.2, b: 2, hue: 'amber', v: 2 },
  { l: '56%', t: '82%', w: 118, r: -6, o: 0.16, b: 2, hue: 'teal', v: 1 }
];
function cardStyle(c) {
  return {
    left: c.l,
    top: c.t,
    width: c.w + 'px',
    opacity: c.o,
    filter: c.b ? `blur(${c.b}px)` : 'none',
    transform: `rotate(${c.r}deg)`
  };
}

async function openProjectsFolder() {
  const err = await cc.app.openPath('projects');
  if (err) notify('无法打开工程文件夹：' + err, 'error');
}
</script>

<style scoped>
.welcome {
  height: 100%;
  overflow-y: auto;
  padding: 0 0 0 32px;
  background: var(--bg);
  display: flex;
  flex-direction: column;
}

/* ============================ 左右结构 ============================ */
.layout {
  width: 100%;
  display: flex;
  align-items: stretch;
  gap: 0;
  flex: 1 0 auto;
}
.left {
  flex: 1;
  min-width: 0;
  padding: 20px 28px 0 0;
  display: flex;
  flex-direction: column;
}
.projects {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.side {
  position: sticky;
  top: 0;
  align-self: flex-start;
  width: 480px;
  height: calc(100vh - var(--titlebar-h));
  flex: none;
  display: flex;
  flex-direction: column;
  background: #232426;
  border-left: 1px solid #343537;
  overflow-y: auto;
}

/* ============================ 左：工程列表 ============================ */
.sec-head {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 24px;
  margin-bottom: 14px;
}
.sec-bar {
  width: 3px;
  height: 15px;
  background: #0078d4;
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
  border-radius: 3px;
  background: #2a2b2e;
  color: #8a8a8a;
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}
.small {
  font-size: 12px;
}
.view-toggle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid #343537;
  border-radius: 4px;
  background: #232426;
  flex: none;
}
.vt-btn {
  width: 26px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: #8a8a8a;
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.vt-btn:hover {
  color: #e7e7e7;
}
.vt-btn.active {
  background: #0078d4;
  color: #fff;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: 16px;
  padding-bottom: 12px;
}
.proj {
  padding: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid #343537;
  border-radius: 6px;
  background: #232426;
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.14s ease;
}
.proj:hover,
.proj:focus-visible {
  border-color: #4fc1ff;
  outline: none;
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
}
.cover-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #6b6b6b;
  font-size: 12px;
  background: #1c1d1f;
  width: 100%;
  height: 100%;
}
.cf-ico {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: #252628;
  color: #6f7a85;
}
.grid .type-badge {
  position: absolute;
  top: 10px;
  left: 10px;
}
.card-acts {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.12s ease;
}
.proj:hover .card-acts,
.proj:focus-within .card-acts {
  opacity: 1;
}
.proj-info {
  padding: 10px 12px 11px;
  border-top: 1px solid #2e2f31;
  min-width: 0;
}
.proj-name {
  font-size: 14px;
  font-weight: 600;
  color: #f0f0f0;
  letter-spacing: 0.2px;
}
.grid .proj-id {
  margin-top: 5px;
}
.proj-meta {
  display: flex;
  gap: 6px;
  font-size: 11px;
  color: #8f8f8f;
  margin-top: 4px;
}
.proj-meta .dot {
  color: #5f5f5f;
}
.pact.sm {
  width: 26px;
  height: 26px;
  background: rgba(24, 25, 27, 0.78);
  border-color: rgba(70, 71, 75, 0.6);
  color: #cfcfcf;
}
.pact.sm:hover {
  background: #2f3135;
  border-color: #46474b;
  color: #fff;
}
.pact.sm.danger:hover {
  background: #4a2226;
  border-color: #6b3034;
  color: #ff9a9a;
}

/* ============================ 左：空状态舞台（大字 + 剪影拼贴） ============================ */
.stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 540px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  isolation: isolate;
  background:
    radial-gradient(760px 520px at 22% 24%, rgba(0, 120, 212, 0.36), transparent 68%),
    radial-gradient(680px 480px at 82% 78%, rgba(118, 82, 214, 0.26), transparent 68%),
    linear-gradient(155deg, #1e2126 0%, #17191c 52%, #121315 100%);
}
.stage::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background: radial-gradient(ellipse 64% 66% at 50% 48%, rgba(14, 15, 17, 0.86) 0%, rgba(14, 15, 17, 0.62) 52%, rgba(14, 15, 17, 0.2) 100%);
}
.stage-grid {
  position: absolute;
  inset: 0;
  z-index: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px);
  background-size: 22px 22px;
  -webkit-mask-image: radial-gradient(ellipse at 50% 45%, #000 0%, transparent 78%);
  mask-image: radial-gradient(ellipse at 50% 45%, #000 0%, transparent 78%);
  opacity: 0.7;
}
.stage-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  z-index: 0;
  pointer-events: none;
}
.stage-glow.g1 {
  width: 300px;
  height: 300px;
  left: -70px;
  top: -80px;
  background: rgba(0, 120, 212, 0.32);
}
.stage-glow.g2 {
  width: 280px;
  height: 280px;
  right: -60px;
  bottom: -70px;
  background: rgba(120, 86, 220, 0.24);
}
.stage-word {
  position: absolute;
  z-index: 1;
  font-weight: 900;
  line-height: 0.86;
  letter-spacing: 0.04em;
  color: transparent;
  -webkit-text-stroke: 1.5px rgba(255, 255, 255, 0.1);
  pointer-events: none;
  user-select: none;
  white-space: nowrap;
}
.stage-word.w1 {
  right: -30px;
  top: -46px;
  font-size: 250px;
  transform: rotate(-6deg);
  -webkit-text-stroke-color: rgba(79, 193, 255, 0.13);
}
.stage-word.w2 {
  left: -30px;
  bottom: -70px;
  font-size: 270px;
  transform: rotate(-4deg);
  -webkit-text-stroke-color: rgba(255, 255, 255, 0.09);
}
.collage {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}
.cc-card {
  position: absolute;
  aspect-ratio: 4 / 5;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
}
.cc-card.h-blue { background: linear-gradient(160deg, #1b6fb8 0%, #0f3a68 58%, #0a1f38 100%); }
.cc-card.h-violet { background: linear-gradient(160deg, #7a55c8 0%, #402b78 58%, #1d1438 100%); }
.cc-card.h-teal { background: linear-gradient(160deg, #1e9a92 0%, #0f5456 58%, #082629 100%); }
.cc-card.h-amber { background: linear-gradient(160deg, #c98a2e 0%, #75491a 58%, #33200c 100%); }
.cc-card.h-rose { background: linear-gradient(160deg, #c2567e 0%, #6d2b4a 58%, #2f1220 100%); }
.cc-avatar {
  width: 76%;
  height: auto;
  fill: rgba(255, 255, 255, 0.72);
  margin-bottom: -2%;
}
.stage-inner {
  position: relative;
  z-index: 3;
  width: 100%;
  padding: 40px 36px;
  max-width: 920px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.stage-kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 26px;
  color: #4fc1ff;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 1px;
}
.sk-bar {
  width: 11px;
  height: 11px;
  background: #0078d4;
  flex: none;
}
.sk-sep {
  width: 1px;
  height: 12px;
  background: #4a4b4f;
}
.sk-en {
  font-size: 11px;
  letter-spacing: 1.8px;
  color: #9aa3ad;
  font-weight: 600;
}
.stage-title {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: clamp(58px, 8.2vw, 124px);
  line-height: 1.04;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #f4f7fa;
  text-shadow: 0 8px 38px rgba(0, 0, 0, 0.5);
}
.st-line {
  display: block;
}
.st-grad {
  background: linear-gradient(96deg, #6fd0ff 0%, #4fc1ff 38%, #7b9dff 72%, #9d7bff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  text-shadow: none;
  filter: drop-shadow(0 8px 26px rgba(0, 120, 212, 0.35));
}
.stage-en {
  margin-top: 24px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 6px;
  color: #7f8b97;
  padding-left: 6px;
}
.stage-desc {
  margin: 18px 0 0;
  max-width: 520px;
  font-size: 14.5px;
  line-height: 1.9;
  color: #b3bbc4;
}
.stage-actions {
  margin-top: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
}
.s-cta {
  height: 48px;
  padding: 0 28px;
  border-radius: 4px;
  font-size: 15px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  background: #0078d4;
  border: 1px solid #0078d4;
  color: #fff;
}
.s-cta:hover {
  background: #1a8ce8;
  border-color: #1a8ce8;
}
.s-ghost {
  height: 48px;
  padding: 0 24px;
  border-radius: 4px;
  font-size: 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(45, 46, 50, 0.82);
  border: 1px solid #454548;
  color: #d9d9d9;
}
.s-ghost:hover {
  background: #37383d;
  border-color: #56575b;
  color: #fff;
}
.stage-tags {
  margin-top: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
}
.stag {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 15px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.045);
  color: #c3ccd5;
  font-size: 12.5px;
  letter-spacing: 0.3px;
  white-space: nowrap;
  backdrop-filter: blur(2px);
}
.stag i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #4fc1ff;
  flex: none;
}

/* 空状态：舞台无边框、铺满整个左侧，页脚浮于背景之上 */
.welcome.is-empty {
  padding-left: 0;
}
.welcome.is-empty .left {
  position: relative;
  padding: 0;
}
.welcome.is-empty .foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  margin: 0;
  padding: 13px 24px 12px;
  border-top: none;
  background: transparent;
  z-index: 5;
  pointer-events: none;
}

.plist {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 12px;
}
.prow {
  display: flex;
  align-items: stretch;
  gap: 20px;
  width: 100%;
  height: 118px;
  padding: 0 20px 0 0;
  border: 1px solid #343537;
  border-radius: 8px;
  background: #232426;
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.prow:hover {
  border-color: #4fc1ff;
  background: #26282b;
}
.prow:focus-visible {
  outline: 1px solid #4fc1ff;
  outline-offset: 1px;
}
.prow-actions {
  flex: none;
  align-self: center;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 4px;
}
.pact {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #8f8f8f;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s, color 0.12s;
}
.pact:hover {
  background: #2f3135;
  border-color: #46474b;
  color: #e7e7e7;
}
.pact.danger:hover {
  background: #3a2224;
  border-color: #6b3034;
  color: #ff8a8a;
}
.prow-thumb {
  align-self: stretch;
  height: 100%;
  aspect-ratio: 4 / 5;
  width: auto;
  flex: none;
  border-radius: 7px 0 0 7px;
  overflow: hidden;
  background: #1a1b1d;
  border-right: 1px solid #2e2f31;
  display: flex;
  align-items: center;
  justify-content: center;
}
.prow-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.thumb-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #5e6a75;
  background: #1c1d1f;
}
.thumb-fallback svg {
  width: 26px;
  height: 26px;
}
.prow-main {
  flex: 1;
  min-width: 0;
  align-self: center;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.prow-top {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}
.prow-name {
  font-size: 16px;
  font-weight: 600;
  color: #f0f0f0;
  letter-spacing: 0.2px;
}
.type-badge {
  flex: none;
  display: inline-block;
  padding: 3px 9px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.4px;
}
.type-badge.person {
  background: #0e639c;
  color: #d6ecff;
}
.type-badge.cg {
  background: #5c3f7a;
  color: #eedffa;
}
.proj-id {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: #8a8a8a;
  font-size: 12px;
}
.pid-key {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: #6f6f6f;
  flex: none;
}
.pid-val {
  color: #9a9a9a;
  font-size: 12px;
  min-width: 0;
}
.prow-meta {
  flex: none;
  align-self: center;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #8f8f8f;
}
.prow-meta .pm-dot {
  color: #5f5f5f;
}
.prow-go {
  flex: none;
  align-self: center;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6a6a6a;
  transition: color 0.14s ease;
}
.prow:hover .prow-go {
  color: #4fc1ff;
}

/* ============================ 右：欢迎卡片 ============================ */
.side-top {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
}
.hero {
  position: relative;
  padding: 30px 30px 0;
}
.hero-spacer {
  flex: 1 1 auto;
  min-height: 24px;
}
.quick {
  padding: 24px 30px 0;
}
.sec-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.3px;
  color: #7d7d7d;
  margin-bottom: 10px;
}
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 15px;
  color: #4fc1ff;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.6px;
}
.eb-mark {
  width: 8px;
  height: 8px;
  background: #0078d4;
  flex: none;
}
.eb-sep {
  width: 1px;
  height: 10px;
  background: #4a4b4f;
}
.eb-en {
  font-size: 10px;
  letter-spacing: 1.2px;
  color: #8a8a8a;
  font-weight: 600;
}
.hero h1 {
  margin: 0 0 13px;
  font-size: 30px;
  line-height: 1.28;
  font-weight: 700;
  letter-spacing: 0.2px;
  color: #ffffff;
}
.brand {
  color: #4fc1ff;
}
.sub {
  margin: 0;
  color: #a8a8a8;
  font-size: 13px;
  line-height: 1.9;
}
.hero-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.actions-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.cta {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  font-size: 13.5px;
  font-weight: 600;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.btn.primary.cta {
  background: #0078d4;
  border: 1px solid #0078d4;
  color: #fff;
}
.btn.primary.cta:hover {
  background: #1a8ce8;
  border-color: #1a8ce8;
}
.cta-ghost {
  width: 100%;
  height: 40px;
  padding: 0 10px;
  font-size: 12.5px;
  border-radius: 4px;
  background: #2d2d30;
  border: 1px solid #454548;
  color: #d4d4d4;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.cta-ghost:hover {
  background: #37373d;
  border-color: #55565a;
  color: #fff;
}

/* ============================ 右：作者卡片 ============================ */
.author {
  flex: none;
  padding: 20px 30px 100px;
  border-top: 1px solid #2e2f31;
}
.author-head {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-bottom: 13px;
}
.author-mark {
  width: 48px;
  height: 48px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: #0078d4;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.author-kicker {
  font-size: 9.5px;
  letter-spacing: 1.4px;
  font-weight: 700;
  color: #7d7d7d;
  margin-bottom: 2px;
}
.author-title {
  font-size: 18px;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.3;
}
.author-desc {
  margin: 0 0 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid #2e2f31;
  font-size: 12.5px;
  line-height: 1.6;
  color: #9a9a9a;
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
  padding: 8px 10px;
  border: 1px solid #38393c;
  border-radius: 4px;
  background: #2a2b2e;
  color: var(--text);
  cursor: pointer;
  text-align: left;
  transition: background 0.12s, border-color 0.12s;
}
.alink:hover {
  background: #303236;
  border-color: #4a4b4f;
}
.alink-ico {
  width: 30px;
  height: 30px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: #fff;
}
.alink-ico.git {
  background: #3a4654;
}
.alink-ico.bili {
  background: #d95f90;
}
.alink-ico.repo {
  background: #2f6f5a;
}
.alink-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.alink-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #f0f0f0;
}
.alink-url {
  font-size: 11px;
  color: #8a8a8a;
}
.alink-go {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #7a7a7a;
  transition: color 0.12s;
}
.alink:hover .alink-go {
  color: #ffffff;
}

/* ============================ 页脚 ============================ */
.foot {
  width: 100%;
  margin: 20px 0 0;
  padding: 13px 2px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-top: 1px solid #2a2b2e;
  color: #7a7a7a;
  flex: none;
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

@media (max-width: 960px) {
  .layout {
    flex-direction: column-reverse;
  }
  .left {
    padding: 20px 32px 0;
  }
  .side {
    position: static;
    width: auto;
    height: auto;
    margin: 0 32px;
    border-left: none;
    border-top: 1px solid #343537;
    border-radius: 6px;
  }
  .hero-spacer {
    min-height: 0;
    flex: none;
  }
}
</style>
