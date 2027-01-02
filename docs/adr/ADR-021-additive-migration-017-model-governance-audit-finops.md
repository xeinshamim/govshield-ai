# ADR-021: Additive Migration 017 for Licensing, Model Governance, Hash-Chained AI Audit & FinOps

- **Status:** Accepted (Phase 1 & 6 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — Data Architecture

---

## 1. Context

Existing protected PostgreSQL migrations `001`–`016` are cryptographically pinned in `database/migrations/CHECKSUMS.sha256` and verified by `bash database/verify_migration_checksums.sh`. Historical migrations must NEVER be rewritten silently. Enterprise offline licensing (`ADR-018`), model lifecycle governance (model cards, shadow/canary rollouts per `ADR-019`), tamper-evident AI inference audit records, and tenant AI FinOps metering require persistent, RLS-isolated relational tables.

## 2. Requirements

1. Preserve the immutable 16-entry `001`–`016` checksum baseline in `database/migrations/CHECKSUMS.sha256`.
2. Enforce strict tenant isolation (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) across every tenant-scoped table.
3. Guarantee zero raw prompts, raw endpoint telemetry, or unredacted PII are stored in AI inference audit tables.
4. Support idempotent usage metering and clear separation between measured vs estimated infrastructure costs.

## 3. Architectural Decision

1. **Strictly Additive Migration (`017`):**
   - Introduce `database/migrations/017_enterprise_ip_ai_governance_finops.sql` and pin its SHA-256 digest in `database/migrations/CHECKSUMS_ADDITIVE.sha256` so the `001`–`016` baseline remains untouched.
2. **Tenant-Isolated Relational Tables (`ENABLE` + `FORCE ROW LEVEL SECURITY`):**
   - `licenses` — active and historical verified `GS2` license entitlements, hardware binding fingerprint hash, `kid`, expiry, and revocation status.
   - `license_revocations` — revoked `license_id` / `kid` entries with reason, actor, and timestamp.
   - `model_cards` — versioned model cards documenting intended use, limitations, evaluation score summaries, safety classifications, and human approval status.
   - `model_rollouts` — shadow mode and canary progression state (`5%`, `25%`, `100%`), rollback triggers, and dual-control approval references.
   - `ai_inference_audit_events` — append-only, SHA-256 hash-chained (`prev_hash`, `entry_hash`) AI inference audit records compatible with RFC 6962 `merkle.py` batch anchoring. **Stores ONLY cryptographic digests and structured metadata — never raw prompts, raw telemetry, or unredacted PII.**
   - `ai_usage_metering` — idempotent (`idempotency_key` unique per tenant) token and compute metering separating `measured_cost_usd` from `estimated_cost_usd`.
3. **Database-Layer Immutability Enforcement:**
   - Attach `BEFORE UPDATE OR DELETE` immutability triggers blocking mutation on `ai_inference_audit_events` to preserve forensic tamper evidence.
4. **Backward Compatibility with Migration `011`:**
   - Keep `ai_governance_audit_ledger` (Migration `011`) untouched and cross-referenceable via `audit_id`, `prompt_context_sha256`, and `output_sha256`.

## 4. Security & Tenant Isolation

- All new tenant tables bind `USING` and `WITH CHECK` policies to `public.govshield_active_tenant_uuid()` (fail-closed when GUC is unset).
- Application runtime roles must hold `NOBYPASSRLS` so compromised application queries cannot bypass PostgreSQL row policies.

## 5. Verification & Rollback Strategy

- **Verified Locally:** Checksum pinning and ledger integrity verified via `bash database/verify_migration_checksums.sh` (all 22 migrations locked).
- **External Gate:** Live PostgreSQL 16 execution and `NOBYPASSRLS` cross-tenant isolation drills require a live PostgreSQL 16 cluster and remain tracked as `BLOCKED` inside the sandbox.
- **Rollback:** Because `017` introduces only new tables and triggers without altering `001`–`016`, rollback in pre-production environments drops the six new tables cleanly without affecting core SOC or alert data.
