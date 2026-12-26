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
      <!-- 页面分区：新手 / 高级 -->
      <div class="tabs">
        <button class="tab" :class="{ active: tab === 'basic' }" @click="tab = 'basic'">
          <div class="tab-name">
            <span class="tab-ico">◉</span>
            新手设置
            <span class="tag accent">只需填这两项</span>
          </div>
          <div class="tab-desc">连接 ComfyUI、选好生成方案就够用了。跟着下面的步骤做，其余全部保持默认。</div>
        </button>
        <button class="tab" :class="{ active: tab === 'advanced' }" @click="tab = 'advanced'">
          <div class="tab-name">
            <span class="tab-ico">⚙</span>
            高级设置
          </div>
          <div class="tab-desc">模型文件、ControlNet、采样参数、附加提示词。新手不需要打开，改错了可能出不了图。</div>
        </button>
      </div>

      <!-- ============ 新手设置 ============ -->
      <template v-if="tab === 'basic'">
      <!-- 新手引导 -->
      <section class="quick">
        <div class="q-title">新手三步上手（照着做就行）</div>
        <ol class="q-steps">
          <li><b>连接引擎：</b>在下面填好 ComfyUI 的地址和端口，点「测试连接并读取模型列表」。看到绿色的「已连接」就说明通了。</li>
          <li><b>选生成方案：</b>保持默认的「自动（优先 MiniMax H3 Image）」，软件会自动挑服务器上能用的最佳方案，不需要懂模型。</li>
          <li><b>保存并生成：</b>点右上角「保存设置」。回到角色工程页，先在右侧把「年龄」选好，再点「生成角色图」。</li>
        </ol>
        <div class="q-note">提示：这一页只需要管下面两块。模型文件、采样步数这类东西都收进了顶部的「高级设置」，不懂完全不用点开；改完设置一定要点「保存设置」才会生效。</div>
      </section>

      <!-- ComfyUI 引擎 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">① ComfyUI 引擎（算力来源）</div>
          <div class="card-sub">角色图是交给 ComfyUI 来画的。这里告诉软件 ComfyUI 装在哪台电脑上；ComfyUI 和本软件在同一台电脑就填 127.0.0.1。</div>
        </div>
        <div class="grid2">
          <div class="field">
            <label>服务器地址（IP 或主机名）</label>
            <input class="input" v-model.trim="form.comfy.host" placeholder="本机填 127.0.0.1，局域网填如 10.10.0.11" />
            <div class="hint">就是开着 ComfyUI 的那台电脑的 IP 地址；不知道在哪看的话，让 ComfyUI 那台机器先启动，路由器/系统里能查到局域网 IP。</div>
          </div>
          <div class="field">
            <label>端口号</label>
            <input class="input" type="number" v-model.number="form.comfy.port" min="1" max="65535" placeholder="8188" />
            <div class="hint">ComfyUI 启动后黑色窗口里会显示类似 127.0.0.1:8188 的地址，冒号后面就是端口，默认 8188，没改过就不用动。</div>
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
        <div v-if="models.loaded" class="cap">
          <div class="cap-row">
            <span class="cap-lbl">检测结果：</span>
            <span class="cap-item" :class="h3Ready ? 'ok' : 'bad'">
              {{ h3Ready ? '✓' : '✗' }} MiniMax H3 Image（推荐方案）{{ h3Ready ? '已就绪' : '缺少模型' }}
            </span>
            <span class="cap-item" :class="sdReady ? 'ok' : 'bad'">
              {{ sdReady ? '✓' : '✗' }} SD1.5 方案{{ sdReady ? '已就绪' : '缺少检查点' }}
            </span>
          </div>
          <div v-if="!models.nodes.h3image" class="hint warn-text">
            服务器上的 ComfyUI 版本较旧，没有 MiniMax H3 Image 所需节点，只能使用 SD1.5 方案（详见「帮助 → 新手帮助与模型文件」）。
          </div>
          <div class="hint">
            已读取 {{ models.checkpoints.length }} 个检查点、{{ models.controlNets.length }} 个 ControlNet、{{ models.unets.length }} 个 UNet、{{ models.clips.length }} 个文本编码器、{{ models.vaes.length }} 个 VAE。
            缺少模型怎么办？打开顶部菜单「帮助 → 新手帮助与模型文件」，照着卡片下载放到指定文件夹即可。
          </div>
        </div>
        <div v-else class="hint">还没读取过服务器信息。填好地址后点上面的「测试连接并读取模型列表」，才能选择模型。</div>
      </section>

      <!-- 生成方案 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">② 生成方案（用哪套模型出图）</div>
          <div class="card-sub">新手保持「自动」即可。想了解三者的区别，看每个选项下面的说明。</div>
        </div>

        <div class="scheme-list">
          <button
            v-for="s in SCHEMES"
            :key="s.value"
            class="scheme"
            :class="{ sel: form.engine.scheme === s.value }"
            @click="form.engine.scheme = s.value"
          >
            <div class="opt-radio"><i></i></div>
            <div class="scheme-body">
              <div class="scheme-name">
                {{ s.label }}
                <span class="tag accent" v-if="s.value === 'auto'">推荐</span>
              </div>
              <div class="scheme-desc">{{ s.desc }}</div>
            </div>
          </button>
        </div>
        <div v-if="form.engine.scheme !== 'sd15' && models.loaded && !h3Ready" class="scheme-warn">
          {{
            !models.nodes.h3image
              ? '当前服务器没有 MiniMax H3 Image 节点，'
              : '当前服务器缺少 MiniMax H3 Image 需要的模型，'
          }}{{ form.engine.scheme === 'h3' ? '这个方案会无法生成，请补齐模型或改回「自动」/「SD1.5」。' : '「自动」会改用 SD1.5 方案出图。' }}
        </div>

      </section>

      <section class="adv-tip">
        <div class="adv-tip-title">更多选项都收在「高级设置」里，新手不用管</div>
        <div class="adv-tip-body">
          模型文件名、画幅比例、清晰度、采样步数、ControlNet、SD1.5 参数、附加提示词——这些都已经调好了，不需要动。
          如果以后想微调，点页面顶部的「高级设置」切换过去即可；切换不会丢失你现在填的内容。
        </div>
      </section>
      </template>

      <!-- ============ 高级设置 ============ -->
      <template v-else>
      <section class="adv-note">
        <b>高级设置</b>：下面每一项都有验证过的默认值，<b>不知道是什么就保持原样</b>。生成方案（自动 / MiniMax H3 / SD1.5）在上方的「新手设置」里选；改完同样要点右上角「保存设置」。
      </section>

      <!-- H3 模型与参数 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">
            ③ MiniMax H3 Image 的模型与参数
            <span class="tag" :class="form.engine.scheme === 'sd15' ? '' : 'accent'">
              {{ form.engine.scheme === 'sd15' ? '当前未启用' : '当前启用中' }}
            </span>
          </div>
          <div class="card-sub">
            服务器上的新一代图像模型：人物更自然、对提示词理解更好，只要 6 步就能出图。它不使用 ControlNet，所以「动作」参考图在 H3 下只会当文字描述用，不做骨架控制。
            <b>下面 3 个模型通常不用改</b>：默认填的就是推荐文件，改之前请先点「新手设置」里的「测试连接并读取模型列表」，从下拉框里选服务器上真实存在的文件名。
          </div>
        </div>
<!-- MiniMax H3 Image -->
<div class="sub-block plain">
  <div class="grid3">
    <div class="field">
      <label>画图主模型（UNet）</label>
      <select class="input" v-model="form.engine.h3.unet">
        <option v-for="o in checklist(models.unets, form.engine.h3.unet)" :key="o" :value="o">{{ o }}</option>
      </select>
    </div>
    <div class="field">
      <label>文本编码器（CLIP，读懂提示词）</label>
      <select class="input" v-model="form.engine.h3.clip">
        <option v-for="o in checklist(models.clips, form.engine.h3.clip)" :key="o" :value="o">{{ o }}</option>
      </select>
    </div>
    <div class="field">
      <label>图像解码器（VAE）</label>
      <select class="input" v-model="form.engine.h3.vae">
        <option v-for="o in checklist(models.vaes, form.engine.h3.vae)" :key="o" :value="o">{{ o }}</option>
      </select>
    </div>
  </div>
  <div class="grid3">
    <div class="field">
      <label>画幅比例</label>
      <select class="input" v-model="form.engine.h3.aspectRatio">
        <option v-for="o in ASPECTS" :key="o" :value="o">{{ o }}</option>
      </select>
      <div class="hint">角色参考图建议用竖版 3:4（默认），做海报/横版素材再换其他比例。</div>
    </div>
    <div class="field">
      <label>清晰度（百万像素）</label>
      <input class="input" type="number" v-model.number="form.engine.h3.megapixels" min="0.5" max="16" step="0.5" />
      <div class="hint">2 ≈ 1248×1664；4 ≈ 1760×2352（模型原生清晰度）。越大越清晰，也越吃显存；12GB 显存建议 2~4。</div>
    </div>
    <div class="field">
      <label>采样步数</label>
      <input class="input" type="number" v-model.number="form.engine.h3.steps" min="1" max="50" />
      <div class="hint">官方推荐 6 步。调大提升很小、耗时成倍增加，保持 6 即可。</div>
    </div>
    <div class="field">
      <label>采样器</label>
      <select class="input" v-model="form.engine.h3.samplerName">
        <option v-for="o in checklist(models.samplers, form.engine.h3.samplerName)" :key="o" :value="o">{{ o }}</option>
      </select>
    </div>
    <div class="field">
      <label>调度器</label>
      <select class="input" v-model="form.engine.h3.scheduler">
        <option v-for="o in checklist(models.schedulers, form.engine.h3.scheduler)" :key="o" :value="o">{{ o }}</option>
      </select>
      <div class="hint">官方组合是 euler + simple，不建议改动。</div>
    </div>
    <div class="field">
      <label>负面提示词</label>
      <div class="readonly-box">H3 固定 CFG=1，不需要负面提示词</div>
      <div class="hint">要避免的内容（如文字、水印）已经写在正向提示词里，不用在这里设置。</div>
    </div>
  </div>
</div>

      </section>

      <!-- SD1.5 方案 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">
            ④ SD1.5 + ControlNet（备选方案）
            <span class="tag" :class="form.engine.scheme === 'h3' ? '' : 'accent'">
              {{ form.engine.scheme === 'h3' ? '当前未启用' : form.engine.scheme === 'sd15' ? '当前启用中' : '仅在自动回退时使用' }}
            </span>
          </div>
          <div class="card-sub">
            只有把生成方案选成「SD1.5 + ControlNet」，或者「自动」时服务器没有 H3 模型，才会用到这里的设置。
            它的长处是可以用「动作」骨架和外观轮廓做控制，但画质和速度都不如 H3；新手不需要改这里。
          </div>
        </div>
<!-- SD1.5 -->
<div class="sub-block plain">

  <div class="field">
    <label>检查点模型（Checkpoint，SD1.5 的主模型）</label>
    <select class="input" v-model="form.model.checkpoint">
      <option v-for="o in checklist(models.checkpoints, form.model.checkpoint)" :key="o" :value="o">{{ o }}</option>
    </select>
    <div class="hint">真人角色推荐写实类 SD1.5 检查点（如 majicmixRealistic_v7）；CG 角色可换用二次元风格检查点。必须是 SD1.5 系模型，SDXL 模型不兼容这里的控制流程。</div>
  </div>

  <div class="sub-block inner">
    <div class="sb-head">
      <label class="switch"><input type="checkbox" v-model="form.model.poseControl" /><i></i></label>
      <div>
        <div class="sb-title">姿势控制（OpenPose ControlNet）</div>
        <div class="hint">打开后，软件会把「动作」参考图里的人体骨架提取出来，让生成的人物照着这个姿势站。关掉后「动作」只当文字描述用。</div>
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
        <div class="hint">越大越严格照骨架摆姿势；0.7~0.9 比较自然，1.0 以上容易僵硬。</div>
      </div>
    </div>
    <div class="inline-check indent" :class="{ disabled: !form.model.poseControl }">
      <label class="switch sm"><input type="checkbox" v-model="form.model.posePreprocess" /><i></i></label>
      <span>自动从参考图提取骨架（推荐打开；关掉则参考图必须本身就是骨架图）</span>
    </div>
    <div class="hint indent-note">此功能需要服务器装有 comfyui_controlnet_aux 插件与对应的 OpenPose 模型，缺少时会报错。若服务器不支持，建议直接用 MiniMax H3 Image 方案。</div>
  </div>

  <div class="sub-block inner">
    <div class="sb-head">
      <label class="switch"><input type="checkbox" v-model="form.model.refControl" /><i></i></label>
      <div>
        <div class="sb-title">外观参考控制（Canny ControlNet）</div>
        <div class="hint">打开后，软件会把一张外观参考图（按 裙子→上身→下身→发型→头饰→脸→腿部→鞋子 的优先顺序挑一张）的边缘轮廓作为弱提示，帮人物外形更贴参考图。默认关闭；开启后强度建议不超过 0.5，太大会把画面轮廓带歪。</div>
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
</div>
      </section>

      <!-- SD1.5 生成参数 -->
      <section class="card" :class="{ dim: form.engine.scheme === 'h3' }">
        <div class="card-head">
          <div class="card-title">⑤ SD1.5 生成参数（仅 SD1.5 方案使用）</div>
          <div class="card-sub">这些参数只在用 SD1.5 方案出图时生效；MiniMax H3 Image 的尺寸与步数在上面「③ MiniMax H3 Image 的模型与参数」里设置。不确定就不用改。</div>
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
            <label>随机种子</label>
            <input class="input" type="number" v-model.number="form.sampler.seed" min="-1" />
            <div class="hint">填 -1 表示每次随机（推荐）；想复现同一张图就填上一次结果里记录的种子。</div>
          </div>
        </div>
        <div class="hint">SD1.5 检查点建议 512×768（竖版）；尺寸开太大容易出现多头、多手等畸变。</div>
      </section>

      <!-- 提示词 -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">⑥ 附加提示词（可留空）</div>
          <div class="card-sub">软件会根据你在工程里选的预设，自动拼好一段画角色的提示词。这里的内容会追加在后面，用来统一加画质词、画风词或禁忌内容，不懂英文提示词可以先留空。</div>
        </div>
        <div class="field">
          <label>附加正向提示词（所有方案都生效）</label>
          <textarea class="textarea" v-model="form.prompt.extraPositive" rows="3" placeholder="例如：soft lighting, depth of field, film grain"></textarea>
          <div class="hint">用英文关键词、逗号分隔。想统一加点“胶片感、柔光”，就写在这里。</div>
        </div>
        <div class="field">
          <label>附加负向提示词（仅 SD1.5 方案生效）</label>
          <textarea class="textarea" v-model="form.prompt.extraNegative" rows="3" placeholder="例如：logo, extra arms, bad proportions"></textarea>
          <div class="hint">用于 SD1.5：写出你不想在画面里出现的东西。MiniMax H3 Image 没有负面提示词，这里的内容会被忽略；要避免的内容请写进正向提示词。</div>
        </div>
      </section>

      </template>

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
const tab = ref('basic');

const models = reactive({
  loaded: false,
  checkpoints: [],
  controlNets: [],
  samplers: [],
  schedulers: [],
  unets: [],
  clips: [],
  vaes: [],
  nodes: { openpose: false, canny: false, h3image: false }
});

const SCHEMES = [
  {
    value: 'auto',
    label: '自动（优先 MiniMax H3 Image）',
    desc: '优先用服务器上的 MiniMax H3 Image 出图；如果服务器没有 H3 模型，会自动改用 SD1.5 方案，不会卡住出不了图。新手选这个。'
  },
  {
    value: 'h3',
    label: 'MiniMax H3 Image',
    desc: '只用新一代生成方案：画质更自然、理解提示词更好、6 步出图；不使用 ControlNet，不需要负面提示词。服务器缺模型时会直接报错提示，不会偷偷换方案。'
  },
  {
    value: 'sd15',
    label: 'SD1.5 + ControlNet',
    desc: '只用经典方案：支持「动作」骨架控制和外观参考控制；速度较慢、画质不如 H3，适合必须严格照着某个姿势出图时使用。'
  }
];

const ASPECTS = [
  '1:1 (Square)',
  '2:3 (Portrait Photo)',
  '3:2 (Photo)',
  '3:4 (Portrait Standard)',
  '4:3 (Standard)',
  '9:16 (Portrait Widescreen)',
  '16:9 (Widescreen)',
  '21:9 (Ultrawide)'
];

function clone() {
  const src = JSON.parse(JSON.stringify(state.settings));
  if (!src.engine) src.engine = { scheme: 'auto', h3: {} };
  if (!src.engine.h3) src.engine.h3 = {};
  form.value = src;
}
clone();

const h3Ready = computed(() => {
  if (!models.loaded || !models.nodes.h3image) return false;
  const h = form.value.engine.h3;
  return models.unets.includes(h.unet) && models.clips.includes(h.clip) && models.vaes.includes(h.vae);
});
const sdReady = computed(() => models.loaded && models.checkpoints.includes(form.value.model.checkpoint));

function checklist(list, current) {
  const arr = Array.isArray(list) ? [...list] : [];
  if (current && !arr.includes(current)) arr.unshift(current);
  if (!arr.length) arr.push(current || '');
  return arr.filter((x) => x !== '');
}

async function fetchModels(cfg) {
  const r = await cc.comfy.models({ host: cfg.host, port: Number(cfg.port) });
  if (r.ok) {
    models.checkpoints = r.checkpoints || [];
    models.controlNets = r.controlNets || [];
    models.samplers = r.samplers || [];
    models.schedulers = r.schedulers || [];
    models.unets = r.unets || [];
    models.clips = r.clips || [];
    models.vaes = r.vaes || [];
    models.nodes = r.nodes || { openpose: false, canny: false, h3image: false };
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
  f.engine.h3.megapixels = Number(f.engine.h3.megapixels) || 2;
  f.engine.h3.steps = Number(f.engine.h3.steps) || 6;
  const ok = await saveSettings(f);
  clone();
  return ok;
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
.quick {
  background: rgba(0, 120, 212, 0.1);
  border: 1px solid rgba(0, 127, 212, 0.42);
  border-left: 3px solid var(--accent);
  border-radius: 3px;
  padding: 13px 16px 12px;
}
.q-title {
  font-size: 13px;
  font-weight: 600;
  color: #75beff;
  margin-bottom: 7px;
}
.q-steps {
  margin: 0 0 8px;
  padding-left: 20px;
}
.q-steps li {
  font-size: 12.5px;
  color: #cfcfcf;
  line-height: 1.85;
}
.q-steps b {
  color: #e7e7e7;
  font-weight: 600;
}
.q-note {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.65;
}
.card {
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 16px 18px 18px;
}
.card.dim {
  opacity: 0.62;
}
.card-head {
  margin-bottom: 14px;
}
.card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 4px;
}
.card-sub {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.65;
}
.grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 14px;
}
.grid3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}
.grid3:last-child {
  margin-bottom: 0;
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
.cap {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-soft);
}
.cap-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.cap-lbl {
  font-size: 12px;
  color: var(--text-2);
}
.cap-item {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 2px;
  font-size: 11.5px;
  border: 1px solid transparent;
}
.cap-item.ok {
  background: var(--ok-soft);
  border-color: rgba(63, 185, 80, 0.4);
  color: var(--ok-2);
}
.cap-item.bad {
  background: var(--err-soft);
  border-color: rgba(241, 76, 76, 0.4);
  color: var(--err-2);
}
.hint {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.65;
  margin-top: 6px;
}
.card > .hint:first-of-type {
  margin-top: 10px;
}
.warn-text {
  color: #e2c08d;
}
.readonly-box {
  display: flex;
  align-items: center;
  height: 28px;
  padding: 0 8px;
  border-radius: 2px;
  border: 1px dashed #4a4a4a;
  background: #1f1f1f;
  color: var(--text-3);
  font-size: 12px;
}
.scheme-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.scheme {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 11px;
  border: 1px solid var(--border-soft);
  border-radius: 2px;
  background: transparent;
  text-align: left;
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.1s, background 0.1s;
}
.scheme:hover {
  border-color: #4a4a4a;
  background: var(--bg-hover);
}
.scheme.sel {
  border-color: var(--focus);
  background: var(--accent-soft);
  box-shadow: 0 0 0 1px var(--focus) inset;
}
.scheme.sel .opt-radio {
  border-color: var(--accent);
}
.scheme.sel .opt-radio i {
  background: var(--accent);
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
  margin-top: 2px;
}
.opt-radio i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: transparent;
}
.scheme-body {
  min-width: 0;
}
.scheme-name {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 2px;
}
.scheme-desc {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.65;
}
.scheme-warn {
  margin-bottom: 12px;
  padding: 8px 11px;
  border-radius: 2px;
  background: rgba(204, 167, 0, 0.08);
  border: 1px solid rgba(204, 167, 0, 0.32);
  color: #e2c08d;
  font-size: 12px;
  line-height: 1.6;
}
.sub-block {
  border-top: 1px solid var(--border-soft);
  padding-top: 14px;
  margin-top: 4px;
  margin-bottom: 14px;
}
.sub-block.inner {
  border-top: 1px dashed var(--border-soft);
  padding-top: 12px;
  margin-top: 2px;
}
.sub-block:last-child {
  margin-bottom: 0;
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
.sb-desc {
  margin: 0 0 12px;
  line-height: 1.7;
}
.sb-desc b {
  color: #d0d0d0;
}
.indent {
  margin-left: 44px;
  margin-bottom: 0;
}
.indent-note {
  margin-left: 44px;
  margin-top: 8px;
}
.disabled {
  opacity: 0.42;
  pointer-events: none;
}
.inline-check {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 12px;
  color: var(--text-2);
  margin-top: 8px;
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

.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.tab {
  text-align: left;
  padding: 11px 14px 11px;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  background: #252526;
  color: var(--text);
  cursor: pointer;
  transition: border-color 0.12s, background 0.12s;
}
.tab:hover {
  border-color: #4a4a4a;
  background: var(--bg-hover);
}
.tab.active {
  border-color: var(--focus);
  background: var(--accent-soft);
  box-shadow: 0 0 0 1px var(--focus) inset;
}
.tab-name {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 3px;
}
.tab.active .tab-name {
  color: #fff;
}
.tab-ico {
  font-size: 12px;
  color: var(--text-3);
  width: 14px;
  text-align: center;
}
.tab.active .tab-ico {
  color: #75beff;
}
.tab-desc {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.6;
}
.adv-note {
  background: rgba(204, 167, 0, 0.08);
  border: 1px solid rgba(204, 167, 0, 0.32);
  border-left: 3px solid #cca700;
  border-radius: 3px;
  padding: 10px 14px;
  font-size: 12px;
  color: #e2c08d;
  line-height: 1.7;
}
.adv-note b {
  color: #f0d6a6;
}
.adv-tip {
  border: 1px dashed var(--border-soft);
  border-radius: 3px;
  padding: 11px 15px;
  background: rgba(255, 255, 255, 0.015);
}
.adv-tip-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  margin-bottom: 3px;
}
.adv-tip-body {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.7;
}
.sub-block.plain {
  border-top: none;
  padding-top: 0;
  margin-top: 0;
}
.card-title .tag {
  margin-left: 6px;
  vertical-align: 1px;
}
</style>
