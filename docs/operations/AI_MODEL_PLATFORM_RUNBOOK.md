# AI Model Platform Operational Runbook

## Pre-Release Verification Checklist
1. `bash database/verify_migration_checksums.sh` (verifies protected baseline `001`–`016`).
2. `(cd database/migrations && sha256sum -c CHECKSUMS_ADDITIVE.sha256)` (verifies additive `017`).
3. `PYTHONPATH=services/api python3 -m unittest discover -s services/api/tests`
4. `python3 services/api/eval/run_eval.py` (CI gate requires `100%` deterministic pass rate).
5. `npm test && npm run lint && npm run build`

## Incident Response Procedures
- **Prompt-Injection Spike:** Inspect `ai_inference_audit_events` digest records (`injection_detected = true`), verify cache exclusion worked, review matched pattern counts without logging raw PII.
- **GPU OOM / Queue Saturation:** Monitor `rejected_gpu_pressure_total` and `rejected_queue_full_total`; system automatically fails over to deterministic Sigma playbooks (`govshield-rule-playbook-v1`).
- **Bad Model Canary:** Invoke `rollout.rollback(reason=..., actor_sub=...)` to restore `baseline_version` immediately.
- **Emergency AI Halt:** Activate `AiKillSwitchRegistry` (Migration `015` + `ADR-017`).
