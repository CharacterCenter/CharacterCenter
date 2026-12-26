<template>
  <div class="settings scroll" v-if="form">
    <div class="s-head">
      <button class="btn ghost" @click="back()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="s-title">设置</div>
      <span class="spacer"></span>
      <button class="btn primary" @click="save">保存设置</button>
    </div>

    <div class="s-body">
      <!-- ComfyUI 引擎 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">ComfyUI 引擎</div>
          <div class="card-sub">生成角色图的算力来源，填写局域网内 ComfyUI 服务的地址与端口</div>
        </div>
        <div class="grid2">
          <div class="field">
            <label>服务器地址 / IP</label>
            <input class="input" v-model.trim="form.comfy.host" placeholder="例如 10.10.0.11 或 127.0.0.1" />
          </div>
          <div class="field">
            <label>端口号</label>
            <input class="input" type="number" v-model.number="form.comfy.port" min="1" max="65535" placeholder="8188" />
          </div>
        </div>
        <div class="test-row">
          <button class="btn" :disabled="testing" @click="testConnection">
            <i v-if="testing" class="spin"></i>
            {{ testing ? '检测中…' : '测试连接并读取模型列表' }}
          </button>
          <div v-if="testResult" class="test-result" :class="{ ok: testResult.ok, bad: !testResult.ok }">
            <template v-if="testResult.ok">
              <span class="dot ok"></span>
              已连接 ComfyUI {{ testResult.version }} · {{ testResult.deviceText }} · 延迟 {{ testResult.latency }}ms
            </template>
            <template v-else>
              <span class="dot bad"></span>
              {{ testResult.message }}
            </template>
          </div>
        </div>
        <div class="hint" v-if="models.loaded">
          已从服务器读取到 {{ models.checkpoints.length }} 个检查点、{{ models.controlNets.length }} 个 ControlNet 模型。
          <span v-if="!models.nodes.openpose" class="warn-text">未检测到 OpenposePreprocessor 节点，姿势控制需安装 comfyui_controlnet_aux 插件。</span>
        </div>
      </section>

      <!-- 模型 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">模型配置</div>
          <div class="card-sub">模型文件需放置在 ComfyUI 的 models 对应目录中，详见「帮助 → 使用 ComfyUI 作为引擎需要的模型文件」</div>
        </div>

        <div class="field">
          <label>检查点模型（Checkpoint）</label>
          <select class="input" v-model="form.model.checkpoint">
            <option v-for="o in checklist(models.checkpoints, form.model.checkpoint)" :key="o" :value="o">{{ o }}</option>
          </select>
          <div class="hint">真人角色推荐写实类 SD1.5 检查点（如 majicmixRealistic_v7）；CG 角色可换用二次元风格检查点</div>
        </div>

        <div class="sub-block">
          <div class="sb-head">
            <label class="switch"><input type="checkbox" v-model="form.model.poseControl" /><i></i></label>
            <div>
              <div class="sb-title">姿势控制（OpenPose ControlNet）</div>
              <div class="hint">把「动作」参考图提取骨架后作为 ControlNet 条件输入，控制生成人物的站姿与动作</div>
            </div>
          </div>
          <div class="grid2 indent" :class="{ disabled: !form.model.poseControl }">
            <div class="field">
              <label>ControlNet 模型</label>
              <select class="input" v-model="form.model.poseControlNet">
                <option v-for="o in checklist(models.controlNets, form.model.poseControlNet)" :key="o" :value="o">{{ o }}</option>
              </select>
            </div>
            <div class="field">
              <label>控制强度 <span class="val mono">{{ Number(form.model.poseStrength).toFixed(2) }}</span></label>
              <input type="range" min="0" max="1.5" step="0.05" v-model.number="form.model.poseStrength" />
            </div>
          </div>
          <div class="inline-check indent" :class="{ disabled: !form.model.poseControl }">
            <label class="switch sm"><input type="checkbox" v-model="form.model.posePreprocess" /><i></i></label>
            <span>对姿势参考图做 OpenPose 骨架提取（关闭则参考图需本身就是骨架图）</span>
          </div>
        </div>

        <div class="sub-block">
          <div class="sb-head">
            <label class="switch"><input type="checkbox" v-model="form.model.refControl" /><i></i></label>
            <div>
              <div class="sb-title">外观参考控制（Canny ControlNet）</div>
              <div class="hint">取一张外观参考图（优先裙子 → 上身 → 下身 → 发型 → 头饰 → 脸 → 腿部 → 鞋子）的轮廓作为弱控制条件。默认关闭，开启后建议强度不超过 0.5，否则画面会被参考图轮廓带偏</div>
            </div>
          </div>
          <div class="grid2 indent" :class="{ disabled: !form.model.refControl }">
            <div class="field">
              <label>ControlNet 模型</label>
              <select class="input" v-model="form.model.refControlNet">
                <option v-for="o in checklist(models.controlNets, form.model.refControlNet)" :key="o" :value="o">{{ o }}</option>
              </select>
            </div>
            <div class="field">
              <label>控制强度 <span class="val mono">{{ Number(form.model.refStrength).toFixed(2) }}</span></label>
              <input type="range" min="0" max="1" step="0.05" v-model.number="form.model.refStrength" />
            </div>
          </div>
        </div>
      </section>

      <!-- 生成参数 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">生成参数</div>
          <div class="card-sub">保存后会写入之后每一次生成的工作流中</div>
        </div>
        <div class="grid3">
          <div class="field">
            <label>画面宽度</label>
            <input class="input" type="number" v-model.number="form.sampler.width" step="64" min="256" max="2048" />
          </div>
          <div class="field">
            <label>画面高度</label>
            <input class="input" type="number" v-model.number="form.sampler.height" step="64" min="256" max="2048" />
          </div>
          <div class="field">
            <label>采样步数</label>
            <input class="input" type="number" v-model.number="form.sampler.steps" min="1" max="150" />
          </div>
          <div class="field">
            <label>CFG 引导系数</label>
            <input class="input" type="number" v-model.number="form.sampler.cfg" step="0.5" min="1" max="30" />
          </div>
          <div class="field">
            <label>采样器</label>
            <select class="input" v-model="form.sampler.samplerName">
              <option v-for="o in checklist(models.samplers, form.sampler.samplerName)" :key="o" :value="o">{{ o }}</option>
            </select>
          </div>
          <div class="field">
            <label>调度器</label>
            <select class="input" v-model="form.sampler.scheduler">
              <option v-for="o in checklist(models.schedulers, form.sampler.scheduler)" :key="o" :value="o">{{ o }}</option>
            </select>
          </div>
          <div class="field">
            <label>随机种子（-1 为每次随机）</label>
            <input class="input" type="number" v-model.number="form.sampler.seed" min="-1" />
          </div>
        </div>
        <div class="hint">SD1.5 检查点建议 512×768（竖版）；尺寸过大会出现多头、多手等畸变</div>
      </section>

      <!-- 提示词 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">附加提示词</div>
          <div class="card-sub">在自动生成的提示词基础上追加的全局内容（例如画质词、画风词、画面禁忌）</div>
        </div>
        <div class="field">
          <label>附加正向提示词</label>
          <textarea class="textarea" v-model="form.prompt.extraPositive" rows="3" placeholder="例如：soft lighting, depth of field, film grain"></textarea>
        </div>
        <div class="field">
          <label>附加负向提示词</label>
          <textarea class="textarea" v-model="form.prompt.extraNegative" rows="3" placeholder="例如：logo, extra arms, bad proportions"></textarea>
        </div>
      </section>

      <div class="s-foot">
        <div class="muted">
          数据目录：<span class="mono">{{ state.info.dataRoot }}</span>
        </div>
        <div class="row">
          <button class="btn" @click="reset">放弃修改</button>
          <button class="btn primary" @click="save">保存设置</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted, computed } from 'vue';
import { state, back, saveSettings, notify } from '../store';

const cc = window.cc;
const form = ref(null);
const testing = ref(false);
const testResult = ref(null);
const models = reactive({
  loaded: false,
  checkpoints: [],
  controlNets: [],
  samplers: [],
  schedulers: [],
  nodes: { openpose: false, canny: false }
});

function clone() {
  form.value = JSON.parse(JSON.stringify(state.settings));
}
clone();

function checklist(list, current) {
  const arr = Array.isArray(list) ? [...list] : [];
  if (current && !arr.includes(current)) arr.unshift(current);
  if (!arr.length) arr.push(current || '');
  return arr.filter((x) => x !== '');
}

async function fetchModels(cfg) {
  const r = await cc.comfy.models({ host: cfg.host, port: Number(cfg.port) });
  if (r.ok) {
    models.checkpoints = r.checkpoints;
    models.controlNets = r.controlNets;
    models.samplers = r.samplers;
    models.schedulers = r.schedulers;
    models.nodes = r.nodes || { openpose: false, canny: false };
    models.loaded = true;
  }
  return r;
}

async function testConnection() {
  if (testing.value) return;
  testing.value = true;
  testResult.value = null;
  const cfg = { host: form.value.comfy.host, port: Number(form.value.comfy.port) };
  const r = await cc.comfy.test(cfg);
  if (r.ok) {
    const dev = r.devices && r.devices[0];
    testResult.value = {
      ok: true,
      version: r.version || '',
      latency: r.latency,
      deviceText: dev ? dev.name.split(':').slice(-1)[0].trim() : 'CPU'
    };
    const mr = await fetchModels(cfg);
    if (!mr.ok) notify('模型列表读取失败：' + mr.message, 'error');
  } else {
    testResult.value = { ok: false, message: r.message || '连接失败' };
  }
  testing.value = false;
}

async function save() {
  const f = form.value;
  f.comfy.port = Number(f.comfy.port) || 8188;
  const ok = await saveSettings(f);
  if (ok) clone();
  else clone();
}

function reset() {
  clone();
  notify('已恢复为已保存的设置', 'info');
}

onMounted(() => {
  fetchModels(form.value.comfy).catch(() => {});
});
</script>

<style scoped>
.settings {
  height: 100%;
  overflow-y: auto;
  padding: 14px 22px 40px;
}
.s-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-soft);
  margin-bottom: 18px;
  position: sticky;
  top: -14px;
  background: var(--bg);
  z-index: 5;
  padding-top: 4px;
}
.s-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.s-body {
  max-width: 900px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.card {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 16px 18px 18px;
}
.card-head {
  margin-bottom: 14px;
}
.card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 3px;
}
.card-sub {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.6;
}
.grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 14px;
}
.grid3 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-bottom: 6px;
}
.test-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.test-result {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  line-height: 1.5;
}
.test-result.ok {
  color: var(--ok-2);
}
.test-result.bad {
  color: var(--err-2);
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}
.dot.ok {
  background: var(--ok);
}
.dot.bad {
  background: var(--err);
}
.hint {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.65;
  margin-top: 6px;
}
.warn-text {
  color: #e2c08d;
}
.sub-block {
  border-top: 1px solid var(--border-soft);
  padding-top: 14px;
  margin-top: 4px;
  margin-bottom: 14px;
}
.sb-head {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-bottom: 12px;
}
.sb-title {
  font-size: 13px;
  font-weight: 600;
  color: #e0e0e0;
  margin-bottom: 2px;
}
.indent {
  margin-left: 44px;
  margin-bottom: 0;
}
.disabled {
  opacity: 0.45;
  pointer-events: none;
}
.inline-check {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
}
.val {
  float: right;
  color: var(--link);
}
input[type='range'] {
  width: 100%;
  accent-color: var(--accent);
  margin-top: 10px;
}
.switch {
  position: relative;
  display: inline-block;
  width: 34px;
  height: 18px;
  flex: none;
  margin-top: 1px;
}
.switch input {
  display: none;
}
.switch i {
  position: absolute;
  inset: 0;
  border-radius: 9px;
  background: #3c3c3c;
  border: 1px solid #4a4a4a;
  transition: background 0.14s;
  cursor: pointer;
}
.switch i::after {
  content: '';
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  left: 2px;
  top: 2px;
  background: #b0b0b0;
  transition: transform 0.14s, background 0.14s;
}
.switch input:checked + i {
  background: var(--accent-deep);
  border-color: var(--accent-deep);
}
.switch input:checked + i::after {
  transform: translateX(16px);
  background: #fff;
}
.switch.sm {
  width: 30px;
  height: 16px;
  margin-top: 0;
}
.switch.sm i::after {
  width: 10px;
  height: 10px;
}
.switch.sm input:checked + i::after {
  transform: translateX(14px);
}
.s-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 2px 10px;
  font-size: 12px;
}
.spin {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.25);
  border-top-color: #fff;
  display: inline-block;
  animation: spin 0.8s linear infinite;
  margin-right: 7px;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
