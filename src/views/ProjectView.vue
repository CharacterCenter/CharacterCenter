<template>
  <div class="project">
    <section class="left">
      <div class="left-bar">
        <button class="fbtn ai-fbtn" :disabled="state.generating" title="上传一张角色参考图，自动拆解为右侧参数并生成上传素材" @click="openAiDialog">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">
            <path d="M8 1.6l1.5 3.7 3.8.4-2.9 2.6.8 3.7L8 10l-3.2 2 .8-3.7-2.9-2.6 3.8-.4z" />
          </svg>
          AI 拆解
        </button>
        <button class="fbtn" @click="openHistory">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
            <circle cx="8" cy="8" r="6" />
            <path d="M8 4.6V8l2.3 1.6" stroke-linecap="round" />
          </svg>
          历史记录
          <span class="fb-cnt">{{ state.history.length }}</span>
        </button>
        <span class="bar-spacer"></span>

        <div class="pset">
          <span class="pset-label">输出尺寸</span>
          <div class="seg">
            <button
              v-for="v in SIZE_OPTS"
              :key="v"
              class="seg-btn"
              :class="{ on: outSize === v }"
              @click="setOutputPreset('输出尺寸', v)"
            >
              {{ v }}
            </button>
          </div>
        </div>

        <div class="pset">
          <span class="pset-label">动作选择</span>
          <button class="pbtn" :class="{ on: state.activeParam === 'pose' }" title="点击选择动作姿势（带有姿势参考图预览）" @click="startEdit('pose')">
            <span class="ellipsis">{{ poseText }}</span>
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M2 3.5L5 6.5L8 3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>

        <div class="pset">
          <span class="pset-label">输出选择</span>
          <button class="pbtn" :class="{ on: state.activeParam === 'output' }" :title="'点击修改输出选择'" @click="startEdit('output')">
            <span class="ellipsis">{{ outType }}</span>
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M2 3.5L5 6.5L8 3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div class="frame">
        <!-- 生成中：清空预览图，显示加载动画 -->
        <div v-if="state.generating" class="gen-loading">
          <div class="gl-vis">
            <span class="gl-ring"></span>
            <span class="gl-ring r2"></span>
            <svg class="gl-star" width="26" height="26" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
              <path d="M8 1.8l1.6 3.9 4 .4-3 2.7.9 3.9L8 10.6l-3.5 2.1.9-3.9-3-2.7 4-.4z" stroke-linejoin="round" />
            </svg>
          </div>
          <div class="gl-title">正在生成角色图…</div>
          <div class="gl-sub">{{ state.job.phase || '准备中…' }} · <span class="mono">{{ state.job.percent }}%</span></div>
          <div class="gl-track"><i :style="{ width: state.job.percent + '%' }"></i></div>
        </div>

        <img
          v-else-if="previewRel && !imgBroken"
          class="preview-img"
          :src="cc.fileUrl(previewRel, previewVer)"
          :alt="state.project.角色名"
          @load="onImgLoad"
          @error="imgBroken = true"
        />

        <div v-else class="empty" :class="{ failed: !!state.genError }">
          <template v-if="state.genError">
            <div class="err-ico">!</div>
            <div class="empty-title">生成失败</div>
            <div class="empty-msg">{{ state.genError }}</div>
            <button class="btn sm" @click="generate">重试生成</button>
          </template>
          <template v-else>
            <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.1">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="1.7" />
              <path d="M4 17l5-4 4 3 3-2 4 3" />
            </svg>
            <div class="empty-title">尚未生成角色图</div>
            <div class="empty-sub">在右侧依次「修改」各项参数（带「必选」标记的项目要先选好），完成后点击右下角「生成角色图」</div>
            <button class="btn sm ai-empty-btn" @click="openAiDialog">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">
                <path d="M8 1.6l1.5 3.7 3.8.4-2.9 2.6.8 3.7L8 10l-3.2 2 .8-3.7-2.9-2.6 3.8-.4z" />
              </svg>
              上传一张图，AI 拆解成参数与素材
            </button>
          </template>
        </div>

        <div class="float tr" v-if="previewRel && !imgBroken && !state.generating">
          <button class="fbtn" @click="exportCurrentImage">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
              <path d="M8 2.5v7.5M5 7.2L8 10.2l3-3M2.8 11.6v1.6a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-1.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            导出当前图片
          </button>
        </div>
      </div>

      <div class="img-meta">
        <template v-if="hasPreview && !state.generating">
          <span class="im-item" v-if="dims">
            <span class="im-k">尺寸</span>
            <span class="im-v mono">{{ dims.w }} × {{ dims.h }} px</span>
          </span>
          <span class="im-item" v-if="dims">
            <span class="im-k">高宽比</span>
            <span class="im-v mono">{{ ratioText }}</span>
          </span>
          <span class="im-item">
            <span class="im-k">耗时</span>
            <span class="im-v mono">{{ curDur || '未记录' }}</span>
          </span>
        </template>
        <span v-else class="im-idle">{{ state.generating ? '正在生成新预览图…' : '尚未生成预览图' }}</span>
        <span class="bar-spacer"></span>
        <button class="fbtn" title="查看当前参数对应的完整提示词（实时更新）" @click="openPrompt">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
            <path d="M5.5 4.2L1.8 8l3.7 3.8M10.5 4.2L14.2 8l-3.7 3.8" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          浏览提示词
        </button>
      </div>

      <div class="progress-wrap">
        <div v-if="state.generating" class="prog">
          <div class="prog-top">
            <span class="phase"><i class="spin"></i>{{ state.job.phase || '生成中…' }}</span>
            <span class="prog-right">
              <span class="elapsed mono">已用时 {{ elapsedText }}</span>
              <span class="pct mono">{{ state.job.percent }}%</span>
            </span>
          </div>
          <div class="bar"><i :style="{ width: state.job.percent + '%' }"></i></div>
          <div class="prog-hint">正在通过 ComfyUI 生成角色参考图，完成后自动保存到工程的 history 文件夹</div>
        </div>
        <div v-else-if="state.genError" class="err-box">
          <div class="err-head">生成失败</div>
          <div class="err-msg">{{ state.genError }}</div>
        </div>
        <div v-else class="idle">
          <span class="dot"></span>
          <span>引擎 <b>{{ engineText }}</b></span>
          <span class="muted">{{ samplerText }}</span>
          <span class="spacer"></span>
          <span class="muted">{{ lastInfo }}</span>
        </div>
      </div>
    </section>

    <aside class="right">
      <div class="r-head">
        <div class="r-title">
          <h2 class="ellipsis" :title="state.project.角色名">{{ state.project.角色名 }}</h2>
          <span class="tag" :class="state.project.角色类型 === 'cg' ? 'purple' : 'accent'">{{ TYPE_TEXT[state.project.角色类型] }}</span>
          <span class="tag" :class="dirty ? 'warn' : 'ok'">{{ dirty ? '未保存' : '已保存' }}</span>
        </div>
        <div class="r-meta">
          工程ID <span class="mono">{{ state.project.工程ID }}</span>
          <span class="sep">·</span>
          创建于 {{ state.project.创建时间 }}
        </div>
      </div>

      <div class="r-body" :class="{ 'is-config': !!state.activeParam }">
        <ParamConfig v-if="state.activeParam" :key="state.activeParam" :param-key="state.activeParam" />
        <ParamList v-else />
      </div>

      <div class="r-foot" v-if="!state.activeParam">
        <button class="btn primary gen-btn" :disabled="state.generating" @click="generate">
          <i v-if="state.generating" class="spin light"></i>
          <svg v-else width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M8 1.8l1.6 3.9 4 .4-3 2.7.9 3.9L8 10.6l-3.5 2.1.9-3.9-3-2.7 4-.4z" stroke-linejoin="round" />
          </svg>
          {{ state.generating ? '生成中 ' + state.job.percent + '%' : '生成角色图' }}
        </button>
        <div class="foot-meta">
          <span>{{ state.settings ? state.settings.comfy.host + ':' + state.settings.comfy.port : '' }}</span>
          <span class="sep">·</span>
          <span>{{ samplerText }}</span>
        </div>
      </div>
    </aside>

    <!-- 提示词浏览弹窗（实时，按当前参数构建） -->
    <div v-if="promptOpen" class="pv-overlay" @click.self="promptOpen = false">
      <div class="pv-dialog" role="dialog">
        <div class="pv-head">
          <div class="pv-title">当前参数提示词</div>
          <span class="pv-live"><i></i>实时</span>
          <span class="pv-scheme">{{ livePrompt.schemeText }}</span>
          <span class="bar-spacer"></span>
          <button class="pv-close" title="关闭" @click="promptOpen = false">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
              <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
            </svg>
          </button>
        </div>
        <div class="pv-body">
          <div class="pv-tip">提示词随右侧参数修改实时更新，内容与点击「生成角色图」时实际提交的提示词完全一致。</div>
          <div class="pv-refs" v-if="livePrompt.scheme === 'h3'">
            <div class="pv-label">
              <span>接入工作流的参考图 <span class="pv-count">按顺序对应提示词中的 &lt;Picture n&gt;</span></span>
              <span class="pv-refcnt">{{ livePrompt.refs.length }} 张</span>
            </div>
            <div v-if="livePrompt.refs.length" class="pv-reflist">
              <div class="pv-refitem" v-for="r in livePrompt.refs" :key="r.index">
                <span class="pv-refno mono">&lt;Picture {{ r.index }}&gt;</span>
                <span class="pv-refzh">{{ r.zh }}</span>
                <span class="pv-refname ellipsis" :title="r.name">{{ r.name || '—' }}</span>
                <span class="tag mini">{{ refSourceText(r.source) }}</span>
              </div>
            </div>
            <div v-else class="pv-none">
              当前没有可接入的参考图：选择带参考图的预设或上传自己的素材后，会按顺序以 &lt;Picture 1&gt;、&lt;Picture 2&gt;… 输入到 MiniMax H3 Image 工作流。
            </div>
          </div>
          <div v-if="livePrompt.error" class="pv-err">构建提示词失败：{{ livePrompt.error }}</div>
          <div v-else-if="livePrompt.loading && !livePrompt.positive" class="pv-loading">
            <i class="pv-spin"></i>正在按当前参数构建提示词…
          </div>
          <template v-else>
            <div class="pv-sec">
              <div class="pv-label">
                <span>正向提示词 <span class="pv-count">{{ posCount }} 字符</span></span>
                <button class="pv-copy" :disabled="!livePrompt.positive" @click="copyPrompt(livePrompt.positive)">复制</button>
              </div>
              <pre class="pv-text pos">{{ livePrompt.positive || '（暂无内容）' }}</pre>
            </div>
            <div class="pv-sec">
              <div class="pv-label">
                <span>负向提示词 <span class="pv-count">{{ negCount }} 字符</span></span>
                <button class="pv-copy" :disabled="!livePrompt.negative" @click="copyPrompt(livePrompt.negative)">复制</button>
              </div>
              <pre v-if="livePrompt.negative" class="pv-text neg">{{ livePrompt.negative }}</pre>
              <div v-else class="pv-none">
                {{ livePrompt.scheme === 'h3' ? 'MiniMax H3 Image 使用 CFG = 1 采样，不使用负向提示词，需要避免的内容已直接写入正向提示词。' : '当前没有负向提示词，可在「设置 → 高级设置 → 附加提示词」中补充。' }}
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onUnmounted, onMounted } from 'vue';
import { state, dirty, previewRel, generate, go, exportCurrentImage, setOutputPreset, startEdit, notify, openAiDialog } from '../store';
import { TYPE_TEXT, valueText } from '../lib/params';
import ParamList from '../components/ParamList.vue';
import ParamConfig from '../components/ParamConfig.vue';

const cc = window.cc;
const imgBroken = ref(false);

const SIZE_OPTS = ['2K', '1K'];

const outSize = computed(() => (state.project && state.project.输出尺寸) || '2K');
const outType = computed(() => (state.project && state.project.输出选择) || '全身正视图');

// 顶部栏动作选择：点击后在右侧侧边栏用参数修改页选择（带姿势参考图预览）
const poseText = computed(() => valueText(state.project, state.presets, 'pose', state.poses));

const SOURCE_TEXT = { preset: '预设', upload: '我的上传', poseLib: '动作库', missing: '已丢失' };
function refSourceText(src) {
  return SOURCE_TEXT[src] || '预设';
}

// 当前预览图的实际像素尺寸（高宽比）
const dims = ref(null);
function onImgLoad(e) {
  const img = e.target;
  if (img && img.naturalWidth && img.naturalHeight) dims.value = { w: img.naturalWidth, h: img.naturalHeight };
}
function gcd(a, b) {
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}
const COMMON_RATIOS = [
  [1, 1],
  [2, 3],
  [3, 2],
  [3, 4],
  [4, 3],
  [4, 5],
  [5, 4],
  [9, 16],
  [16, 9],
  [2, 1],
  [1, 2],
  [21, 9]
];
const ratioText = computed(() => {
  if (!dims.value) return '';
  const { w, h } = dims.value;
  const val = w / h;
  // 像素尺寸经过 32 对齐取整，先按相对误差 1.5% 匹配常见画幅比例
  let best = null;
  let bestErr = 0.015;
  for (const [rw, rh] of COMMON_RATIOS) {
    const err = Math.abs(val - rw / rh) / (rw / rh);
    if (err <= bestErr) {
      bestErr = err;
      best = `${rw}:${rh}`;
    }
  }
  if (best) return best;
  const g = gcd(w, h);
  const rw = Math.round(w / g);
  const rh = Math.round(h / g);
  if (rw <= 24 && rh <= 24) return `${rw}:${rh}`;
  return `${(w / h).toFixed(2)} : 1`;
});

watch(previewRel, () => {
  imgBroken.value = false;
  dims.value = null;
});

const hasPreview = computed(() => !!previewRel.value && !imgBroken.value);

// 当前预览图对应的历史记录（用于取耗时与提示词）
const currentRecord = computed(() => {
  const rel = previewRel.value;
  if (!rel) return null;
  return state.history.find((h) => h.图片 === rel) || null;
});
const curDur = computed(() => (currentRecord.value && currentRecord.value.耗时) || '');

// 浏览提示词弹窗：展示按当前参数实时构建的完整提示词
const promptOpen = ref(false);
const livePrompt = ref({ positive: '', negative: '', scheme: '', schemeText: '', error: '', loading: false, refs: [] });
const posCount = computed(() => (livePrompt.value.positive || '').length);
const negCount = computed(() => (livePrompt.value.negative || '').length);
let promptSeq = 0;
let promptTimer = null;

async function refreshPrompt() {
  if (!state.project) return;
  const seq = ++promptSeq;
  livePrompt.value = { ...livePrompt.value, loading: true, error: '' };
  try {
    const plain = JSON.parse(JSON.stringify(state.project));
    const r = await cc.prompt.preview({ project: plain });
    if (seq !== promptSeq) return;
    if (!r || !r.ok) {
      livePrompt.value = { ...livePrompt.value, loading: false, error: (r && r.message) || '未知错误' };
      return;
    }
    livePrompt.value = {
      positive: r.positive || '',
      negative: r.negative || '',
      scheme: r.scheme || '',
      schemeText: r.scheme === 'h3' ? 'MiniMax H3 Image' : r.scheme === 'sd15' ? 'SD1.5 + ControlNet' : '',
      error: '',
      loading: false,
      refs: Array.isArray(r.h3Refs) ? r.h3Refs : []
    };
  } catch (e) {
    if (seq === promptSeq) livePrompt.value = { ...livePrompt.value, loading: false, error: (e && e.message) || String(e) };
  }
}

// 参数（工程数据）任何变化时自动刷新实时提示词
watch(
  () => state.project,
  () => {
    clearTimeout(promptTimer);
    promptTimer = setTimeout(refreshPrompt, 120);
  },
  { deep: true }
);
onUnmounted(() => clearTimeout(promptTimer));

function openPrompt() {
  promptOpen.value = true;
  refreshPrompt();
}

async function copyPrompt(text) {
  if (!text) return;
  await cc.app.copyText(text);
  notify('已复制到剪贴板', 'success');
}
function onKey(e) {
  if (e.key === 'Escape' && promptOpen.value) {
    promptOpen.value = false;
  }
}
onMounted(() => window.addEventListener('keydown', onKey));

const previewVer = computed(() => `${state.history.length}-${previewRel.value}`);

const engineText = computed(() => {
  const c = state.settings && state.settings.comfy;
  return c ? `${c.host}:${c.port}` : '未设置';
});

const samplerText = computed(() => {
  const st = state.settings;
  if (!st) return '';
  const scheme = (st.engine && st.engine.scheme) || 'auto';
  if (scheme !== 'sd15') {
    const h = (st.engine && st.engine.h3) || {};
    const mp = outSize.value === '1K' ? 1 : 2;
    return `MiniMax H3 Image · ${h.steps || 6} 步 · ${outSize.value}（${mp}MP）`;
  }
  const s = st.sampler;
  return s ? `${s.width}×${s.height} · ${s.steps} 步 · CFG ${s.cfg}` : '';
});

const now = ref(Date.now());
let tick = null;
watch(
  () => state.generating,
  (on) => {
    clearInterval(tick);
    tick = null;
    if (on) {
      now.value = Date.now();
      tick = setInterval(() => {
        now.value = Date.now();
      }, 500);
    }
  },
  { immediate: true }
);
onUnmounted(() => {
  clearInterval(tick);
  window.removeEventListener('keydown', onKey);
});

function fmtElapsed(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${m} 分 ${String(r).padStart(2, '0')} 秒` : `${s} 秒`;
}

const elapsedText = computed(() => fmtElapsed(now.value - (state.job.startedAt || now.value)));

const lastInfo = computed(() => {
  const h = state.history[0];
  if (!h) return '尚无生成记录';
  return h.耗时 ? `最近生成 ${h.时间} · 耗时 ${h.耗时}` : `最近生成 ${h.时间}`;
});

function openHistory() {
  state.historyFocus = null;
  go('history');
}
</script>

<style scoped>
.project {
  height: 100%;
  display: flex;
  min-height: 0;
}

/* ---------------- 左侧预览 ---------------- */
.left {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 14px 14px 12px 18px;
  gap: 10px;
  background: var(--bg);
}
.left-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 38px;
  padding: 0 8px;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  background: #252526;
}
.bar-spacer {
  flex: 1;
  min-width: 0;
}
.pset {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}
.pset-label {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
}
.seg {
  display: inline-flex;
  height: 26px;
  border: 1px solid #454545;
  border-radius: 2px;
  overflow: hidden;
  background: #1e1e1e;
}
.seg-btn {
  height: 100%;
  padding: 0 10px;
  border: none;
  background: transparent;
  color: var(--text-2);
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.1s, color 0.1s;
}
.seg-btn + .seg-btn {
  border-left: 1px solid #3a3a3a;
}
.seg-btn:hover {
  color: #fff;
  background: var(--bg-hover);
}
.seg-btn.on {
  background: var(--accent-deep);
  color: #fff;
}
.pbtn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  max-width: 200px;
  padding: 0 8px 0 9px;
  border: 1px solid #454545;
  border-radius: 2px;
  background: #1e1e1e;
  color: #cccccc;
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.1s, color 0.1s;
}
.pbtn svg {
  flex: none;
  opacity: 0.7;
}
.pbtn:hover,
.pbtn.on {
  border-color: var(--focus);
  color: #fff;
}
.frame {
  flex: 1;
  min-height: 0;
  position: relative;
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background-color: #1b1b1b;
  background-image: linear-gradient(45deg, #1f1f1f 25%, transparent 25%, transparent 75%, #1f1f1f 75%),
    linear-gradient(45deg, #1f1f1f 25%, transparent 25%, transparent 75%, #1f1f1f 75%);
  background-size: 28px 28px;
  background-position: 0 0, 14px 14px;
}
.preview-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 2px;
  display: block;
}

/* 生成中的加载动画 */
.gen-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: #8a8a8a;
  padding: 20px;
  width: 100%;
  max-width: 360px;
}
.gl-vis {
  position: relative;
  width: 76px;
  height: 76px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--link);
  margin-bottom: 4px;
}
.gl-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid #343537;
  border-top-color: var(--accent);
  animation: glSpin 1.1s linear infinite;
}
.gl-ring.r2 {
  inset: 11px;
  border-color: #2c2c2e;
  border-bottom-color: var(--link);
  animation: glSpin 1.6s linear infinite reverse;
}
.gl-star {
  animation: glPulse 1.4s ease-in-out infinite;
}
.gl-title {
  font-size: 14px;
  font-weight: 600;
  color: #d7d7d7;
  letter-spacing: 0.3px;
}
.gl-sub {
  font-size: 12px;
  color: var(--text-3);
}
.gl-sub .mono {
  color: var(--link);
}
.gl-track {
  width: 220px;
  max-width: 100%;
  height: 4px;
  background: #2d2d30;
  overflow: hidden;
}
.gl-track i {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 0.35s ease;
}
@keyframes glSpin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes glPulse {
  0%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  50% {
    opacity: 1;
    transform: scale(1.06);
  }
}

/* 预览图下方信息条 */
.img-meta {
  flex: none;
  display: flex;
  align-items: center;
  gap: 16px;
  height: 34px;
  padding: 0 8px 0 12px;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  background: #252526;
  overflow: hidden;
}
.im-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  flex: none;
}
.im-k {
  font-size: 11px;
  color: var(--text-3);
}
.im-v {
  font-size: 11.5px;
  color: #d0d0d0;
}
.im-idle {
  font-size: 11.5px;
  color: var(--text-3);
}
.img-meta .fbtn {
  height: 24px;
  flex: none;
}
.img-meta .fbtn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.img-meta .fbtn:disabled:hover {
  background: #252526;
  border-color: #454545;
  color: #cccccc;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #5c5c5c;
  text-align: center;
  padding: 20px 30px;
  max-width: 520px;
}
.empty .empty-title {
  font-size: 14px;
  color: #a0a0a0;
  font-weight: 600;
}
.bottom,
.empty-sub {
  font-size: 12.5px;
  color: #777777;
  line-height: 1.7;
}
.ai-empty-btn {
  margin-top: 4px;
  gap: 6px;
}
.ai-empty-btn svg {
  color: #e2c08d;
}
.ai-fbtn svg {
  color: #e2c08d;
}
.ai-fbtn:hover:not(:disabled) {
  border-color: rgba(226, 192, 141, 0.55);
  color: #fff;
}
.ai-fbtn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.empty.failed .empty-title {
  color: var(--err-2);
}
.err-ico {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1.5px solid rgba(241, 76, 76, 0.6);
  color: var(--err-2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 19px;
  font-weight: 700;
  background: var(--err-soft);
}
.empty-msg {
  font-size: 12.5px;
  color: #d99a95;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 140px;
  overflow: auto;
  line-height: 1.7;
}

.float {
  position: absolute;
  z-index: 3;
}
.float.tr {
  right: 12px;
  top: 12px;
}
.fbtn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 9px;
  border-radius: 2px;
  border: 1px solid #454545;
  background: #252526;
  color: #cccccc;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.1s, border-color 0.1s, color 0.1s;
}
.fbtn:hover {
  background: #2a2d2e;
  border-color: var(--focus);
  color: #fff;
}
.fb-cnt {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 2px;
  background: var(--accent-deep);
  color: #fff;
  font-size: 10.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 提示词浏览弹窗 */
.pv-overlay {
  position: fixed;
  inset: 0;
  z-index: 150;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: pvFade 0.12s ease;
}
.pv-dialog {
  width: 760px;
  max-width: calc(100vw - 64px);
  max-height: calc(100vh - 120px);
  display: flex;
  flex-direction: column;
  background: #252526;
  border: 1px solid #454545;
  border-radius: 4px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
  overflow: hidden;
}
.pv-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 42px;
  padding: 0 8px 0 16px;
  background: #2d2d30;
  border-bottom: 1px solid #3c3c3c;
}
.pv-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
}
.pv-live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 19px;
  padding: 0 7px;
  border: 1px solid rgba(63, 185, 80, 0.45);
  border-radius: 2px;
  background: rgba(63, 185, 80, 0.1);
  color: #6fc37a;
  font-size: 10.5px;
  letter-spacing: 0.3px;
}
.pv-live i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #3fb950;
  animation: pvLiveDot 1.6s ease-in-out infinite;
}
@keyframes pvLiveDot {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}
.pv-scheme {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
}
.pv-tip {
  font-size: 11.5px;
  color: #8b8b8b;
  line-height: 1.6;
}
.pv-refs {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.pv-refcnt {
  font-size: 11px;
  color: var(--text-3);
  font-weight: 400;
}
.pv-reflist {
  display: flex;
  flex-direction: column;
  gap: 1px;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  overflow: hidden;
}
.pv-refitem {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  background: #2a2a2b;
  font-size: 12px;
}
.pv-refitem:nth-child(even) {
  background: #232324;
}
.pv-refno {
  flex: none;
  color: var(--link);
  font-size: 11.5px;
}
.pv-refzh {
  flex: none;
  color: #d0d0d0;
}
.pv-refname {
  flex: 1;
  min-width: 0;
  color: #8f8f8f;
  font-size: 11.5px;
}
.pv-refs .tag.mini {
  flex: none;
  height: 17px;
  padding: 0 5px;
  font-size: 10px;
}
.pv-err {
  padding: 9px 12px;
  border: 1px solid rgba(241, 76, 76, 0.45);
  background: var(--err-soft);
  color: #e0a6a1;
  font-size: 12px;
  border-radius: 2px;
  word-break: break-all;
}
.pv-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 2px;
  font-size: 12px;
  color: var(--text-3);
}
.pv-spin {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.18);
  border-top-color: var(--link);
  animation: glSpin 0.8s linear infinite;
  flex: none;
}
.pv-count {
  font-weight: 400;
  color: var(--text-3);
  margin-left: 4px;
}
.pv-none {
  padding: 10px 12px;
  border: 1px dashed #3c3c3c;
  border-radius: 2px;
  font-size: 11.5px;
  color: #858585;
  line-height: 1.65;
}
.pv-close {
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 2px;
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
}
.pv-close:hover {
  background: #3a3a3a;
  border-color: #4a4a4a;
  color: #fff;
}
.pv-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.pv-sec {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.pv-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: #9a9a9a;
}
.pv-copy {
  height: 22px;
  padding: 0 9px;
  border: 1px solid #3c3c3c;
  border-radius: 2px;
  background: #2d2d30;
  color: var(--text-2);
  font-size: 11px;
  cursor: pointer;
}
.pv-copy:hover:not(:disabled) {
  background: #37373d;
  color: #fff;
}
.pv-copy:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.pv-text {
  margin: 0;
  padding: 10px 12px;
  border-radius: 2px;
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.75;
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
}
.pv-text.pos {
  background: rgba(63, 185, 80, 0.08);
  border: 1px solid rgba(63, 185, 80, 0.25);
  color: #b6d7b9;
}
.pv-text.neg {
  background: rgba(241, 76, 76, 0.07);
  border: 1px solid rgba(241, 76, 76, 0.25);
  color: #d9aeaa;
}
@keyframes pvFade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.progress-wrap {
  flex: none;
  min-height: 72px;
  display: flex;
  align-items: center;
}
.prog {
  width: 100%;
  padding: 10px 12px 9px;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  background: #252526;
}
.prog-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.phase {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #dedede;
}
.prog-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex: none;
}
.elapsed {
  font-size: 11.5px;
  color: var(--text-3);
}
.pct {
  color: var(--link);
  font-size: 12.5px;
  min-width: 34px;
  text-align: right;
}
.bar {
  height: 6px;
  border-radius: 0;
  background: #2d2d30;
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  background: var(--accent);
  transition: width 0.35s ease;
}
.prog-hint {
  font-size: 11.5px;
  color: var(--text-3);
  margin-top: 7px;
}
.idle {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
  padding: 0 4px;
  min-height: 30px;
  flex-wrap: wrap;
}
.idle b {
  font-weight: 600;
  color: #d0d0d0;
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ok);
  flex: none;
}
.err-box {
  width: 100%;
  padding: 9px 12px;
  border-radius: 3px;
  border: 1px solid rgba(241, 76, 76, 0.45);
  background: var(--err-soft);
  max-height: 96px;
  overflow: auto;
}
.err-head {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--err-2);
  margin-bottom: 3px;
}
.err-msg {
  font-size: 12px;
  color: #e0a6a1;
  white-space: pre-wrap;
  word-break: break-all;
  line-height: 1.6;
  user-select: text;
}

/* ---------------- 右侧参数面板 ---------------- */
.right {
  width: 438px;
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: #252526;
  border-left: 1px solid #2b2b2b;
}
.r-head {
  flex: none;
  padding: 14px 16px 12px;
  border-bottom: 1px solid #2b2b2b;
}
.r-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 5px;
}
.r-title h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #e7e7e7;
  max-width: 200px;
}
.r-meta {
  font-size: 11.5px;
  color: var(--text-3);
}
.r-meta .sep,
.foot-meta .sep {
  margin: 0 5px;
  color: #5a5a5a;
}
.r-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px;
}
.r-body.is-config {
  overflow: hidden;
  padding-bottom: 10px;
}
.r-foot {
  flex: none;
  padding: 12px 14px;
  border-top: 1px solid #2b2b2b;
  background: #202020;
}
.gen-btn {
  width: 100%;
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.3px;
  border-radius: 4px;
}
.foot-meta {
  margin-top: 8px;
  text-align: center;
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.spin {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: #fff;
  display: inline-block;
  animation: spin 0.8s linear infinite;
  margin-right: 8px;
  flex: none;
}
.spin.light {
  border-color: rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
}
.phase .spin {
  margin-right: 0;
  border-color: rgba(55, 148, 255, 0.25);
  border-top-color: #3794ff;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
