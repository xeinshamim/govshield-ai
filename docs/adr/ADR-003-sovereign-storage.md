# ADR-003: Sovereign Storage Stack (PostgreSQL 16 + TimescaleDB + MinIO Object Lock)

- **Status:** Accepted (Phase 2 Foundation — Reconciled through Phase 11)
- **Date:** 2026-12-12
- **Decision Makers:** CTO & Chief Architect, Database Architect, Digital Forensics Lead
- **Related ADRs:** `ADR-002` (NATS JetStream), `ADR-009` (WORM Merkle Anchoring & Cold Tier), `ADR-022` (TimescaleDB Migration Gating)

---

## 1. Context & Sovereignty Requirements

National SOCs, central banks, and government ministries impose four strict storage requirements that generic SaaS cloud databases cannot satisfy in sovereign or air-gapped environments:

1. **Cryptographically Enforced Multi-Tenant Isolation:** Even if an application bug omits a `WHERE tenant_id = ?` clause, the database engine itself must block cross-tenant reads and writes.
2. **Court-Admissible Tamper-Evident Audit Logging (WORM):** Audit records and custody handovers must be append-only, hash-chained, and protected against modification or deletion by runtime application credentials.
3. **High-Compression Time-Series Telemetry Retention:** Security events (`security_events` / `telemetry_events`) must support rapid time-range queries, automatic compression after 7 days, and automated hot-tier retention drop after 365 days without degrading relational control-plane tables.
4. **Binary Forensic Evidence Preservation:** Raw memory dumps, disk images, full PCAPs, and signed court dossiers must never bloat transactional PostgreSQL WAL logs; they require S3-compatible Object Lock (`COMPLIANCE`/`GOVERNANCE`) storage hosted strictly inside national datacenters.

---

## 2. Decision

Standardize sovereign persistence on a two-engine, zero-external-cloud stack:

1. **PostgreSQL 16 + TimescaleDB Extension:**
   - Stores relational control-plane state (`tenants`, `agents`, `alerts`, `cases`, `detection_rules`, `human_approval_requests`, `cii_assets`, `soc.ai_kill_switch_controls`).
   - Enforces **Mandatory Row-Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`)** with explicit `USING` and `WITH CHECK` predicates evaluated via `govshield_active_tenant_uuid()` under non-superuser `NOBYPASSRLS` runtime roles (`govshield_app`, `govshield_runtime`).
   - Enforces **WORM append-only audit ledgers** (`audit_logs`, `worm_audit_ledger`, `soc.ai_kill_switch_audit`) guarded by immutability triggers (`audit_log_immutable()` / `trg_audit_logs_immutable`) and verified via `SELECT * FROM verify_audit_worm_chain();`.
   - Uses **TimescaleDB hypertables** for `security_events` (1-day chunks, 7-day automatic compression segmented by `(tenant_id, event_type)`, 365-day hot retention policy; optional ClickHouse cold tier defined in `ADR-009`).
2. **MinIO Sovereign Object Storage (S3 Object Lock):**
   - Stores all raw forensic binaries, PCAPs, memory images, and bilingual PDF/JSON incident dossiers via `src/server/storage/wormObjectStore.ts` and Track A object storage clients.
   - Enforces `COMPLIANCE` / `GOVERNANCE` Object Lock retention and Legal Hold flags. PostgreSQL stores only the immutable object URI, `SHA-256` digest, size, and retention metadata.
   - Fails closed in `NODE_ENV=production` if `GOVSHIELD_S3_ENDPOINT` is unconfigured (unless an explicit non-sovereign pilot waiver is declared).

---

## 3. Schema Governance & Immutability

- **Checksum-Locked Forward-Only Migrations:** Baseline migrations `001`–`016` (`CHECKSUMS.sha256`) and additive migrations `017`–`022` (`CHECKSUMS_ADDITIVE.sha256`) are strictly forward-only and verified by `bash database/verify_migration_checksums.sh`.
- **Zero-Orphan RLS Verification:** Every migration execution asserts `SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;` returns `0` rows.

---

## 4. Consequences & Operational Targets

- **Simplified Air-Gap Operations:** Consolidating relational state, WORM audit chains, and time-series telemetry inside PostgreSQL 16 + TimescaleDB eliminates maintaining separate Elasticsearch/OpenSearch clusters during pilot and mid-scale sovereign deployments.
- **Defense-in-Depth Isolation:** Database-enforced `NOBYPASSRLS` protects agency confidentiality even under application-layer query defects.
- **Disaster Recovery Targets:** Encrypted backup/restore workflows (`infrastructure/dr/backup-sovereign-state.sh` and `restore-sovereign-state.sh`) target **RPO <= 15 minutes** (with continuous WAL archiving; `<= 6 hours` via scheduled encrypted snapshots) and **RTO <= 30–60 minutes**, with mandatory fail-closed `verify_audit_worm_chain()` verification on restore.
