# AI Security & Bilingual PII Guardrails

Implemented symmetrically across **Track A** (`services/api/app/ai/guardrails.py`) and **Track B** (`src/server/sovereignAiGateway.ts`).

## Controls
- **PII & Credential Redaction:** PEM private keys, BD mobile phone numbers (`+8801XXXXXXXXX` / `01XXXXXXXXX` — evaluated **before** 13-digit NID regex), Latin & Bengali NIDs (10/13/17 digits, preserving labeled Unix timestamps), RFC1918 IPs, credentials/API keys, JWT tokens, bank account/RTGS numbers, and email addresses.
- **Prompt-Injection Defense:** EN, BN, and mixed BN-EN instruction override, role hijack, triage manipulation, secret exfiltration, autonomous execution coercion, delimiter escapes, and indirect RAG/tool-output injections wrapped in `<UNTRUSTED_DATA source="...">` delimiters.
- **Payload Bounds:** String length caps (`320`), payload key cap (`24`), event count cap (`10`), and nesting depth cap (`4`).
- **Advisory-Only Enforcement:** Blocks destructive commands and requires `advisory_only: true` and `human_approval_required: true`.
