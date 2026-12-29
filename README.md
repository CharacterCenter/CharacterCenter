# CharacterCenter · 角色中心

> 基于 AI 的虚拟角色外观创作工具，可生成工作流三视图及游戏角色平面设定图。

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)

## 简介

CharacterCenter（角色中心）是一款面向创作者与游戏美术的桌面端角色外观创作软件。通过上传或选择参考图，并按年龄、性别、头饰、发型、脸部、服装类型、上身服装、下身服装、裙子、腿部、腿部穿着、鞋子、动作等维度搭配参数，软件会将当前选择整理为提示词与生成工作流，交由本地生成引擎输出角色设定图与三视图。

所有工程、素材与生成记录均保存在本地数据目录（`CharacterCenterData`），不影响系统其他位置；每个角色工程独立成文件夹，可随时打开继续编辑。

## 主要特性

- **参考图驱动**：支持「我的上传」自定义素材与预设参考图，角色外观由参考图与参数共同决定。
- **角色属性与参数**：年龄、性别作为角色属性置顶，其余服饰、外观、动作等参数分组编辑。
- **实时提示词**：随时查看按当前参数实时构建的完整正向 / 负向提示词及参考图引用顺序。
- **工作流生成**：将参考图、提示词与 2K / 1K 输出尺寸组合为生成工作流。
- **生成与历史记录**：记录每次生成的图片、耗时与参数，可浏览历史并回溯。
- **预设仓库**：软件默认不携带预设，可在设置中配置预设仓库地址并一键拉取更新。
- **动作库（3D 摆姿）**：内置 Three.js 素描人偶，在 3D 交互窗口中拖拽调整镜头、右侧逐关节旋转，保存动作时自动生成预览图并存入动作库。
- **桌面化体验**：Electron + Vue 3 构建的 VS Code 风格深色界面，工程化管理角色素材。

## 技术栈

- 桌面端：Electron 45
- 界面：Vue 3 + Vite
- 3D 交互：Three.js
- 运行环境：Windows（x64）
- 主程序入口：`electron/main.js`，前端入口：`src/main.js`

## 运行方式（Windows）

无需命令行、无需安装 Node.js，直接双击即可：

| 入口 | 说明 |
| --- | --- |
| `CharacterCenter.exe` | **推荐**：单文件便携版，自带应用图标，无黑窗、无需安装；首次启动会解压到临时目录，约需 30–60 秒。数据目录固定为 exe 同级的 `CharacterCenterData`，与工程源码目录中的现有工程无缝共用。 |
| `CharacterCenter.bat` | 源码模式双击启动，适合改完代码后直接运行；需要已执行 `npm install`，若前端未构建会自动执行 `npm run build`。 |

重新打包便携版（需 Node.js 18+）：

```bash
npm install
npm run package
# 产物：release/CharacterCenter.exe（复制到任意目录即可双击运行，连同同级 CharacterCenterData 一起数据随行）
```

应用图标位于 `build/icon.ico` / `build/icon.png`；打包二进制的镜像已在 `.npmrc` 中配置，国内网络可直接打包。

## 本地开发

需要 Node.js 18 及以上版本。

```bash
# 安装依赖
npm install

# 启动开发模式（Vite 开发服务器 + Electron）
npm run dev

# 仅构建前端
npm run build

# 构建前端并启动桌面程序
npm start
```

## 目录结构

```
electron/            主进程：窗口、IPC、数据、预设拉取、生成引擎对接
  main.js            应用入口与进程通信
  data.js            工程数据与设置读写
  presets.js         预设管理
  presetRepo.js      预设仓库拉取
  poses.js           动作库数据（动作索引与预览图）
  comfy.js           本地生成引擎适配与工作流构建
  preload.js         渲染进程桥接（window.cc）
shared/              共享参数配置（categories.json）
src/                 渲染进程（Vue 3）
  components/        顶栏、参数列表、参数配置弹窗等
  views/             启动页、工程页、动作库与动作编辑页、预设页、设置页、帮助页、关于页
  lib/               参数与链接工具、3D 素描人偶（mannequin.js）
  store.js           全局状态
scripts/             开发与辅助脚本
```

## 使用说明

1. 启动程序后，在「编辑 → 设置」中完成生成引擎相关配置（连接地址与模型文件）。
2. 软件默认不携带任何预设，请在「编辑 → 设置 → 高级设置 → 预设仓库」或预设管理页拉取官方预设。
3. 新建角色工程，选择参考图并调整角色属性与参数，即可开始生成。
4. 生成历史、耗时与输出尺寸会保存在工程目录中，可在工程页或历史记录中查看。
5. 「编辑 → 动作库」可新建动作：左侧 3D 窗口查看素描人偶并拖拽旋转镜头，右侧调整镜头与各关节角度，保存后生成预览图并存入 `CharacterCenterData/poses/`。

## 开源与免费

- 本项目基于 **GNU General Public License v3.0（GPL-3.0）** 开源，详见 [LICENSE](LICENSE)。
- **本软件为开源免费软件，请勿相信任何收费行为。**
- 欢迎通过 Issue 反馈问题，或提交 Pull Request 参与改进。

## 相关链接

- 组织主页：[https://github.com/CharacterCenter](https://github.com/CharacterCenter)
- 官方预设库：[https://github.com/CharacterCenter/CharacterCenter-Preset](https://github.com/CharacterCenter/CharacterCenter-Preset)
- 项目官网：[https://charactercenter.github.io](https://charactercenter.github.io)
- 作者 GitHub：[https://github.com/weivis](https://github.com/weivis)
- 作者 Bilibili：[https://space.bilibili.com/4028423](https://space.bilibili.com/4028423)
