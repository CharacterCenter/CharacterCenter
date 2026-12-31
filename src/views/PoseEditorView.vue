<template>
  <div class="pe">
    <header class="pe-head">
      <button class="btn ghost" title="返回动作库（不保存）" @click="onBack">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="pe-title">动作编辑</div>
      <div class="pe-name">
        <span class="lbl">动作名称</span>
        <input
          v-model="name"
          class="input"
          maxlength="30"
          placeholder="给动作起个名字，例如：抬手打招呼"
          @keydown.stop
        />
      </div>
      <span class="spacer"></span>
      <button class="btn ghost" @click="resetPose">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2.6 8a5.4 5.4 0 1 0 1.6-3.8L2.6 5.8" />
          <path d="M2.6 2.6v3.2h3.2" />
        </svg>
        重置姿势
      </button>
      <button class="btn primary" :disabled="saving || !ready" @click="onSave">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 2.5h8.2L13.5 4.8V13a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" />
          <path d="M5 2.5V6h5V2.5M5 13.5V9.5h6v4" />
        </svg>
        {{ saving ? '保存中…' : '保存动作' }}
      </button>
    </header>

    <div class="pe-body">
      <!-- 左：3D 交互窗口 -->
      <div class="pe-stage">
        <div class="viewport" ref="hostRef">
          <canvas ref="canvasRef"></canvas>
          <div class="vp-badge">
            <i class="vp-dot"></i>
            3D 交互窗口 · 素描人偶
          </div>
          <div class="vp-hint">左键拖拽旋转镜头 · 滚轮缩放</div>
          <div v-if="!ready && !glError" class="vp-overlay">正在初始化 3D 场景…</div>
          <div v-if="glError" class="vp-overlay err">{{ glError }}</div>
        </div>
      </div>

      <!-- 右：动作调整控件 -->
      <aside class="pe-panel scroll">
        <section class="panel-sec desc-sec">
          <div class="sec-head">
            <span class="sec-t">动作描述</span>
            <span class="spacer"></span>
            <span class="axis-hint">可选 · 建议英文</span>
          </div>
          <input
            v-model="desc"
            class="input desc-input"
            maxlength="120"
            placeholder="如：running forward, right knee raised, left arm back"
            @keydown.stop
          />
          <div class="desc-tip">会写进生成提示词，复杂动作（扭转、交叉、跑跳）建议补一句；留空也会按关节角度自动描述。</div>
        </section>

        <section class="panel-sec">
          <div class="sec-head">
            <span class="sec-t">镜头控制</span>
            <span class="spacer"></span>
            <button class="mini-link" @click="resetCamera">重置镜头</button>
          </div>
          <div class="view-chips">
            <button
              v-for="v in QUICK_VIEWS"
              :key="v.label"
              class="chip"
              :class="{ on: Math.abs(angDiff(camera.yaw, v.yaw)) < 1 }"
              @click="setView(v)"
            >
              {{ v.label }}
            </button>
          </div>
          <div class="ctl-row">
            <span class="ctl-l">水平</span>
            <input type="range" min="-180" max="180" step="1" v-model.number="camera.yaw" @input="syncCamera" />
            <span class="ctl-v">{{ Math.round(camera.yaw) }}°</span>
          </div>
          <div class="ctl-row">
            <span class="ctl-l">俯仰</span>
            <input type="range" min="-38" max="78" step="1" v-model.number="camera.pitch" @input="syncCamera" />
            <span class="ctl-v">{{ Math.round(camera.pitch) }}°</span>
          </div>
          <div class="ctl-row">
            <span class="ctl-l">前后</span>
            <input type="range" min="2.2" max="7.2" step="0.05" v-model.number="camera.dist" @input="syncCamera" />
            <span class="ctl-v">{{ Number(camera.dist).toFixed(2) }}</span>
          </div>
        </section>

        <section class="panel-sec">
          <div class="sec-head">
            <span class="sec-t">关节旋转</span>
            <span class="spacer"></span>
            <span class="axis-hint" title="X 轴：前后摆动 / Y 轴：水平旋转 / Z 轴：左右开合">X 前后 · Y 水平 · Z 左右</span>
          </div>

          <div class="group" v-for="g in POSE_GROUPS" :key="g.key">
            <button class="g-head" :class="{ open: openGroup === g.key }" @click="toggleGroup(g.key)">
              <span class="g-arrow">
                <svg width="10" height="10" viewBox="0 0 10 10"><path d="M3.4 1.8L7 5l-3.6 3.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </span>
              <span class="g-name">{{ g.label }}</span>
              <span class="g-count">{{ g.joints.length }} 个关节</span>
              <span v-if="groupDirty(g)" class="g-dot" title="已调整"></span>
            </button>
            <div v-if="openGroup === g.key" class="g-body">
              <div class="joint" v-for="j in g.joints" :key="j">
                <div class="j-head">
                  <span class="j-name">{{ JOINT_LABELS[j] }}</span>
                  <span class="j-val" v-if="jointDirty(j)">{{ jointSummary(j) }}</span>
                  <span class="spacer"></span>
                  <button class="mini-link" @click="resetJoint(j)">复位</button>
                </div>
                <div class="ctl-row" v-for="ax in AXES" :key="ax.k">
                  <span class="ctl-l axis" :title="ax.hint + '旋转'">{{ ax.label }}</span>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    v-model.number="joints[j][ax.k]"
                    @input="applyJoint(j)"
                  />
                  <span class="ctl-v" :class="{ nz: Math.abs(joints[j][ax.k]) > 0.01 }">{{ fmtDeg(joints[j][ax.k]) }}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div class="panel-foot">
          调整完成后点击右上角「保存动作」，将按当前 3D 交互窗口生成一张预览图并保存到动作库；直接返回不会保存本次修改。
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { state, leavePoseEditor, savePose, dialog, notify } from '../store';
import {
  PoseRig,
  AXES,
  JOINT_LABELS,
  POSE_GROUPS,
  DEFAULT_CAMERA,
  defaultJoints
} from '../lib/mannequin';

const QUICK_VIEWS = [
  { label: '正面', yaw: 0 },
  { label: '左面', yaw: 90 },
  { label: '右面', yaw: -90 },
  { label: '背面', yaw: 180 }
];

const hostRef = ref(null);
const canvasRef = ref(null);
const ready = ref(false);
const glError = ref('');
const saving = ref(false);
const name = ref('');
const desc = ref('');
const openGroup = ref('torso');

const joints = reactive(defaultJoints());
const camera = reactive({ ...DEFAULT_CAMERA });

let rig = null;
let baseline = '';

function cloneJoints(src) {
  const out = defaultJoints();
  if (src && typeof src === 'object') {
    for (const key of Object.keys(out)) {
      const j = src[key];
      if (j && typeof j === 'object') {
        out[key] = { x: Number(j.x) || 0, y: Number(j.y) || 0, z: Number(j.z) || 0 };
      }
    }
  }
  return out;
}

function stateString() {
  return JSON.stringify({ name: name.value.trim(), desc: desc.value.trim(), joints, camera });
}

function loadInitial() {
  const p = state.poseEditing;
  if (p) {
    name.value = p.name || '';
    desc.value = typeof p.desc === 'string' ? p.desc : '';
    const j = cloneJoints(p.joints);
    for (const key of Object.keys(j)) Object.assign(joints[key], j[key]);
    const c = p.camera || {};
    camera.yaw = Number.isFinite(Number(c.yaw)) ? Number(c.yaw) : DEFAULT_CAMERA.yaw;
    camera.pitch = Number.isFinite(Number(c.pitch)) ? Number(c.pitch) : DEFAULT_CAMERA.pitch;
    camera.dist = Number.isFinite(Number(c.dist)) ? Number(c.dist) : DEFAULT_CAMERA.dist;
  }
  baseline = stateString();
}

onMounted(async () => {
  loadInitial();
  await nextTick();
  try {
    rig = new PoseRig(canvasRef.value, {
      onCamera(c) {
        camera.yaw = c.yaw;
        camera.pitch = c.pitch;
        camera.dist = c.dist;
      }
    });
    for (const key of Object.keys(joints)) rig.setJoint(key, joints[key]);
    rig.applyCamera(camera, false);
    ready.value = true;
  } catch (e) {
    glError.value = '3D 窗口初始化失败（当前环境可能不支持 WebGL）：' + ((e && e.message) || e);
  }
});

onBeforeUnmount(() => {
  if (rig) {
    rig.dispose();
    rig = null;
  }
});

/* ---------------- 关节 ---------------- */
function applyJoint(key) {
  if (rig) rig.setJoint(key, joints[key]);
}

function toggleGroup(key) {
  openGroup.value = openGroup.value === key ? '' : key;
}

const axDefault = defaultJoints();

function jointDirty(key) {
  const cur = joints[key];
  const def = axDefault[key];
  return Math.abs(cur.x - def.x) > 0.01 || Math.abs(cur.y - def.y) > 0.01 || Math.abs(cur.z - def.z) > 0.01;
}

function groupDirty(g) {
  return g.joints.some((k) => jointDirty(k));
}

function jointSummary(key) {
  const c = joints[key];
  const parts = [];
  if (Math.abs(c.x) > 0.01) parts.push('X ' + fmtDeg(c.x));
  if (Math.abs(c.y) > 0.01) parts.push('Y ' + fmtDeg(c.y));
  if (Math.abs(c.z) > 0.01) parts.push('Z ' + fmtDeg(c.z));
  return parts.join(' ');
}

function fmtDeg(v) {
  const n = Math.round(Number(v) || 0);
  return (n > 0 ? '+' : '') + n + '°';
}

function resetJoint(key) {
  const def = defaultJoints()[key];
  Object.assign(joints[key], def);
  applyJoint(key);
}

function resetPose() {
  const def = defaultJoints();
  for (const key of Object.keys(joints)) {
    Object.assign(joints[key], def[key]);
    applyJoint(key);
  }
}

/* ---------------- 镜头 ---------------- */
function syncCamera() {
  if (rig) rig.setCamera(camera);
}

function setView(v) {
  camera.yaw = v.yaw;
  if (rig) rig.setCamera(camera);
}

function resetCamera() {
  Object.assign(camera, DEFAULT_CAMERA);
  if (rig) rig.setCamera(camera);
}

function angDiff(a, b) {
  let d = (Number(a) - Number(b)) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/* ---------------- 保存 / 返回 ---------------- */
async function onSave() {
  if (!rig || saving.value) return;
  saving.value = true;
  try {
    const thumb = rig.snapshot(960, 1200);
    const payload = {
      id: state.poseEditing ? state.poseEditing.id : null,
      name: name.value.trim() || '未命名动作',
      desc: desc.value.trim(),
      joints: JSON.parse(JSON.stringify(joints)),
      camera: { yaw: camera.yaw, pitch: camera.pitch, dist: camera.dist },
      thumb
    };
    const saved = await savePose(payload);
    if (!saved) saving.value = false;
  } catch (e) {
    saving.value = false;
    notify('保存失败：' + ((e && e.message) || e), 'error');
  }
}

async function onBack() {
  if (stateString() !== baseline) {
    const r = await dialog({
      title: '返回动作库',
      text: '当前动作有尚未保存的调整，返回后本次修改会丢失。',
      okText: '不保存返回',
      cancelText: '继续编辑',
      danger: true
    });
    if (r !== true) return;
  }
  await leavePoseEditor(false);
}
</script>

<style scoped>
.pe {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #1a1b1d;
}
.pe-head {
  flex: none;
  height: 52px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 18px 0 12px;
  background: #202124;
  border-bottom: 1px solid #303236;
}
.pe-title {
  font-size: 14.5px;
  font-weight: 600;
  color: #ececec;
  white-space: nowrap;
}
.pe-name {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: 10px;
  min-width: 0;
}
.pe-name .lbl {
  font-size: 12px;
  color: #8f949b;
  white-space: nowrap;
}
.input {
  height: 30px;
  width: 250px;
  max-width: 32vw;
  padding: 0 10px;
  border: 1px solid #3c3f45;
  border-radius: 3px;
  background: #2a2c30;
  color: #e6e6e6;
  font-size: 12.5px;
  outline: none;
  user-select: text;
}
.input:focus {
  border-color: var(--accent);
  background: #24262a;
}
.desc-sec .desc-input {
  width: 100%;
  max-width: none;
}
.desc-tip {
  margin-top: 8px;
  font-size: 11.5px;
  line-height: 1.7;
  color: #8f949b;
}
.pe-head .btn {
  height: 30px;
}
/** body */
.pe-body {
  flex: 1;
  min-height: 0;
  display: flex;
}
.pe-stage {
  flex: 1;
  min-width: 0;
  padding: 16px;
  display: flex;
}
.viewport {
  position: relative;
  flex: 1;
  min-width: 0;
  border-radius: 6px;
  overflow: hidden;
  background: #15181d;
  border: 1px solid #2c3036;
}
.viewport canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  outline: none;
}
.vp-badge {
  position: absolute;
  top: 14px;
  left: 14px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 26px;
  padding: 0 10px;
  border-radius: 3px;
  background: rgba(16, 18, 22, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #c9d1da;
  font-size: 11.5px;
  letter-spacing: 0.3px;
  backdrop-filter: blur(4px);
  pointer-events: none;
}
.vp-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4fc1ff;
  box-shadow: 0 0 8px rgba(79, 193, 255, 0.9);
}
.vp-hint {
  position: absolute;
  left: 14px;
  bottom: 12px;
  font-size: 11.5px;
  color: rgba(210, 218, 228, 0.55);
  pointer-events: none;
}
.vp-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9aa3ad;
  font-size: 13px;
  text-align: center;
  padding: 24px;
  background: #15181d;
}
.vp-overlay.err {
  color: var(--err-2);
}

/** 右侧控件 */
.pe-panel {
  flex: none;
  width: 372px;
  overflow-y: auto;
  padding: 4px 16px 22px;
  background: #1e1f22;
  border-left: 1px solid #303236;
}
.panel-sec {
  padding: 14px 0 6px;
}
.panel-sec + .panel-sec {
  border-top: 1px solid #2c2e33;
  margin-top: 4px;
}
.sec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 24px;
  margin-bottom: 10px;
}
.sec-t {
  font-size: 12.5px;
  font-weight: 600;
  color: #e3e5e8;
  letter-spacing: 0.4px;
}
.axis-hint {
  font-size: 11px;
  color: #7c828b;
}
.mini-link {
  border: none;
  background: transparent;
  color: #6ea8dc;
  font-size: 11.5px;
  padding: 2px 4px;
  border-radius: 2px;
  cursor: pointer;
}
.mini-link:hover {
  background: rgba(110, 168, 220, 0.12);
  color: #9ac8f2;
}
.view-chips {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}
.chip {
  flex: 1;
  height: 26px;
  border-radius: 3px;
  border: 1px solid #373a40;
  background: #25272b;
  color: #b6bcc4;
  font-size: 11.5px;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s, color 0.12s;
}
.chip:hover {
  background: #2e3136;
  color: #e6e6e6;
}
.chip.on {
  border-color: rgba(79, 193, 255, 0.55);
  background: rgba(79, 193, 255, 0.12);
  color: #8fd4ff;
}

.ctl-row {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 26px;
}
.ctl-l {
  flex: none;
  width: 30px;
  font-size: 11.5px;
  color: #9aa1aa;
}
.ctl-l.axis {
  width: 16px;
  font-weight: 600;
  color: #7f8792;
}
.ctl-row input[type='range'] {
  flex: 1;
  min-width: 0;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}
.ctl-v {
  flex: none;
  width: 44px;
  text-align: right;
  font-family: var(--mono);
  font-size: 11px;
  color: #7f8792;
}
.ctl-v.nz {
  color: #6fc3ff;
}

/** 关节分组 */
.group {
  border: 1px solid #2e3136;
  border-radius: 4px;
  margin-bottom: 8px;
  overflow: hidden;
  background: #212327;
}
.g-head {
  width: 100%;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 11px;
  border: none;
  background: transparent;
  color: #d6dae0;
  font-size: 12.5px;
  cursor: pointer;
  text-align: left;
}
.g-head:hover {
  background: #272a2f;
}
.g-head.open {
  background: #272b31;
}
.g-arrow {
  display: inline-flex;
  color: #7f8792;
  transition: transform 0.14s;
}
.g-head.open .g-arrow {
  transform: rotate(90deg);
}
.g-name {
  font-weight: 600;
}
.g-count {
  font-size: 11px;
  color: #767c85;
}
.g-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4fc1ff;
  margin-left: auto;
}
.g-body {
  padding: 2px 11px 8px;
  border-top: 1px solid #2b2e33;
  background: #1d1f22;
}
.joint {
  padding: 8px 0 6px;
}
.joint + .joint {
  border-top: 1px dashed #2b2e33;
}
.j-head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 22px;
  margin-bottom: 2px;
}
.j-name {
  font-size: 12px;
  color: #c2c8d0;
}
.j-val {
  font-size: 10.5px;
  font-family: var(--mono);
  color: #6fa8d8;
  opacity: 0.9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.panel-foot {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 4px;
  border: 1px dashed #343840;
  background: #1b1d20;
  font-size: 11.5px;
  line-height: 1.75;
  color: #858c95;
}

@media (max-width: 1080px) {
  .pe-panel {
    width: 330px;
  }
  .pe-name .lbl {
    display: none;
  }
  .input {
    width: 180px;
  }
}
</style>
