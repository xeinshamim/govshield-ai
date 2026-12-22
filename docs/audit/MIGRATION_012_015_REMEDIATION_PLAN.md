# Implementation Proposal: Remediating Protected Migrations 012 & 015 (`PostgreSQL 16 + TimescaleDB 2.x`)

- **Status:** `PROPOSED — AWAITING EXPLICIT USER APPROVAL` (No changes made to `001`–`016` or `CHECKSUMS.sha256`)
- **Related ADR:** `docs/adr/ADR-022-timescaledb-rls-and-soc-guc-migration-remediation.md`

---

### A. Task Understanding
Remediate three execution and RLS compliance defects discovered during live testing against PostgreSQL `16.16` + TimescaleDB `2.32.3` so that `database/migrate.sh`, additive `017`, and `database/tests/verify_postgres_rls_isolation.sql` execute cleanly end-to-end on both fresh installations and existing staging databases without weakening Row-Level Security.

### B. Existing Architecture Analysis
- `database/migrate.sh` executes every `database/migrations/*.sql` file sequentially under a PostgreSQL advisory lock (`847291042026`).
- `database/verify_migration_checksums.sh` and `src/server/__tests__/productionReadinessContracts.test.ts` pin exact SHA-256 hashes of `001`–`016` in `database/migrations/CHECKSUMS.sha256`.
- Live PG `16.16` execution surfaced:
  1. `012_timescaledb_retention_and_migration_ledger.sql:25` fails (`ERROR: columnstore cannot be used on table with row security`) because `004:176` already enabled `FORCE ROW LEVEL SECURITY` on `security_events`.
  2. `015_governance_kill_switch_and_device_registry.sql:176` (and `016:249`) fails (`ERROR: function soc.govshield_active_tenant_uuid() does not exist`) because `004` and `013` defined the function in `public`, not `soc`.
  3. `verify_postgres_rls_isolation.sql:96` fails (`3 critical soc.* tables lack ENABLE+FORCE ROW LEVEL SECURITY`) because `015` omitted RLS enablement/policies on `soc.ai_kill_switch_controls`, `soc.critical_action_proposals`, and `soc.governance_policies`.

### C. Proposed Architecture (Minimal Re-Pin + Strictly Additive `018`)
1. **Surgical Update + Re-Pin of `012`:** Preserve `FORCE ROW LEVEL SECURITY` on `security_events` at all times. Guard `ALTER TABLE security_events SET (timescaledb.compress, ...)` and `add_compression_policy` behind an explicit check verifying `relrowsecurity = FALSE` (with an explicit `RAISE NOTICE`), keeping 1-day chunk interval tuning, 365-day retention policy, and `v_rls_policy_audit` active.
2. **Surgical Update + Re-Pin of `013`:** Add `CREATE OR REPLACE FUNCTION soc.govshield_active_tenant_uuid() RETURNS UUID LANGUAGE SQL STABLE AS $$ SELECT public.govshield_active_tenant_uuid(); $$;` and `GRANT EXECUTE` to `govshield_app`, `govshield_analyst`, `govshield_auditor`, and `govshield_runtime`. Leave `015` and `016` byte-identical.
3. **New Additive Migration `018_soc_rls_hardening_and_remediation.sql`:**
   - Idempotently ensures `soc.govshield_active_tenant_uuid()` exists (even on partially migrated environments).
   - Enables and forces `ROW LEVEL SECURITY` with explicit `USING` + `WITH CHECK` policies on:
     - `soc.ai_kill_switch_controls`
     - `soc.critical_action_proposals`
     - `soc.governance_policies`
   - Pinned in `database/migrations/CHECKSUMS_ADDITIVE.sha256` (keeping `CHECKSUMS.sha256` strictly at 16 entries for `001`–`016`).

### D. Affected Files (Upon Approval)
| File | Current Responsibility | Proposed Modification | Reason |
|---|---|---|---|
| `database/migrations/012_timescaledb_retention_and_migration_ledger.sql` | Configures TimescaleDB compression & retention | Guard `timescaledb.compress` when `relrowsecurity = TRUE` | Prevents PG16/TimescaleDB failure without weakening RLS |
| `database/migrations/013_fix_migration_010_rls_and_guc.sql` | Hardens `public.govshield_active_tenant_uuid()` & RLS policies | Add `soc.govshield_active_tenant_uuid()` alias + grants | Fixes `015` & `016` fresh install without editing `015`/`016` |
| `database/migrations/CHECKSUMS.sha256` | SHA-256 baseline for `001`–`016` | Update lines for `012` and `013` only (`16` entries preserved) | Reflect approved remediation of `012` and `013` |
| `database/migrations/018_soc_rls_hardening_and_remediation.sql` *(New)* | N/A | `ENABLE` + `FORCE RLS` + policies on 3 `soc.*` tables | Satisfies `verify_postgres_rls_isolation.sql` & cross-tenant isolation |
| `database/migrations/CHECKSUMS_ADDITIVE.sha256` | SHA-256 baseline for additive migrations (`017`) | Append `018` SHA-256 | Integrity protection for `018` |
| `docs/adr/ADR-022-timescaledb-rls-and-soc-guc-migration-remediation.md` | Proposed ADR | Mark `Accepted` after execution | Audit traceability |

### E. Database Changes & Rollback Strategy
- **Tables modified (additive in `018`):** `soc.ai_kill_switch_controls`, `soc.critical_action_proposals`, `soc.governance_policies` (`ENABLE` + `FORCE RLS` + `CREATE POLICY`).
- **Pre-migration safety:** Run `GOVSHIELD_PRE_MIGRATION_BACKUP=1` via `database/migrate.sh` to create a SHA-256-verified `pg_dump` snapshot before applying.
- **Rollback:** Drop the three `018` policies/`FORCE RLS` only under documented emergency break-glass, or restore pre-migration snapshot.

### F & G & H. API / Backend / Frontend Impact
- **None:** `set_request_tenant_context_v2` and Python/TypeScript persistence adapters continue setting `app.current_tenant_id`, `app.current_org_id`, `app.current_tenant_key`, and `app.current_role`. Zero API/UI route changes required.

### I. Security Analysis
- Never disables RLS on `security_events` to satisfy TimescaleDB compression.
- Enforces `FORCE ROW LEVEL SECURITY` + `WITH CHECK` on all 3 previously un-enforced `soc.*` governance tables, closing superuser-role bypass risk for `govshield_runtime`.
- Preserves WORM immutability triggers (`014`, `015`, `017`).

### J. Testing Strategy
1. `bash database/verify_migration_checksums.sh` (verifies `001`–`016` and additive `017`–`018`).
2. `DATABASE_URL=... bash database/migrate.sh` on clean PostgreSQL `16.16` + TimescaleDB `2.32.3` (including post-migration zero-orphan-policy and zero-`NULL WITH CHECK` assertions across `public` and `soc`).
3. `psql ... -f database/tests/verify_postgres_rls_isolation.sql` (must emit `POSTGRES_RLS_ISOLATION_SUITE_PASSED`).
4. `npm test` (verifies `productionReadinessContracts.test.ts` 16-entry `CHECKSUMS.sha256` contract).

### K. Implementation Sequence (After Explicit Approval)
1. Update `012` and `013`; create `018`.
2. Re-pin `012` & `013` hashes in `CHECKSUMS.sha256` and pin `018` in `CHECKSUMS_ADDITIVE.sha256`.
3. Execute live PostgreSQL `16.16` + TimescaleDB `2.32.3` migration & `verify_postgres_rls_isolation.sql` (plus `017` RLS inspection).
4. Re-run `npm test` and update `PRODUCTION_SECURITY_VERIFICATION_MATRIX.md` & `ADR-022` to `Accepted`.

---
**STOPPING HERE FOR APPROVAL:** No historical migration (`001`–`016`) or `CHECKSUMS.sha256` entry has been modified.
