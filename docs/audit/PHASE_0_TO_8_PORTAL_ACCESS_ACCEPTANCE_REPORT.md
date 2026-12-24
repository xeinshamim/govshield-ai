# GovShield AI — Phases 0–8 Acceptance & Release Readiness Report

- **Date:** 2026-12-24
- **Architecture Decision:** `docs/adr/ADR-023-assigned-portal-access-and-command-architecture.md`
- **Overall Release Status:** **NOT DECLARED PRODUCTION-READY** — All in-scope code, security invariants, additive schema, and local automated tests pass, while live infrastructure, database RLS, IdP, Next.js sub-app build, Python runtime tests, and independent VAPT gates remain pending.

---

## 1. Phase-by-Phase Delivery Summary

| Phase | Scope | Status |
| :--- | :--- | :--- |
| Phase 0 | Baseline audit, migration checksum lock (`001–017`), ADR-023 design | **Complete & Approved** |
| Phase 1 | Additive Migration `018` (`soc.portal_assignments`, `soc.portal_assignment_audit_events`), repository, module grants, renewal lifecycle | **Complete & Approved** |
| Phase 2 | Backend authorization parity (Track B Express `v1Router.ts` + Track A FastAPI), fail-closed `401`/`403`, `/navigation`, `/me`, SSE scoping, `/admin/portal-assignments/:id/renew` | **Complete & Approved** |
| Phase 3 | Track B frontend assigned-portal-only UX, minimal loading/denied shells, gated SSE, command palette revalidation, expiry timers | **Complete & Approved** |
| Phase 4 | Track A frontend (`apps/console`), BFF renewal route, CSRF/Bearer enforcement, live session refresh, dynamic portal chrome | **Complete & Approved** |
| Phase 5 | Command Portal reorganization across 10 strategic domains, duplicate panel removal, legacy subpath relocation notices, live overview only | **Complete & Approved** |
| Phase 6 | Platform Admin workspace: OpenAPI renew docs, status/scope filters, summary KPIs, error surfacing, Emergency SoD guards, self-target revocation refresh, accountability metadata, removal of hardcoded tenant fallback | **Complete & Approved** |
| Phase 7 | Full test suite execution, test isolation fix for repeatable Phase 2/6 runs, migration checksum check, dependency audit, static security scan | **Complete (Executed 2026-12-24)** |
| Phase 8 | Documentation reconciliation, rollback verification procedure, honest release readiness dossier | **Complete (Executed 2026-12-24)** |

---

## 2. Migration Integrity & Rollback Plan

- **`database/migrations/CHECKSUMS.sha256` (`001–016`):** All **16/16 `OK`** (`sha256sum -c CHECKSUMS.sha256`).
- **`database/migrations/CHECKSUMS_ADDITIVE.sha256` (`017–018`):** All **2/2 `OK`** (`sha256sum -c CHECKSUMS_ADDITIVE.sha256`).
- **Additive Schema (`018_portal_module_assignments.sql`):** Introduces `soc.portal_assignments` and append-only `soc.portal_assignment_audit_events` with `FORCE ROW LEVEL SECURITY`, TTL constraint (`chk_portal_ttl_temporary`), Emergency Separation-of-Duties constraint (`chk_portal_emergency_sod`), and WORM mutation trigger.
- **Rollback Procedure (Controlled Staging/Prod):**
  1. Roll back application deployments (Track B Express, Track A FastAPI + Next.js Console) to the pre-Phase-1 release tag.
  2. Migration `018` tables are strictly additive and do not alter `001–017`; leave tables intact during emergency application rollback to preserve WORM forensic audit provenance.
  3. Only after formal governance sign-off and encrypted `pg_dump` archival, disable triggers and drop `soc.portal_assignments` and `soc.portal_assignment_audit_events` in a dedicated maintenance window.

---

## 3. Executed Verification Evidence (2026-12-24)

| Check | Command / Tool | Result |
| :--- | :--- | :--- |
| Track B Server Suite | `npx tsx --test src/server/__tests__/*.test.ts` | **143/144 initial run** (found non-idempotent fixed tenant ID in Phase 6 test across repeated runs); fixed with unique per-run tenant IDs & UIDs |
| Isolated Portal Access Suite (×2 consecutive runs) | `npx tsx --test src/server/__tests__/assignedPortalAccessControl.test.ts` | **8/8 PASS** (run 1) & **8/8 PASS** (run 2) — deterministic & cleaned |
| Track A Console & Corporate Web Tests | `npx tsx --test apps/console/tests/*.test.ts apps/corporate-web/tests/*.test.ts` | **41/41 PASS** |
| Python Syntax Verification | `python3 -m compileall -q services/api/app services/api/tests` | **PYTHON_SYNTAX_OK** |
| Dependency Security Audit | `npm audit --omit=dev --audit-level=high` | **found 0 vulnerabilities** |
| Migration Checksums (`001–018`) | `sha256sum -c CHECKSUMS.sha256 && sha256sum -c CHECKSUMS_ADDITIVE.sha256` | **18/18 OK** |
| Production Release Pre-Flight | `bash infrastructure/scripts/verify-production-release.sh` | **PRE-FLIGHT PASSED (0 issues)** |
| TypeScript & Build | `lint_applet` (`tsc --noEmit`) + `compile_applet` | **PASS** (final verification run immediately after docs) |

---

## 4. Security Verification & Honest Remaining Risks

### Verified Safeguards
- **Default-Deny Fail-Closed Authorization:** Empty, unknown, `READ_ONLY`, or `AUTHENTICATED_OPERATOR` accounts resolve to `assignedPortals: []` and fail closed with HTTP `401` (unauthenticated) or `403` + `PORTAL_ACCESS_DENIED` audit event.
- **No Implicit Discovery:** Removed `All 14 Groups` / `sidebarScope` and duplicate operational panels from Command Portal; direct URL navigation and command palette respect live assigned portals and module expiry.
- **Privilege Escalation & Emergency SoD:** Server and client enforce Separation of Duties preventing self-grant or self-renewal of `EMERGENCY` assignments; `platform_admin` module is stripped for non-superadmins even in explicit assignments.
- **Session Revocation & Live Refresh:** Revocations invalidate active sessions via server ledger and dispatch `govshield:authorization-revoked` to immediately re-verify navigation in Track B; Track A preserves Keycloak OIDC isolation, CSRF origin checks, and distributed revocation parity.
- **Static Security Scan:** Zero unsafe HTML sinks (`dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`) or arbitrary JS `eval` in application source. `src/server/liveOpsService.ts:290` uses `rejectUnauthorized: false` strictly inside an inspection-only TLS certificate probe reporting `socket.authorized`. `src/server/rateLimiter.ts:88` uses Redis Lua `.eval()`.

### Known Remaining Risks & Environment Limitations
1. **Defense-in-Depth Note on Migration `018` RLS Wildcard Policy (Low/Medium):** While `PortalAssignmentRepository` enforces `platform_superadmin` role context for wildcard `'*'` scopes in application code, the SQL policy in locked Migration `018` permits `tenant_key = '*'` in `USING`/`WITH CHECK`. Future additive Migration `019` should tighten `WITH CHECK` for `tenant_key = '*'` strictly to `current_setting('app.current_role', true) = 'platform_superadmin'` without altering locked Migration `018`.
2. **In-Container Tooling Gaps (Cannot Execute Locally):**
   - `apps/console/node_modules` is absent locally, so Next.js `apps/console` `typecheck`/`build` must be executed in CI.
   - Python `fastapi` is absent locally, so `services/api/tests/test_portal_access_control.py` runtime `TestClient` tests must be executed in CI.
   - Live PostgreSQL (`NOBYPASSRLS`), Keycloak IdP, Redis, Docker/Harbor/Cosign, Kubernetes/Helm, 60-minute endurance benchmarks, DR restore drill, and independent third-party VAPT remain **BLOCKED** pending staging provisioning (see `docs/audit/PRODUCTION_ACCEPTANCE_CHECKLIST.md`).
3. **Test Hygiene Note:** `src/server/__tests__/phase3AuthGovernanceHardening.test.ts` and legacy tests write ephemeral entries into `.govshield-data/identity-governance.json` during local runs; Phase 2 and Phase 6 portal assignment tests now use unique per-run tenant IDs/UIDs and stale test entries were pruned. Ensure `.govshield-data/` is excluded from release container images.

---

## 5. Operational Runbook Quick Reference (Assigned-Portal Governance)

- **Grant Portal/Module Access:** Platform Admin workspace → *Assigned-Portal & Module Access Governance* → select operator UID, tenant ID (or `*`), portal, module subset, scope (`STANDARD` / `TEMPORARY` TTL / `EMERGENCY` ticket), reason → MFA step-up (`PORTAL_ASSIGNMENT_WRITE`).
- **Renew Temporary/Emergency Access:** Locate row in *Portal Assignment Ledger* → set *Renew TTL* + reason → **Renew** → MFA step-up (`PORTAL_ASSIGNMENT_RENEW`). Revoked assignments cannot be renewed; Emergency assignments cannot be self-renewed.
- **Emergency Revocation:** Locate active row → enable **Revoke active sessions** → **Revoke** → MFA step-up (`PORTAL_ASSIGNMENT_REVOKE`).
- **403 Denial Triage:** Filter *Portal Authorization Denials & Assignment Audit* to **Denials Only (403)** or monitor the `403 Denials` KPI card (`PORTAL_ACCESS_DENIED` / `TENANT_ACCESS_DENIED`). Cross-reference `actorUid`, `tenantId`, and `portalId` before modifying access.
