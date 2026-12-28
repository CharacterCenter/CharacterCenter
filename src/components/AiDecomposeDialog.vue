<template>
  <div v-if="state.ai.open" class="ai-mask" @mousedown.self="onMaskClick">
    <div class="ai-dialog" role="dialog" aria-label="使用图片生成角色参数">
      <div class="ai-head">
        <div class="ai-title">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">
            <path d="M8 1.6l1.5 3.7 3.8.4-2.9 2.6.8 3.7L8 10l-3.2 2 .8-3.7-2.9-2.6 3.8-.4z" />
          </svg>
          使用图片生成角色参数
          <span class="tag">本地 ComfyUI</span>
        </div>
        <div class="ai-sub">把一张角色图识别为右侧角色参数，并为每个部件重绘单独的素材图，自动写入「我的上传」并选中</div>
        <span class="spacer"></span>
        <button class="ai-close" title="关闭" :disabled="busy" @click="close">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
          </svg>
        </button>
      </div>

      <div class="ai-body">
        <!-- 左侧：参考图 -->
        <div class="ai-left">
          <div class="ai-source" :class="{ empty: !sourceUrl }">
            <img v-if="sourceUrl" :src="sourceUrl" alt="参考图" draggable="false" />
            <div v-else class="ai-source-empty">
              <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.1">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="9" cy="10" r="1.7" />
                <path d="M4 17l5-4 4 3 3-2 4 3" />
              </svg>
              <div>选择一张角色参考图</div>
              <div class="hint">推荐单人物、全身入镜、背景干净的正视图</div>
            </div>
            <span v-if="sourceName" class="src-badge ellipsis" :title="sourceName">{{ sourceName }}</span>
          </div>

          <div class="ai-src-actions">
            <label class="btn sm primary file-btn" :class="{ disabled: busy }">
              选择本地图片
              <input ref="fileInput" type="file" accept="image/png,image/jpeg" :disabled="busy" @change="onPick" />
            </label>
            <button v-if="hasPreview && !state.ai.source.usePreview" class="btn sm" :disabled="busy" @click="usePreview">
              使用当前预览图
            </button>
            <button v-if="state.ai.source.usePreview" class="btn sm" :disabled="busy" @click="clearSource">
              改选本地图片
            </button>
          </div>

          <div class="ai-tips">
            <div class="tip-title">流程说明</div>
            <ol>
              <li>本地视觉模型识别角色属性，以及头饰、发型、脸、上下装 / 裙子、腿部穿着、鞋子等部件。</li>
              <li>用 MiniMax H3 Image 以原图为参考，逐部件重绘成干净的单品素材图（约 20 秒一件）。</li>
              <li>素材保存到工程对应上传目录，并写回右侧参数、自动选中为「我的上传」。</li>
            </ol>
            <div class="tip-warn">将覆盖当前工程的年龄、性别、人种、肤色、地区、身高、服装类型、腿部，以及头饰 / 发型 / 脸 / 上装 / 下装 / 裙子 / 腿部穿着 / 鞋子和动作微调；未识别到的部件会清空为「无」。</div>
          </div>
        </div>

        <!-- 右侧：进度与结果 -->
        <div class="ai-right">
          <!-- 已更换参考图但尚未生成：旧记录继续展示 -->
          <div v-if="result && dirtySource" class="ai-pending">
            <b>已更换参考图，尚未生成。</b>
            下方仍展示上次的生成记录（已缓存在工程中），点击右下角「{{ state.ai.source.usePreview ? '用预览图生成' : '用新图片生成' }}」后才会被新结果覆盖。
          </div>

          <!-- 错误 -->
          <div v-if="state.ai.error" class="ai-error">
            <div class="ae-title">生成失败</div>
            <div class="ae-msg">{{ state.ai.error }}</div>
            <div class="ae-hint">请检查 ComfyUI 服务器与模型后重试；下方「我的上传」中已有素材不受影响。</div>
          </div>

          <!-- 运行中 -->
          <template v-if="busy">
            <div class="run-card">
              <div class="run-top">
                <span class="run-phase"><i class="spin"></i>{{ state.ai.phase || '处理中…' }}</span>
                <span class="run-pct mono">{{ state.ai.percent }}%</span>
              </div>
              <div class="run-bar"><i :style="{ width: state.ai.percent + '%' }"></i></div>
              <div class="run-hint">正在通过本地 ComfyUI 识别并重绘素材，请不要关闭窗口，整个过程通常需要 1–3 分钟。</div>
            </div>
          </template>

          <!-- 识别出的属性 -->
          <div v-if="analysisChips.length" class="ai-sec">
            <div class="sec-label">识别出的角色属性</div>
            <div class="chips">
              <span v-for="c in analysisChips" :key="c.k" class="chip">
                <b>{{ c.k }}</b>{{ c.v }}
              </span>
            </div>
          </div>

          <!-- 部件素材 -->
          <div v-if="assetList.length || result" class="ai-sec grow">
            <div class="sec-label">
              {{ result ? '已生成的素材（' + assetList.length + '）' : '正在生成素材（' + assetList.length + '）' }}
              <span v-if="result && result.elapsed" class="muted mini">耗时 {{ result.elapsed }} 秒</span>
            </div>
            <div v-if="assetList.length" class="asset-grid">
              <div v-for="a in assetList" :key="a.rel" class="asset-card" :title="a.desc">
                <div class="asset-img">
                  <img :src="cc.fileUrl(a.rel)" :alt="a.zh" loading="lazy" draggable="false" />
                  <span v-if="a.fallback" class="fb-tag">原图裁切</span>
                </div>
                <div class="asset-name">{{ a.zh }}</div>
                <div class="asset-desc ellipsis-2">{{ a.desc || '—' }}</div>
              </div>
            </div>
            <div v-else class="asset-empty">素材将在「识别完成」后逐个出现在这里。</div>
          </div>

          <!-- 未开始 -->
          <div v-if="!busy && !result && !state.ai.error" class="ai-idle">
            <div class="idle-art">
              <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                <rect x="4" y="3" width="7" height="9" rx="2" />
                <rect x="13" y="3" width="7" height="5" rx="2" />
                <rect x="13" y="10" width="7" height="9" rx="2" />
                <rect x="4" y="14" width="7" height="5" rx="2" />
              </svg>
            </div>
            <div class="idle-title">选好图片后点击「开始生成」</div>
            <div class="idle-desc">
              如果是刚刚生成的角色图，可以直接使用「当前预览图」；也可以选择任意一张本地角色图片。生成完成后右侧参数会自动更新，所有素材都会出现在「我的上传」里并处于选中状态。
            </div>
          </div>

          <!-- 完成后的提示与警告 -->
          <template v-if="result">
            <div v-if="result.analysis" class="ai-done">
              <div class="done-title">{{ showOldStyle ? '上次生成的角色参数与素材（已缓存在工程中）' : '已生成角色参数，已写入工程' }}</div>
              <div class="done-desc">
                <template v-if="showOldStyle">右侧参数与「我的上传」中的素材都已保存在工程里，下次打开仍会保留；选择新图片并重新生成后才会覆盖。</template>
                <template v-else>年龄、性别、人种、肤色、地区、身高、服装类型、腿部已按识别结果更新；已生成的素材已设为「我的上传」并选中。可在右侧参数列表里继续微调或替换。</template>
              </div>
              <div v-if="partSummary.length" class="part-lines">
                <div v-for="p in partSummary" :key="p.key" class="part-line" :class="{ off: !p.present }">
                  <span class="pl-name">{{ p.zh }}</span>
                  <span class="pl-desc ellipsis">{{ p.present ? p.desc || '已识别' : '未识别到' }}</span>
                </div>
              </div>
            </div>
            <div v-if="result.warnings && result.warnings.length" class="ai-warn">
              <div class="aw-title">提示</div>
              <div v-for="(w, i) in result.warnings" :key="i" class="aw-line">· {{ w }}</div>
            </div>
          </template>
        </div>
      </div>

      <div class="ai-foot">
        <button class="btn gh" :disabled="busy" @click="close">{{ result ? '完成' : '取消' }}</button>
        <span class="spacer"></span>
        <template v-if="result">
          <button v-if="canStart" class="btn primary" :disabled="busy" @click="start">
            {{ dirtySource ? (state.ai.source.usePreview ? '用预览图生成' : '用新图片生成') : '再次生成' }}
          </button>
          <button v-else class="btn primary" :disabled="busy" @click="pickNew">选择新图片重新生成</button>
        </template>
        <button v-else class="btn primary" :disabled="!canStart" @click="start">
          <i v-if="busy" class="spin light"></i>
          {{ busy ? '生成中…' : '开始生成' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import {
  state,
  closeAiDialog,
  setAiSourceFile,
  useAiPreviewSource,
  clearAiSource,
  runAiDecompose,
  notify,
  previewRel
} from '../store';

const cc = window.cc;
const fileInput = ref(null);

const busy = computed(() => state.ai.running);
const result = computed(() => state.ai.result);
const sourceUrl = computed(() => (state.ai.source && state.ai.source.url) || '');
const sourceName = computed(() => (state.ai.source && state.ai.source.name) || '');
const hasPreview = computed(() => !!previewRel.value && !!state.project);
const dirtySource = computed(() => !!state.ai.sourceDirty);
const showOldStyle = computed(() => !!result.value && (!!result.value.restored || dirtySource.value));
const canStart = computed(() => {
  if (busy.value) return false;
  const s = state.ai.source || {};
  return !!(s.path || (s.usePreview && previewRel.value));
});

const analysisChips = computed(() => {
  const a = state.ai.analysis;
  if (!a) return [];
  return [
    { k: '年龄', v: a.age },
    { k: '性别', v: a.gender },
    { k: '人种', v: a.race },
    { k: '肤色', v: a.skin },
    { k: '地区', v: a.region },
    { k: '身高', v: a.height + ' cm' },
    { k: '服装类型', v: a.outfitType },
    { k: '腿部', v: a.legs }
  ];
});

const assetList = computed(() => {
  if (result.value && result.value.assets) return result.value.assets;
  return state.ai.assets || [];
});

const partSummary = computed(() => {
  const r = result.value;
  if (!r || !r.analysis || !Array.isArray(r.analysis.parts)) return [];
  return r.analysis.parts;
});

function close() {
  if (busy.value) return;
  closeAiDialog();
}

function onMaskClick() {
  if (busy.value) return;
  closeAiDialog();
}

function onPick(e) {
  const file = e.target.files && e.target.files[0];
  if (file) setAiSourceFile(file);
  // 允许重复选择同一文件
  e.target.value = '';
}

function usePreview() {
  useAiPreviewSource();
}

function clearSource() {
  clearAiSource();
  if (fileInput.value) fileInput.value.click();
}

function pickNew() {
  if (busy.value) return;
  if (fileInput.value) fileInput.value.click();
}

async function start() {
  if (busy.value) return;
  if (!canStart.value) {
    if (!sourceUrl.value) notify('请先选择一张角色参考图', 'error');
    return;
  }
  await runAiDecompose();
}

// 打开对话框时重置文件选择框
watch(
  () => state.ai.open,
  (v) => {
    if (v && fileInput.value) fileInput.value.value = '';
  }
);
</script>

<style scoped>
.ai-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.ai-dialog {
  width: min(1060px, 94vw);
  height: min(700px, 90vh);
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 6px;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.ai-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--border-soft);
}
.ai-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 15px;
  font-weight: 600;
  color: #e9e9e9;
  flex: none;
}
.ai-title .tag {
  font-size: 10.5px;
  font-weight: 500;
  color: #9bb8e6;
  background: rgba(0, 120, 212, 0.16);
  border: 1px solid rgba(0, 120, 212, 0.35);
  border-radius: 2px;
  padding: 1px 6px;
  margin-left: 2px;
}
.ai-sub {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ai-close {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ai-close:hover:not(:disabled) {
  background: var(--bg-hover);
  color: #fff;
}
.ai-close:disabled {
  opacity: 0.4;
  cursor: default;
}
.ai-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 18px;
  padding: 16px 20px 12px;
}
.ai-left {
  width: 40%;
  max-width: 390px;
  min-width: 260px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}
.ai-source {
  position: relative;
  flex: 1;
  min-height: 0;
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  background: var(--bg-deep);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.ai-source.empty {
  border-style: dashed;
  border-color: var(--border);
}
.ai-source img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
}
.ai-source-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--text-3);
  font-size: 13px;
  text-align: center;
  padding: 20px;
}
.ai-source-empty .hint {
  font-size: 11.5px;
  color: var(--text-4);
}
.src-badge {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  max-width: calc(100% - 16px);
  font-size: 11px;
  color: #e2e2e2;
  background: rgba(0, 0, 0, 0.62);
  border-radius: 2px;
  padding: 3px 8px;
  text-align: center;
}
.ai-src-actions {
  display: flex;
  gap: 8px;
  flex: none;
}
.ai-src-actions .btn {
  flex: 1;
  justify-content: center;
}
.file-btn {
  position: relative;
  overflow: hidden;
  cursor: pointer;
}
.file-btn input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
  width: 100%;
  height: 100%;
}
.file-btn.disabled {
  opacity: 0.5;
  pointer-events: none;
}
.ai-tips {
  flex: none;
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  background: #202021;
  padding: 10px 12px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.65;
  overflow-y: auto;
  max-height: 180px;
}
.ai-tips .tip-title {
  font-size: 12px;
  color: var(--text-2);
  font-weight: 600;
  margin-bottom: 4px;
}
.ai-tips ol {
  margin: 0 0 8px;
  padding-left: 16px;
}
.ai-tips .tip-warn {
  color: #d7ba7d;
  background: rgba(204, 167, 0, 0.07);
  border: 1px solid rgba(204, 167, 0, 0.22);
  border-radius: 2px;
  padding: 6px 8px;
  line-height: 1.6;
}
.ai-right {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding-right: 2px;
}
.run-card {
  flex: none;
  border: 1px solid rgba(0, 120, 212, 0.32);
  background: rgba(0, 120, 212, 0.08);
  border-radius: 4px;
  padding: 12px 14px;
}
.run-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.run-phase {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: #e6e6e6;
  font-weight: 600;
}
.run-pct {
  font-size: 13px;
  color: #9ccbff;
}
.run-bar {
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.09);
  margin: 9px 0 7px;
  overflow: hidden;
}
.run-bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #0e639c, #3aa0ff);
  transition: width 0.3s ease;
}
.run-hint {
  font-size: 11.5px;
  color: var(--text-3);
}
.ai-sec {
  flex: none;
}
.ai-sec.grow {
  flex: none;
}
.sec-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
  margin-bottom: 8px;
}
.sec-label .mini {
  font-size: 11px;
  font-weight: 400;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  font-size: 12px;
  color: #dcdcdc;
  background: #2d2d30;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 4px 9px;
}
.chip b {
  color: var(--text-3);
  font-weight: 500;
  margin-right: 5px;
}
.asset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
  gap: 9px;
}
.asset-card {
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  background: #202021;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.asset-img {
  position: relative;
  aspect-ratio: 1 / 1;
  background: #151516;
  overflow: hidden;
}
.asset-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.fb-tag {
  position: absolute;
  left: 5px;
  top: 5px;
  font-size: 10px;
  color: #1b1b1b;
  background: #e7c35a;
  border-radius: 2px;
  padding: 1px 5px;
}
.asset-name {
  font-size: 12px;
  font-weight: 600;
  color: #e3e3e3;
  padding: 6px 8px 2px;
}
.asset-desc {
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.45;
  padding: 0 8px 7px;
  word-break: break-word;
}
.ellipsis-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.asset-empty {
  font-size: 12px;
  color: var(--text-3);
  border: 1px dashed var(--border);
  border-radius: 4px;
  padding: 18px;
  text-align: center;
}
.ai-idle {
  flex: none;
  min-height: 300px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  text-align: center;
  padding: 20px 28px;
  color: var(--text-3);
  border: 1px dashed var(--border-soft);
  border-radius: 4px;
}
.idle-art {
  color: var(--text-4);
}
.idle-title {
  font-size: 14px;
  font-weight: 600;
  color: #dedede;
}
.idle-desc {
  font-size: 12px;
  line-height: 1.7;
  max-width: 430px;
}
.ai-error {
  flex: none;
  border: 1px solid rgba(241, 76, 76, 0.4);
  background: var(--err-soft);
  border-radius: 4px;
  padding: 12px 14px;
}
.ai-pending {
  flex: none;
  border: 1px solid rgba(204, 167, 0, 0.35);
  background: rgba(204, 167, 0, 0.08);
  border-radius: 4px;
  padding: 9px 12px;
  font-size: 12px;
  color: #d7ba7d;
  line-height: 1.65;
}
.ai-pending b {
  color: #e8cf9a;
  font-weight: 600;
}
.ae-title {
  font-size: 13px;
  font-weight: 600;
  color: #ff9b8a;
}
.ae-msg {
  font-size: 12.5px;
  color: #f3c1ba;
  margin-top: 4px;
  word-break: break-word;
  line-height: 1.6;
}
.ae-hint {
  font-size: 11.5px;
  color: var(--text-3);
  margin-top: 6px;
}
.ai-done {
  flex: none;
  border: 1px solid rgba(63, 185, 80, 0.32);
  background: var(--ok-soft);
  border-radius: 4px;
  padding: 12px 14px;
}
.done-title {
  font-size: 13px;
  font-weight: 600;
  color: #9be49e;
}
.done-desc {
  font-size: 12px;
  color: #c6d9c7;
  line-height: 1.65;
  margin-top: 4px;
}
.part-lines {
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px solid rgba(63, 185, 80, 0.18);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.part-line {
  display: flex;
  gap: 8px;
  font-size: 11.5px;
  color: #cfd6cf;
  min-width: 0;
}
.part-line.off {
  color: var(--text-4);
}
.pl-name {
  flex: none;
  width: 64px;
  color: var(--text-3);
}
.pl-desc {
  flex: 1;
  min-width: 0;
}
.ai-warn {
  flex: none;
  border: 1px solid rgba(204, 167, 0, 0.3);
  background: rgba(204, 167, 0, 0.07);
  border-radius: 4px;
  padding: 10px 12px;
  font-size: 11.5px;
  color: #d7ba7d;
  line-height: 1.6;
}
.aw-title {
  font-weight: 600;
  margin-bottom: 3px;
}
.ai-foot {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--border-soft);
}
.ai-foot .btn {
  min-width: 96px;
  height: 34px;
  justify-content: center;
}
.ai-foot .btn.gh {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-2);
}
.ai-foot .btn.gh:hover:not(:disabled) {
  background: var(--bg-hover);
  color: #fff;
}
.btn.disabled,
.btn:disabled {
  opacity: 0.45;
  cursor: default;
}
.spacer {
  flex: 1;
}
</style>
