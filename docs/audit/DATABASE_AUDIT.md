# GovShield AI — Database & Multi-Tenant Isolation Audit

- **Audit Date:** 2026-12-16
- **Schema Scope:** PostgreSQL 16 + TimescaleDB Migrations `001_initial_sovereign_schema.sql` through `013_fix_migration_010_rls_and_guc.sql`
- **Local Verification Status:** SQL RLS Suite & CI Wiring **`PASS`** | Live PostgreSQL 16 Execution **`BLOCKED` (`psql`/PostgreSQL absent in container)**

## 1. Verified Schema & RLS Controls
- **Additive Migration Discipline:** All 13 numbered migrations (`001..013`) are present; Migration `013_fix_migration_010_rls_and_guc.sql` is transactionally framed (`BEGIN; ... COMMIT;`), hardens `govshield_active_tenant_uuid()` against malformed non-UUID GUC strings (fail-closed to `NULL`), adds `soc.set_request_tenant_context_v2(uuid, text, uuid)`, and applies explicit `USING` + `WITH CHECK` policies with `FORCE ROW LEVEL SECURITY` across all 7 Migration 010 tables.
- **Least-Privilege Application Role:** Migration `004` defines `govshield_app` with `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`; Migration `013` grants scoped access to Migration 010/011 tables and `soc.set_request_tenant_context_v2`.

## 2. Phase 4 Real PostgreSQL `NOBYPASSRLS` Cross-Tenant Test Suite (New)
To close Discrepancy `D-03`, created:
- `database/tests/verify_postgres_rls_isolation.sql` (wrapped in `BEGIN; ... ROLLBACK;`)
- `database/tests/run_postgres_rls_tests.sh` (fails loudly if `psql` or `DATABASE_URL` is absent — never substitutes SQLite or mocks)

**Assertions Executed Under `SET LOCAL ROLE govshield_app`:**
1. Role invariant check (`rolsuper = false`, `rolbypassrls = false`) and catalog check (`relrowsecurity = true AND relforcerowsecurity = true`).
2. Empty tenant context returns `0` rows (fail-closed).
3. SQL injection / malformed UUID GUC (`' OR '1'='1` / `not-a-valid-uuid`) resolves `govshield_active_tenant_uuid() IS NULL` and returns `0` rows.
4. Tenant A `SELECT` returns only Alpha rows (`0` Beta rows).
5. Tenant A cross-tenant `INSERT` targeting Beta fails with `SQLSTATE 42501` (`insufficient_privilege`) enforced by `WITH CHECK`.
6. Tenant A cross-tenant `UPDATE` and `DELETE` targeting Beta affect `0` rows.
7. Tenant A same-tenant `INSERT` and `UPDATE` succeed cleanly.
8. Tenant B `SELECT` sees untampered Beta rows and `0` Alpha rows.
9. `verify_audit_worm_chain()` reports `0` invalid links.

## 3. CI Integration & Remaining Gate
- `.github/workflows/ci-platform.yml` (`postgres-migrations-and-rls` job) executes `bash database/tests/run_postgres_rls_tests.sh` against real `timescale/timescaledb:latest-pg16` immediately after applying migrations `001..013`.
- **Gate Required for Controlled Pilot:** Capture green CI run log of `postgres-migrations-and-rls` on a real PostgreSQL 16 + TimescaleDB service container.
