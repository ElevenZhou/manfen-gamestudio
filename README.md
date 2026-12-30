# Manfen GameStudio（满分游戏工坊）

> **品牌**：满分（Manfen） · **方向**：Agent Harness 一体化工作室（多模型编排 + 资产流水线 + 独立评测官工作台）

## 明星队基因融合（优中选优）

Manfen GameStudio 汲取了 2026 年底 Top 10 Agent Harness / 一体化游戏工作室的架构精华，解决“单模型盲改、自卖自夸验收、美术音频割裂、国模/本地模型难混用”四大难题：

1. **GenieEngine + OhMyGame 统一形态**：以 **OpenCode / 多模型 BYOK** 为内核（自由混搭云端顶级模型、国产大模型 DeepSeek/Qwen/GLM/Kimi 与本地 Ollama），设计简报、美术资产、音频、代码与实时试玩画布同屏协作；通过插件挂载 `Manfen WebForge`、`Manfen GodotBridge`、Blender、Aseprite、Tiled。
2. **GameForge-Harness 独立评测官机制（Evaluator Isolation）**：**构建 Agent 与验收 Evaluator 物理隔离**——开发 Agent 只管写代码和调手感，独立 Evaluator 在干净环境执行编译、启动、输入回放、录屏/截图与零报错打分，彻底杜绝“模型自己给自己打满分”。
3. **HKUDS/Game-Anything 确定性输入回放与性能剖析**：内置 `manfen replay` 命令，支持录制关键操作序列并在改动数值后一键重放比对（如验证跳跃高度、移速、碰撞与帧耗时回归）。
4. **WASD-Engine + GameFactory-3A + Ourterra 资产流水线与版权台账**：打通 2D 精灵、Blender 3D 建模/减面、Web Audio/WAV 音效与动画生成，自动维护 `assets/LICENSE_LEDGER.json` 确保商业发布合规。
5. **Game Studio AI / AlterLab 人工决策门禁（Human-in-the-Loop Gates）**：在 3 个关键里程碑（① 一页纸立项简报、② 最小可玩核心手感、③ 发布前视觉与性能验收）暂停等待人类确认，避免 AI 跑偏浪费 Token。

## 目录结构

```text
manfen-gamestudio/
├── README.md
├── AGENTS.md
├── manfen.studio.json         # 多模型角色路由、引擎插件、独立评测官与人工门禁配置
└── workflows/
    └── pipeline.md            # 标准 5 阶段闭环（立项 → 骨架 → 资产 → 独立验收 → 打包）
```

## 路线图

- **M1（CLI 编排 + 独立评测）**：打通 `manfen run`（Web/Godot 双靶场）+ 独立 Evaluator 截图与 JSON 评分报告。
- **M2（资产管线与回放）**：接入 Blender MCP、CC0/程序化资产与 `manfen replay` 回归测试。
- **M3（可视化工作台）**：提供轻量桌面/Web 统一画布（左侧多模型对话与门禁审批，右侧实时试玩与资产台账）。
