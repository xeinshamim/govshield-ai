# AI Model Platform Operational Runbook

- **Classification:** L4 Restricted — AI Platform Operations, SRE & National SOC Engineering
- **Owner:** Sovereign AI Platform Lead & National SOC Director
- **Companion Standards:** `docs/ai/MODEL_CARD_STANDARD.md`, `docs/ai/MODEL_ROLLOUT_AND_ROLLBACK.md`, `docs/ai/AI_SECURITY_AND_PII_GUARDRAILS.md`, `docs/ai/INFERENCE_RELIABILITY_AND_BACKPRESSURE.md`, `docs/ai/GOLDEN_EVALUATION_FRAMEWORK.md`
- **Governance Mandate:** AI in GovShield AI is strictly advisory. Every model artifact must run inside sovereign boundaries by default, fail closed on policy violation, and gracefully degrade to deterministic Sigma playbooks (`govshield-rule-playbook-v1`) under saturation or halt conditions.

---

## 1. Platform Architecture & Runtime Boundaries

The Sovereign AI Model Platform operates as an isolated internal inference tier behind the Control Plane API (`services/api/app/ai/`) and the Track B Sovereign AI Gateway (`src/server/sovereignAiGateway.ts`):

1. **Ingress Guardrail Pipeline (Pre-Inference):**
   - Authentication, RBAC/ABAC tenant check, and 5-level `AiKillSwitchRegistry` check (`GLOBAL`, `EXTERNAL_EGRESS`, `MODEL`, `FEATURE`, `AGENCY`).
   - Unicode NFKC normalization, zero-width/bidi character stripping, and bilingual (English + Bengali) prompt-injection detection.
   - Deterministic PII & national-identifier redaction (NID, TIN, passport, bank PAN, phone, JWT/API tokens) prior to prompt assembly.
2. **Inference Runtime Tier:**
   - Primary sovereign local inference via **vLLM** or **Ollama** on air-gapped GPU nodes (zero outbound internet egress).
   - Concurrency semaphore, bounded request queue, GPU VRAM/utilization circuit breaker, and strict per-request wall-clock deadline.
3. **Egress Verification & Audit Pipeline (Post-Inference):**
   - Strict JSON Schema validation (`docs/ai/STRUCTURED_OUTPUT_CONTRACTS.md`) ensuring facts, hypotheses, confidence bounds, and non-autonomous recommendations are clearly separated.
   - Digest-only audit commit to `ai_inference_audit_events` (zero raw PII persistence) and idempotent metering commit to `ai_usage_metering`.
   - Automatic deterministic fallback (`govshield-rule-playbook-v1`) whenever inference fails, times out, violates schema, or trips backpressure limits.

---

## 2. Pre-Release Verification Checklist (Mandatory Before Model or Code Promotion)

Execute every step in sequence on the build/staging runner and archive command outputs with timestamps in the release dossier:

```bash
# 1. Verify protected baseline database migrations (001-016)
bash database/verify_migration_checksums.sh

# 2. Verify additive AI platform migrations (017+)
(cd database/migrations && sha256sum -c CHECKSUMS_ADDITIVE.sha256)

# 3. Run full Python Control Plane & AI guardrail unit/security test suite
PYTHONPATH=services/api python3 -m unittest discover -s services/api/tests

# 4. Run Golden Evaluation Framework (CI gate requires 100% deterministic pass rate)
python3 services/api/eval/run_eval.py

# 5. Run Node.js / TypeScript verification, security lint, and production build
npm test && npm run lint && npm run build
```

### Pre-Promotion Sign-Off Criteria
- [ ] `MODEL_CARD_STANDARD.md` metadata complete and SHA-256 weight digest verified against offline artifact registry.
- [ ] Golden evaluation pass rate = `100%` across triage, redaction, injection-resistance, and schema-compliance suites.
- [ ] Zero Critical/High Trivy CVEs on inference container image and Control Plane API image.
- [ ] Dual-control approval record exists for canary traffic shift (`POST /api/v1/approvals/requests`).

---

## 3. Day-2 Model Lifecycle Operations

### 3.1 Canary Promotion Sequence
1. Register the candidate artifact digest and model card in the Model Registry with state `STAGED`.
2. Enable **Shadow Mode** (`shadow_pct=10%`) for 24–72 hours; compare schema validity, latency distribution, and hallucination audit samples without surfacing candidate output to analysts.
3. Promote to **Canary Mode** (`canary_pct=5% -> 25% -> 50%`) only on non-SEV-1 advisory workflows after reviewing shadow metrics.
4. Promote to **Baseline** (`100%`) after dual-control sign-off, retaining the previous `baseline_version` warm in local registry for instant rollback.

### 3.2 Health & Capacity Telemetry Signals
Monitor these Prometheus metrics on `services/api` and the GPU inference pool:

| Metric | Healthy Signal | Warning / Action Trigger |
| :--- | :--- | :--- |
| `ai_inference_requests_total{status="fallback"}` | Low baseline (`< 2%` during normal load) | Sustained `> 10%` indicates GPU saturation or upstream model errors |
| `rejected_gpu_pressure_total` | `0` | Any non-zero increment -> inspect GPU VRAM utilization and batch size |
| `rejected_queue_full_total` | `0` | Sustained increment -> scale inference replica pool or tighten tenant burst quota |
| `ai_prompt_injection_blocked_total` | Baseline noise | Sudden spike -> inspect tenant/source in `ai_inference_audit_events` |
| `ai_schema_validation_failures_total` | `0` | Any spike after canary -> immediately roll back candidate model |
| `ai_kill_switch_active` | `0` (unless deliberate halt) | `1` -> confirm authorized incident ticket and dual-control audit entry |

---

## 4. Incident Response Procedures

### Scenario A — Prompt-Injection Spike or Hostile Telemetry Flood
1. Query `ai_inference_audit_events` filtering by `injection_detected = true` over the past 60 minutes (digest and pattern-category counts only — never export raw PII).
2. Confirm that **cache exclusion** prevented poisoned prompts from entering any response cache.
3. Identify the offending source endpoint/collector or tenant ingestion stream.
4. If hostile payloads are targeting a specific feature (e.g., `alert_triage`), activate a scoped kill switch (`FEATURE` or `AGENCY`) while forensic engineering updates the normalization/detection rule set and adds regression cases to `services/api/eval/`.

### Scenario B — GPU OOM, Inference Hang, or Queue Saturation
1. Inspect `rejected_gpu_pressure_total`, `rejected_queue_full_total`, and inference pod restart counts (`kubectl describe pod -n govshield-ai`).
2. Confirm automatic failover to deterministic Sigma playbooks (`govshield-rule-playbook-v1`) is serving analysts with `fallback_used=true` and HTTP `200` (zero SOC workflow outage).
3. Reduce `max_num_seqs` / `max_model_len` or evict stuck inference pods; never disable queue bounds or request deadlines to mask saturation.
4. Re-run synthetic health probe before returning the GPU pod to the active service pool.

### Scenario C — Degraded or Hallucinating Model Canary
1. Immediately execute instant rollback to the pinned `baseline_version`:
   ```python
   rollout.rollback(reason="Canary schema/hallucination regression", actor_sub=operator_sub)
   ```
   Or via the Platform Admin API / Console Rollback action.
2. Mark the rolled-back model version `QUARANTINED` so it cannot be re-promoted without a fresh evaluation cycle.
3. Capture anonymized failure digests into the Golden Evaluation dataset to prevent regression.

### Scenario D — Emergency Full AI Halt (SEV-1 Containment)
1. Activate `AiKillSwitchRegistry` (Migration `015` + `ADR-017`) at `GLOBAL` or `EXTERNAL_EGRESS` scope via `POST /api/v1/ai/kill-switch/global` (Track A) or `POST /api/v1/ai/kill-switch/activate` (Track B).
2. If the control plane database or Redis is unreachable, set `GOVSHIELD_AI_KILL_SWITCH_HARD_OFF=true` in the deployment Secret/ConfigMap and roll-restart API pods.
3. Verify `GET /api/v1/ai/kill-switch/status` reports halted state across all replicas and confirm deterministic rule fallback remains operational.
4. Do not re-enable `GLOBAL` AI until root cause is resolved and a fresh dual-control `GLOBAL_AI_REACTIVATION` approval is signed by an independent MFA-authenticated approver.

---

## 5. Periodic Maintenance & Hygiene

- **Weekly:** Review `ai_inference_audit_events` digest summaries, top fallback causes, and tenant quota utilization.
- **Monthly:** Re-verify SHA-256 checksums of all mounted model weight files against the offline sovereign artifact manifest (`docs/security/MODEL_ARTIFACT_PROTECTION.md`).
- **Quarterly:** Execute a scheduled canary rollback drill and a scoped AI Kill Switch failover drill; record measured failover time in the operational evidence ledger.
