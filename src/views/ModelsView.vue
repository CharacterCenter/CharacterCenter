<template>
  <div class="models scroll">
    <div class="m-head">
      <button class="btn ghost" @click="back()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="m-title">新手帮助与模型文件</div>
      <span class="spacer"></span>
      <button class="btn sm" :disabled="checking" @click="detect">
        <i v-if="checking" class="spin"></i>
        {{ checking ? '检测中…' : '重新检测服务器' }}
      </button>
    </div>

    <div class="m-body">
      <!-- 这个页面是干什么的 -->
      <section class="intro">
        <div class="intro-t">这一页是干什么的？</div>
        <p>
          本软件负责把你在工程里选的角色参数（头饰、发型、脸、服装、动作……）整理成提示词，再交给 <b>ComfyUI</b> 去画图。
          ComfyUI 必须先有对应的<b>模型文件</b>才能画。这一页会列出需要的模型文件，并自动检查你连接的 ComfyUI 服务器上有没有。
        </p>
        <p class="muted">
          当前连接的服务器：<span class="mono">{{ engine }}</span>
          <span v-if="status.ok" class="st ok">● 已连接 ComfyUI {{ status.version }}</span>
          <span v-else-if="status.error" class="st bad">● 连接失败：{{ status.error }}</span>
          <span v-else class="st">● 检测中…</span>
        </p>
        <div class="guide">
          <div class="guide-t">照着做，三步就会</div>
          <ol>
            <li><b>看右上的结果：</b>每张模型卡片右上角会显示 <span class="badge ok inline">已就绪</span> 或 <span class="badge bad inline">未找到</span>。刚打开页面会自动检测一次，之后也可以点右上角「重新检测服务器」。</li>
            <li><b>先看「方案一 · MiniMax H3 Image（推荐）」：</b>3 个模型全部「已就绪」→ 不用做任何事，回工程页就能生成角色图。</li>
            <li><b>遇到「未找到」：</b>按卡片里的「存放到」把文件放到 ComfyUI 对应子文件夹（「下载地址」可点开下载、「复制」可复制路径），放好后<b>重启 ComfyUI</b>，再回来点「重新检测服务器」。</li>
          </ol>
          <div class="guide-note">在软件里选哪个方案？打开顶部菜单「软件 → 设置 → ② 生成方案」，保持默认的「自动（优先 MiniMax H3 Image）」即可，软件会自动使用已就绪的方案。</div>
        </div>
      </section>

      <!-- 分组模型列表 -->
      <template v-for="g in groups" :key="g.key">
        <section class="group">
          <div class="g-head">
            <div class="g-title">{{ g.title }}</div>
            <div class="g-sub">{{ g.sub }}</div>
          </div>
          <div class="list">
            <article class="mrow" v-for="m in g.models" :key="m.file">
              <div class="m-main">
                <div class="m-top">
                  <span class="m-name">{{ m.name }}</span>
                  <span class="tag" :class="m.required ? 'accent' : ''">{{ m.required ? '必需' : '可选' }}</span>
                  <span v-if="m.kind === 'node'" class="tag">插件</span>
                  <span v-if="m.kind === 'unet' || m.kind === 'clip' || m.kind === 'vae'" class="tag purple">H3 三件套</span>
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
                <span v-if="m.kind === 'checkpoint-alt'" class="badge">按需选择</span>
                <template v-else-if="status.ok">
                  <span v-if="present(m)" class="badge ok">
                    <svg width="12" height="12" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                    已就绪
                  </span>
                  <span v-else class="badge bad">未找到</span>
                </template>
                <span v-else class="badge">未连接</span>
              </div>
            </article>
          </div>
        </section>
      </template>

      <!-- 常见问题 -->
      <section class="tips">
        <div class="tips-t">常见问题（FAQs）</div>
        <div class="faq">
          <div class="faq-item">
            <div class="faq-q">「已就绪」和「未找到」是什么意思？</div>
            <div class="faq-a">「已就绪」= 服务器上已经有这个名字的模型文件，软件可以直接用；「未找到」= 服务器上没有，按卡片提示放进去即可。</div>
          </div>
          <div class="faq-item">
            <div class="faq-q">我明明下载了，为什么还是「未找到」？</div>
            <div class="faq-a">按顺序检查：① 文件名要和卡片上的完全一致（含大小写、后缀 .safetensors）；② 必须放进「存放到」写的那个子文件夹，不能放错；③ 放好后要重启 ComfyUI；④ 回到本页点右上角「重新检测服务器」。</div>
          </div>
          <div class="faq-item">
            <div class="faq-q">两种方案都要装吗？</div>
            <div class="faq-a">不用。推荐只保证「方案一 · MiniMax H3 Image」的 3 个模型齐全即可；「方案二 · SD1.5」是备选，当你需要严格按动作骨架出图，或服务器跑不动 H3 时才会用到。</div>
          </div>
          <div class="faq-item">
            <div class="faq-q">H3 方案为什么不需要 ControlNet 和 comfyui_controlnet_aux 插件？</div>
            <div class="faq-a">H3 直接读懂文字提示词来画人物，不靠骨架图控制姿势，所以三件套就够；需要严格姿势控制时才切到 SD1.5 方案。</div>
          </div>
          <div class="faq-item">
            <div class="faq-q">跑不动、报显存不足怎么办？</div>
            <div class="faq-a">H3 的文本编码器很大（Qwen3-VL 32B 量化版），加载时会自动在显存和内存之间调度，服务器内存建议 32GB 以上、显存 12GB 以上。仍不行就在「软件 → 设置 → 高级设置 → ③ MiniMax H3 Image」里把清晰度降到 1~2 MP，或改用 SD1.5 方案。</div>
          </div>
          <div class="faq-item">
            <div class="faq-q">这些模型文件从哪来？</div>
            <div class="faq-a">MiniMax H3 三件套一般由 ComfyUI 服务器的搭建者/管理员准备（需与 ComfyUI 0.50 以上版本配套）；SD1.5 相关模型可直接点每张卡片的「下载地址」。普通用户只需要确认是「已就绪」，不用自己下载。</div>
          </div>
        </div>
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
const found = reactive({
  checkpoints: [],
  controlNets: [],
  unets: [],
  clips: [],
  vaes: [],
  nodes: { openpose: false }
});

const engine = computed(() => {
  const c = state.settings && state.settings.comfy;
  return c ? `${c.host}:${c.port}` : '';
});

const h3Models = [
  {
    name: 'MiniMax H3 Image 主模型（UNet / DiT）',
    file: 'minimax_h3_image_pruned_int8_convrot.safetensors',
    kind: 'unet',
    required: true,
    desc: '真正负责“画图”的模型，决定画面风格与质量。放好后 H3 方案才可用。',
    path: 'ComfyUI/models/diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors',
    links: []
  },
  {
    name: 'MiniMax H3 Image 文本编码器（Qwen3-VL 32B）',
    file: 'qwen3vl_32b_minimax_h3_int8_convrot.safetensors',
    kind: 'clip',
    required: true,
    desc: '负责读懂中英文提示词，把文字变成模型能理解的条件。文件很大，加载时会占用较多内存。',
    path: 'ComfyUI/models/text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors',
    links: []
  },
  {
    name: 'MiniMax H3 Image 图像解码器（VAE）',
    file: 'minimax_h3_image_vae_fp16.safetensors',
    kind: 'vae',
    required: true,
    desc: '把模型算好的数据还原成一张 PNG 图片。',
    path: 'ComfyUI/models/vae/minimax_h3_image_vae_fp16.safetensors',
    links: []
  }
];

const sd15Models = [
  {
    name: 'SD1.5 写实检查点（默认）',
    file: 'majicmixRealistic_v7.safetensors',
    kind: 'checkpoint',
    required: false,
    desc: 'SD1.5 方案的主模型；真人角色默认用这个写实检查点，CG 角色可换成二次元风格的 SD1.5 检查点。',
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
    desc: '创建 CG 类型工程时建议在「设置」中切换为二次元风格的 SD1.5 检查点；必须是 SD1.5 系，SDXL 不兼容本流程。',
    path: 'ComfyUI/models/checkpoints/',
    links: [{ label: 'Civitai · SD1.5 Checkpoint 列表', url: 'https://civitai.com/search/models?baseModel=SD%201.5&types=Checkpoint' }]
  },
  {
    name: 'ControlNet OpenPose（姿势控制）',
    file: 'control_v11p_sd15_openpose_fp16.safetensors',
    kind: 'controlnet',
    required: false,
    desc: '需要严格照「动作」参考图摆姿势时使用：把参考图提取成骨架，再让模型按骨架生成人物。',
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
    desc: '可选：在设置里打开「外观参考控制」后，用参考图的边缘轮廓做弱提示，需要同时安装这个 ControlNet。',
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
    required: false,
    desc: 'SD1.5 方案里从姿势参考图提取人体骨架用的插件。在 ComfyUI/custom_nodes 下 git clone 后重启 ComfyUI 即可。',
    path: 'ComfyUI/custom_nodes/comfyui_controlnet_aux',
    links: [{ label: 'GitHub · Fannovel16/comfyui_controlnet_aux', url: 'https://github.com/Fannovel16/comfyui_controlnet_aux' }]
  }
];

const groups = [
  {
    key: 'h3',
    title: '方案一 · MiniMax H3 Image（推荐，优先使用）',
    sub: '三件套全部「已就绪」就能用 H3 方式出图：画质更自然、6 步出图、不需要负面提示词。',
    models: h3Models
  },
  {
    key: 'sd15',
    title: '方案二 · SD1.5 + ControlNet（备选）',
    sub: '需要严格按动作骨架出图，或服务器跑不动 H3 时才用。只装其中会用到的项目也可以。',
    models: sd15Models
  }
];

function present(m) {
  if (m.kind === 'checkpoint') return found.checkpoints.includes(m.file);
  if (m.kind === 'controlnet') return found.controlNets.includes(m.file);
  if (m.kind === 'unet') return found.unets.includes(m.file);
  if (m.kind === 'clip') return found.clips.includes(m.file);
  if (m.kind === 'vae') return found.vaes.includes(m.file);
  if (m.kind === 'node') return !!found.nodes[m.nodeKey];
  return false;
}

async function detect() {
  if (!state.settings) return;
  checking.value = true;
  // 传普通对象给 IPC（Vue 响应式代理无法结构化克隆）
  const cfg = { host: state.settings.comfy.host, port: Number(state.settings.comfy.port) };
  try {
    const t = await cc.comfy.test(cfg);
    if (t.ok) {
      status.ok = true;
      status.error = '';
      status.version = t.version || '';
      const r = await cc.comfy.models(cfg);
      if (r.ok) {
        found.checkpoints = r.checkpoints || [];
        found.controlNets = r.controlNets || [];
        found.unets = r.unets || [];
        found.clips = r.clips || [];
        found.vaes = r.vaes || [];
        found.nodes = r.nodes || { openpose: false };
      }
    } else {
      status.ok = false;
      status.error = t.message || '无法连接到 ComfyUI';
    }
  } catch (e) {
    status.ok = false;
    status.error = e && e.message ? e.message : '检测失败';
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
  line-height: 1.8;
}
.intro b {
  color: #75beff;
  font-weight: 600;
}
.guide {
  margin-top: 12px;
  padding: 11px 13px;
  border-radius: 3px;
  background: rgba(0, 120, 212, 0.08);
  border: 1px solid rgba(0, 127, 212, 0.36);
  border-left: 3px solid var(--accent);
}
.guide-t {
  font-size: 12.5px;
  font-weight: 600;
  color: #75beff;
  margin-bottom: 6px;
}
.guide ol {
  margin: 0 0 8px;
  padding-left: 19px;
}
.guide li {
  font-size: 12.5px;
  color: #cfcfcf;
  line-height: 1.85;
}
.guide li b {
  color: #e7e7e7;
}
.guide-note {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.7;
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
.group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.g-head {
  padding: 2px 2px 2px;
}
.g-title {
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
}
.g-sub {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.65;
  margin-top: 2px;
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
.badge.inline {
  vertical-align: middle;
  margin: 0 1px;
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
  padding: 14px 18px 16px;
}
.tips-t {
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 10px;
}
.faq {
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.faq-q {
  font-size: 12.5px;
  font-weight: 600;
  color: #d8d8d8;
  margin-bottom: 2px;
}
.faq-a {
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.8;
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
