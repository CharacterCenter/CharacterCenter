<template>
  <div class="presets">
    <div class="p-head">
      <button class="btn ghost" @click="back()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="p-title">预设管理</div>
      <span class="spacer"></span>
      <button class="btn sm" @click="cc.presets.openFolder()">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3">
          <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.4 1.5h4.6A1.5 1.5 0 0 1 14 6v5.5A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5z" />
        </svg>
        打开 predefined 文件夹
      </button>
    </div>

    <div class="p-body">
      <aside class="p-side">
        <div class="side-label">物料分类</div>
        <div class="cats">
          <button class="cat" :class="{ on: catKey === 'all' }" @click="catKey = 'all'">
            <span class="cat-name">全部</span>
            <span class="cnt">{{ countOf('all') }}</span>
          </button>
          <button v-for="c in cats" :key="c.key" class="cat" :class="{ on: catKey === c.key }" @click="catKey = c.key">
            <span class="cat-name">{{ c.zh }}</span>
            <span class="cnt">{{ countOf(c.key) }}</span>
          </button>
        </div>
      </aside>

      <div class="p-main">
        <div class="p-bar">
          <div class="seg">
            <button class="seg-btn" :class="{ on: type === 'person' }" @click="type = 'person'">真人 person</button>
            <button class="seg-btn" :class="{ on: type === 'cg' }" @click="type = 'cg'">CG cg</button>
          </div>
          <span class="spacer"></span>
          <button class="btn primary sm" @click="importImage">
            <svg width="13" height="13" viewBox="0 0 16 16"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
            导入预设图片
          </button>
        </div>

        <div class="p-scroll scroll">
      <div v-if="totalPresets === 0" class="first-run">
        <div class="fr-title">本地还没有任何预设</div>
        <div class="fr-desc">
          软件默认不携带预设参考图。首次使用请先从预设仓库拉取，拉取后下方各分类会立即出现对应预设；也可以导入自己的参考图。
        </div>
        <div class="fr-row">
          <button class="btn primary" :disabled="pulling" @click="pullFromRepo">
            <i v-if="pulling" class="spin"></i>
            {{ pulling ? '正在拉取…' : '拉取预设' }}
          </button>
          <span class="fr-url mono" :title="repoUrl">{{ repoUrl }}</span>
        </div>
        <div v-if="pullError" class="fr-err">{{ pullError }}</div>
      </div>

      <div class="note">
        预设参考图存放在 <span class="mono">{{ notePath }}</span>；每个预设可编辑「名称」与「提示词关键词」。
        直接把图片放进对应分类文件夹也会被自动识别为预设。修改后会立即影响后续生成使用的提示词。
      </div>

      <div class="grid">
        <div class="card" v-for="p in list" :key="p.catKey + ':' + p.id">
          <div class="c-img">
            <img :src="cc.fileUrl(p.rel, p.id)" :alt="p.name" loading="lazy" />
            <span v-if="p.auto" class="tag auto" title="该图片放在分类文件夹中但未登记在 manifest.json">自动发现</span>
            <span v-if="catKey === 'all'" class="tag cat-tag">{{ p.catZh }}</span>
          </div>
          <div class="c-body">
            <div class="c-name ellipsis" :title="p.name">{{ p.name }}</div>
            <div class="c-tags" :class="{ empty: !p.tags }" :title="p.tags">{{ p.tags || '（未设置提示词关键词）' }}</div>
          </div>
          <div class="c-actions">
            <button class="mini-btn" @click="startEdit(p)">编辑</button>
            <button class="mini-btn danger" @click="remove(p)">删除</button>
          </div>
        </div>

        <button v-if="catKey !== 'all'" class="card add" @click="importImage">
          <div class="add-ico">
            <svg width="22" height="22" viewBox="0 0 16 16"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg>
          </div>
          <div class="add-t">导入新的参考图</div>
          <div class="add-s">jpg / png，自动重命名</div>
        </button>
      </div>
      <div v-if="!list.length" class="empty-tip">{{ catKey === 'all' ? '当前类型还没有任何预设参考图。' : '该分类还没有预设参考图，点击「导入预设图片」添加第一张。' }}</div>
        </div>
      </div>
    </div>

    <!-- 编辑弹层 -->
    <div class="edit-mask" v-if="editing" @mousedown.self="editing = null">
      <div class="edit-box">
        <div class="e-title">编辑预设</div>
        <div class="e-preview">
          <img :src="cc.fileUrl(editing.rel, editing.id)" :alt="editing.name" />
        </div>
        <div class="field">
          <label>名称（在预设列表中显示）</label>
          <input class="input" v-model="editForm.name" maxlength="20" placeholder="例如：贝雷帽" />
        </div>
        <div class="field">
          <label>提示词关键词（写入生成提示词，英文更佳）</label>
          <textarea class="textarea" v-model="editForm.tags" rows="3" placeholder="例如：a black beret, beret hat"></textarea>
        </div>
        <div class="e-actions">
          <button class="btn ghost" @click="editing = null">取消</button>
          <span class="spacer"></span>
          <button class="btn primary" @click="saveEdit">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue';
import { state, back, addPreset, updatePreset, removePreset, dialog, pullPresetRepo, notify } from '../store';
import { CATS, ORDER, presetList } from '../lib/params';

const cc = window.cc;
const type = ref('person');
const catKey = ref('headwear');
const editing = ref(null);
const editForm = reactive({ name: '', tags: '' });
const pulling = ref(false);
const pullError = ref('');

const cats = computed(() =>
  ORDER.filter((k) => CATS[k].preset).map((k) => ({ key: k, zh: CATS[k].zh, dir: CATS[k].dir }))
);
const catDir = computed(() => (catKey.value === 'all' ? '' : CATS[catKey.value].dir));
const notePath = computed(() =>
  catKey.value === 'all'
    ? `CharacterCenterData/predefined/${type.value}/`
    : `CharacterCenterData/predefined/${type.value}/${catDir.value}/`
);
const list = computed(() => {
  if (catKey.value !== 'all') {
    return presetList(state.presets, type.value, catKey.value).map((p) => ({
      ...p,
      catKey: catKey.value,
      catZh: CATS[catKey.value].zh
    }));
  }
  const out = [];
  for (const c of cats.value) {
    for (const p of presetList(state.presets, type.value, c.key)) {
      out.push({ ...p, catKey: c.key, catZh: c.zh });
    }
  }
  return out;
});
const repoUrl = computed(() => (state.settings && state.settings.presets && state.settings.presets.repoUrl) || 'https://github.com/CharacterCenter/CharacterCenter-Preset');
const totalPresets = computed(() => {
  let n = 0;
  for (const t of ['person', 'cg']) {
    for (const c of cats.value) n += presetList(state.presets, t, c.key).length;
  }
  return n;
});

async function pullFromRepo() {
  if (pulling.value) return;
  pullError.value = '';
  pulling.value = true;
  try {
    const r = await pullPresetRepo(repoUrl.value);
    if (r && r.ok) {
      notify(`预设已拉取（共 ${r.total} 项）`, 'success');
    } else {
      const msg = (r && r.message) || '拉取失败';
      pullError.value = msg;
      notify('拉取失败：' + msg, 'error');
    }
  } catch (e) {
    const msg = (e && e.message) || String(e);
    pullError.value = msg;
    notify('拉取失败：' + msg, 'error');
  } finally {
    pulling.value = false;
  }
}

function countOf(key) {
  if (key === 'all') {
    let n = 0;
    for (const c of cats.value) n += presetList(state.presets, type.value, c.key).length;
    return n;
  }
  return presetList(state.presets, type.value, key).length;
}

function importImage() {
  if (catKey.value === 'all') {
    notify('请先在左侧选择一个物料分类，再导入预设图片', 'info');
    return;
  }
  addPreset(type.value, catKey.value);
}

function startEdit(p) {
  editing.value = p;
  editForm.name = p.name;
  editForm.tags = p.tags || '';
}

async function saveEdit() {
  if (!editForm.name.trim()) return;
  const p = editing.value;
  const ok = await updatePreset({
    type: type.value,
    categoryKey: p.catKey || catKey.value,
    id: p.id,
    name: editForm.name.trim(),
    tags: editForm.tags.trim()
  });
  if (ok) editing.value = null;
}

async function remove(p) {
  const r = await dialog({
    title: '删除预设参考图',
    text: `确定删除预设「${p.name}」吗？\n图片文件会一并从 predefined 文件夹中删除。\n已经选用该预设的工程参数会显示为“预设已丢失”，需要重新选择。`,
    okText: '删除',
    danger: true
  });
  if (r !== true) return;
  await removePreset({ type: type.value, categoryKey: p.catKey || catKey.value, id: p.id });
}
</script>

<style scoped>
.presets {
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
.p-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 20px;
  padding-top: 14px;
}
.p-side {
  flex: none;
  width: 188px;
  overflow-y: auto;
  padding-right: 14px;
  border-right: 1px solid var(--border-soft);
}
.side-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.2px;
  color: var(--text-3);
  margin: 2px 0 8px 10px;
}
.p-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.p-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 0 12px;
  flex-wrap: wrap;
}
.seg {
  display: inline-flex;
  border-bottom: 1px solid var(--border-soft);
}
.seg-btn {
  height: 30px;
  padding: 0 14px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.1s, background 0.1s;
}
.seg-btn:hover {
  color: var(--text);
  background: var(--bg-hover);
}
.seg-btn.on {
  color: #e7e7e7;
  border-bottom-color: var(--accent);
}
.cats {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cat {
  height: 36px;
  width: 100%;
  padding: 0 10px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--text-2);
  font-size: 12.5px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  transition: color 0.1s, background 0.1s;
}
.cat:hover {
  color: #e7e7e7;
  background: var(--bg-hover);
}
.cat.on {
  color: #fff;
  background: var(--accent-soft);
  box-shadow: inset 2px 0 0 var(--accent);
}
.cat-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cat .cnt {
  margin-left: auto;
  flex: none;
  font-size: 10.5px;
  color: var(--text-3);
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  padding: 0 5px;
  line-height: 16px;
}
.cat.on .cnt {
  color: #cfe6fb;
}
.p-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: 24px;
  padding-right: 4px;
}
.first-run {
  background: #252526;
  border: 1px solid #3c3c3c;
  border-left: 3px solid var(--accent);
  border-radius: 2px;
  padding: 16px 18px;
  margin-bottom: 14px;
}
.fr-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.fr-desc {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-2);
}
.fr-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}
.fr-url {
  font-size: 11.5px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fr-err {
  margin-top: 10px;
  padding: 7px 10px;
  border: 1px solid rgba(241, 76, 76, 0.45);
  background: var(--err-soft);
  color: #e0a6a1;
  font-size: 12px;
  border-radius: 2px;
  word-break: break-all;
}
.note {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.65;
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  padding: 8px 11px;
  margin-bottom: 14px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
}
.card {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  text-align: left;
  transition: border-color 0.1s;
}
.card:hover {
  border-color: #4a4a4a;
}
.card.add {
  border-style: dashed;
  border-color: #3c3c3c;
  background: transparent;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  min-height: 224px;
  gap: 4px;
}
.card.add:hover {
  border-color: var(--focus);
}
.add-ico {
  color: var(--link);
  width: 36px;
  height: 36px;
  border-radius: 2px;
  background: rgba(0, 120, 212, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 6px;
}
.add-t {
  font-size: 13px;
  color: #d5d5d5;
}
.add-s {
  font-size: 11.5px;
  color: var(--text-3);
}
.c-img {
  position: relative;
  aspect-ratio: 1 / 1;
  background: #181818;
  overflow: hidden;
}
.c-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.tag.auto {
  position: absolute;
  left: 6px;
  top: 6px;
  background: rgba(24, 24, 24, 0.85);
  border-color: #3c3c3c;
  color: #cfd0d4;
  font-size: 10.5px;
  height: 18px;
}
.tag.cat-tag {
  position: absolute;
  right: 6px;
  bottom: 6px;
  background: rgba(0, 120, 212, 0.85);
  color: #fff;
  font-size: 10.5px;
  height: 18px;
}
.c-body {
  padding: 7px 9px 5px;
}
.c-name {
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
}
.c-tags {
  font-size: 11px;
  color: #8b8b8b;
  font-family: var(--mono);
  margin-top: 3px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 30px;
  word-break: break-all;
}
.c-tags.empty {
  color: #6b6b6b;
  font-family: var(--font);
}
.c-actions {
  display: flex;
  border-top: 1px solid var(--border-soft);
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
.empty-tip {
  text-align: center;
  color: var(--text-3);
  font-size: 12.5px;
  padding: 26px 0;
}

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
  width: 420px;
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
  height: 150px;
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
.e-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
</style>
