<template>
  <div class="project">
    <section class="left">
      <div class="left-bar">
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
          <select class="psel" :value="poseKey" @change="onPoseChange">
            <option value="__none__">{{ poseNoneLabel }}</option>
            <option v-for="p in posePresets" :key="p.id" :value="p.id">{{ p.name }}</option>
            <option v-if="poseCur.类型 === '上传'" value="__upload__">已上传：{{ baseName(poseCur.项) }}</option>
          </select>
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
        <img
          v-if="previewRel && !imgBroken"
          class="preview-img"
          :class="{ dim: state.generating }"
          :src="cc.fileUrl(previewRel, previewVer)"
          :alt="state.project.角色名"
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
          </template>
        </div>

        <div class="float tr" v-if="previewRel && !imgBroken">
          <button class="fbtn" @click="exportCurrentImage">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
              <path d="M8 2.5v7.5M5 7.2L8 10.2l3-3M2.8 11.6v1.6a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-1.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            导出当前图片
          </button>
        </div>
        <div v-if="state.generating" class="scan"></div>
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
  </div>
</template>

<script setup>
import { computed, ref, watch, onUnmounted } from 'vue';
import { state, dirty, previewRel, generate, go, exportCurrentImage, setOutputPreset, setPoseAction, startEdit } from '../store';
import { TYPE_TEXT, CATS, imageValue, presetList, baseName } from '../lib/params';
import ParamList from '../components/ParamList.vue';
import ParamConfig from '../components/ParamConfig.vue';

const cc = window.cc;
const imgBroken = ref(false);

const SIZE_OPTS = ['2K', '1K'];

const outSize = computed(() => (state.project && state.project.输出尺寸) || '2K');
const outType = computed(() => (state.project && state.project.输出选择) || '全身正视图');

// 顶部栏动作选择：直接对应工程的「动作」参数（预设参考图）
const poseNoneLabel = (CATS.pose && CATS.pose.noneLabel) || '不指定';
const poseCur = computed(() => imageValue(state.project, 'pose'));
const posePresets = computed(() => presetList(state.presets, state.project ? state.project.角色类型 : 'person', 'pose'));
const poseKey = computed(() => {
  const v = poseCur.value;
  if (v.类型 === '预设') return String(v.项);
  if (v.类型 === '上传') return '__upload__';
  return '__none__';
});
function onPoseChange(e) {
  const v = e.target.value;
  if (v === '__upload__') return;
  setPoseAction(v);
}

watch(previewRel, () => {
  imgBroken.value = false;
});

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
    return `MiniMax H3 Image · ${h.steps || 6} 步 · ${h.megapixels || 2}MP`;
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
onUnmounted(() => clearInterval(tick));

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
.psel {
  height: 26px;
  padding: 0 24px 0 9px;
  border: 1px solid #454545;
  border-radius: 2px;
  background-color: #1e1e1e;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 10 10'%3E%3Cpath d='M2 3.5L5 6.5L8 3.5' fill='none' stroke='%239a9a9a' stroke-width='1.3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 7px center;
  color: #cccccc;
  font-size: 11.5px;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  outline: none;
}
.psel:hover,
.psel:focus {
  border-color: var(--focus);
  color: #fff;
}
.psel option {
  background: #252526;
  color: #cccccc;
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
  transition: opacity 0.2s, filter 0.2s;
}
.preview-img.dim {
  opacity: 0.72;
  filter: saturate(0.85);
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

.scan {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg, transparent 0%, rgba(0, 120, 212, 0.12) 50%, transparent 100%);
  background-size: 100% 42%;
  background-repeat: no-repeat;
  animation: scan 2.6s linear infinite;
  z-index: 2;
}
@keyframes scan {
  0% {
    background-position: 0 -60%;
  }
  100% {
    background-position: 0 160%;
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
