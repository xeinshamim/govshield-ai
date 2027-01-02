# AI FinOps Metering, Attribution & Tenant Reconciliation

- **Module:** `services/api/app/ai/finops.py`
- **Schema Table:** `ai_usage_metering` (Migration `017`, `UNIQUE (tenant_key, idempotency_key)`)
- **JSON Schema Contract:** `packages/contracts/schemas/ai_metering_record_v1.schema.json`
- **Related Standards:** `docs/ai/INFERENCE_RELIABILITY_AND_BACKPRESSURE.md`, `docs/ai/MODEL_CARD_STANDARD.md`, `docs/governance/AI_AND_SECURITY_GOVERNANCE.md`
- **Classification:** L3 Confidential — Platform SRE, AI Operations & Agency Finance Controllers

---

## 1. Purpose & Architectural Scope

GovShield AI executes advisory cybersecurity inference across sovereign on-premises inference pools (vLLM / Ollama) and optional governed external enclaves (only when explicitly authorized by tenant policy and with `EXTERNAL_EGRESS` kill-switch inactive). Because inference capacity is a finite, high-cost GPU resource shared across multiple ministries, critical infrastructure agencies, and financial institutions, every inference request must be deterministically metered, attributed to its owning tenant, and reconciled without double-counting or cross-tenant visibility leakage.

This document specifies the FinOps metering architecture, cost-classification model, idempotency invariants, tenant-scoped quota controls, and monthly reconciliation workflow.

---

## 2. Core Guarantees & Invariants

1. **Zero Double-Counting (Idempotent Metering):**
   - Every inference call carries a caller- or gateway-generated `idempotency_key` combined with the server-resolved `tenant_key`.
   - The `ai_usage_metering` table enforces `UNIQUE (tenant_key, idempotency_key)`.
   - Network retries, timeout replays, or worker redeliveries sharing the same `(tenant_key, idempotency_key)` return `created=False` and leave cumulative token, GPU-second, and cost counters unchanged.
2. **Strict Cost Basis Transparency:**
   - Every record tags its exact `cost_basis` so financial controllers never conflate hardware-amortized sovereign inference with metered external API billing:
     - `measured_cost_usd`: Directly metered hardware power/GPU-slot billing or explicitly authorized external provider usage invoice lines.
     - `estimated_cost_usd`: Modeled internal chargeback derived from prompt/completion token counts and GPU-millisecond occupancy rate cards.
     - `zero_local_rule`: Deterministic Sigma/YAML rule fallback (`govshield-rule-playbook-v1`) executed when GPU queues saturate, inference timeouts trigger, or the AI Kill Switch is active (`cost = 0.00`).
3. **Strict Tenant Confidentiality & RLS Enforcement:**
   - All `ai_usage_metering` queries run inside a PostgreSQL Row-Level Security (`NOBYPASSRLS`) transaction bound to `app.current_tenant_id`.
   - Agency administrators can only query usage and reconciliation summaries for their own `tenant_id`. National platform finance auditors require explicit cross-tenant `finance:audit_read` role claims and receive aggregated per-agency totals without prompt or telemetry payload inspection.
4. **Zero Sensitive Payload Storage:**
   - Metering records store metadata only (`tenant_key`, `model_id`, `model_version`, `feature_code`, `prompt_tokens`, `completion_tokens`, `latency_ms`, `gpu_ms`, `cost_basis`, `cost_usd`, `fallback_used`, `recorded_at`). Raw prompts, incident narratives, and analyst notes are strictly prohibited in metering tables.

---

## 3. Metering Record Contract (`ai_metering_record_v1`)

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `idempotency_key` | `string (UUID / SHA-256)` | Yes | Unique per inference attempt within `tenant_key` |
| `tenant_key` | `string` | Yes | Server-resolved tenant slug (never trusted from raw client input) |
| `actor_sub` | `string` | Yes | OIDC subject identifier of the authenticated analyst or service principal |
| `feature_code` | `enum` | Yes | `alert_triage`, `case_summary`, `sigma_draft`, `ioc_enrichment`, `forensic_brief` |
| `model_id` | `string` | Yes | Registry model ID (e.g., `govshield-sec-llm-8b`, `govshield-rule-playbook-v1`) |
| `model_version` | `string` | Yes | Immutable artifact tag / digest reference |
| `execution_mode` | `enum` | Yes | `local_vllm`, `local_ollama`, `deterministic_fallback`, `approved_external_enclave` |
| `prompt_tokens` | `integer >= 0` | Yes | Token count after PII redaction and context trimming |
| `completion_tokens` | `integer >= 0` | Yes | Generated structured output token count |
| `gpu_ms` | `integer >= 0` | Yes | Wall-clock GPU execution duration (0 for deterministic fallback) |
| `cost_basis` | `enum` | Yes | `measured_cost_usd` \| `estimated_cost_usd` \| `zero_local_rule` |
| `cost_usd` | `numeric(12,6)` | Yes | Computed attribution amount in USD equivalent (convertible to BDT in reporting) |
| `cache_hit` | `boolean` | Yes | `true` when served from sanitized semantic/exact cache (`gpu_ms = 0`) |
| `recorded_at` | `timestamptz` | Yes | UTC commit timestamp |

---

## 4. Rate Card & Tenant Quota Enforcement

### 4.1 Budget Tiers & Soft/Hard Guardrails
Each agency tenant is provisioned with configurable monthly token and GPU-hour envelopes stored in tenant governance configuration:

| Threshold | Automated Platform Action | Operator Notification |
| :--- | :--- | :--- |
| **75% Monthly Envelope** | Advisory threshold flag raised; normal inference continues | Alert dispatched to Agency Admin & FinOps lead |
| **90% Monthly Envelope** | Non-critical bulk summaries deprioritized in inference queue; SEV-1/SEV-2 triage retains priority | Escalation notice to Agency CISO + Platform SRE |
| **100% Hard Envelope** | Automatic graceful degradation to `zero_local_rule` deterministic playbooks (`HTTP 200` with `fallback_used=true`) | Hard-cap audit event logged; emergency override requires dual-control approval |

### 4.2 Cache & Fallback Cost Avoidance Tracking
The FinOps reporting layer calculates **Cost Avoided** across two categories:
1. **Deterministic Fallback Savings:** Requests served by `govshield-rule-playbook-v1` during overload or kill-switch windows.
2. **Sanitized Cache Hits:** Repeated identical advisory lookups (strictly excluding requests where `injection_detected = true` or `data_classification = L5`).

---

## 5. Monthly Reconciliation & Audit Workflow

### Step 1: Extract Tenant-Scoped Monthly Rollup
```sql
SELECT
  tenant_key,
  model_id,
  cost_basis,
  COUNT(*) AS request_count,
  SUM(prompt_tokens) AS total_prompt_tokens,
  SUM(completion_tokens) AS total_completion_tokens,
  SUM(gpu_ms) AS total_gpu_ms,
  ROUND(SUM(cost_usd), 4) AS total_cost_usd
FROM ai_usage_metering
WHERE recorded_at >= date_trunc('month', now() - interval '1 month')
  AND recorded_at <  date_trunc('month', now())
GROUP BY tenant_key, model_id, cost_basis
ORDER BY tenant_key, total_cost_usd DESC;
```

### Step 2: Cross-Check Against Inference Audit Digests
Compare total `request_count` in `ai_usage_metering` against `ai_inference_audit_events` for the same UTC window:
- Variance threshold: **0.0%** for committed non-aborted requests.
- Any variance `> 0` triggers a FinOps reconciliation ticket to inspect crashed workers, dead-lettered NATS metering events, or database connection resets.

### Step 3: Archive Reconciliation Manifest
Export the signed CSV/JSON reconciliation bundle with its SHA-256 digest into the agency's governance vault for quarterly National Audit Directorate review.

---

## 6. Operational Troubleshooting

| Symptom | Likely Root Cause | Remediation |
| :--- | :--- | :--- |
| Duplicate key logs on `ai_usage_metering` | Client/worker retry with identical `idempotency_key` | Expected idempotent behavior (`created=False`); confirm retry rate is not caused by upstream timeout misconfiguration |
| Sudden spike in `zero_local_rule` records | GPU node pressure, vLLM OOM, or active AI Kill Switch | Inspect `rejected_gpu_pressure_total`, `rejected_queue_full_total`, and `soc.ai_kill_switch_controls` |
| High `prompt_tokens` per alert | Unbounded raw log attachment bypassing context truncation | Enforce max context truncation ceiling in `services/api/app/ai/` and verify PII redactor runs pre-tokenization |
| Missing tenant rows in summary | Query executed without tenant RLS context or wrong UTC range | Verify `SET LOCAL app.current_tenant_id` and UTC month boundaries |
