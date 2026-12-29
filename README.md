<p align="center">
  <img src="https://charactercenter.github.io/icon.png" alt="CharacterCenter 角色中心" width="96" />
</p>

# Character Center 角色中心

> **专业影视人设外观 AIGC 生成软件**
> 为 CG 影视角色卡工作流三视图而设计
>
> **本软件为开源免费软件，请勿相信任何收费行为。**

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[项目官网](https://charactercenter.github.io) ·
[立即下载](https://github.com/CharacterCenter/CharacterCenter/releases) ·
[在线预设库](https://github.com/CharacterCenter/CharacterCenter-Preset) ·
[B站视频教程](https://space.bilibili.com/4028423) ·
QQ群 1130531420

<p align="center">
  <img src="https://charactercenter.github.io/hero-turnaround-real.jpg" alt="写实风格人设外观三视图生成结果" width="49%" />
  <img src="https://charactercenter.github.io/hero-turnaround-cg.jpg" alt="CG 影视角色卡三视图生成结果" width="49%" />
</p>

## 软件介绍

**CharacterCenter 是 AI 影视工作流的角色卡与人设图工具。**

CharacterCenter（角色中心）是一款面向创作者与游戏美术的 Windows 桌面端角色外观创作软件。通过参考图与参数化搭配，帮助你在同一角色、不同造型之间保持稳定的外观一致性，并生成角色设定图、角色卡与工作流三视图。

不用从零画设定，也不必反复描述同一套穿搭：把发型、脸部、服装、配饰、动作逐项组合，或者直接从一张现成的图片里提取穿搭变成素材，就能快速搭出想要的人物形象。

## 无限创作的可能性

短剧 · 影视 · 模特 · 游戏 · CG · 同人 · 插画 · 主图

## 核心功能

### 强大的自定义功能和生态

通过上传自己的图片素材或选择线上预设库中的服装预设，可快速搭建出各种不同的人物穿搭造型。

[预设库 Git 仓库 →](https://github.com/CharacterCenter/CharacterCenter-Preset)

<p align="center">
  <img src="https://charactercenter.github.io/feature-preset-lib.jpg" alt="预设管理界面：真人与 CG 的服装预设库" width="70%" />
  <img src="https://charactercenter.github.io/feature-preset-param.png" alt="角色参数配置中的上身服装参考图选择面板" width="26%" />
</p>

### 自由动作，不被限制

自带动作库功能，可以自己调整出想要的动作姿势，并保存成素材，自由使用。左侧 3D 素描人偶实时摆姿，右侧逐关节旋转调节镜头与肢体角度，选好的动作可直接用于生成。

<p align="center">
  <img src="https://charactercenter.github.io/feature-pose-editor.png" alt="动作编辑界面：左侧 3D 人体模型实时摆姿，右侧为镜头控制与关节旋转面板" width="70%" />
  <img src="https://charactercenter.github.io/feature-pose-library.png" alt="动作库面板" width="26%" />
</p>

### 轻松制作 AICG，Galgame 插画

内置的动作库和预设可满足大部分 galgame 动作需求，轻松制作游戏素材与角色卡。

<p align="center">
  <img src="https://charactercenter.github.io/hero-turnaround-cg.jpg" alt="CG 角色卡三视图：正面、侧面、背面" width="70%" />
</p>

### 美术工底不行不要急

可以逆向你选中的图片，提取出图中的穿搭与外观参数变为素材，使用到你的角色工程上。点击「使用图片生成角色参数」，选一张参考图，软件会自动识别角色属性并把发型、脸部、上衣、裙子、腿部穿搭、鞋子等拆成一张张可用素材。

<p align="center">
  <img src="https://charactercenter.github.io/feature-ai-decompose.png" alt="使用图片生成角色参数：从穿搭照中识别属性并拆分为可用素材" width="76%" />
</p>

### 还有这些贴心设计

- **实时提示词预览**：随时查看当前参数构建的完整正向 / 负向提示词，以及每张参考图的引用顺序与用途，所见即所得。
- **2K / 1K 输出尺寸**：在工程页顶部栏一键切换，生成工作流自动适配。
- **历史记录与回溯**：每次生成的成图、尺寸、耗时与所用参数都会保留，随时回看或继续创作。
- **保存状态提醒**：标题栏实时显示「已保存 / 未保存」，改完参数按 `Ctrl+S` 或点击「未保存」标签即可保存；切换工程或返回起始页前有未保存修改会主动提醒。
- **本地数据与隐私**：所有工程、上传素材与生成历史都保存在本机 `CharacterCenterData` 目录中，每个角色独立成文件夹，方便备份与迁移，不会上传到云端。

## 下载与运行

CharacterCenter 是开源免费的 Windows 桌面软件，安装包与源码通过 GitHub 发布。

| 项目 | 要求 |
| --- | --- |
| 操作系统 | Windows 10 / 11（x64） |
| 运行环境 | 本地生成引擎（推荐 ComfyUI）及对应模型文件 |
| 磁盘空间 | 软件本身占用较小；模型文件视所选方案而定 |
| 网络 | 首次拉取预设需要访问 GitHub，日常使用可完全离线 |

[前往 GitHub Releases 下载](https://github.com/CharacterCenter/CharacterCenter/releases)

下载后无需命令行、无需安装 Node.js，直接双击即可使用：

| 入口 | 说明 |
| --- | --- |
| `CharacterCenter.exe` | **推荐**：单文件便携版，自带应用图标，无黑窗、无需安装；首次启动会解压到临时目录，约需 30–60 秒。与同级的 `CharacterCenterData` 文件夹共用工程数据，把两者一起拷贝即可带着数据换电脑使用。 |
| `CharacterCenter.bat` | 源码模式双击启动，适合自行修改代码后直接运行。 |

> **关于收费**：本软件为开源免费软件，请勿相信任何收费行为。任何以本软件名义要求付费下载、付费激活或付费解封的行为均与项目无关。

## 快速上手

1. **配置生成引擎**：打开「编辑 → 设置 → 连接 ComfyUI」，填写本地服务地址（默认 `http://127.0.0.1:8188`）并测试连接；按帮助页清单准备好对应模型文件。
2. **拉取官方预设**：软件默认不携带任何预设，请到「编辑 → 设置 → 高级设置 → 预设仓库」点击 **拉取预设**，或在「预设管理」页一键拉取。
3. **新建角色工程**：在起始页点击「新建角色工程」，填写角色名并选择类型（真人 / CG），每个角色都有独立的工程文件夹。
4. **搭配外观与动作**：设置年龄、性别，再逐项选择头饰、发型、脸部、服装、鞋子与动作；也可以点击「使用图片生成角色参数」从一张图逆向生成参数与素材，或在动作库中摆出并保存自己的姿势。
5. **生成并保存**：选择 2K / 1K 与输出类型（全身正视图、三视图、角色卡等），点击生成；改完参数记得按 `Ctrl+S` 或点击标题栏状态保存，生成记录可在「历史记录」中查看。

更详细的图文说明请见官网指南：[快速开始](https://charactercenter.github.io/guide/) · [功能特性](https://charactercenter.github.io/guide/features) · [界面与操作](https://charactercenter.github.io/guide/workspace) · [常见问题](https://charactercenter.github.io/guide/faq)

## 常见问题

**为什么启动后没有任何预设？**
软件默认不携带预设，以保持安装包精简并支持预设独立更新。到「编辑 → 设置 → 高级设置 → 预设仓库」点击「拉取预设」即可；若拉取失败，请检查网络是否能访问 GitHub。

**提示无法连接生成引擎怎么办？**
确认本地 ComfyUI 已启动，在「编辑 → 设置 → 连接 ComfyUI」检查服务地址并测试连接，同时确认防火墙未拦截本地端口、模型文件已按帮助页清单放置到位。

**工程数据保存在哪里？**
所有工程、上传素材与生成历史都保存在本机 `CharacterCenterData` 目录中，可在起始页底部查看数据目录或点击「打开工程文件夹」定位。软件不会将工程内容上传到云端。

**2K 生成较慢或显存不足？**
2K 输出比 1K 占用更多显存与时间，可先切到 1K 测试流程；参考图越多耗时通常越长，关闭其他占用显存的程序后再试。

**软件收费吗？**
不收费。本软件基于 GPL-3.0 协议开源，请勿相信任何收费行为。

**遇到问题如何反馈？**
欢迎在 [主仓库 Issue](https://github.com/CharacterCenter/CharacterCenter/issues) 提交问题，并附上版本号、操作步骤与截图；也可以加入 QQ群 1130531420 交流。

## 开源与免费

- 本项目基于 **GNU General Public License v3.0（GPL-3.0）** 开源，详见 [LICENSE](LICENSE)。
- **本软件为开源免费软件，请勿相信任何收费行为。**
- 欢迎通过 Issue 反馈问题，或提交 Pull Request 参与改进。

## 相关链接

- 项目官网：[https://charactercenter.github.io](https://charactercenter.github.io)
- 组织主页：[https://github.com/CharacterCenter](https://github.com/CharacterCenter)
- 软件仓库：[https://github.com/CharacterCenter/CharacterCenter](https://github.com/CharacterCenter/CharacterCenter)
- 官方预设库：[https://github.com/CharacterCenter/CharacterCenter-Preset](https://github.com/CharacterCenter/CharacterCenter-Preset)
- B站视频教程：[https://space.bilibili.com/4028423](https://space.bilibili.com/4028423)
- 社区交流：QQ群 1130531420
- 基于 [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html) 开源 · CharacterCenter · WeiVi
