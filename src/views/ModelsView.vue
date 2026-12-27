<template>
  <div class="models">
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

    <div class="m-layout">
      <!-- 左侧导航 -->
      <aside class="m-nav">
        <div class="nav-sec">
          <div class="nav-lbl">开始</div>
          <button class="nav-item" :class="{ active: sec === 'start' }" @click="sec = 'start'">
            这一页怎么用
          </button>
        </div>

        <div class="nav-sec">
          <div class="nav-lbl">模型文件</div>
          <button class="nav-item" :class="{ active: sec === 'h3' }" @click="sec = 'h3'">
            <span class="ni-main">
              方案一 · MiniMax H3
              <span class="ni-sub">推荐，优先使用</span>
            </span>
            <span class="ni-pill" :class="pillClass(h3Stat)">{{ pillText(h3Stat) }}</span>
          </button>
          <button class="nav-item" :class="{ active: sec === 'sd15' }" @click="sec = 'sd15'">
            <span class="ni-main">
              方案二 · SD1.5
              <span class="ni-sub">备选，按需安装</span>
            </span>
            <span class="ni-pill" :class="pillClass(sdStat)">{{ pillText(sdStat) }}</span>
          </button>
        </div>

        <div class="nav-sec">
          <div class="nav-lbl">其他</div>
          <button class="nav-item" :class="{ active: sec === 'faq' }" @click="sec = 'faq'">
            常见问题
          </button>
        </div>

        <div class="nav-status">
          <div class="ns-host mono">服务器：{{ engine }}</div>
          <div v-if="status.ok" class="st ok">● 已连接 ComfyUI {{ status.version }}</div>
          <div v-else-if="status.error" class="st bad">● 连接失败：{{ status.error }}</div>
          <div v-else class="st">● 检测中…</div>
        </div>
      </aside>

      <!-- 右侧内容 -->
      <main class="m-content" ref="contentEl">
        <!-- 开始 -->
        <template v-if="sec === 'start'">
          <section class="panel">
            <h2 class="p-title">这一页是干什么的？</h2>
            <p class="p">
              本软件负责把你在工程里选的角色参数（头饰、发型、脸、服装、动作……）整理成提示词，再交给 <b>ComfyUI</b> 去画图。
              ComfyUI 必须先有对应的<b>模型文件</b>才能画。这一页会列出需要的模型文件，并自动检查你连接的 ComfyUI 服务器上有没有。
            </p>

            <div class="guide">
              <div class="guide-t">照着做，三步就会</div>
              <ol class="guide-steps">
                <li>
                  <div class="step-n">1</div>
                  <div class="step-body">
                    <b>看检测结果：</b>左侧导航里的「方案一 / 方案二」后面会显示 <span class="badge ok inline">3/3</span> 或 <span class="badge bad inline">0/3</span>，表示模型齐不齐。刚打开页面会自动检测一次，之后也可以点右上角「重新检测服务器」。
                  </div>
                </li>
                <li>
                  <div class="step-n">2</div>
                  <div class="step-body">
                    <b>先看「方案一 · MiniMax H3」：</b>3 个模型全部「已就绪」→ 不用做任何事，回工程页就能生成角色图。
                  </div>
                </li>
                <li>
                  <div class="step-n">3</div>
                  <div class="step-body">
                    <b>遇到「未找到」：</b>点左上方「方案一 · MiniMax H3」打开清单，按卡片里的「存放到」把文件放到 ComfyUI 对应子文件夹（「下载地址」可点开下载、「复制」可复制路径），放好后<b>重启 ComfyUI</b>，再回来点「重新检测服务器」。
                  </div>
                </li>
              </ol>
              <div class="guide-note">在软件里选哪个方案？打开顶部菜单「编辑 → 设置 → 新手设置 → ② 生成方案」，保持默认的「自动（优先 MiniMax H3 Image）」即可，软件会自动使用已就绪的方案。</div>
            </div>

            <div class="quick-jump">
              <button class="qj" @click="sec = 'h3'">
                <div class="qj-t">方案一 · MiniMax H3 Image（推荐）</div>
                <div class="qj-d">看 3 个必需模型清单与就绪情况 →</div>
              </button>
              <button class="qj" @click="sec = 'sd15'">
                <div class="qj-t">方案二 · SD1.5 + ControlNet（备选）</div>
                <div class="qj-d">需要严格按动作摆姿势时才用到 →</div>
              </button>
              <button class="qj" @click="sec = 'faq'">
                <div class="qj-t">常见问题</div>
                <div class="qj-d">放进去还是「未找到」、显存不足等 →</div>
              </button>
            </div>
          </section>
        </template>

        <!-- 方案一 -->
        <template v-else-if="sec === 'h3'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">方案一 · MiniMax H3 Image（推荐，优先使用）</h2>
              <span class="p-state" :class="h3Stat.ready === h3Stat.total ? 'ok' : 'bad'">
                {{ h3Stat.ready }}/{{ h3Stat.total }} 已就绪
              </span>
            </div>
            <p class="p">
              三件套全部「已就绪」就能用 H3 方式出图：画质更自然、6 步出图、不需要负面提示词。下面 3 个都是必需项，缺任何一个 H3 方案都用不了。
            </p>
          </section>

          <div class="list">
            <article class="mrow" v-for="m in h3Models" :key="m.file">
              <div class="m-main">
                <div class="m-top">
                  <span class="m-name">{{ m.name }}</span>
                  <span class="tag accent">{{ m.required ? '必需' : '可选' }}</span>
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
                <span v-if="status.ok && present(m)" class="badge ok">
                  <svg width="12" height="12" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
                  已就绪
                </span>
                <span v-else-if="status.ok" class="badge bad">未找到</span>
                <span v-else class="badge">未连接</span>
              </div>
            </article>
          </div>
        </template>

        <!-- 方案二 -->
        <template v-else-if="sec === 'sd15'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">方案二 · SD1.5 + ControlNet（备选）</h2>
              <span class="p-state" :class="sdStat.ready === sdStat.total ? 'ok' : ''">
                {{ sdStat.ready }}/{{ sdStat.total }} 已就绪
              </span>
            </div>
            <p class="p">
              需要严格按动作骨架出图，或服务器跑不动 H3 时才用。只装其中会用到的项目也可以；下面全部是<b>可选</b>项，不影响 H3 方案使用。
            </p>
          </section>

          <div class="list">
            <article class="mrow" v-for="m in sd15Models" :key="m.file">
              <div class="m-main">
                <div class="m-top">
                  <span class="m-name">{{ m.name }}</span>
                  <span class="tag">{{ m.required ? '必需' : '可选' }}</span>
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
        </template>

        <!-- 常见问题 -->
        <template v-else>
          <section class="panel">
            <h2 class="p-title">常见问题（FAQs）</h2>
            <p class="p">下面按「先看结果 → 排查问题 → 方案选择 → 硬件与来源」的顺序排列，遇到问题对号入座即可。</p>
          </section>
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
              <div class="faq-a">H3 的文本编码器很大（Qwen3-VL 32B 量化版），加载时会自动在显存和内存之间调度，服务器内存建议 32GB 以上、显存 12GB 以上。仍不行就在「编辑 → 设置 → 高级设置 → ③ MiniMax H3 Image」里把清晰度降到 1~2 MP，或改用 SD1.5 方案。</div>
            </div>
            <div class="faq-item">
              <div class="faq-q">这些模型文件从哪来？</div>
              <div class="faq-a">MiniMax H3 三件套一般由 ComfyUI 服务器的搭建者/管理员准备（需与 ComfyUI 0.50 以上版本配套）；SD1.5 相关模型可直接点每张卡片的「下载地址」。普通用户只需要确认是「已就绪」，不用自己下载。</div>
            </div>
          </div>
        </template>

        <!-- 上一节 / 下一节 -->
        <div class="pager">
          <button v-if="prev" class="pg" @click="sec = prev.key">
            <span class="pg-dir">← 上一节</span>
            <span class="pg-name">{{ prev.label }}</span>
          </button>
          <span v-else></span>
          <button v-if="next" class="pg right" @click="sec = next.key">
            <span class="pg-dir">下一节 →</span>
            <span class="pg-name">{{ next.label }}</span>
          </button>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, computed, watch, nextTick, onMounted } from 'vue';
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

const SECTIONS = [
  { key: 'start', label: '这一页怎么用' },
  { key: 'h3', label: '方案一 · MiniMax H3' },
  { key: 'sd15', label: '方案二 · SD1.5' },
  { key: 'faq', label: '常见问题' }
];
const sec = ref('start');
const contentEl = ref(null);

watch(sec, () => {
  nextTick(() => {
    if (contentEl.value) contentEl.value.scrollTop = 0;
  });
});

const prev = computed(() => {
  const i = SECTIONS.findIndex((s) => s.key === sec.value);
  return i > 0 ? SECTIONS[i - 1] : null;
});
const next = computed(() => {
  const i = SECTIONS.findIndex((s) => s.key === sec.value);
  return i >= 0 && i < SECTIONS.length - 1 ? SECTIONS[i + 1] : null;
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

function present(m) {
  if (m.kind === 'checkpoint') return found.checkpoints.includes(m.file);
  if (m.kind === 'controlnet') return found.controlNets.includes(m.file);
  if (m.kind === 'unet') return found.unets.includes(m.file);
  if (m.kind === 'clip') return found.clips.includes(m.file);
  if (m.kind === 'vae') return found.vaes.includes(m.file);
  if (m.kind === 'node') return !!found.nodes[m.nodeKey];
  return false;
}

const h3Stat = computed(() => ({
  ready: status.ok ? h3Models.filter(present).length : 0,
  total: h3Models.length
}));
const sdStat = computed(() => {
  const list = sd15Models.filter((m) => m.kind !== 'checkpoint-alt');
  return { ready: status.ok ? list.filter(present).length : 0, total: list.length };
});

function pillText(stat) {
  if (!status.ok) return '未检测';
  return `${stat.ready}/${stat.total}`;
}
function pillClass(stat) {
  if (!status.ok) return '';
  return stat.ready === stat.total ? 'ok' : 'bad';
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
  display: flex;
  flex-direction: column;
  padding: 14px 22px 0;
  overflow: hidden;
}
.m-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-soft);
  flex: none;
  padding-top: 2px;
}
.m-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.m-layout {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: stretch;
  gap: 18px;
  max-width: 1080px;
  width: 100%;
  margin: 0 auto;
  padding-top: 16px;
}

/* 左侧导航 */
.m-nav {
  flex: none;
  width: 212px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 14px;
  border-right: 1px solid var(--border-soft);
  overflow-y: auto;
  padding-bottom: 12px;
}
.nav-sec {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.nav-lbl {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-3);
  text-transform: uppercase;
  padding: 0 8px 4px;
}
.nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  text-align: left;
  padding: 8px 9px;
  border: none;
  border-left: 2px solid transparent;
  border-radius: 0 3px 3px 0;
  background: transparent;
  color: var(--text-2);
  font-size: 12.5px;
  line-height: 1.5;
  cursor: pointer;
  transition: background 0.1s, color 0.1s, border-color 0.1s;
}
.nav-item:hover {
  background: var(--bg-hover);
  color: #e7e7e7;
}
.nav-item.active {
  background: rgba(0, 120, 212, 0.14);
  border-left-color: var(--accent);
  color: #fff;
  font-weight: 600;
}
.ni-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.ni-sub {
  font-size: 10.5px;
  color: var(--text-3);
  font-weight: 400;
  margin-top: 1px;
}
.nav-item.active .ni-sub {
  color: #8fbfe8;
}
.ni-pill {
  flex: none;
  font-size: 10.5px;
  height: 18px;
  line-height: 16px;
  padding: 0 5px;
  border-radius: 2px;
  border: 1px solid #3c3c3c;
  color: var(--text-3);
  font-family: Consolas, 'Cascadia Mono', monospace;
}
.ni-pill.ok {
  background: var(--ok-soft);
  border-color: rgba(63, 185, 80, 0.4);
  color: var(--ok-2);
}
.ni-pill.bad {
  background: var(--err-soft);
  border-color: rgba(241, 76, 76, 0.4);
  color: var(--err-2);
}
.nav-status {
  margin-top: auto;
  padding: 10px 9px 2px;
  border-top: 1px dashed var(--border-soft);
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
}
.ns-host {
  color: var(--text-3);
  word-break: break-all;
}
.st {
  color: var(--text-3);
  line-height: 1.55;
  word-break: break-all;
}
.st.ok {
  color: var(--ok-2);
}
.st.bad {
  color: var(--err-2);
}

/* 右侧内容 */
.m-content {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 0 6px 30px 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.panel {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 16px 18px;
}
.p-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.p-title {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.p-head .p-title {
  margin: 0;
}
.p-state {
  flex: none;
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 2px;
  border: 1px solid #3c3c3c;
  color: var(--text-3);
  white-space: nowrap;
}
.p-state.ok {
  background: var(--ok-soft);
  border-color: rgba(63, 185, 80, 0.4);
  color: var(--ok-2);
}
.p-state.bad {
  background: var(--err-soft);
  border-color: rgba(241, 76, 76, 0.4);
  color: var(--err-2);
}
.p {
  margin: 0;
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.9;
}
.p b {
  color: #75beff;
  font-weight: 600;
}
.guide {
  margin-top: 14px;
  padding: 13px 15px;
  border-radius: 3px;
  background: rgba(0, 120, 212, 0.08);
  border: 1px solid rgba(0, 127, 212, 0.36);
  border-left: 3px solid var(--accent);
}
.guide-t {
  font-size: 12.5px;
  font-weight: 600;
  color: #75beff;
  margin-bottom: 9px;
}
.guide-steps {
  list-style: none;
  margin: 0 0 10px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.guide-steps li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.step-n {
  flex: none;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}
.step-body {
  font-size: 12.5px;
  color: #cfcfcf;
  line-height: 1.85;
}
.step-body b {
  color: #e7e7e7;
}
.step-body .badge.inline {
  vertical-align: middle;
  margin: 0 1px;
}
.guide-note {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.75;
  padding-top: 8px;
  border-top: 1px dashed rgba(0, 127, 212, 0.3);
}
.quick-jump {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-top: 14px;
}
.qj {
  text-align: left;
  padding: 11px 12px;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  background: #2a2a2b;
  cursor: pointer;
  transition: border-color 0.1s, background 0.1s;
}
.qj:hover {
  border-color: var(--focus);
  background: #2f2f33;
}
.qj-t {
  font-size: 12px;
  font-weight: 600;
  color: #e0e0e0;
  margin-bottom: 3px;
  line-height: 1.5;
}
.qj-d {
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.55;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mrow {
  display: flex;
  gap: 14px;
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 14px 16px;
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
  margin-bottom: 5px;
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
  margin-bottom: 6px;
}
.m-desc {
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.7;
  margin-bottom: 10px;
}
.m-path,
.m-links {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  margin-top: 6px;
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

.faq {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.faq-item {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 13px 16px;
}
.faq-q {
  font-size: 12.5px;
  font-weight: 600;
  color: #e0e0e0;
  margin-bottom: 5px;
}
.faq-a {
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.85;
}

.pager {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 4px;
}
.pg {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 13px;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  background: #252526;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.1s, background 0.1s;
}
.pg:hover {
  border-color: var(--focus);
  background: var(--bg-hover);
}
.pg.right {
  text-align: right;
  margin-left: auto;
}
.pg-dir {
  font-size: 10.5px;
  color: var(--text-3);
}
.pg-name {
  font-size: 12px;
  color: #75beff;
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
/* ============================ 版式放大：全宽左右布局 ============================ */
.models {
  padding: 18px 30px 0;
}
.m-head {
  padding-bottom: 16px;
  gap: 12px;
}
.m-title {
  font-size: 18px;
}
.m-head .btn {
  height: 34px;
  padding: 0 16px;
  font-size: 13.5px;
}
.m-layout {
  max-width: none;
  margin: 0;
  gap: 34px;
  padding-top: 22px;
}
.m-nav {
  width: 272px;
  gap: 20px;
  padding-right: 24px;
  padding-bottom: 18px;
}
.nav-sec {
  gap: 4px;
}
.nav-lbl {
  font-size: 12px;
  padding: 0 12px 6px;
}
.nav-item {
  padding: 12px 12px;
  gap: 10px;
  font-size: 14px;
  border-radius: 0 4px 4px 0;
}
.ni-sub {
  font-size: 12px;
  margin-top: 2px;
}
.ni-pill {
  font-size: 11.5px;
  height: 22px;
  line-height: 20px;
  padding: 0 7px;
  border-radius: 3px;
}
.nav-status {
  padding: 14px 12px 4px;
  gap: 6px;
  font-size: 12.5px;
}
.m-content {
  padding: 0 14px 44px 0;
  gap: 16px;
}
.panel {
  padding: 24px 28px;
  border-radius: 4px;
}
.p-head {
  margin-bottom: 12px;
  gap: 14px;
}
.p-title {
  font-size: 17px;
  margin-bottom: 12px;
}
.p-state {
  font-size: 12.5px;
  padding: 3px 9px;
  border-radius: 3px;
}
.p {
  font-size: 14px;
  line-height: 1.95;
}
.guide {
  margin-top: 18px;
  padding: 18px 22px;
  border-radius: 4px;
}
.guide-t {
  font-size: 14.5px;
  margin-bottom: 12px;
}
.guide-steps {
  gap: 14px;
  margin-bottom: 14px;
}
.guide-steps li {
  gap: 14px;
}
.step-n {
  width: 24px;
  height: 24px;
  margin-top: 2px;
  font-size: 12.5px;
}
.step-body {
  font-size: 14px;
  line-height: 1.9;
}
.guide-note {
  font-size: 13px;
  line-height: 1.8;
  padding-top: 12px;
}
.quick-jump {
  gap: 16px;
  margin-top: 18px;
}
.qj {
  padding: 16px 18px;
  border-radius: 4px;
}
.qj-t {
  font-size: 14px;
  margin-bottom: 5px;
}
.qj-d {
  font-size: 12.5px;
  line-height: 1.6;
}
.list,
.faq {
  gap: 14px;
}
.mrow {
  gap: 18px;
  padding: 20px 24px;
  border-radius: 4px;
}
.m-top {
  gap: 10px;
  margin-bottom: 8px;
}
.m-name {
  font-size: 16px;
}
.tag {
  font-size: 12px;
  padding: 3px 8px;
}
.m-file {
  font-size: 13px;
  margin-bottom: 8px;
}
.m-desc {
  font-size: 13.5px;
  line-height: 1.8;
  margin-bottom: 12px;
}
.m-path,
.m-links {
  gap: 10px;
  font-size: 13px;
  margin-top: 8px;
}
.lbl {
  font-size: 12.5px;
  min-width: 60px;
}
.path {
  font-size: 13px;
  padding: 4px 9px;
  border-radius: 3px;
}
.copy {
  font-size: 12.5px;
  height: 28px;
  padding: 0 12px;
  border-radius: 3px;
}
.link {
  font-size: 13px;
  gap: 5px;
}
.badge {
  height: 24px;
  padding: 0 9px;
  font-size: 12px;
  border-radius: 3px;
  gap: 5px;
}
.faq-item {
  padding: 18px 22px;
  border-radius: 4px;
}
.faq-q {
  font-size: 15px;
  margin-bottom: 6px;
}
.faq-a {
  font-size: 13.5px;
  line-height: 1.9;
}
.pager {
  gap: 14px;
  margin-top: 6px;
}
.pg {
  padding: 12px 16px;
  border-radius: 4px;
}
.pg-dir {
  font-size: 12px;
}
.pg-name {
  font-size: 14px;
}

@media (max-width: 900px) {
  .m-layout {
    flex-direction: column;
    gap: 12px;
  }
  .m-nav {
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    border-right: none;
    border-bottom: 1px solid var(--border-soft);
    padding: 0 0 10px;
    overflow: visible;
  }
  .quick-jump {
    grid-template-columns: 1fr;
  }
}
</style>
