# GovShield AI — Database Schema & Data Models

This document details the reconciled PostgreSQL 16 + TimescaleDB schema architecture (`database/migrations/` `001`–`016` checksum-protected + `017`–`022` additive), unified Row-Level Security (RLS) enforcement, TimescaleDB retention/compression policies, and WORM cryptographic audit verification.

---

## 1. Multi-Tenant Architecture & Unified Row-Level Security (RLS)

All tenant-scoped tables enforce PostgreSQL Row-Level Security with both `USING` and `WITH CHECK` predicates backed by the unified helper function `govshield_active_tenant_uuid()` (defined in `004_security_audit_hardening.sql`), which resolves either `app.current_tenant_id` or legacy `app.tenant_id` safely inside the active transaction:

```sql
-- Enable Row Level Security on tenant-bound tables
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE telemetry_events ENABLE ROW LEVEL SECURITY;

-- Example explicit USING + WITH CHECK tenant isolation policy
CREATE POLICY tenant_isolation_policy ON alerts
    FOR ALL
    USING (tenant_id = govshield_active_tenant_uuid())
    WITH CHECK (tenant_id = govshield_active_tenant_uuid());
```

Application sessions MUST bind tenant context per transaction:
```sql
SET LOCAL app.current_tenant_id = '11111111-1111-4111-8111-111111111111';
```

### Zero-Orphan RLS Audit View (`012_timescaledb_retention_and_migration_ledger.sql`)
Every migration run validates that no RLS-enabled table is left without policies:
```sql
SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;
-- Must return 0 rows in staging and production
```

---

## 2. Core Tables & Domain Coverage (`001` – `022`)

- **Foundation & Governance (`001`–`005`)**: `tenants`, `telemetry_events` (TimescaleDB hypertable), `alerts`, `audit_logs` / `worm_audit_ledger`, `human_approval_requests` (4-eyes dual-control), and enterprise organizational governance models.
- **National CII Asset Registry (`006`)**: `cii_assets`, `asset_authorizations`, and verification provenance records (all protected by explicit tenant RLS policies).
- **SOC / SIEM & Detection Lifecycle (`007`–`008`)**: Normalized OCSF 1.1 events, correlation incidents, Sigma rule versions, positive/negative test runs, and signed deployment releases.
- **Forensics, SOAR, Governance & Cases/ASM (`009`–`011`)**: Forensic evidence custody chains, SOAR playbook executions, CII/Banking compliance sign-offs, passive OT telemetry observations, security cases, and ASM discovery findings.
- **Migration Checksum Ledger (`012`)**: `schema_migrations (version PRIMARY KEY, checksum_sha256 TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL, applied_by TEXT NOT NULL)` managed by `./database/migrate.sh` (see `ADR-022` for TimescaleDB gating remediation plan).
- **RLS Hardening, Governance Kill Switch & Canonical Views (`013`–`016`)**: Enforces explicit RLS `WITH CHECK` predicates (`013`), WORM immutability & non-superuser runtime role `govshield_app` (`014`), AI kill switch & device/license registry (`015`), and canonical cross-module views (`016`).
- **Additive Enterprise Extensions (`017`–`022`)**: Strictly additive RLS-enforced tables pinned independently in `database/migrations/CHECKSUMS_ADDITIVE.sha256`: enterprise IP, AI model manifests & FinOps (`017`), portal/module RBAC assignments (`018`), assurance evidence (`019`), federated risk benchmarking (`020`), multi-SIEM Sigma transpilation (`021`), and SOC RLS hardening (`022`).

---

## 3. WORM Cryptographic Hash Chain Verification

Updates and deletes on `audit_logs` / `worm_audit_ledger` are blocked by append-only database triggers. Integrity across every tenant chain is verified on demand and automatically after every DR restore drill:

```sql
SELECT * FROM verify_audit_worm_chain() WHERE NOT is_valid;
-- Must return 0 rows
```

Large forensic evidence binaries are never stored in transactional PostgreSQL columns; they are written to MinIO/S3 Object Lock (`COMPLIANCE` mode) via `src/server/storage/wormObjectStore.ts` with only URI, SHA-256 digest, and retention metadata stored in PostgreSQL.

---

## 4. TimescaleDB Hypertable & Indexing Policies (`012`)

- **Chunk Time Interval**: `1 day` on `security_events`.
- **Compression Policy**: Automatically compresses chunks older than `7 days` (`segmentby = 'tenant_id, event_type'`).
- **Retention Policy**: Automatically drops hot `security_events` chunks older than `365 days` (audit WORM records remain exempt; cold forensic archives reside in MinIO S3 Object Lock).
- **Primary Operational Indexes**: `(tenant_id, occurred_at DESC)` on telemetry/alerts and unique sequence/hash indexes on WORM audit chains.
