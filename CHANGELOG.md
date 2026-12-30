# Changelog

All notable changes to **Manfen GameStudio** (`@manfen/gamestudio`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-31

### Added
- **Zero-Dependency ESM CLI (`manfen` / `src/cli.mjs`)** with 5 core commands:
  - `manfen status [--json]`: Inspect `manfen.studio.json` and linked Manfen suite modules.
  - `manfen eval --target <dir> [--out <file>] [--json]`: Read-only Independent Evaluator computing the **Manfen 100-Point ScoreCard** (Build 20 / Runtime Zero-Error 25 / Visual Evidence 20 / Assertions 25 / Engineering Config 10) with JSON + Markdown report export.
  - `manfen gate --show [--json]`: Display the 3 Human-in-the-Loop decision gates and sign-off checklists.
  - `manfen ledger --scan <dir> [--out <file>] [--include-qa] [--json]`: Asset License Ledger scanner generating `LICENSE_LEDGER.json` and flagging uncredited or unknown-license assets.
  - `manfen replay --validate <file> [--json]`: Deterministic input replay JSON schema validator.
- **Studio Configuration & Workflow Docs**:
  - `manfen.studio.json`: BYOK multi-model role routing (`architect`, `builder`, `evaluator`, `localFallback`), engine plugins, and Evaluator Isolation settings.
  - `workflows/pipeline.md`: Standard 5-stage AI game development loop.
  - `examples/sample-replay.json`: Sample deterministic input replay script.
- **Open-Source Infrastructure**:
  - Standalone CI test suite (`scripts/ci-test.mjs`) and GitHub Actions workflow (`.github/workflows/ci.yml`).
  - Community files (`CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, issue & PR templates).
