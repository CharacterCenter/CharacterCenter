<template>
  <div class="models scroll">
    <div class="m-head">
      <button class="btn ghost" @click="back()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="m-title">使用 ComfyUI 作为引擎需要的模型文件</div>
      <span class="spacer"></span>
      <button class="btn sm" :disabled="checking" @click="detect">
        <i v-if="checking" class="spin"></i>
        {{ checking ? '检测中…' : '重新检测服务器' }}
      </button>
    </div>

    <div class="m-body">
      <section class="intro">
        <div class="intro-l">
          <div class="intro-t">CharacterCenter 通过 ComfyUI 的 HTTP API 生成角色图</div>
          <p>
            软件默认使用 <b>SD1.5</b> 系列的工作流（文生图 + ControlNet）。请把下面的模型文件下载后，放入 ComfyUI 安装目录下的
            <span class="mono">models</span> 对应子文件夹，重启 ComfyUI，然后在「软件 → 设置」中点击「测试连接并读取模型列表」并选择对应模型即可。
          </p>
          <p class="muted">
            当前连接的服务器：<span class="mono">{{ engine }}</span>
            <span v-if="status.ok" class="st ok">● 已连接 {{ status.version }}</span>
            <span v-else-if="status.error" class="st bad">● {{ status.error }}</span>
            <span v-else class="st">● 检测中…</span>
          </p>
        </div>
      </section>

      <section class="list">
        <article class="mrow" v-for="m in models" :key="m.file">
          <div class="m-main">
            <div class="m-top">
              <span class="m-name">{{ m.name }}</span>
              <span class="tag" :class="m.required ? 'accent' : ''">{{ m.required ? '必需' : '可选' }}</span>
              <span v-if="m.kind === 'node'" class="tag">插件</span>
            </div>
            <div class="m-file mono">{{ m.file }}</div>
            <div class="m-desc">{{ m.desc }}</div>
            <div class="m-path">
              <span class="lbl">存放到</span>
              <span class="mono path">{{ m.path }}</span>
              <button class="copy" @click="copy(m.path)">复制</button>
            </div>
            <div class="m-links" v-if="m.links && m.links.length">
              <span class="lbl">下载地址</span>
              <template v-for="(l, i) in m.links" :key="i">
                <a href="javascript:void(0)" class="link" :title="l.url" @click="open(l.url)">
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
                    <path d="M6.5 9.5l3-3M5 11a2.5 2.5 0 0 1 0-3.5l1.8-1.8M11 5a2.5 2.5 0 0 1 0 3.5L9.2 10.3" stroke-linecap="round" />
                  </svg>
                  {{ l.label }}
                </a>
                <button class="copy" @click="copy(l.url)">复制链接</button>
              </template>
            </div>
          </div>
          <div class="m-status">
            <template v-if="status.ok">
              <span v-if="present(m)" class="badge ok">
                <svg width="12" height="12" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                已就绪
              </span>
              <span v-else class="badge bad">未找到</span>
            </template>
            <span v-else class="badge">未连接</span>
          </div>
        </article>
      </section>

      <section class="tips">
        <div class="tips-t">补充说明</div>
        <ul>
          <li>ComfyUI 目录通常形如 <span class="mono">.../ComfyUI/models/checkpoints</span>；服务器上已有的模型会显示「已就绪」。</li>
          <li>「姿势控制」会在工作流中加入 <span class="mono">OpenposePreprocessor</span>（来自插件 comfyui_controlnet_aux）与 <span class="mono">ControlNetApplyAdvanced</span>，需要 openpose ControlNet 模型。</li>
          <li>「外观参考控制」为可选功能，默认关闭；启用后使用 canny ControlNet 对参考图轮廓做弱控制，因此需要对应模型。</li>
          <li>CG 风格可以在「设置」中把检查点换成二次元风格的 SD1.5 模型（如 Anything、Counterfeit、DreamShaper 等）。</li>
          <li>提示词中的关键词按 SD1.5 的 tag 习惯（英文、逗号分隔）书写，部分二次元模型对 tag 的响应更好。</li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted, computed } from 'vue';
import { state, back, notify } from '../store';

const cc = window.cc;
const checking = ref(false);
const status = reactive({ ok: false, error: '', version: '' });
const found = reactive({ checkpoints: [], controlNets: [], nodes: { openpose: false } });

const engine = computed(() => {
  const c = state.settings && state.settings.comfy;
  return c ? `${c.host}:${c.port}` : '';
});

const models = [
  {
    name: 'SD1.5 写实检查点（默认）',
    file: 'majicmixRealistic_v7.safetensors',
    kind: 'checkpoint',
    required: true,
    desc: '真人角色默认使用的写实检查点，适合生成实拍质感的人物参考图。',
    path: 'ComfyUI/models/checkpoints/majicmixRealistic_v7.safetensors',
    links: [
      { label: 'Civitai · majicMIX realistic', url: 'https://civitai.com/models/43331/majicmix-realistic' },
      { label: 'HuggingFace 镜像', url: 'https://huggingface.co/digiplay/majicMIX_realistic_v7' }
    ]
  },
  {
    name: 'SD1.5 二次元检查点（CG 角色建议）',
    file: '任意 SD1.5 动漫风格模型（如 Anything / Counterfeit / DreamShaper）',
    kind: 'checkpoint-alt',
    required: false,
    desc: '创建 CG 类型工程时建议在「设置」中切换为二次元风格的检查点，并在软件内选择该模型名称。',
    path: 'ComfyUI/models/checkpoints/',
    links: [{ label: 'Civitai · SD1.5 Checkpoint 列表', url: 'https://civitai.com/search/models?baseModel=SD%201.5&types=Checkpoint' }]
  },
  {
    name: 'ControlNet OpenPose（姿势控制）',
    file: 'control_v11p_sd15_openpose_fp16.safetensors',
    kind: 'controlnet',
    required: true,
    desc: '把「动作」参考图提取出的骨架作为条件输入，控制生成人物的站姿与动作。',
    path: 'ComfyUI/models/controlnet/control_v11p_sd15_openpose_fp16.safetensors',
    links: [
      { label: 'HuggingFace · ControlNet-v1-1 fp16', url: 'https://huggingface.co/comfyanonymous/ControlNet-v1-1_fp16_safetensors/resolve/main/control_v11p_sd15_openpose_fp16.safetensors' }
    ]
  },
  {
    name: 'ControlNet Canny（外观参考控制）',
    file: 'control_v11p_sd15_canny_fp16.safetensors',
    kind: 'controlnet',
    required: false,
    desc: '可选：在设置中开启「外观参考控制」后，取外观参考图的边缘轮廓作为弱控制条件（需同时安装 ControlNet 模型）。',
    path: 'ComfyUI/models/controlnet/control_v11p_sd15_canny_fp16.safetensors',
    links: [
      { label: 'HuggingFace · ControlNet-v1-1 fp16', url: 'https://huggingface.co/comfyanonymous/ControlNet-v1-1_fp16_safetensors/resolve/main/control_v11p_sd15_canny_fp16.safetensors' }
    ]
  },
  {
    name: 'comfyui_controlnet_aux 插件',
    file: 'comfyui_controlnet_aux（提供 OpenposePreprocessor 节点）',
    kind: 'node',
    nodeKey: 'openpose',
    required: true,
    desc: '用于从姿势参考图（人物照片/立绘）中提取 OpenPose 骨架。安装方式：在 ComfyUI/custom_nodes 下 git clone 后重启 ComfyUI。',
    path: 'ComfyUI/custom_nodes/comfyui_controlnet_aux',
    links: [{ label: 'GitHub · Fannovel16/comfyui_controlnet_aux', url: 'https://github.com/Fannovel16/comfyui_controlnet_aux' }]
  }
];

function present(m) {
  if (m.kind === 'checkpoint') return found.checkpoints.includes(m.file);
  if (m.kind === 'controlnet') return found.controlNets.includes(m.file);
  if (m.kind === 'node') return !!found.nodes[m.nodeKey];
  return false;
}

async function detect() {
  if (!state.settings) return;
  checking.value = true;
  const cfg = state.settings.comfy;
  const t = await cc.comfy.test(cfg);
  if (t.ok) {
    status.ok = true;
    status.error = '';
    status.version = t.version || '';
    const r = await cc.comfy.models(cfg);
    if (r.ok) {
      found.checkpoints = r.checkpoints;
      found.controlNets = r.controlNets;
      found.nodes = r.nodes || { openpose: false };
    }
  } else {
    status.ok = false;
    status.error = t.message || '无法连接到 ComfyUI';
  }
  checking.value = false;
}

function open(url) {
  cc.app.openExternal(url);
}

async function copy(text) {
  await cc.app.copyText(text);
  notify('已复制：' + text, 'success');
}

onMounted(() => detect());
</script>

<style scoped>
.models {
  height: 100%;
  overflow-y: auto;
  padding: 14px 22px 40px;
}
.m-head {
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
.m-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.m-body {
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.intro {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 14px 18px;
}
.intro-t {
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 8px;
}
.intro p {
  margin: 0 0 6px;
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.75;
}
.intro b {
  color: #75beff;
  font-weight: 600;
}
.st {
  margin-left: 10px;
  color: var(--text-3);
}
.st.ok {
  color: var(--ok-2);
}
.st.bad {
  color: var(--err-2);
}
.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mrow {
  display: flex;
  gap: 14px;
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 12px 14px;
}
.m-main {
  flex: 1;
  min-width: 0;
}
.m-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 4px;
}
.m-name {
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
}
.m-file {
  font-size: 11.5px;
  color: var(--link);
  word-break: break-all;
  margin-bottom: 5px;
}
.m-desc {
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.65;
  margin-bottom: 9px;
}
.m-path,
.m-links {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  margin-top: 5px;
}
.lbl {
  color: var(--text-3);
  font-size: 11.5px;
  flex: none;
  min-width: 52px;
}
.path {
  color: #c8c8c8;
  background: #1f1f1f;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  padding: 2px 6px;
  word-break: break-all;
}
.copy {
  border: 1px solid #3c3c3c;
  background: #2d2d30;
  color: var(--text-2);
  font-size: 11px;
  height: 22px;
  padding: 0 8px;
  border-radius: 2px;
  cursor: pointer;
  flex: none;
}
.copy:hover {
  background: #37373d;
  color: #fff;
}
.link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--link);
  text-decoration: none;
  font-size: 12px;
}
.link:hover {
  text-decoration: underline;
  color: #75beff;
}
.m-status {
  flex: none;
  display: flex;
  align-items: flex-start;
  padding-top: 2px;
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 7px;
  border-radius: 2px;
  font-size: 11px;
  background: transparent;
  border: 1px solid #3c3c3c;
  color: var(--text-3);
  white-space: nowrap;
}
.badge.ok {
  background: var(--ok-soft);
  border-color: rgba(63, 185, 80, 0.4);
  color: var(--ok-2);
}
.badge.bad {
  background: var(--err-soft);
  border-color: rgba(241, 76, 76, 0.4);
  color: var(--err-2);
}
.tips {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 12px 18px 14px;
}
.tips-t {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #9a9a9a;
  margin-bottom: 8px;
}
.tips ul {
  margin: 0;
  padding-left: 18px;
}
.tips li {
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.85;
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
