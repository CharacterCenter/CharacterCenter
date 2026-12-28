<template>
  <div class="pcfg">
    <div class="pcfg-head">
      <button class="back-btn" title="返回参数列表" @click="cancelEdit()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
      <div class="pcfg-title">
        <div class="t">
          {{ c.zh }}
          <span class="tag">{{ kindLabel }}</span>
        </div>
        <div class="hint">{{ c.hint }}</div>
      </div>
    </div>

    <div class="pcfg-body scroll">
      <!-- 图片类参数 -->
      <template v-if="c.kind === 'image'">
        <div class="tabs">
          <button class="tab" :class="{ on: tab === 'preset' }" @click="tab = 'preset'">
            预设列表 <span class="cnt">{{ presets.length + (c.allowNone ? 1 : 0) }}</span>
          </button>
          <button class="tab" :class="{ on: tab === 'upload' }" @click="tab = 'upload'">
            我的上传 <span class="cnt">{{ uploads.length }}</span>
          </button>
          <button v-if="isPose" class="tab" :class="{ on: tab === 'poseLib' }" @click="openPoseLibTab">
            动作库 <span class="cnt">{{ poses.length }}</span>
          </button>
        </div>

        <div v-if="tab === 'preset'" class="grid">
          <button v-if="c.allowNone" class="tile" :class="{ sel: draft.类型 === '无' }" @click="selectNone">
            <div class="tile-img none">
              <span>{{ c.noneLabel || '无' }}</span>
              <i class="check" v-if="draft.类型 === '无'">✓</i>
            </div>
            <div class="tile-name ellipsis">{{ c.noneLabel || '无' }}</div>
          </button>
          <button
            v-for="p in presets"
            :key="p.id"
            class="tile"
            :class="{ sel: draft.类型 === '预设' && String(draft.项) === String(p.id) }"
            :title="p.tags ? p.name + '\n提示词：' + p.tags : p.name"
            @click="selectPreset(p)"
          >
            <div class="tile-img">
              <img :src="cc.fileUrl(p.rel)" :alt="p.name" loading="lazy" />
              <i class="check" v-if="draft.类型 === '预设' && String(draft.项) === String(p.id)">✓</i>
            </div>
            <div class="tile-name ellipsis">{{ p.name }}</div>
          </button>
          <div v-if="!presets.length && !c.allowNone" class="empty-tip span">
            该分类还没有预设参考图。请先到「编辑 → 设置 → 高级设置 → ⑦ 预设仓库」拉取预设，或在「我的上传」里上传参考图。
          </div>
        </div>

        <div v-else-if="tab === 'upload'" class="grid">
          <button class="tile add" @click="doUpload">
            <div class="tile-img add">
              <svg width="20" height="20" viewBox="0 0 16 16"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
              <span>上传参考图</span>
            </div>
            <div class="tile-name">jpg / png</div>
          </button>
          <button
            v-for="u in uploads"
            :key="u.文件"
            class="tile"
            :class="{ sel: draft.类型 === '上传' && draft.项 === u.文件 }"
            :title="u.名称"
            @click="selectUpload(u)"
          >
            <div class="tile-img">
              <img :src="cc.fileUrl(u.rel)" :alt="u.名称" loading="lazy" />
              <i class="check" v-if="draft.类型 === '上传' && draft.项 === u.文件">✓</i>
            </div>
            <div class="tile-name ellipsis">{{ u.名称 }}</div>
          </button>
        </div>

        <div v-else class="grid">
          <button
            v-for="p in poses"
            :key="p.id"
            class="tile"
            :class="{ sel: draft.类型 === '动作库' && String(draft.项) === String(p.id) }"
            :title="p.name"
            @click="selectPose(p)"
          >
            <div class="tile-img">
              <img v-if="p.preview" :src="cc.fileUrl(p.preview, p.updatedAt)" :alt="p.name" loading="lazy" />
              <span v-else class="no-prev">暂无预览图</span>
              <i class="check" v-if="draft.类型 === '动作库' && String(draft.项) === String(p.id)">✓</i>
            </div>
            <div class="tile-name ellipsis">{{ p.name }}</div>
          </button>
          <button class="tile add" @click="openPoseLibrary">
            <div class="tile-img add">
              <svg width="20" height="20" viewBox="0 0 16 16"><path d="M8 2.5v11M2.5 8h11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
              <span>新建动作</span>
            </div>
            <div class="tile-name">去动作库</div>
          </button>
        </div>

        <div v-if="tab === 'upload'" class="empty-tip" :class="{ span: uploads.length > 0 }">
          <template v-if="!uploads.length">还没有上传过参考图。点击「上传参考图」添加，图片会被校验格式（jpg / png）并自动重命名，保存到工程文件夹下的「{{ c.dir }}」目录。</template>
          <template v-else>上传的参考图保存在工程文件夹的「{{ c.dir }}」目录，可在不同工程中重复选用本工程已上传的素材。</template>
        </div>
        <div v-else-if="tab === 'poseLib'" class="empty-tip" :class="{ span: poses.length > 0 }">
          <template v-if="!poses.length">动作库还没有动作。点击「新建动作」进入 3D 人偶摆姿页，保存后生成的预览图会自动出现在这里，可直接作为本工程的姿势参考。</template>
          <template v-else>这里是你自己在「编辑 → 动作库」中创建的动作。选中后会把该动作的 3D 人偶预览图作为姿势参考输入到生成流程；修改动作库里的动作后这里会同步更新。</template>
        </div>

        <div class="field refine">
          <label>微调提示词 <span class="optional">（可选）</span></label>
          <textarea
            v-model="draft.微调"
            class="textarea"
            rows="3"
            placeholder="用文字补充该参考图的外观细节，例如：红色贝雷帽，侧面有蝴蝶结 / red beret with a small bow"
          ></textarea>
          <div class="hint">
            预设参考图自带默认提示词片段，会与微调提示词拼接；上传的参考图不会被自动识别内容，请在这里描述它（英文关键词效果更好）。
          </div>
        </div>
      </template>

      <!-- 选项类 / 模式类参数 -->
      <template v-else>
        <div class="required-tip" v-if="c.required">
          此项为必选项，生成前必须选择；未选择时点击「生成角色图」会提示返回这里。
        </div>
        <div class="opts">
          <button
            v-for="o in c.options"
            :key="o.value"
            class="opt selectable"
            :class="{ sel: pick === o.value }"
            @click="pick = o.value"
          >
            <div class="opt-radio"><i></i></div>
            <div class="opt-body">
              <div class="opt-name">{{ o.value }}</div>
              <div class="opt-desc">{{ o.desc || (o.tags ? '提示词：' + o.tags : '仅切换对应的参数项，不直接写入提示词') }}</div>
            </div>
          </button>
        </div>
        <div class="hint note" v-if="c.kind === 'mode' && key === 'legs'">
          选择「有腿部可视」后会出现「腿部穿着」参数；选择「无腿部可视」时由长裤 / 长裙遮挡腿部。
        </div>
      </template>

      <div class="pcfg-foot">
        <button class="btn primary foot-btn" @click="confirm">确认</button>
        <button class="btn foot-btn" @click="cancelEdit()">取消</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, computed, watch, onMounted } from 'vue';
import { state, cancelEdit, confirmParam, confirmOutput, pickUpload, notify, go, refreshPoses } from '../store';
import { CATS, imageValue, modeValue, presetList } from '../lib/params';

const props = defineProps({ paramKey: { type: String, required: true } });
const cc = window.cc;
const key = computed(() => props.paramKey);

// 虚拟参数：输出选择（不走 CATS，直接在工程对象上读写 输出选择 字段）
const OUTPUT_CAT = {
  zh: '输出选择',
  kind: 'select',
  hint: '选择要生成的角色图输出类型',
  options: [
    { value: '全身正视图', desc: '单张全身正面角色参考图', icon: 'view' },
    { value: '三视图', desc: '同一角色的正面 / 侧面 / 背面三视图设定图', icon: 'turnaround' },
    { value: '角色卡', desc: '角色三视图 + 服装拆解细节面板 + 配色色卡的多格设定卡', icon: 'card' }
  ]
};
const isOutput = computed(() => key.value === 'output');
const c = computed(() => (isOutput.value ? OUTPUT_CAT : CATS[key.value]));

const kindLabel = computed(() => {
  if (isOutput.value) return '输出预设';
  if (c.value.kind === 'image') return '参考图';
  if (c.value.kind === 'mode') return '模式';
  return '选项';
});

const draft = reactive({ 类型: '无', 项: '', 微调: '' });
const pick = ref('');
const tab = ref('preset');
// 动作参数记住上次停留的标签页，方便从动作库新建动作返回后继续在「动作库」里挑选
let poseTab = 'preset';

const isPose = computed(() => key.value === 'pose');

function initFromProject() {
  const k = key.value;
  if (k === 'output') {
    pick.value = (state.project && state.project.输出选择) || '全身正视图';
    return;
  }
  const cat = CATS[k];
  if (cat.kind === 'image') {
    const v = imageValue(state.project, k);
    draft.类型 = v.类型;
    draft.项 = v.项;
    draft.微调 = v.微调;
    if (k === 'pose') {
      tab.value = v.类型 === '上传' ? 'upload' : v.类型 === '动作库' ? 'poseLib' : poseTab || 'preset';
    } else {
      tab.value = v.类型 === '上传' ? 'upload' : 'preset';
    }
  } else {
    pick.value = cat.kind === 'mode' ? modeValue(state.project, k) : state.project[k];
  }
}
initFromProject();
watch(key, initFromProject);
watch(tab, (v) => {
  if (isPose.value) poseTab = v;
});
onMounted(() => {
  if (isPose.value) refreshPoses();
});

const presets = computed(() => presetList(state.presets, state.project ? state.project.角色类型 : 'person', key.value));
const uploads = computed(() => state.uploads[key.value] || []);
const poses = computed(() => state.poses || []);

function selectNone() {
  draft.类型 = '无';
  draft.项 = '';
}
function selectPreset(p) {
  draft.类型 = '预设';
  draft.项 = p.id;
}
function selectUpload(u) {
  draft.类型 = '上传';
  draft.项 = u.文件;
}
function selectPose(p) {
  draft.类型 = '动作库';
  draft.项 = p.id;
}
function openPoseLibTab() {
  tab.value = 'poseLib';
  refreshPoses();
}
function openPoseLibrary() {
  go('poses');
}
async function doUpload() {
  const file = await pickUpload(key.value);
  if (file) {
    draft.类型 = '上传';
    draft.项 = file;
  }
}

async function confirm() {
  if (isOutput.value) {
    if (!String(pick.value || '').trim()) {
      notify('请先选择「输出选择」', 'error');
      return;
    }
    await confirmOutput(pick.value);
    return;
  }
  if (c.value.kind === 'image') {
    if (draft.类型 === '预设' && !draft.项) {
      return;
    }
    await confirmParam(key.value, { 类型: draft.类型, 项: draft.类型 === '无' ? '' : draft.项, 微调: draft.微调.trim() });
  } else {
    if (c.value.kind === 'select' && c.value.required && !String(pick.value || '').trim()) {
      notify('请先选择「' + c.value.zh + '」', 'error');
      return;
    }
    await confirmParam(key.value, pick.value);
  }
}
</script>

<style scoped>
.pcfg {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}
.pcfg-head {
  display: flex;
  gap: 10px;
  padding: 2px 2px 12px;
  flex: none;
}
.back-btn {
  width: 26px;
  height: 26px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
  transition: background 0.1s, color 0.1s;
}
.back-btn:hover {
  background: var(--bg-hover);
  color: #fff;
}
.pcfg-title {
  min-width: 0;
}
.pcfg-title .t {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
}
.pcfg-title .hint {
  font-size: 11.5px;
  color: var(--text-3);
  margin-top: 2px;
  line-height: 1.5;
}
.pcfg-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
  padding-bottom: 6px;
}
.tabs {
  display: flex;
  gap: 2px;
  border-bottom: 1px solid var(--border-soft);
  margin-bottom: 12px;
}
.tab {
  flex: 1;
  height: 30px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-2);
  font-size: 12.5px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: color 0.1s, background 0.1s;
}
.tab:hover {
  color: var(--text);
  background: var(--bg-hover);
}
.tab.on {
  color: #e7e7e7;
  border-bottom-color: var(--accent);
}
.cnt {
  font-size: 10.5px;
  color: var(--text-3);
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  padding: 0 5px;
  line-height: 16px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.tile {
  padding: 0;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  background: transparent;
  cursor: pointer;
  overflow: hidden;
  text-align: left;
  transition: border-color 0.1s, background 0.1s;
}
.tile:hover {
  border-color: #4a4a4a;
  background: var(--bg-hover);
}
.tile.sel {
  border-color: var(--focus);
  box-shadow: 0 0 0 1px var(--focus) inset;
}
.tile-img {
  position: relative;
  aspect-ratio: 1 / 1;
  background: #181818;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.tile-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.tile-img.none {
  background: #1c1c1c;
  color: #8b8b8b;
  font-size: 12.5px;
  padding: 0 6px;
  text-align: center;
}
.no-prev {
  font-size: 11.5px;
  color: #7a7a7a;
  padding: 0 6px;
  text-align: center;
}
.tile-img.add {
  flex-direction: column;
  gap: 5px;
  color: var(--link);
  background: transparent;
  border: 1px dashed #3c3c3c;
  border-radius: 2px;
  font-size: 11.5px;
}
.tile.add {
  border-style: dashed;
  border-color: #3c3c3c;
}
.tile.add:hover {
  border-color: var(--focus);
}
.tile-name {
  font-size: 11.5px;
  color: var(--text-2);
  padding: 5px 7px 6px;
  line-height: 1.4;
}
.tile.sel .tile-name {
  color: #e7e7e7;
}
.check {
  position: absolute;
  right: 5px;
  top: 5px;
  width: 16px;
  height: 16px;
  border-radius: 2px;
  background: var(--accent);
  color: #fff;
  font-style: normal;
  font-size: 10.5px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-tip {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.7;
  padding: 10px 2px 0;
}
.empty-tip.span {
  grid-column: 1 / -1;
}

.refine {
  margin-top: 14px;
}
.optional {
  color: var(--text-3);
  font-size: 11px;
}

.opts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.required-tip {
  font-size: 11.5px;
  line-height: 1.6;
  color: #e2c08d;
  background: rgba(204, 167, 0, 0.08);
  border: 1px solid rgba(204, 167, 0, 0.28);
  border-radius: 2px;
  padding: 8px 10px;
  margin-bottom: 10px;
}
.opt {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 11px;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  background: transparent;
  text-align: left;
  color: var(--text);
}
.opt:hover {
  border-color: #4a4a4a;
  background: var(--bg-hover);
}
.opt.sel {
  border-color: var(--focus);
  background: var(--accent-soft);
  box-shadow: 0 0 0 1px var(--focus) inset;
}
.opt-radio {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1.5px solid #5a5a5a;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
.opt.sel .opt-radio {
  border-color: var(--accent);
}
.opt-radio i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: transparent;
}
.opt.sel .opt-radio i {
  background: var(--accent);
}
.opt-name {
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
}
.opt-desc {
  font-size: 11.5px;
  color: var(--text-3);
  margin-top: 2px;
  word-break: break-all;
  line-height: 1.5;
}
.hint.note {
  margin-top: 14px;
  padding: 9px 11px;
  border-radius: 2px;
  background: rgba(204, 167, 0, 0.08);
  border: 1px solid rgba(204, 167, 0, 0.28);
  color: #e2c08d;
  line-height: 1.6;
}
.pcfg-foot {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 2px 12px;
  margin-top: 12px;
}
.foot-btn {
  width: 100%;
  height: 44px;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.3px;
  border-radius: 4px;
}
</style>
