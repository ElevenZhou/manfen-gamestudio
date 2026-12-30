# Manfen GameStudio（满分游戏工坊）

[![CI](https://github.com/ElevenZhou/manfen-gamestudio/actions/workflows/ci.yml/badge.svg)](https://github.com/ElevenZhou/manfen-gamestudio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.1.0-brightgreen.svg)](https://github.com/ElevenZhou/manfen-gamestudio/releases/tag/v0.1.0)
[![Node.js](https://img.shields.io/badge/Node.js-Zero--Dependency%20ESM-339933.svg?logo=node.js&logoColor=white)](package.json)

> **品牌**：满分（Manfen） · **方向**：Agent Harness 一体化游戏工作室（BYOK 多模型编排 + 独立评测官 + 确定性输入回放 + 资产版权台账）

## 核心架构亮点

Manfen GameStudio 面向 AI 游戏开发工作流，以 **零第三方依赖的 Node.js ESM CLI** 提供可落地、可审计的工程底座，解决“单模型盲改、自卖自夸验收、美术音频割裂、国模/本地模型难混用”四大难题：

1. **多模型 BYOK 编排**：通过 `manfen.studio.json` 自由组合云端顶级模型、国产大模型（DeepSeek / Qwen / GLM / Kimi）与本地 Ollama，解耦 `architect`、`builder`、`evaluator` 角色，并可挂载 `Manfen WebForge`、`Manfen GodotBridge` 等引擎插件。
2. **独立评测官机制（Evaluator Isolation）**：构建 Agent 与验收 Evaluator 物理隔离——`manfen eval` 在只读模式下输出 **100 分制评分卡**（Build 20 / Runtime Zero-Error 25 / Visual Evidence 20 / Assertions 25 / Engineering Config 10），彻底杜绝“模型自己给自己打满分”。
3. **确定性输入回放校验（Deterministic Replay）**：内置 `manfen replay --validate`，校验标准化键盘/鼠标/等待/断言序列，保障核心手感与玩法回归可复现。
4. **资产版权台账（Asset License Ledger）**：内置 `manfen ledger --scan`，扫描游戏资产并生成/更新 `LICENSE_LEDGER.json`，自动标红未登记来源或协议不明的资产。
5. **人工决策门禁（Human-in-the-Loop Gates）**：内置 `manfen gate --show`，在 3 个关键里程碑（① 一页纸立项简报、② 最小可玩闭环、③ 发布前视觉与零报错验收）设置人类签收清单。

---

## CLI Quick Start / 快速上手

Requires **Node.js >= 18** (Zero dependencies, no `npm install` needed):

```bash
# 1. Inspect studio configuration & linked Manfen suite modules
node src/cli.mjs status

# 2. Run the Independent Evaluator (100-Point ScoreCard -> JSON + Markdown)
node src/cli.mjs eval --target <path-to-game> --out qa-evidence/scorecard.json

# 3. Display the 3 Human-in-the-Loop decision gates & checklists
node src/cli.mjs gate --show

# 4. Scan project assets and generate LICENSE_LEDGER.json
node src/cli.mjs ledger --scan <path-to-game> --out assets/LICENSE_LEDGER.json

# 5. Validate a deterministic input replay JSON script
node src/cli.mjs replay --validate examples/sample-replay.json

# 6. Run standalone CI verification suite
node scripts/ci-test.mjs
```

All commands also support `--json` for machine-readable output in Agent harnesses and CI pipelines.

---

## 目录结构

```text
manfen-gamestudio/
├── README.md
├── AGENTS.md
├── manfen.studio.json         # BYOK 多模型角色路由、引擎插件、独立评测官与人工门禁配置
├── src/
│   ├── cli.mjs                # 零依赖 ESM CLI 入口（status / eval / gate / ledger / replay）
│   ├── evaluator.mjs          # 独立评测官与 100 分制评分卡引擎
│   ├── ledger.mjs             # 资产版权台账扫描器
│   └── replay.mjs             # 确定性输入回放脚本校验器
├── examples/
│   └── sample-replay.json     # 确定性输入回放示例
├── workflows/
│   └── pipeline.md            # 标准 5 阶段闭环（立项 → 骨架 → 资产 → 独立验收 → 打包）
└── scripts/
    ├── ci-test.mjs            # 独立无外部依赖的 CI 测试套件
    └── self-test.mjs          # 套件联动自测脚本
```

---

## Manfen (满分) Open-Source Suite / 满分开源套件

| Repository | Role | Description |
| --- | --- | --- |
| [**manfen-webforge**](https://github.com/ElevenZhou/manfen-webforge) | Web Game Forge | TypeScript + Phaser / Three.js / PixiJS web game starter & headless Playwright visual verification harness |
| [**manfen-godot-bridge**](https://github.com/ElevenZhou/manfen-godot-bridge) | Godot 4 Bridge | Godot 4 GDScript 2.0 headless verification, MCP bridge, and scene/resource validation toolkit |
| [**manfen-gamestudio**](https://github.com/ElevenZhou/manfen-gamestudio) | Agent Harness & Evaluator *(this repo)* | Zero-dependency ESM CLI for Independent 100-Point Evaluation, Human Gates, Input Replay Validation & Asset License Ledger |
| [**manfen-skillpack**](https://github.com/ElevenZhou/manfen-skillpack) | Agent Skill Pack | Modular AI game development skills for OpenCode, Claude Code, Codex, and Cursor |

---

## Contributing & Security

- Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening a PR.
- For security issues or BYOK secret-handling guidelines, see [SECURITY.md](SECURITY.md).
- Release history is tracked in [CHANGELOG.md](CHANGELOG.md).
- Licensed under the [MIT License](LICENSE).
