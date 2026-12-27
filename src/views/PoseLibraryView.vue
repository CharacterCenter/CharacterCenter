<template>
  <div class="poses">
    <div class="p-head">
      <button class="btn ghost" @click="goBack">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="p-title">动作库</div>
      <span class="count-pill" v-if="state.poses.length">{{ state.poses.length }}</span>
      <span class="p-sub">用 3D 素描人偶摆出的动作姿势，可新建、编辑、重命名与删除</span>
      <span class="spacer"></span>
      <button class="btn sm" @click="cc.poses.openFolder()">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
          <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.4 1.5h4.6A1.5 1.5 0 0 1 14 6v5.5A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5z" />
        </svg>
        打开动作库文件夹
      </button>
      <button class="btn primary sm" @click="createPose">
        <svg width="13" height="13" viewBox="0 0 16 16"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
        新建动作
      </button>
    </div>

    <div class="p-scroll scroll">
      <!-- 空状态 -->
      <div v-if="!state.poses.length" class="empty">
        <div class="empty-art">
          <svg width="76" height="76" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="32" cy="12" r="6" />
            <path d="M32 18v16" />
            <path d="M20 25l12 4 12-4" />
            <path d="M20 25l-5 14M44 25l5 14" />
            <path d="M32 34l-7 16M32 34l7 16" />
            <path d="M25 50l-3 6M39 50l3 6" />
          </svg>
        </div>
        <div class="empty-title">动作库还是空的</div>
        <div class="empty-desc">
          新建一个动作，在 3D 交互窗口里拖动调整素描人偶的各个关节与镜头角度，保存后会生成一张预览图并保存在这里。
        </div>
        <button class="btn primary empty-btn" @click="createPose">
          <svg width="14" height="14" viewBox="0 0 16 16"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          新建第一个动作
        </button>
        <div class="empty-path">动作库保存在 <span class="mono">CharacterCenterData/poses/</span></div>
      </div>

      <!-- 动作列表 -->
      <div v-else class="grid">
        <div class="card" v-for="p in state.poses" :key="p.id">
          <button class="thumb" :title="'编辑动作：' + p.name" @click="edit(p)">
            <img v-if="p.preview" :src="cc.fileUrl(p.preview, p.updatedAt)" :alt="p.name" loading="lazy" draggable="false" />
            <span v-else class="noimg">暂无预览图</span>
            <span class="thumb-mask">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9.5 3.2l3.3 3.3M3 13l.9-3.6L11 2.3a1.2 1.2 0 0 1 1.7 0l1 1a1.2 1.2 0 0 1 0 1.7l-7.1 7.1z" />
              </svg>
              编辑动作
            </span>
          </button>
          <div class="c-body">
            <div class="c-name ellipsis" :title="p.name">{{ p.name }}</div>
            <div class="c-meta">{{ shortTime(p.updatedAt) }}</div>
          </div>
          <div class="c-actions">
            <button class="mini-btn" @click="edit(p)">编辑</button>
            <button class="mini-btn" @click="startRename(p)">重命名</button>
            <button class="mini-btn danger" @click="remove(p)">删除</button>
          </div>
        </div>

        <button class="card add" @click="createPose">
          <div class="add-ico">
            <svg width="22" height="22" viewBox="0 0 16 16"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg>
          </div>
          <div class="add-t">新建动作</div>
          <div class="add-s">3D 摆姿 · 自动生成预览图</div>
        </button>
      </div>
    </div>

    <!-- 重命名弹层 -->
    <div class="edit-mask" v-if="renaming" @mousedown.self="renaming = null">
      <div class="edit-box">
        <div class="e-title">重命名动作</div>
        <div class="e-preview" v-if="renaming.preview">
          <img :src="cc.fileUrl(renaming.preview, renaming.updatedAt)" :alt="renaming.name" />
        </div>
        <div class="field">
          <label>动作名称</label>
          <input
            ref="renameInput"
            v-model="renameText"
            class="input"
            maxlength="30"
            placeholder="例如：抬手打招呼"
            @keydown.enter="confirmRename"
            @keydown.esc="renaming = null"
            @keydown.stop
          />
        </div>
        <div class="e-actions">
          <button class="btn ghost" @click="renaming = null">取消</button>
          <span class="spacer"></span>
          <button class="btn primary" :disabled="!renameText.trim()" @click="confirmRename">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue';
import { state, go, refreshPoses, openPoseEditor, renamePose, removePose, dialog, notify } from '../store';

const cc = window.cc;
const renaming = ref(null);
const renameText = ref('');
const renameInput = ref(null);

onMounted(async () => {
  await refreshPoses();
});

function goBack() {
  const prev = state.prevView;
  go(prev && prev !== 'poses' && prev !== 'pose-edit' ? prev : 'welcome');
}

function createPose() {
  openPoseEditor(null);
}

function edit(p) {
  openPoseEditor(p);
}

function startRename(p) {
  renaming.value = p;
  renameText.value = p.name;
  nextTick(() => {
    if (renameInput.value) {
      renameInput.value.focus();
      renameInput.value.select();
    }
  });
}

async function confirmRename() {
  const p = renaming.value;
  if (!p) return;
  const name = renameText.value.trim();
  if (!name) return;
  if (name === p.name) {
    renaming.value = null;
    return;
  }
  const ok = await renamePose(p.id, name);
  if (ok) renaming.value = null;
}

async function remove(p) {
  const r = await dialog({
    title: '删除动作',
    text: `确定要删除动作「${p.name}」吗？\n对应的预览图会一并从动作库文件夹中删除，删除后无法恢复。`,
    okText: '删除',
    danger: true
  });
  if (r !== true) return;
  await removePose(p.id);
}

function shortTime(s) {
  if (!s) return '';
  return String(s).slice(0, 16);
}
</script>

<style scoped>
.poses {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 14px 22px 0;
}
.p-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-soft);
}
.p-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.count-pill {
  height: 18px;
  min-width: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: rgba(79, 193, 255, 0.16);
  color: #7ec8ff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  font-family: var(--mono);
}
.p-sub {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.p-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 2px 24px;
}

/* 空状态 */
.empty {
  height: 100%;
  min-height: 420px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 20px;
}
.empty-art {
  width: 108px;
  height: 108px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6fb8ea;
  background: radial-gradient(circle at 50% 38%, rgba(79, 193, 255, 0.18), rgba(79, 193, 255, 0.03) 68%);
  border: 1px solid rgba(79, 193, 255, 0.18);
  margin-bottom: 18px;
}
.empty-title {
  font-size: 16px;
  font-weight: 600;
  color: #e9eaec;
  margin-bottom: 8px;
}
.empty-desc {
  max-width: 440px;
  font-size: 12.5px;
  line-height: 1.9;
  color: #8f9399;
  margin-bottom: 20px;
}
.empty-btn {
  height: 34px;
  padding: 0 18px;
  font-weight: 600;
}
.empty-path {
  margin-top: 18px;
  font-size: 11.5px;
  color: #6e737a;
}
.empty-path .mono {
  color: #8c929a;
}

/* 网格 */
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(192px, 1fr));
  gap: 14px;
  align-content: start;
}
.card {
  display: flex;
  flex-direction: column;
  background: #232426;
  border: 1px solid #343537;
  border-radius: 6px;
  overflow: hidden;
  transition: border-color 0.14s, background 0.14s, transform 0.14s;
}
.card:hover {
  border-color: #4a87b8;
  background: #25272a;
}
.thumb {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  padding: 0;
  border: none;
  border-bottom: 1px solid #2e3032;
  background: #15181d;
  overflow: hidden;
  cursor: pointer;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.25s ease;
}
.thumb:hover img {
  transform: scale(1.035);
}
.noimg {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #5f656d;
  font-size: 12px;
}
.thumb-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: #fff;
  background: linear-gradient(180deg, rgba(10, 14, 18, 0), rgba(10, 14, 18, 0.86));
  opacity: 0;
  transition: opacity 0.14s;
  pointer-events: none;
}
.thumb:hover .thumb-mask {
  opacity: 1;
}
.c-body {
  padding: 9px 11px 8px;
  min-width: 0;
}
.c-name {
  font-size: 12.5px;
  font-weight: 600;
  color: #e2e4e7;
}
.c-meta {
  margin-top: 3px;
  font-size: 11px;
  color: #7c828a;
  font-family: var(--mono);
}
.c-actions {
  display: flex;
  border-top: 1px solid #2e3032;
  margin-top: auto;
}
.mini-btn {
  flex: 1;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.mini-btn:hover {
  background: var(--bg-hover);
  color: #fff;
}
.mini-btn.danger:hover {
  background: var(--err-soft);
  color: var(--err-2);
}
.mini-btn + .mini-btn {
  border-left: 1px solid var(--border-soft);
}

/* 新建卡片 */
.card.add {
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 268px;
  border-style: dashed;
  border-color: #3a3d41;
  background: transparent;
  color: #8c929a;
  cursor: pointer;
}
.card.add:hover {
  border-color: #4a87b8;
  background: rgba(79, 193, 255, 0.04);
  color: #cfe6f7;
}
.add-ico {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(79, 193, 255, 0.1);
  border: 1px solid rgba(79, 193, 255, 0.25);
  color: #7ec8ff;
}
.add-t {
  font-size: 13px;
  font-weight: 600;
  color: #d6d9dd;
}
.add-s {
  font-size: 11.5px;
  color: #7c828a;
}

/* 重命名弹层 */
.edit-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 150;
}
.edit-box {
  width: 400px;
  background: #252526;
  border: 1px solid #454545;
  border-radius: 4px;
  padding: 16px 18px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.e-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
}
.e-preview {
  width: 100%;
  height: 180px;
  background: #181818;
  border-radius: 2px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.e-preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field label {
  font-size: 12px;
  color: var(--text-2);
}
.input {
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 2px;
  background: var(--bg-input);
  color: var(--text);
  font-size: 13px;
  outline: none;
  user-select: text;
}
.input:focus {
  border-color: var(--accent);
}
.e-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}
</style>
