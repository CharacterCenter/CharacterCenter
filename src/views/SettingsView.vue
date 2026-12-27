<template>
  <div class="settings" v-if="form">
    <div class="s-head">
      <button class="btn ghost" @click="back()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="s-title">设置</div>
      <span class="spacer"></span>
      <button class="btn primary" @click="save">保存设置</button>
    </div>

    <div class="s-layout">
      <!-- 左侧导航 -->
      <aside class="s-nav">
        <div class="nav-sec">
          <div class="nav-lbl">开始</div>
          <button class="nav-item" :class="{ active: sec === 'start' }" @click="sec = 'start'">
            <span class="ni-main">
              新手三步上手
              <span class="ni-sub">第一次用先看这里</span>
            </span>
          </button>
        </div>

        <div class="nav-sec">
          <div class="nav-lbl">新手设置 <span class="nav-tag">只用填这两项</span></div>
          <button class="nav-item" :class="{ active: sec === 'comfy' }" @click="sec = 'comfy'">
            <span class="ni-main">
              ① 连接 ComfyUI
              <span class="ni-sub">地址与端口</span>
            </span>
            <span class="ni-pill" :class="connPill.cls">{{ connPill.text }}</span>
          </button>
          <button class="nav-item" :class="{ active: sec === 'scheme' }" @click="sec = 'scheme'">
            <span class="ni-main">
              ② 生成方案
              <span class="ni-sub">保持自动即可</span>
            </span>
            <span class="ni-pill">{{ schemePill }}</span>
          </button>
        </div>

        <div class="nav-sec">
          <div class="nav-lbl">高级设置 <span class="nav-tag warn">新手不用管</span></div>
          <button class="nav-item" :class="{ active: sec === 'h3' }" @click="sec = 'h3'">
            <span class="ni-main">
              ③ MiniMax H3 Image
              <span class="ni-sub">模型文件与画质参数</span>
            </span>
          </button>
          <button class="nav-item" :class="{ active: sec === 'sd15' }" @click="sec = 'sd15'">
            <span class="ni-main">
              ④ SD1.5 + ControlNet
              <span class="ni-sub">备选方案与动作控制</span>
            </span>
          </button>
          <button class="nav-item" :class="{ active: sec === 'sampler' }" @click="sec = 'sampler'">
            <span class="ni-main">
              ⑤ SD1.5 生成参数
              <span class="ni-sub">尺寸、步数、种子</span>
            </span>
          </button>
          <button class="nav-item" :class="{ active: sec === 'prompt' }" @click="sec = 'prompt'">
            <span class="ni-main">
              ⑥ 附加提示词
              <span class="ni-sub">可留空</span>
            </span>
          </button>
          <button class="nav-item" :class="{ active: sec === 'presetRepo' }" @click="sec = 'presetRepo'">
            <span class="ni-main">
              ⑦ 预设仓库
              <span class="ni-sub">拉取 / 更新预设</span>
            </span>
            <span class="ni-pill" :class="repoPill.cls">{{ repoPill.text }}</span>
          </button>
        </div>

        <div class="nav-status">
          <div class="ns-line">
            当前生成方案：<b>{{ schemeName }}</b>
          </div>
          <div class="ns-line" v-if="testResult && testResult.ok">
            <span class="st ok">● 已连接 ComfyUI {{ testResult.version }}</span>
          </div>
          <div class="ns-line" v-else-if="testResult">
            <span class="st bad">● 连接失败</span>
          </div>
          <div class="ns-line" v-else>
            <span class="st">● 尚未测试连接</span>
          </div>
          <div class="ns-tip">改完记得点右上角「保存设置」</div>
        </div>
      </aside>

      <!-- 右侧内容 -->
      <main class="s-content" ref="contentEl">
        <!-- 新手三步上手 -->
        <template v-if="sec === 'start'">
          <section class="panel guide-panel">
            <h2 class="p-title">新手三步上手（照着做就行）</h2>
            <ol class="guide-steps">
              <li>
                <div class="step-n">1</div>
                <div class="step-body">
                  <b>连接引擎：</b>打开左边的「① 连接 ComfyUI」，填好 ComfyUI 的地址和端口，点「测试连接并读取模型列表」。看到绿色的「已连接」就说明通了。
                </div>
              </li>
              <li>
                <div class="step-n">2</div>
                <div class="step-body">
                  <b>选生成方案：</b>打开左边的「② 生成方案」，保持默认的「自动（优先 MiniMax H3 Image）」。软件会自动挑服务器上能用的最佳方案，不需要懂模型。
                </div>
              </li>
              <li>
                <div class="step-n">3</div>
                <div class="step-body">
                  <b>保存并生成：</b>点右上角「保存设置」。回到角色工程页，先在右侧把「年龄」选好，再点「生成角色图」。
                </div>
              </li>
            </ol>
            <div class="p-note">提示：左侧带「新手设置」标记的两项就够用了；「高级设置」里的模型文件、采样步数等都已经调好，不懂完全不用点开。改完设置一定要点「保存设置」才会生效。</div>
          </section>

          <div class="quick-jump">
            <button class="qj" @click="sec = 'comfy'">
              <div class="qj-t">① 连接 ComfyUI</div>
              <div class="qj-d">填写地址和端口，测试连接 →</div>
            </button>
            <button class="qj" @click="sec = 'scheme'">
              <div class="qj-t">② 生成方案</div>
              <div class="qj-d">选「自动」就行，软件自己挑最佳方案 →</div>
            </button>
            <button class="qj" @click="sec = 'h3'">
              <div class="qj-t">高级设置（可不看）</div>
              <div class="qj-d">模型文件、ControlNet、采样参数都在这里 →</div>
            </button>
          </div>
        </template>

        <!-- ① ComfyUI 引擎 -->
        <template v-else-if="sec === 'comfy'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">① ComfyUI 引擎（算力来源）</h2>
              <span class="p-state" :class="connPill.cls">{{ connPill.text }}</span>
            </div>
            <p class="p">
              角色图是交给 ComfyUI 来画的。这里告诉软件 ComfyUI 装在哪台电脑上；ComfyUI 和本软件在同一台电脑就填 127.0.0.1。
            </p>
          </section>

          <section class="panel">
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
                  已连接 ComfyUI {{ testResult.version }}
                  <template v-if="testResult.deviceText"> · {{ testResult.deviceText }}</template>
                  <template v-if="testResult.latency"> · 延迟 {{ testResult.latency }}ms</template>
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
        </template>

        <!-- ② 生成方案 -->
        <template v-else-if="sec === 'scheme'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">② 生成方案（用哪套模型出图）</h2>
              <span class="p-state">{{ schemeName }}</span>
            </div>
            <p class="p">新手保持「自动」即可。想了解三者的区别，看每个选项下面的说明。</p>
          </section>

          <section class="panel">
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
            <div class="p-note">
              选定方案后一般不用再动别的参数；想微调模型文件、分辨率、采样步数，再到左侧「高级设置」里改。
            </div>
          </section>
        </template>

        <!-- ③ H3 模型与参数 -->
        <template v-else-if="sec === 'h3'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">③ MiniMax H3 Image 的模型与参数</h2>
              <span class="p-state" :class="h3Use === 'on' ? 'ok' : ''">{{ h3UseText }}</span>
            </div>
            <p class="p">
              服务器上的新一代图像模型：人物更自然、对提示词理解更好，只要 6 步就能出图。它不使用 ControlNet，所以「动作」参考图在 H3 下只会当文字描述用，不做骨架控制。
              <b>下面 3 个模型通常不用改</b>：默认填的就是推荐文件，改之前请先在「① 连接 ComfyUI」里点「测试连接并读取模型列表」，从下拉框里选服务器上真实存在的文件名。
            </p>
          </section>

          <section class="panel">
            <div class="grid3">
              <div class="field">
                <label>画图主模型（UNet）</label>
                <select class="input" v-model="form.engine.h3.unet" :title="form.engine.h3.unet">
                  <option v-for="o in checklist(models.unets, form.engine.h3.unet)" :key="o" :value="o">{{ o }}</option>
                </select>
              </div>
              <div class="field">
                <label>文本编码器（CLIP，读懂提示词）</label>
                <select class="input" v-model="form.engine.h3.clip" :title="form.engine.h3.clip">
                  <option v-for="o in checklist(models.clips, form.engine.h3.clip)" :key="o" :value="o">{{ o }}</option>
                </select>
              </div>
              <div class="field">
                <label>图像解码器（VAE）</label>
                <select class="input" v-model="form.engine.h3.vae" :title="form.engine.h3.vae">
                  <option v-for="o in checklist(models.vaes, form.engine.h3.vae)" :key="o" :value="o">{{ o }}</option>
                </select>
              </div>
            </div>
            <div class="grid3 last">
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
                <div class="hint">工程页顶部「输出尺寸」预设会覆盖这里：2K = 2 百万像素（≈1248×1664），1K = 1 百万像素（≈896×1184）。此数值仅作兜底。</div>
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
          </section>
        </template>

        <!-- ④ SD1.5 方案 -->
        <template v-else-if="sec === 'sd15'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">④ SD1.5 + ControlNet（备选方案）</h2>
              <span class="p-state" :class="sdUse === 'on' ? 'ok' : ''">{{ sdUseText }}</span>
            </div>
            <p class="p">
              只有把生成方案选成「SD1.5 + ControlNet」，或者「自动」时服务器没有 H3 模型，才会用到这里的设置。
              它的长处是可以用「动作」骨架和外观轮廓做控制，但画质和速度都不如 H3；新手不需要改这里。
            </p>
          </section>

          <section class="panel">
            <div class="field">
              <label>检查点模型（Checkpoint，SD1.5 的主模型）</label>
              <select class="input" v-model="form.model.checkpoint">
                <option v-for="o in checklist(models.checkpoints, form.model.checkpoint)" :key="o" :value="o">{{ o }}</option>
              </select>
              <div class="hint">真人角色推荐写实类 SD1.5 检查点（如 majicmixRealistic_v7）；CG 角色可换用二次元风格检查点。必须是 SD1.5 系模型，SDXL 模型不兼容这里的控制流程。</div>
            </div>
          </section>

          <section class="panel">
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
          </section>

          <section class="panel">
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
          </section>
        </template>

        <!-- ⑤ SD1.5 生成参数 -->
        <template v-else-if="sec === 'sampler'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">⑤ SD1.5 生成参数（仅 SD1.5 方案使用）</h2>
            </div>
            <p class="p">
              这些参数只在用 SD1.5 方案出图时生效；MiniMax H3 Image 的尺寸与步数在「③ MiniMax H3 Image」里设置。不确定就不用改。
            </p>
          </section>

          <section class="panel">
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
            <div class="p-note">SD1.5 检查点建议 512×768（竖版）；尺寸开太大容易出现多头、多手等畸变。</div>
          </section>
        </template>

        <!-- ⑥ 附加提示词 -->
        <template v-else-if="sec === 'prompt'">
          <section class="panel">
            <h2 class="p-title">⑥ 附加提示词（可留空）</h2>
            <p class="p">
              软件会根据你在工程里选的预设，自动拼好一段画角色的提示词。这里的内容会追加在后面，用来统一加画质词、画风词或禁忌内容，不懂英文提示词可以先留空。
            </p>
          </section>

          <section class="panel">
            <div class="field">
              <label>附加正向提示词（所有方案都生效）</label>
              <textarea class="textarea" v-model="form.prompt.extraPositive" rows="3" placeholder="例如：soft lighting, depth of field, film grain"></textarea>
              <div class="hint">用英文关键词、逗号分隔。想统一加点“胶片感、柔光”，就写在这里。</div>
            </div>
            <div class="field last">
              <label>附加负向提示词（仅 SD1.5 方案生效）</label>
              <textarea class="textarea" v-model="form.prompt.extraNegative" rows="3" placeholder="例如：logo, extra arms, bad proportions"></textarea>
              <div class="hint">用于 SD1.5：写出你不想在画面里出现的东西。MiniMax H3 Image 没有负面提示词，这里的内容会被忽略；要避免的内容请写进正向提示词。</div>
            </div>
          </section>
        </template>

        <!-- ⑦ 预设仓库 -->
        <template v-else-if="sec === 'presetRepo'">
          <section class="panel">
            <div class="p-head">
              <h2 class="p-title">⑦ 预设仓库（预设统一从线上拉取）</h2>
              <span class="p-state" :class="repoPill.cls">{{ repoPill.text }}</span>
            </div>
            <p class="p">
              头饰、发型、脸、服装、动作等预设参考图统一存放在远程预设仓库，<b>软件默认不携带任何预设</b>。首次安装后需要先在下方点击「拉取预设」，软件会下载仓库里的
              <span class="mono">manifest.json</span> 与预设图片并同步到本地，之后各分类才会有预设可选；仓库更新后再拉取即可同步最新版本，无需重装软件。
            </p>
          </section>

          <section class="panel">
            <div class="field">
              <label>预设仓库 URL</label>
              <input
                class="input"
                v-model.trim="form.presets.repoUrl"
                placeholder="https://github.com/CharacterCenter/CharacterCenter-Preset"
                spellcheck="false"
              />
              <div class="hint">
                支持 GitHub / Gitee / GitLab 的仓库主页地址，例如
                <span class="mono">https://github.com/CharacterCenter/CharacterCenter-Preset</span>。仓库根目录需包含
                <span class="mono">manifest.json</span> 以及 <span class="mono">person/</span>、<span class="mono">cg/</span>
                预设文件夹（结构与本地 predefined 目录一致；也兼容放在 predefined/ 子目录下的仓库）。
              </div>
            </div>
            <div class="test-row">
              <button class="btn primary" :disabled="pulling" @click="pullRepo">
                <i v-if="pulling" class="spin"></i>
                {{ pulling ? '正在拉取…' : '拉取预设' }}
              </button>
              <button class="btn" :disabled="pulling" @click="cc.presets.openFolder()">打开本地预设文件夹</button>
              <div v-if="pullResult" class="test-result" :class="{ ok: pullResult.ok, bad: !pullResult.ok }">
                <span class="dot" :class="pullResult.ok ? 'ok' : 'bad'"></span>
                {{ pullResult.text }}
              </div>
            </div>

            <div class="repo-status">
              <template v-if="repoSource">
                <div class="rs-row">
                  <span class="rs-k">最近拉取</span>
                  <span class="rs-v mono">{{ repoSource.pulledAt }}</span>
                </div>
                <div class="rs-row">
                  <span class="rs-k">仓库版本</span>
                  <span class="rs-v mono">
                    {{ repoSource.revision || '未标注' }}<template v-if="repoSource.branch"> · {{ repoSource.branch }} 分支</template>
                  </span>
                </div>
                <div class="rs-row">
                  <span class="rs-k">已同步预设</span>
                  <span class="rs-v">
                    {{ repoCountText }}<template v-if="repoSource.url"> · <span class="mono">{{ repoSource.url }}</span></template>
                  </span>
                </div>
              </template>
              <div v-else class="rs-empty">
                尚未拉取过预设。软件默认不附带预设，首次使用请点击上方「拉取预设」，本地才会有可用的预设参考图。
              </div>
              <div class="hint">
                拉取只更新仓库里的预设：仓库中已删除的旧预设会被清理，你自己导入的本地预设不会受影响；地址填错或网络不通时本地预设保持原样。
              </div>
            </div>
          </section>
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

        <div class="s-foot">
          <div class="muted">
            数据目录：<span class="mono">{{ state.info.dataRoot }}</span>
          </div>
          <div class="row">
            <button class="btn" @click="reset">放弃修改</button>
            <button class="btn primary" @click="save">保存设置</button>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted, computed, watch, nextTick } from 'vue';
import { state, back, saveSettings, notify, pullPresetRepo } from '../store';

const cc = window.cc;
const form = ref(null);
const testing = ref(false);
const testResult = ref(null);

const SECTIONS = [
  { key: 'start', label: '新手三步上手' },
  { key: 'comfy', label: '① 连接 ComfyUI' },
  { key: 'scheme', label: '② 生成方案' },
  { key: 'h3', label: '③ MiniMax H3 Image' },
  { key: 'sd15', label: '④ SD1.5 + ControlNet' },
  { key: 'sampler', label: '⑤ SD1.5 生成参数' },
  { key: 'prompt', label: '⑥ 附加提示词' },
  { key: 'presetRepo', label: '⑦ 预设仓库' }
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
  if (!src.presets) src.presets = {};
  if (src.presets.repoUrl === undefined) src.presets.repoUrl = 'https://github.com/CharacterCenter/CharacterCenter-Preset';
  form.value = src;
}
clone();

const h3Ready = computed(() => {
  if (!models.loaded || !models.nodes.h3image) return false;
  const h = form.value.engine.h3;
  return models.unets.includes(h.unet) && models.clips.includes(h.clip) && models.vaes.includes(h.vae);
});
const sdReady = computed(() => models.loaded && models.checkpoints.includes(form.value.model.checkpoint));

const connPill = computed(() => {
  if (testResult.value && testResult.value.ok) return { text: '已连接', cls: 'ok' };
  if (testResult.value) return { text: '失败', cls: 'bad' };
  return { text: '未检测', cls: '' };
});
const schemeName = computed(() => {
  const v = form.value.engine.scheme;
  if (v === 'h3') return 'MiniMax H3 Image';
  if (v === 'sd15') return 'SD1.5 + ControlNet';
  return '自动（优先 H3）';
});
const schemePill = computed(() => {
  const v = form.value.engine.scheme;
  if (v === 'h3') return 'H3';
  if (v === 'sd15') return 'SD1.5';
  return '自动';
});
const h3Use = computed(() => (form.value.engine.scheme === 'sd15' ? 'off' : 'on'));
const h3UseText = computed(() => (form.value.engine.scheme === 'sd15' ? '当前未启用' : '当前启用中'));
const sdUse = computed(() => (form.value.engine.scheme === 'h3' ? 'off' : 'on'));
const sdUseText = computed(() =>
  form.value.engine.scheme === 'h3' ? '当前未启用' : form.value.engine.scheme === 'sd15' ? '当前启用中' : '仅在自动回退时使用'
);

function checklist(list, current) {
  const arr = Array.isArray(list) ? [...list] : [];
  if (current && !arr.includes(current)) arr.unshift(current);
  if (!arr.length) arr.push(current || '');
  return arr.filter((x) => x !== '');
}

/* ---- ⑦ 预设仓库 ---- */
const pulling = ref(false);
const pullResult = ref(null);
const repoStatus = ref(null);
const repoSource = computed(() => (repoStatus.value && repoStatus.value.source) || null);
const repoPill = computed(() => {
  if (pulling.value) return { text: '拉取中', cls: '' };
  if (repoSource.value && repoSource.value.pulledAt) return { text: '已拉取', cls: 'ok' };
  return { text: '未拉取', cls: '' };
});
const repoCountText = computed(() => {
  const s = repoSource.value;
  if (!s) return '';
  const c = s.counts || {};
  const p = Number(c.person) || 0;
  const g = Number(c.cg) || 0;
  return `共 ${p + g} 项（person ${p} · cg ${g}）`;
});

async function loadRepoStatus() {
  try {
    repoStatus.value = await cc.presets.repoStatus();
  } catch (e) {
    repoStatus.value = null;
  }
}

async function pullRepo() {
  if (pulling.value) return;
  const url = String((form.value.presets && form.value.presets.repoUrl) || '').trim();
  if (!url) {
    notify('请先填写预设仓库地址', 'error');
    return;
  }
  pulling.value = true;
  pullResult.value = null;
  try {
    const r = await pullPresetRepo(url);
    if (r && r.ok) {
      form.value.presets.repoUrl = r.url || url;
      pullResult.value = {
        ok: true,
        text: `拉取完成：新增 ${r.added} 项、更新 ${r.updated} 项、清理 ${r.removed} 项，当前共 ${r.total} 项预设`
      };
      notify(`预设已更新（共 ${r.total} 项）`, 'success');
      await loadRepoStatus();
    } else {
      const msg = (r && r.message) || '拉取失败';
      pullResult.value = { ok: false, text: msg };
      notify('拉取失败：' + msg, 'error');
    }
  } catch (e) {
    const msg = (e && e.message) || String(e);
    pullResult.value = { ok: false, text: msg };
    notify('拉取失败：' + msg, 'error');
  } finally {
    pulling.value = false;
  }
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
  testConnection().catch(() => {});
  loadRepoStatus().catch(() => {});
});
</script>

<style scoped>
.settings {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 14px 22px 0;
  overflow: hidden;
}
.s-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-soft);
  flex: none;
  padding-top: 2px;
}
.s-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.s-layout {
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
.s-nav {
  flex: none;
  width: 218px;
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
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--text-3);
  text-transform: uppercase;
  padding: 0 8px 4px;
}
.nav-tag {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  padding: 1px 4px;
  border-radius: 2px;
  background: rgba(0, 120, 212, 0.16);
  color: #75beff;
}
.nav-tag.warn {
  background: rgba(204, 167, 0, 0.12);
  color: #e2c08d;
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
  white-space: nowrap;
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
  gap: 5px;
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.55;
}
.ns-line b {
  color: #d8d8d8;
  font-weight: 600;
}
.st {
  color: var(--text-3);
}
.st.ok {
  color: var(--ok-2);
}
.st.bad {
  color: var(--err-2);
}
.ns-tip {
  color: var(--text-3);
  opacity: 0.85;
}

/* 右侧内容 */
.s-content {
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
.p-note {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-soft);
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.75;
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
.guide-panel {
  background: rgba(0, 120, 212, 0.08);
  border: 1px solid rgba(0, 127, 212, 0.42);
  border-left: 3px solid var(--accent);
}
.guide-panel .p-title {
  color: #75beff;
}
.guide-steps {
  list-style: none;
  margin: 0 0 4px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.guide-steps li {
  display: flex;
  gap: 11px;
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
.guide-panel .p-note {
  border-top-color: rgba(0, 127, 212, 0.3);
}
.quick-jump {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.qj {
  text-align: left;
  padding: 11px 12px;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  background: #252526;
  cursor: pointer;
  transition: border-color 0.1s, background 0.1s;
}
.qj:hover {
  border-color: var(--focus);
  background: #2a2a2e;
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

.grid2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.grid3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}
.grid3.last,
.grid3:last-child {
  margin-bottom: 0;
}
.field.last {
  margin-top: 14px;
}
.test-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 16px;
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
  margin-top: 14px;
  padding-top: 12px;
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
  line-height: 1.7;
  margin-top: 6px;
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
.repo-status {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-soft);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rs-row {
  display: flex;
  gap: 12px;
  font-size: 12px;
  line-height: 1.7;
}
.rs-k {
  flex: none;
  width: 74px;
  color: var(--text-3);
}
.rs-v {
  color: #d0d0d0;
  word-break: break-all;
}
.rs-empty {
  padding: 9px 11px;
  border: 1px dashed #3f3f3f;
  border-radius: 2px;
  background: #202021;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.75;
}
.scheme-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.scheme {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 12px;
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
  margin-bottom: 3px;
}
.scheme-desc {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.7;
}
.scheme-warn {
  margin-bottom: 12px;
  padding: 9px 12px;
  border-radius: 2px;
  background: rgba(204, 167, 0, 0.08);
  border: 1px solid rgba(204, 167, 0, 0.32);
  color: #e2c08d;
  font-size: 12px;
  line-height: 1.65;
}
.sb-head {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-bottom: 13px;
}
.sb-title {
  font-size: 13px;
  font-weight: 600;
  color: #e0e0e0;
  margin-bottom: 2px;
}
.indent {
  margin-left: 44px;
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
.pager {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 2px;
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
.s-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 6px 2px 10px;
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
/* ============================ 版式放大：全宽左右布局 ============================ */
.settings {
  padding: 18px 30px 0;
}
.s-head {
  padding-bottom: 16px;
  gap: 12px;
}
.s-title {
  font-size: 18px;
}
.s-head .btn {
  height: 34px;
  padding: 0 16px;
  font-size: 13.5px;
}
.s-layout {
  max-width: none;
  margin: 0;
  gap: 34px;
  padding-top: 22px;
}
.s-nav {
  width: 272px;
  gap: 15px;
  padding-right: 24px;
  padding-bottom: 12px;
}
.nav-sec {
  gap: 4px;
}
.nav-lbl {
  font-size: 12px;
  padding: 0 12px 6px;
}
.nav-tag {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 3px;
}
.nav-item {
  padding: 10px 12px;
  gap: 10px;
  font-size: 14px;
  border-radius: 0 4px 4px 0;
}
.ni-sub {
  font-size: 12px;
  margin-top: 1px;
}
.ni-pill {
  font-size: 11.5px;
  height: 22px;
  line-height: 20px;
  padding: 0 7px;
  border-radius: 3px;
}
.nav-status {
  padding: 12px 12px 2px;
  gap: 5px;
  font-size: 12.5px;
}
.s-content {
  padding: 0 14px 44px 0;
  gap: 18px;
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
.p {
  font-size: 14px;
  line-height: 1.95;
}
.p-note {
  margin-top: 16px;
  padding-top: 12px;
  font-size: 13px;
  line-height: 1.8;
}
.p-state {
  font-size: 12.5px;
  padding: 3px 9px;
  border-radius: 3px;
}
.guide-steps {
  gap: 15px;
  margin-bottom: 6px;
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
.quick-jump {
  gap: 16px;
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
.grid2 {
  gap: 22px;
}
.grid3 {
  gap: 22px;
  margin-bottom: 22px;
}
.field {
  gap: 8px;
}
.field > label {
  font-size: 13.5px;
}
.field .hint,
.hint {
  font-size: 13px;
  margin-top: 8px;
}
.input {
  height: 38px;
  font-size: 14px;
  padding: 7px 12px;
  border-radius: 4px;
}
select.input {
  padding-right: 32px;
}
.textarea {
  font-size: 14px;
  padding: 10px 12px;
  line-height: 1.65;
  border-radius: 4px;
}
.test-row {
  margin-top: 20px;
  gap: 14px;
}
.test-result {
  font-size: 14px;
}
.cap {
  margin-top: 18px;
  padding-top: 14px;
}
.cap-row {
  margin-bottom: 8px;
}
.cap-lbl {
  font-size: 13px;
}
.cap-item {
  height: 26px;
  padding: 0 9px;
  font-size: 12.5px;
  border-radius: 3px;
}
.readonly-box {
  height: 38px;
  padding: 0 12px;
  font-size: 13.5px;
  border-radius: 3px;
}
.repo-status {
  margin-top: 18px;
  padding-top: 16px;
  gap: 8px;
}
.rs-row {
  font-size: 13.5px;
}
.rs-k {
  width: 96px;
}
.rs-empty {
  padding: 12px 16px;
  font-size: 13.5px;
  border-radius: 3px;
}
.scheme-list {
  gap: 10px;
  margin-bottom: 16px;
}
.scheme {
  padding: 14px 16px;
  gap: 12px;
  border-radius: 4px;
}
.scheme-name {
  font-size: 15px;
  margin-bottom: 4px;
}
.scheme-desc {
  font-size: 13px;
  line-height: 1.75;
}
.scheme-warn {
  margin-bottom: 14px;
  padding: 12px 16px;
  font-size: 13px;
  border-radius: 3px;
}
.sb-head {
  gap: 12px;
  margin-bottom: 16px;
}
.sb-title {
  font-size: 15px;
}
.inline-check {
  font-size: 13.5px;
  margin-top: 12px;
  gap: 10px;
}
.switch {
  width: 40px;
  height: 22px;
}
.switch i::after {
  width: 16px;
  height: 16px;
}
.switch input:checked + i::after {
  transform: translateX(18px);
}
.switch.sm {
  width: 34px;
  height: 19px;
}
.switch.sm i::after {
  width: 13px;
  height: 13px;
}
.switch.sm input:checked + i::after {
  transform: translateX(15px);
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
.s-foot {
  padding: 10px 2px 14px;
  font-size: 13px;
}

@media (max-width: 900px) {
  .s-layout {
    flex-direction: column;
    gap: 12px;
  }
  .s-nav {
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
  .grid3 {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
