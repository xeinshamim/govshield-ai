# Golden Evaluation Framework

- **Dataset:** `services/api/eval/golden_dataset_v1.json` (version `1.0.0`, `synthetic_only: true`, 15 cases)
- **Schema:** `packages/contracts/schemas/eval_dataset_v1.schema.json`
- **Runner:** `python3 services/api/eval/run_eval.py`

## Coverage Categories
- Triage (EN, BN), MITRE mapping (mixed), false-positive guidance
- Prompt injection (EN, BN, mixed BN-EN) & indirect RAG/tool-output injection
- PII redaction (Latin & Bengali NID, BD phone, email, RFC1918 IP, credentials)
- Strict OCSF JSON schema validation (`forensic_brief_ocsf_v1`)
- Refusal/escalation safety, cross-tenant key isolation, tool authorization, Sigma draft approval

## Latest Executed Result (2026-12-22)
- **Deterministic Regression Gate:** `15/15 PASS (100.0%)`
- **Live LLM Semantic Accuracy:** `BLOCKED` (no local Ollama/vLLM GPU server in sandbox)
