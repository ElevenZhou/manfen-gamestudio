# Manfen GameStudio — 5 阶段开发流水线与隔离验收协议

本流水线融合多模型 BYOK 编排、3 道人工决策门禁（Human-in-the-Loop Gates）、资产版权台账（Asset License Ledger）、确定性输入回放（Deterministic Input Replay）以及 **Builder vs Evaluator 物理隔离契约**，适用于 Web（Phaser 4 / Three.js r187 / PixiJS 8）与 Godot 4 双引擎项目。

---

## 一、标准 5 阶段闭环（5-Stage Pipeline）

### Stage 1：立项与一页纸简报（Brief & Architecture）
- **负责角色**：`architect`（推理模型）
- **核心产出**：不超过 1 页的玩法简报，锁定：
  - 核心玩法循环（Core Loop）与 30 秒体验钩子
  - 输入操作映射、胜负与重开条件
  - 视觉方向、视口规格与数据化参数清单（`src/config.ts` 或 `.tres`）
- **出口门禁**：**Gate 1 (`gate_1_one_page_brief`)** — 人类确认简报后方可进入编码。

### Stage 2：最小可玩骨架（Playable Vertical Slice）
- **负责角色**：`builder`（编码模型）
- **核心产出**：
  - 可直接编译运行的最小闭环：`Start -> Playing -> End/Pause -> Restart`
  - 核心数值抽离至独立配置文件，禁止魔法数字散落
  - 至少 1 条确定性输入回放脚本并通过 `manfen replay --validate <file>`
- **出口门禁**：**Gate 2 (`gate_2_playable_vertical_slice`)** — 人类试玩确认手感基线后方可进入资产扩展。

### Stage 3：资产与版权合规流水线（Assets, Audio & License Ledger）
- **负责角色**：`builder` + 资产管线（Blender MCP / 程序化几何 / Web Audio 合成 / CC0 素材包）
- **核心产出**：
  - 替换占位资源，补齐受击反馈、粒子、光照与音效
  - 运行 `manfen ledger --scan <dir> --out assets/LICENSE_LEDGER.json`
  - 为所有 `flagged_uncredited` 资产补齐 `source`、`license`、`author`、`usage`

### Stage 4：独立评测官隔离验收（Independent Evaluator & Replay Regression）
- **负责角色**：`evaluator`（独立上下文 / 视觉模型 + 自动化脚本）
- **核心产出**：
  - 在干净环境执行构建与运行检查，生成 `qa-evidence/report.json` 与多阶段截图
  - 运行 `manfen eval --target <dir> --out qa-evidence/scorecard.json` 输出 **Manfen 100 分制评分卡**（JSON + Markdown）：
    - Build Artifacts（20 分）
    - Runtime Zero-Error（25 分）
    - Visual Evidence（20 分）
    - Assertions（25 分）
    - Engineering Config（10 分）
- **出口门禁**：**Gate 3 (`gate_3_visual_and_perf_signoff`)** — 零报错 + 评分 >= 80 + 截图抽查无误 + 版权台账清晰，经人类签收放行。

### Stage 5：打包与交付归档（Release Packaging & Handoff）
- **负责角色**：`builder` + `evaluator` 证据归档
- **核心产出**：
  - 生产构建产物（`dist/` 或 Godot 导出包）
  - 完整交付包：ScoreCard（JSON/MD）、截图证据、`LICENSE_LEDGER.json`、可复现回放脚本与已知问题说明。

---

## 二、3 道人工决策门禁（Human-in-the-Loop Gates）

可通过 `manfen gate --show` 随时查看完整检查清单：

| 门禁 | 触发节点 | 放行条件 | 拦截目标 |
| :--- | :--- | :--- | :--- |
| **Gate 1** (`gate_1_one_page_brief`) | Stage 1 → Stage 2 | 玩法循环、操作、胜负与参数化边界清晰 | 防止文档膨胀与架构跑偏 |
| **Gate 2** (`gate_2_playable_vertical_slice`) | Stage 2 → Stage 3 | 最小可玩闭环跑通 + 回放脚本合法 + 手感达标 | 防止在坏核心上堆美术特效 |
| **Gate 3** (`gate_3_visual_and_perf_signoff`) | Stage 4 → Stage 5 | 独立评测零报错 + 评分 >= 80 + 截图与台账合规 | 防止盲人交付与版权风险 |

---

## 三、Builder vs Evaluator 隔离契约（Isolation Contract）

为杜绝“开发 Agent 自己给自己打满分”，Manfen GameStudio 强制执行以下隔离规则：

1. **上下文与权限隔离**：
   - Builder Agent 拥有目标项目源码写权限，但**无权签发最终 ScoreCard**。
   - Evaluator Agent 以**只读模式**读取目标项目目录与 `qa-evidence/`，只能向独立的报告输出路径写入评分卡。
2. **证据优先原则**：
   - 任何口头宣称“已修复/已通过”均不计分；只认磁盘上可验证的构建产物、`report.json` 断言结果与非空截图文件。
3. **零报错一票否决**：
   - 只要 `consoleErrorCount > 0` 或 `pageErrorCount > 0`，无论其他维度得分多高，最终 Verdict 必须为 `FAIL`。
4. **确定性回归**：
   - 每次修改核心物理、相机或数值配置后，必须重跑确定性输入回放并重新生成 ScoreCard 对比基线。

---

## 四、常用 CLI 命令速查

```bash
# 1. 检查套件与兄弟模块就绪度
node src/cli.mjs status

# 2. 查看 3 道人工门禁清单
node src/cli.mjs gate --show

# 3. 校验确定性输入回放脚本
node src/cli.mjs replay --validate examples/sample-replay.json

# 4. 扫描项目资产并生成/更新版权台账
node src/cli.mjs ledger --scan <project-dir> --out <project-dir>/assets/LICENSE_LEDGER.json

# 5. 运行独立评测官生成 100 分制评分卡（JSON + Markdown）
node src/cli.mjs eval --target <project-dir> --out qa-evidence/scorecard.json
```
