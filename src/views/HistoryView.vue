<template>
  <div class="history">
    <div class="h-head">
      <button class="btn ghost" @click="go('project')">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回工程
      </button>
      <div class="h-title">
        <span class="name ellipsis">{{ state.project.角色名 }}</span>
        <span class="muted">/</span>
        <span>历史记录</span>
        <span class="tag">{{ state.history.length }} 条</span>
      </div>
      <span class="spacer"></span>
      <button class="btn sm" @click="openFolder">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
          <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.4 1.5h4.6A1.5 1.5 0 0 1 14 6v5.5A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5z" />
        </svg>
        打开 history 文件夹
      </button>
    </div>

    <div v-if="!state.history.length" class="h-empty">
      <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.1">
        <rect x="4" y="3" width="16" height="18" rx="3" />
        <path d="M8 8h8M8 12h8M8 16h5" stroke-linecap="round" />
      </svg>
      <div class="t">还没有历史记录</div>
      <div class="muted">每次成功生成角色图后，都会在工程的 history 文件夹下保留一张图片和一个记录参数的 json 文件</div>
      <button class="btn primary" @click="go('project')">返回工程去生成</button>
    </div>

    <div v-else class="h-body">
      <div class="h-grid scroll">
        <div
          v-for="it in state.history"
          :key="it.id"
          class="h-card"
          :class="{ on: focus && focus.id === it.id }"
          role="button"
          tabindex="0"
          @click="select(it)"
          @keydown.enter="select(it)"
        >
          <div class="h-img">
            <img v-if="it.图片" :src="cc.fileUrl(it.图片, it.id)" :alt="it.时间" loading="lazy" />
            <div v-else class="noimg">图片缺失</div>
          </div>
          <div class="h-cap">
            <span class="mono">{{ it.时间 }}</span>
            <span v-if="it.耗时" class="h-dur">耗时 {{ it.耗时 }}</span>
          </div>
          <button class="h-del" title="删除这条历史记录" aria-label="删除这条历史记录" @click.stop="remove(it)">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
              <path d="M3 4.5h10M6.2 4.5V3.2h3.6v1.3M4.4 4.5l.6 8.1a1 1 0 0 0 1 .9h4a1 1 0 0 0 1-.9l.6-8.1M6.8 7v4M9.2 7v4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div class="h-detail" v-if="focus">
        <div class="d-img">
          <img v-if="focus.图片 && !broken" :src="cc.fileUrl(focus.图片, focus.id)" @error="broken = true" />
          <div v-else class="noimg">图片文件缺失</div>
        </div>
        <div class="d-actions">
          <button class="btn primary sm" :disabled="!focus.图片" @click="exportHistoryImage(focus)">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
              <path d="M8 2.5v7.5M5 7.2L8 10.2l3-3M2.8 11.6v1.6a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-1.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            导出图片
          </button>
          <button class="btn sm" @click="exportHistoryJson(focus)">导出参数 JSON</button>
          <button class="btn sm danger" title="删除这条历史记录" @click="remove(focus)">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
              <path d="M3 4.5h10M6.2 4.5V3.2h3.6v1.3M4.4 4.5l.6 8.1a1 1 0 0 0 1 .9h4a1 1 0 0 0 1-.9l.6-8.1M6.8 7v4M9.2 7v4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            删除
          </button>
        </div>

        <div class="d-scroll">
          <div class="d-sec">
            <div class="sec-label">生成信息</div>
            <div class="kv">
              <span class="k">生成时间</span><span class="v mono">{{ focus.时间 }}</span>
              <span class="k">生成耗时</span><span class="v mono">{{ focus.数据.耗时 || '未记录' }}</span>
              <span class="k">角色名</span><span class="v">{{ focus.数据.角色名 || state.project.角色名 }}</span>
              <template v-for="(val, k) in (focus.数据.生成参数 || {})" :key="k">
                <span class="k">{{ k }}</span><span class="v mono">{{ val }}</span>
              </template>
            </div>
          </div>

          <div class="d-sec">
            <div class="sec-label">使用的参数项</div>
            <div class="params">
              <div class="prm" v-for="(val, k) in (focus.数据.使用的参数项 || {})" :key="k">
                <span class="pk">{{ k }}</span>
                <div class="pv">
                  <template v-if="typeof val === 'object' && val !== null">
                    <span class="pname">{{ val.名称 || '无' }}</span>
                    <span class="tag mini" v-if="val.类型">{{ val.类型 }}</span>
                    <div class="prefine" v-if="val.微调">微调：{{ val.微调 }}</div>
                    <div class="ptags" v-if="val.提示词片段">{{ val.提示词片段 }}</div>
                  </template>
                  <template v-else>{{ val }}</template>
                </div>
              </div>
            </div>
          </div>

          <div class="d-sec" v-if="focus.数据.使用的素材 && focus.数据.使用的素材.length">
            <div class="sec-label">输入到工作流的参考图</div>
            <div class="refs">
              <div class="ref" v-for="(r, i) in focus.数据.使用的素材" :key="i">
                <span class="tag accent">{{ r.角色 }}</span>
                <span>{{ r.名称 }}</span>
                <span class="muted mono ellipsis">{{ r.文件 }}</span>
              </div>
            </div>
          </div>

          <div class="d-sec">
            <div class="sec-label">
              正向提示词
              <button class="copy-btn" @click="copy(focus.数据.提示词?.正向提示词)">复制</button>
            </div>
            <pre class="prompt pos">{{ focus.数据.提示词?.正向提示词 }}</pre>
          </div>
          <div class="d-sec" v-if="focus.数据.提示词?.负向提示词">
            <div class="sec-label">
              负向提示词
              <button class="copy-btn" @click="copy(focus.数据.提示词?.负向提示词)">复制</button>
            </div>
            <pre class="prompt neg">{{ focus.数据.提示词?.负向提示词 }}</pre>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { state, go, exportHistoryImage, exportHistoryJson, removeHistoryItem, dialog, notify, refreshHistory } from '../store';

const cc = window.cc;
const broken = ref(false);

const focus = computed(() => {
  const list = state.history;
  if (!list.length) return null;
  if (state.historyFocus) {
    const hit = list.find((h) => h.id === state.historyFocus);
    if (hit) return hit;
  }
  return list.find((h) => h.图片) || list[0];
});

watch(
  () => focus.value && focus.value.id,
  () => {
    broken.value = false;
  }
);

function select(it) {
  state.historyFocus = it.id;
}

async function remove(it) {
  if (!it) return;
  const r = await dialog({
    title: '删除历史记录',
    text: `确定要删除 ${it.时间 || '这条'} 的生成记录吗？\n对应的图片和参数 JSON 会一并从工程的 history 文件夹中删除，删除后无法恢复。`,
    okText: '删除',
    danger: true
  });
  if (r !== true) return;
  await removeHistoryItem(it);
}

function openFolder() {
  cc.app.openPath(`projects/${state.project.工程ID}/history`);
}

async function copy(text) {
  await cc.app.copyText(text || '');
  notify('已复制到剪贴板', 'success');
}

refreshHistory();
</script>

<style scoped>
.history {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 14px 18px 14px;
}
.h-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-soft);
}
.h-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #e0e0e0;
}
.h-title .name {
  font-weight: 600;
  font-size: 14px;
  max-width: 220px;
}
.h-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #5c5c5c;
  text-align: center;
}
.h-empty .t {
  font-size: 14px;
  color: #a0a0a0;
  font-weight: 600;
}
.h-empty .btn {
  margin-top: 8px;
}
.h-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 14px;
  padding-top: 14px;
}
.h-grid {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(164px, 1fr));
  gap: 12px;
  align-content: start;
  padding-right: 4px;
}
.h-card {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  background: #252526;
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.1s;
}
.h-card:hover {
  border-color: #4a4a4a;
}
.h-card.on {
  border-color: var(--focus);
  box-shadow: 0 0 0 1px var(--focus) inset;
}
.h-del {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  background: rgba(20, 20, 20, 0.72);
  color: #d0d0d0;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, background 0.12s, color 0.12s, border-color 0.12s;
}
.h-card:hover .h-del,
.h-card:focus-within .h-del,
.h-del:focus-visible {
  opacity: 1;
}
.h-del:hover {
  background: rgba(241, 76, 76, 0.9);
  border-color: rgba(241, 76, 76, 0.9);
  color: #fff;
}
.h-img {
  aspect-ratio: 2 / 3;
  background: #181818;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.h-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.noimg {
  color: #6e6e6e;
  font-size: 12px;
}
.h-cap {
  padding: 6px 8px;
  font-size: 11px;
  color: var(--text-3);
  text-align: center;
  border-top: 1px solid var(--border-soft);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.h-dur {
  font-size: 10.5px;
  color: var(--text-3);
}

.h-detail {
  width: 420px;
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  background: #252526;
  overflow: hidden;
}
.d-img {
  flex: none;
  height: 280px;
  background: #181818;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.d-img img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
}
.d-actions {
  flex: none;
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-soft);
  background: #202020;
}
.d-actions .btn {
  flex: 1;
}
.d-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px 16px;
}
.d-sec {
  margin-bottom: 16px;
}
.sec-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #9a9a9a;
  margin-bottom: 7px;
}
.copy-btn {
  border: 1px solid #3c3c3c;
  background: #2d2d30;
  color: var(--text-2);
  font-size: 11px;
  height: 22px;
  padding: 0 8px;
  border-radius: 2px;
  cursor: pointer;
}
.copy-btn:hover {
  background: #37373d;
  color: #fff;
}
.kv {
  display: grid;
  grid-template-columns: 86px 1fr;
  gap: 5px 10px;
  font-size: 12px;
}
.kv .k {
  color: var(--text-3);
}
.kv .v {
  color: var(--text);
  word-break: break-all;
}
.params {
  display: flex;
  flex-direction: column;
  gap: 1px;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  overflow: hidden;
}
.prm {
  display: flex;
  gap: 10px;
  padding: 6px 9px;
  background: #2a2a2b;
  font-size: 12px;
}
.prm:nth-child(even) {
  background: #232324;
}
.pk {
  width: 62px;
  flex: none;
  color: var(--text-3);
}
.pv {
  flex: 1;
  min-width: 0;
  color: var(--text);
  word-break: break-all;
}
.pname {
  margin-right: 6px;
}
.tag.mini {
  height: 16px;
  padding: 0 4px;
  font-size: 10px;
}
.prefine {
  color: #e2c08d;
  font-size: 11.5px;
  margin-top: 2px;
}
.ptags {
  color: #8b8b8b;
  font-size: 11px;
  margin-top: 2px;
  font-family: var(--mono);
  line-height: 1.55;
}
.refs {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
}
.ref {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #1f1f1f;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  padding: 5px 8px;
}
.ref .mono {
  margin-left: auto;
  max-width: 150px;
  font-size: 11px;
}
.prompt {
  margin: 0;
  padding: 9px 10px;
  border-radius: 2px;
  font-family: var(--mono);
  font-size: 11.5px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 180px;
  overflow: auto;
  user-select: text;
}
.prompt.pos {
  background: rgba(63, 185, 80, 0.08);
  border: 1px solid rgba(63, 185, 80, 0.25);
  color: #b6d7b9;
}
.prompt.neg {
  background: rgba(241, 76, 76, 0.07);
  border: 1px solid rgba(241, 76, 76, 0.25);
  color: #d9aeaa;
}
</style>
