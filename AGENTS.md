# AGENTS.md — Manfen GameStudio 协作规范

1. **职责分离**：Builder Agent 负责实现，Evaluator Agent 负责独立构建、回放与验收，严禁同一上下文伪造验收通过。
2. **门禁纪律**：未通过 Gate 1（一页纸简报）不铺大架构；未通过 Gate 2（最小可玩闭环）不堆美术特效；未通过 Gate 3（零报错 + 截图检查）不宣称交付。
3. **资产合规**：所有外部或生成资产必须登记至 `assets/LICENSE_LEDGER.json`（来源、协议、用途）。
4. **可复现回放**：每个核心玩法特性至少配一条可重复执行的输入回放脚本。
