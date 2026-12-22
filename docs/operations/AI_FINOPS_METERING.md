# AI FinOps Metering & Reconciliation

- **Module:** `services/api/app/ai/finops.py`
- **Schema Table:** `ai_usage_metering` (Migration `017`, `UNIQUE (tenant_key, idempotency_key)`)
- **Contract:** `packages/contracts/schemas/ai_metering_record_v1.schema.json`

## Guarantees
- **No Double Counting:** Retries sharing the same `idempotency_key` within a tenant return `created=False` without incrementing totals.
- **Cost Transparency:** Separates `measured_cost_usd` (external/hardware metered), `estimated_cost_usd` (modeled), and `zero_local_rule` (deterministic Sigma fallback).
- **Tenant Confidentiality:** Summaries and reconciliation reports are strictly scoped by `tenant_id`.
