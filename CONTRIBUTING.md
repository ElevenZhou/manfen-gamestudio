# Contributing to Manfen GameStudio / 贡献指南

Thank you for your interest in contributing to **Manfen GameStudio** (`@manfen/gamestudio`)!
感谢你参与 **Manfen GameStudio（满分游戏工坊）** 的开源建设！

---

## Core Design Principles / 核心设计原则

1. **Zero-Dependency ESM CLI / 零依赖 ESM 命令行工具**
   - Keep `src/` strictly built on Node.js standard modules (`node:fs`, `node:path`, `node:url`, etc.) using ES Modules (`.mjs`) with **zero third-party runtime dependencies**.
   - 保持 `src/` 仅使用 Node.js 内置标准库（ESM `.mjs`），**零第三方运行时依赖**，确保任何环境开箱即用。

2. **Builder vs. Evaluator Isolation / 构建者与评测官隔离纪律**
   - **Builder Agents** implement game code, configs, and assets.
   - **Evaluator Agents** run in an isolated, read-only verification context (`manfen eval`, `manfen replay`, `manfen ledger`) to produce objective 100-point scorecards.
   - Never bypass Evaluator isolation, forge console-error counts, or skip the 3 Human-in-the-Loop gates.
   - 构建 Agent 负责开发实现，评测 Evaluator 在独立只读上下文中打分验收，严禁同一上下文自卖自夸或伪造零报错报告。

3. **BYOK & Secret Hygiene / BYOK 与密钥安全**
   - Never commit API keys, `.env` files, or private tokens. Use BYOK placeholders in `manfen.studio.json`.
   - 严禁提交任何 API Key、`.env` 或私密凭证；配置文件中仅保留 BYOK 占位符。

---

## Development Workflow / 开发与提交流程

1. Fork this repository and create a feature branch:
   ```bash
   git checkout -b feat/your-feature
   ```
2. Make focused, well-scoped changes inside `src/`, `workflows/`, or `examples/`.
3. Run the standalone CI test suite (zero sibling-directory dependencies):
   ```bash
   node scripts/ci-test.mjs
   ```
   Or via npm script:
   ```bash
   npm run ci
   ```
4. Ensure all checks pass with exit code `0`, then open a Pull Request using the repository PR template.

## Commit Convention / 提交规范

Use [Conventional Commits](https://www.conventionalcommits.org/):
- `feat(...)`: New CLI command, evaluator check, or workflow capability
- `fix(...)`: Bug fix in scoring, replay validation, or asset ledger scanning
- `docs(...)`: Documentation updates
- `chore(...)`: CI, release, or repository maintenance
