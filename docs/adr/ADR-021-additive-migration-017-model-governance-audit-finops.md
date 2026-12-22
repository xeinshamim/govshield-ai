# ADR-021: Additive Migration 017 for Licensing, Model Governance, Hash-Chained AI Audit & FinOps

- **Status:** Accepted (Phase 1 & 6 Implementation)
- **Date:** 2026-12-22
- **Owner:** GovShield AI Technologies — Data Architecture

## Context
Existing protected PostgreSQL migrations `001`–`016` are cryptographically pinned in `database/migrations/CHECKSUMS.sha256` and verified by `bash database/verify_migration_checksums.sh`. Historical migrations must NEVER be modified. Enterprise IP licensing, model lifecycle governance (model cards, shadow/canary rollouts), tamper-evident AI inference audit records, and tenant AI FinOps metering require persistent, RLS-isolated relational tables.

## Decision
1. Add a single strictly additive migration: **`database/migrations/017_enterprise_ip_ai_governance_finops.sql`** and pin its SHA-256 checksum in **`database/migrations/CHECKSUMS_ADDITIVE.sha256`** so `database/migrations/CHECKSUMS.sha256` remains strictly at the immutable 16-entry `001`–`016` baseline (zero modifications to `001`–`016`).
2. Create tenant-isolated tables with **`ENABLE ROW LEVEL SECURITY`** and **`FORCE ROW LEVEL SECURITY`**:
   - `licenses` — active/historical verified license entitlements, hardware binding fingerprint hash, `kid`, expiry, and revocation status.
   - `license_revocations` — revoked `license_id` / `kid` entries with reason, actor, and timestamp.
   - `model_cards` — versioned model cards (intended use, limitations, eval score summary, safety classification, approval status).
   - `model_rollouts` — shadow mode and canary progression state (`5%`, `25%`, `100%`), rollback reasons, and human approval references.
   - `ai_inference_audit_events` — append-only, hash-chained (`prev_hash`, `entry_hash`) AI inference audit records compatible with RFC 6962 `merkle.py` batch anchoring. **Stores ONLY digests and structured metadata — never raw prompts, raw telemetry, or unredacted PII.**
   - `ai_usage_metering` — idempotent (`idempotency_key` unique per tenant) token/compute usage and FinOps attribution separating `measured_cost_usd` from `estimated_cost_usd`.
3. Enforce immutability triggers blocking `UPDATE`/`DELETE` on `ai_inference_audit_events` to preserve tamper evidence at the database layer.
4. Keep `ai_governance_audit_ledger` (Migration `011`) untouched and cross-referenceable via `audit_id` / `prompt_context_sha256` / `output_sha256`.

## Verification Notes
Checksum verification executes locally via `bash database/verify_migration_checksums.sh`. Live PostgreSQL 16 execution and `RLS` cross-tenant isolation tests require an active PostgreSQL 16 instance and are marked `BLOCKED` inside the isolated sandbox.
