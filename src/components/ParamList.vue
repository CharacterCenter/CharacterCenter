<template>
  <div class="param-list">
    <template v-for="sec in sections" :key="sec.title">
      <div class="pl-head">
        <div class="pl-title">{{ sec.title }}</div>
        <div class="pl-sub muted">{{ sec.sub }}</div>
      </div>

      <template v-for="key in sec.keys" :key="key">
        <!-- 服装类型：独立标题 + 标题下方的下拉框 -->
        <div v-if="key === 'outfitType'" class="select-block">
          <div class="pl-title selector-title">{{ CATS[key].zh }}</div>
          <select class="p-select" :value="modeValue(state.project, key)" :aria-label="CATS[key].zh" @change="onOutfitChange($event)">
            <option v-for="o in CATS[key].options" :key="o.value" :value="o.value" :disabled="o.adultOnly && minorAge">{{ o.value }}</option>
          </select>
        </div>
        <!-- 性别 / 人种类型 / 地区类型：与服装类型一致的下拉菜单 -->
        <div v-else-if="basicSelectKeys.includes(key)" class="select-block">
          <div class="pl-title selector-title">{{ CATS[key].zh }}</div>
          <select class="p-select" :value="state.project[key]" :aria-label="CATS[key].zh" @change="onSelectChange(key, $event)">
            <option v-for="o in CATS[key].options" :key="o.value" :value="o.value">{{ o.value }}</option>
          </select>
        </div>
        <!-- 腿部：与服装类型一致的下拉菜单 -->
        <div v-else-if="key === 'legs'" class="select-block">
          <div class="pl-title selector-title">{{ CATS[key].zh }}</div>
          <select class="p-select" :value="modeValue(state.project, key)" :aria-label="CATS[key].zh" @change="onLegsChange($event)">
            <option v-for="o in CATS[key].options" :key="o.value" :value="o.value">{{ o.value }}</option>
          </select>
        </div>
        <!-- 身高：滑块自由拖动设置 -->
        <div v-else-if="key === 'height'" class="p-row range-row">
          <div class="p-info">
            <div class="range-head">
              <div class="p-title">
                <span>{{ CATS[key].zh }}</span>
              </div>
              <div class="range-val">
                <span class="mono">{{ heightValue }}</span>
                <span class="range-unit">{{ CATS[key].unit || 'cm' }}</span>
              </div>
            </div>
            <input
              class="height-range"
              type="range"
              :min="CATS[key].min"
              :max="CATS[key].max"
              :step="CATS[key].step || 1"
              :value="heightValue"
              :aria-label="CATS[key].zh"
              @input="onHeightInput($event)"
              @change="onHeightChange($event)"
            />
            <div class="range-scale">
              <span>{{ CATS[key].min }}</span>
              <span>{{ CATS[key].max }}</span>
            </div>
          </div>
        </div>
        <button v-else class="p-row" @click="startEdit(key)">
          <div class="p-thumb" :class="{ empty: !thumbOf(key) }">
            <img v-if="thumbOf(key) && !broken[thumbKey(key)]" :src="thumbOf(key)" :alt="key" @error="onErr(thumbKey(key))" />
            <span v-else class="glyph">{{ glyph(key) }}</span>
          </div>
          <div class="p-info">
            <div class="p-title">
              <span>{{ CATS[key].zh }}</span>
              <span v-if="hasRefine(key)" class="tag mini">微调</span>
              <span v-if="isMissing(state.project, key)" class="tag mini warn-tag">必选</span>
            </div>
            <div class="p-value ellipsis" :class="{ missing: isMissing(state.project, key) }">{{ valueText(state.project, state.presets, key) }}</div>
          </div>
          <span class="modify">修改</span>
        </button>
      </template>
    </template>
  </div>
</template>

<script setup>
import { computed, reactive } from 'vue';
import { state, startEdit, setQuickValue, notify } from '../store';
import { CATS, visibleKeys, valueText, imageValue, findPreset, isMissing, modeValue, isMinorAge } from '../lib/params';

const cc = window.cc;
const broken = reactive({});

const ATTR_KEYS = ['age', 'gender', 'race', 'region', 'height'];
const basicSelectKeys = ['gender', 'race', 'region'];

const keys = computed(() => (state.project ? visibleKeys(state.project) : []));
const sections = computed(() => [
  {
    title: '角色属性',
    sub: '角色的基础设定：年龄、性别、人种、地区与身高',
    keys: keys.value.filter((k) => ATTR_KEYS.includes(k))
  },
  {
    title: '头部参数',
    sub: '点击「修改」配置对应外观，确认后自动保存',
    // 动作由左侧顶部栏的「动作选择」控制，不再放在头部参数列表中
    keys: keys.value.filter((k) => !ATTR_KEYS.includes(k) && k !== 'pose')
  }
]);

const heightValue = computed(() => {
  if (!state.project) return 0;
  const c = CATS.height;
  const n = Number(state.project.height);
  return Number.isFinite(n) ? n : Number(c.default ?? c.min ?? 0);
});

function onHeightInput(e) {
  if (!state.project) return;
  state.project.height = Number(e.target.value);
}

function onHeightChange(e) {
  if (!state.project) return;
  setQuickValue('height', Number(e.target.value));
}

function thumbKey(key) {
  const v = imageValue(state.project, key);
  return key + ':' + v.类型 + ':' + v.项;
}

function thumbOf(key) {
  if (!state.project) return '';
  const c = CATS[key];
  if (!c || c.kind !== 'image') return '';
  const v = imageValue(state.project, key);
  if (v.类型 === '预设') {
    const p = findPreset(state.presets, state.project.角色类型, key, v.项);
    return p ? cc.fileUrl(p.rel) : '';
  }
  if (v.类型 === '上传' && v.项) {
    return cc.fileUrl(`projects/${state.project.工程ID}/${v.项}`);
  }
  return '';
}

function onErr(k) {
  broken[k] = true;
}

function glyph(key) {
  const c = CATS[key];
  if (c.kind === 'image') {
    const v = imageValue(state.project, key);
    if (v.类型 === '上传') return '?';
    return '无';
  }
  return c.zh.slice(0, 1);
}

const minorAge = computed(() => isMinorAge(state.project && state.project.age));

function onOutfitChange(e) {
  const opt = CATS.outfitType.options.find((o) => o.value === e.target.value);
  if (opt && opt.adultOnly && minorAge.value) {
    notify('当前年龄段不允许选择「' + opt.value + '」，请先选择成年年龄段', 'error');
    e.target.value = modeValue(state.project, 'outfitType');
    return;
  }
  setQuickValue('outfitType', e.target.value);
}

function onSelectChange(key, e) {
  setQuickValue(key, e.target.value);
}

function onLegsChange(e) {
  setQuickValue('legs', e.target.value);
}

function hasRefine(key) {
  const c = CATS[key];
  if (!c || c.kind !== 'image') return false;
  return !!imageValue(state.project, key).微调.trim();
}
</script>

<style scoped>
.param-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pl-head {
  padding: 2px 2px 8px;
}
.pl-head:not(:first-child) {
  margin-top: 10px;
  padding-top: 14px;
  border-top: 1px solid #2b2b2b;
}
.pl-title {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.6px;
  color: var(--text-3);
  text-transform: uppercase;
}
.pl-sub {
  font-size: 11.5px;
  margin-top: 3px;
}
.p-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 9px;
  border: 1px solid #2b2b2b;
  border-radius: 2px;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  text-align: left;
  transition: background 0.1s, border-color 0.1s;
}
.p-row:hover {
  background: var(--bg-hover);
  border-color: #3c3c3c;
}
.select-block {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 6px 2px 8px;
}
.selector-title {
  padding: 0;
}
.range-row {
  cursor: default;
  align-items: stretch;
}
.range-row:hover {
  background: transparent;
  border-color: #3c3c3c;
}
.range-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.range-head .p-title {
  margin-bottom: 0;
}
.range-val {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  color: #d7d7d7;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
}
.range-unit {
  font-size: 10.5px;
  font-weight: 400;
  color: var(--text-3);
}
.height-range {
  display: block;
  width: 100%;
  height: 16px;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}
.range-scale {
  display: flex;
  justify-content: space-between;
  margin-top: 2px;
  font-size: 10px;
  color: #6b6b6b;
  font-family: var(--mono);
}
.p-select {
  width: 100%;
  height: 32px;
  padding: 0 28px 0 10px;
  border: 1px solid #3a3b3e;
  border-radius: 3px;
  background-color: #232426;
  color: #e7e7e7;
  font-size: 12.5px;
  font-family: inherit;
  cursor: pointer;
  outline: none;
  appearance: none;
  background-image: linear-gradient(45deg, transparent 50%, #a5a5a5 50%), linear-gradient(135deg, #a5a5a5 50%, transparent 50%);
  background-position: calc(100% - 14px) 50%, calc(100% - 9px) 50%;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
  transition: border-color 0.1s, background-color 0.1s;
}
.p-select:hover {
  border-color: #4a4b4f;
  background-color: #2a2b2e;
}
.p-select:focus {
  border-color: var(--focus);
}
.p-select option {
  background: #252526;
  color: var(--text);
}
.p-thumb {
  width: 42px;
  height: 42px;
  border-radius: 2px;
  overflow: hidden;
  flex: none;
  background: #181818;
  border: 1px solid #303030;
  display: flex;
  align-items: center;
  justify-content: center;
}
.p-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.p-thumb.empty {
  background: #1c1c1c;
  border-style: dashed;
  border-color: #3a3a3a;
}
.glyph {
  font-size: 13px;
  color: #6e6e6e;
}
.p-info {
  flex: 1;
  min-width: 0;
}
.p-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #e0e0e0;
  margin-bottom: 2px;
}
.tag.mini {
  height: 16px;
  padding: 0 4px;
  font-size: 10px;
  color: #e2c08d;
  background: rgba(204, 167, 0, 0.16);
}
.p-value {
  font-size: 12px;
  color: var(--text-3);
}
.p-value.missing {
  color: #e2c08d;
}
.tag.mini.warn-tag {
  color: #e2c08d;
  background: rgba(204, 167, 0, 0.16);
}
.modify {
  flex: none;
  font-size: 12px;
  color: var(--link);
  padding: 3px 7px;
  border-radius: 2px;
  border: 1px solid transparent;
  transition: background 0.1s, color 0.1s;
}
.p-row:hover .modify {
  background: var(--accent-deep);
  color: #fff;
}
</style>
