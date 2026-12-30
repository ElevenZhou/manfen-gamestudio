# Security Policy / 安全政策

## Supported Versions / 支持版本

| Version | Supported |
| ------- | --------- |
| `0.1.x` | Yes       |

## BYOK & Secret Handling / BYOK 与密钥安全规范

Manfen GameStudio is designed around **BYOK (Bring Your Own Key)** multi-model orchestration:

- **Never commit secrets**: Do not commit API keys, personal access tokens, `.env` files, or private endpoint credentials to this repository or any generated game project.
- **Environment variables only**: Pass model provider keys via local environment variables or your agent harness's secret store—keep `manfen.studio.json` strictly limited to model identifiers and placeholders.
- **Read-only Evaluator**: `manfen eval` inspects build artifacts, QA reports, and screenshots in read-only mode and never executes untrusted game code directly.

## Reporting a Vulnerability / 漏洞报告

If you discover a security vulnerability (such as path traversal in `ledger`/`eval`, unsafe file writes, or accidental secret exposure):

1. **Do NOT open a public GitHub Issue.**
2. Report it privately via **[GitHub Security Advisories](https://github.com/ElevenZhou/manfen-gamestudio/security/advisories/new)**.
3. Include a clear description, reproduction steps, and affected version (`0.1.x`).

We will acknowledge receipt promptly and coordinate a fix and disclosure timeline.
