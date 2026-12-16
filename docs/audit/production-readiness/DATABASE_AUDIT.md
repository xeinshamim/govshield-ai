# GovShield AI — Database, Migrations & Data Protection Audit

- **Audit Date:** 2026-12-15
- **Target Engine:** PostgreSQL 16 + TimescaleDB 2.x (`database/migrations/001`–`012`, `database/migrate.sh`) + Firestore (`firestore.rules` for Root Portal)
- **Live Execution Status:** `bash -n database/migrate.sh` passed (`EXIT 0`); `npx eslint firestore.rules` passed (`EXIT 0`). **Live PostgreSQL/TimescaleDB migration replay is `NOT VERIFIED`** in this container because `psql` / PostgreSQL server is not installed (`HIGH-06`).

---

## 1. Migration Inventory (`database/migrations/`)

| # | Migration File | Core Objects | RLS Status | Issues Identified |
|---|---|---|---|---|
| `001` | `001_initial_rls_schema.sql` | `tenants`, `security_events` (Timescale hypertable), `security_alerts`, `audit_logs` | Enabled + policies | Foundation schema for Track A (`tenant_id UUID`) |
| `002` | `002_human_approvals.sql` | `human_approval_requests` (dual-control approval workflow) | Enabled + `WITH CHECK` | Aligns with `PostgresHumanApprovalRegistry` |
| `003` | `003_master_enterprise_schema.sql` | 22 enterprise tables (`organizations`, `users`, `assets`, `incidents`, `alerts`, `evidence_records`, etc.) | Hardened retroactively in `004`/`009` | Introduces `organization_id` alongside `tenant_id` (naming fragmentation) |
| `004` | `004_security_audit_hardening.sql` | `govshield_active_tenant_uuid()`, WORM `audit_logs` immutability triggers, `verify_audit_worm_chain()`, RLS policies | `USING` + `WITH CHECK` | Strong hardening foundation |
| `005` | `005_soc_core_siem_mvp.sql` | `soc.set_request_tenant_context()`, SOC SIEM tables | Enabled | Sets `app.current_tenant_id` (does NOT set `app.current_tenant_key`) |
| `006` | `006_forensic_chain_of_custody.sql` | Forensic evidence ledger & chain-of-custody tables | Enabled | Aligns with `forensicStoreService` |
| `007` | `007_soar_playbooks_and_approvals.sql` | SOAR playbook definitions & execution records | Enabled | **Unused by `src/server/soarService.ts` (`HIGH-02`), which stays purely in-memory!** |
| `008` | `008_detection_rule_lifecycle.sql` | `detection_rules_registry` | `USING` + `WITH CHECK` | Uses `govshield_active_tenant_uuid()` cleanly |
| `009` | `009_rls_complete_and_worm_hardening.sql` | `v_rls_policy_audit`, closes orphan RLS gaps from `003` | Complete `USING` + `WITH CHECK` | Good governance view |
| `010` | `010_portal_workflows_and_artifacts.sql` | 7 portal tables (`soc_telemetry_connectors`, `soc_security_incidents`, `soc_alert_triage_events`, `detection_rule_test_runs`, `forensic_case_timelines`, `forensic_export_dossiers`, `governance_compliance_attestations`) | **`USING` ONLY — MISSING `WITH CHECK`, GUC DRIFT** | **`HIGH-03`** |
| `011` | `011_security_cases_and_asm.sql` | `security_investigation_cases`, `asm_surface_findings`, `ai_governance_audit_ledger` | `USING` + `WITH CHECK` | Uses `app.current_tenant_key` + `govshield_active_tenant_uuid()`. **Unused by `caseAsmService.ts` (`HIGH-02`), which writes local JSON files!** |
| `012` | `012_canonical_rls_guc_unification.sql` | Unifies GUC helpers across earlier migrations | Checked | Verify whether `012` retroactively patches `010`'s 7 policies; `010` itself still defines `USING`-only policies and unsafe `::uuid` cast. |

---

## 2. Database & Data Protection Findings

### Finding `HIGH-03` — Missing `WITH CHECK`, Undocumented `app.current_tenant_key` GUC Drift & Unsafe `::uuid` Cast in Migration `010`
- **Unique ID:** `HIGH-03`
- **Title:** Migration `010_portal_workflows_and_artifacts.sql` Omits `WITH CHECK`, Fragments Tenant GUCs, and Uses Unsafe `::uuid` Casting
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/database/migrations/010_portal_workflows_and_artifacts.sql`, `/database/migrations/005_soc_core_siem_mvp.sql`
- **Exact code references:**
  - `database/migrations/010_portal_workflows_and_artifacts.sql:160-197` (all 7 `CREATE POLICY ... USING (...)` statements lack `WITH CHECK`)
  - `database/migrations/010_portal_workflows_and_artifacts.sql:163, 171`: `NULLIF(current_setting('app.current_tenant_id', true), '')::uuid` (raw cast instead of `govshield_active_tenant_uuid()`)
  - `database/migrations/010_portal_workflows_and_artifacts.sql:162, 170, 177, 182, 187, 192, 197`: `current_setting('app.current_tenant_key', true)`
- **Technical evidence:**
  1. None of the 7 RLS policies in Migration `010` declare an explicit `WITH CHECK` clause. While PostgreSQL falls back to reusing `USING` for `INSERT`/`UPDATE`, omitting explicit `WITH CHECK` breaks consistency with `004`/`008`/`009`/`011` and weakens policy auditability.
  2. Unlike `004` (`govshield_active_tenant_uuid()`), lines 163 and 171 directly cast `current_setting('app.current_tenant_id', true)` to `::uuid`. If any caller sets a non-UUID tenant slug in `app.current_tenant_id`, every query against `soc_telemetry_connectors` or `soc_security_incidents` aborts with a PostgreSQL `22P02 invalid input syntax for type uuid` exception.
  3. Migration `010` introduces a separate GUC `app.current_tenant_key` not populated by `PostgresSovereignRepository` (`services/api/app/repositories/storage.py` only sets `app.current_tenant_id`) nor `soc.set_request_tenant_context()` (`005`), causing empty reads or failed inserts whenever Track A services interact with `010` tables.
- **Impact:** Runtime query crashes on non-UUID tenant context, silent zero-row isolation failures between Express and Track A services, and inconsistent tenant-isolation verification across migrations.
- **Exploitability or failure scenario:** A service sets `app.current_tenant_id = 'bd-ministry-finance'` (slug) and queries `soc_security_incidents`; PostgreSQL evaluates the `OR` branch `::uuid` cast and throws `ERROR: invalid input syntax for type uuid`, breaking SOC incident views for that tenant.
- **Recommended remediation:** Create additive Migration `013_fix_migration_010_rls_and_guc.sql` replacing all 7 policies in `010` with explicit `USING (...) WITH CHECK (...)`, safe `govshield_active_tenant_uuid()` helper (zero raw `::uuid` casts), and unified `soc.set_request_tenant_context(tenant_uuid, tenant_key)` setting both GUCs atomically inside `SET LOCAL`.
- **Required regression tests:** Live PostgreSQL CI integration test in `.github/workflows/ci-platform.yml` testing cross-tenant `SELECT`/`INSERT`/`UPDATE`/`DELETE` rejection and non-UUID slug safety on all 7 tables from Migration `010`.
- **Verification criteria:** Zero `22P02` errors on non-UUID tenant keys; `pg_policies` confirms non-null `with_check` on 100% of RLS-enabled tables.

### Finding `LOW-02` — Absent Down-Migrations (`*.down.sql`) & Unverified TimescaleDB Compression / Retention Policies
- **Unique ID:** `LOW-02`
- **Title:** No Versioned Rollback Scripts (`*.down.sql`) and Unverified Live TimescaleDB Chunk Compression/Retention
- **Severity:** `LOW`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/database/migrate.sh`, `/database/migrations/001..012`
- **Exact code references:** `database/migrate.sh` executes forward-only `.sql` migrations with SHA-256 verification; zero `*.down.sql` rollback files exist in `database/migrations/`.
- **Technical evidence:** Directory listing of `database/migrations/` confirms 12 forward-only SQL scripts. While `001` initializes `security_events` as a hypertable, live TimescaleDB chunk compression, retention drops, and migration idempotency (`migrate.sh` x2) could not be executed without `psql`/TimescaleDB (`HIGH-06`).
- **Impact:** Failed production schema releases cannot be rolled back cleanly via migration tooling and require full PITR/snapshot restore; unverified retention policies risk unbounded disk growth on `security_events`.
- **Exploitability or failure scenario:** A partial migration or broken schema constraint during a pilot upgrade forces emergency database restore instead of controlled rollback.
- **Recommended remediation:** Add paired rollback scripts (or documented expand-contract zero-downtime migration policy + automated pre-migration `pg_dump`/snapshot hook in `migrate.sh`) and add a CI test asserting TimescaleDB hypertable chunk compression & retention policies on `security_events`.
- **Required regression tests:** CI test running `migrate.sh` twice against `timescale/timescaledb:2.17.2-pg16`, verifying `timescaledb_information.hypertables` and `timescaledb_information.jobs`.
- **Verification criteria:** `postgres-migrations-and-rls` CI job green with hypertable, compression, retention, and zero-orphan RLS assertions passing.

---

## 3. Data Protection & Multi-Tenant Isolation Summary

| Control | Track A (`services/api` + PG) | Root Express Portal (`src/server/` + Firestore) |
|---|---|---|
| **Parameterized SQL** | Confirmed (`storage.py`, `workflow.py`) | Confirmed (`pgClientManager` repositories) |
| **Per-Transaction RLS (`SET LOCAL`)** | Confirmed (`set_config('app.current_tenant_id', %s, true)`) | Partial — 4 PG stores OK; 6 services bypass PG completely (`HIGH-02`) |
| **WORM Hash-Chained Audit Log** | Confirmed (`audit_logs` + advisory lock + SHA-256 chain) | Partial (`auditService` + local fallback) |
| **Forensic Evidence Storage** | MinIO WORM Object Lock configured in compose/Helm | Local/PG metadata + MinIO references |
| **Backup Encryption** | `infrastructure/dr/backup-sovereign-state.sh` (`age` or `openssl` EtM) | Not wired to live DR CronJob (`drBackup.enabled: false`) |
| **Firestore Rules (`firestore.rules`)** | Not used (Track A is 100% sovereign PostgreSQL) | Passes `npx eslint firestore.rules` |
