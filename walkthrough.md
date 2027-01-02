# Security Summary

### Full Platform Security & Architecture Audit (Latest Pass)

We conducted a complete security review across all GovShield AI runtime surfaces—including the Express control plane (`server.ts`, `src/server/v1Router.ts`, domain sub-routers, and data services), the FastAPI core backend (`services/api/app/`), standalone Next.js portals (`apps/console` and `apps/corporate-web`), frontend Markdown/DOM rendering, Firestore security rules (`firestore.rules`), and all npm dependencies (`0` reported vulnerabilities across production and development packages).

**Verified Safeguards Across the Platform:**
- **Authentication, Session Security & Browser Isolation:** Every operational Express and FastAPI route enforces verified token authentication and role/portal checks (except intentionally public documentation catalog/allowlist and health/liveness/OIDC back-channel logout endpoints). Standalone console sessions use encrypted cookies with distributed revocation and one-time PKCE state validation; no auth tokens are persisted in browser local or session storage.
- **Cross-Origin & Mutation Protection:** All standalone console state-changing routes enforce origin/header validation against cross-site requests, and FastAPI CORS strips wildcards while restricting allowed origins, methods, and headers.
- **Content Rendering & Download Safety:** Documentation Markdown rendering allowlists safe `http(s):`, `mailto:`, and single-slash relative URLs; uploaded compliance evidence enforces an explicit MIME type allowlist and sanitized attachment download headers; structured JSON-LD output escapes HTML script boundaries under strict per-request nonce Content-Security-Policy.
- **Database, Outbound Request & Firestore Controls:** Telemetry queries use validated identifiers and parameterized bindings; outbound AI gateway and threat-intel lookups enforce host allowlists, redirect blocking, and size/timeout caps; `firestore.rules` passed static linting with zero errors or warnings.

**Verified Security Defect Found & Resolved in This Pass:**
- **Tenant Storage Path Confinement & Input Validation (`src/server/caseAsmService.ts`, `src/server/v1Router.ts`, `server.ts`, `src/server/liveOpsService.ts`):** `CaseAsmService` previously built tenant storage paths using raw `tenantId` values and created directories even during read-only lookups, while the case/ASM/AI-governance list endpoints (`GET /api/v1/cases/list`, `GET /api/v1/asm/findings`, `GET /api/v1/ai/governance/list-logs`), `POST /api/ai/analyze`, and `liveAttestationRequestSchema` accepted unvalidated `tenantId` strings. A privileged caller supplying traversal sequences such as `../../escaped` could create directories or read/write JSON files outside the intended tenant storage root.
  - **Fix:** Added strict alphanumeric/hyphen/underscore `tenantId` validation and canonical root-directory containment checks inside `CaseAsmService`, stopped creating directories during read-only list operations, applied owner-only `0600` file permissions (`0700` on directories) to written case/ASM/AI-audit files, and enforced strict `tenantId` schema validation at all affected Express routes and request schemas.

---

### Previous Four-Portal Security Audit (Public Corporate Website, Docs & Help Center, Enterprise Console, National Cyber Command Portal)

We audited all four GovShield AI portals end-to-end—covering frontend rendering, standalone Next.js portal apps (`apps/corporate-web` and `apps/console`), all 172 versioned API routes (`src/server/v1Router.ts`), `server.ts`, authentication and tenant/portal authorization services, AI gateway egress controls, backup/WORM storage, PostgreSQL queries, Firestore rules (4,051 lines), and production dependencies (`0` vulnerabilities reported by `npm audit --omit=dev`).

**Portals Verified Clean (No New Exploitable Issues Found):**
- **Public Corporate Website Portal (`/` / `/en/*` / `/bn/*` & `apps/corporate-web`):** Strict per-request nonce Content-Security-Policy, CSRF header + Origin validation + honeypot + rate limiting on `/api/contact`, fail-closed SMTP in production, and zero raw HTML injection sinks.
- **Documentation & Help Center Portal (`/docs`, `/manual`, `/help`):** Static allowlist and canonical workspace path confinement in `src/server/docsService.ts`, safe React Markdown rendering without raw HTML injection, safe URL scheme allowlisting, and server-side role checks on restricted documents.
- **Standalone Next.js Enterprise Console (`apps/console`):** All browser-facing mutation routes verify origin and bearer session tokens, OIDC callback enforces PKCE, timing-safe one-time state consumption, RS256 JWKS verification, `at_hash`, and encrypted `__Host-` session cookies.
- **Firestore Security Rules (`firestore.rules`):** Passed `npx eslint firestore.rules` with zero errors or warnings; default-deny baseline, strict tenant scoping, and append-only immutability on audit and custody records remain intact.

**Four Verified Security Defects Found & Patched:**
1. **National Cyber Command Portal Wildcard Tenant Bypass & Cross-Tenant Denial Log Leak (`src/server/v1Router.ts` — `GET /api/v1/command/overview`):** Previously, passing `?tenantId=*` skipped tenant authorization checks even for non-admin Command Portal operators, returning another tenant's overview metrics along with global portal-denial audit events from all tenants. **Fix:** Wildcard `tenantId=*` is now strictly restricted to Platform Super Admins (`403 forbidden-cross-tenant`), and `recentPortalDenials` plus risk counts are filtered to the caller's authorized tenant for non-admin operators.
2. **Cross-User & Privilege-Escalation Role Request Abuse (`src/server/v1Router.ts` — `POST /api/v1/roles/requests`):** Previously, any signed-in user could file role requests naming another user (`targetUid`), requesting wildcard tenant access (`*`), or requesting `PLATFORM_SUPER_ADMIN`. **Fix:** Wildcard tenant and `PLATFORM_SUPER_ADMIN` role requests are now restricted to Platform Super Admins (`403 forbidden-privileged-role-request`), and filing a request for another user requires Platform Super Admin or Organization Admin privileges in that tenant, while legitimate self-onboarding requests remain supported.
3. **Tenant-Scoped Portal Bypass & Misclassified Audit Types on AI Inference (`server.ts` — `POST /api/ai/analyze`):** Previously, the AI analysis route checked a static unscoped portal list instead of live tenant-scoped portal assignments, allowing an operator with `forensics` access in Tenant A (but only `soc` access in Tenant B) to run `forensic_report` inference against Tenant B. It also mapped legacy mode names instead of the real analysis modes (`forensic_report`, `sigma_draft`, `stride_assessment`, `gate_audit`), causing audit records to be mislabeled. **Fix:** The route now re-evaluates live tenant-scoped portal authorization via `portalAuthorizationService.isAnyPortalRequirementSatisfied(..., verifiedTenantId)`, records `PORTAL_ACCESS_DENIED` on refusal, and maps every analysis mode to its exact audit decision type.
4. **Backup Vault Path Confinement & Download Header Sanitization (`src/server/operationsService.ts`, `src/server/v1Router.ts`):** Added strict tenant identifier validation (`/^[a-zA-Z0-9_-]{3,128}$/`) and canonical root-directory path confinement in `OperationsVaultService` before reading or writing backup snapshots, and added read-time filename sanitization before setting `Content-Disposition` headers on evidence and export-pack downloads.

---

### Previous Controlled-Pilot Hardening Baseline

During the preceding controlled-pilot engineering hardening cycle, we hardened authentication, supply-chain verification, database tenant isolation, identity lifecycle, disaster recovery, and security testing controls:

- **Multi-Instance Session Revocation & Fail-Closed Auth (`src/server/authMiddleware.ts`, `src/server/identityGovernanceService.ts`, `src/server/v1Router.ts`):** Added a distributed Redis-backed session revocation store so revoking a compromised user session on one server replica immediately rejects that user's prior tokens across all replicas (`401 token-revoked`), while outages of the upstream identity or revocation service fail closed with `503`.
- **Pre-Deploy Image Signature & SBOM Attestation Enforcement (`.github/workflows/cd-release-rollback.yml`):** Added mandatory `cosign verify` and `cosign verify-attestation --type cyclonedx` verification before `helm upgrade --install` on all non-dev deployments.
- **Real PostgreSQL Row-Level Security Isolation Suite (`database/tests/verify_postgres_rls_isolation.sql`, `database/tests/run_postgres_rls_tests.sh`, `.github/workflows/ci-platform.yml`):** Executable PostgreSQL 16 RLS test suite under non-superuser `govshield_app` (`NOBYPASSRLS`).
- **Keycloak Refresh Token Rotation & OIDC/MFA Verification (`infrastructure/keycloak/govshield-realm.json`, `services/api/tests/test_phase5_keycloak_mfa.py`):** Enabled single-use refresh token rotation (`revokeRefreshToken: true`, `refreshTokenMaxReuse: 0`).
- **Disaster Recovery, Load Harness & Supply-Chain SBOM/Trivy/Cosign Gates (`infrastructure/dr/*.sh`, `.github/workflows/devsecops-pipeline.yml`, `scripts/validate-sbom.py`).**

**Honest Residual Risk & Readiness Boundary:** Because Go, Docker, Helm, Kubernetes, Trivy, Syft, Cosign, PostgreSQL CLI, MinIO CLI, eBPF, and WiX toolchains—as well as a live staging cluster, Harbor registry, Keycloak IdP, and third-party VAPT assessor—are not attached to this build environment, those external execution gates remain **blocked** and the platform honestly remains **`READY FOR INTERNAL LAB`** until executed in staging.

---

## PoC Verification

### Latest Full Platform Audit Verification

1. **Tenant Storage Path Confinement & Input Validation (`CaseAsmService`, `v1Router.ts`, `server.ts`, `liveOpsService.ts`):**
   - **Before:** Supplying traversal payloads such as `../../escaped-case-dir` or `../outside` as `tenantId` to `CaseAsmService` read or write methods—or via `GET /api/v1/cases/list`, `GET /api/v1/asm/findings`, `GET /api/v1/ai/governance/list-logs`, `POST /api/ai/analyze`, or `POST /api/v1/live/compliance-attestation`—escaped the tenant subdirectory and created directories outside the canonical `.govshield-data/{cases,asm,ai-gov}` roots, and saved JSON files without restrictive `0600` permissions.
   - **After (Verified):** Automated regression tests in `src/server/__tests__/caseAsmBackend.test.ts` confirm that `../../escaped-case-dir`, `../outside`, `tenant/nested`, `tenant\\nested`, `*`, and blank tenant IDs are immediately rejected across all read and write methods and `liveAttestationRequestSchema` without creating any directories on disk; read-only lookups on nonexistent valid tenants do not create empty directories; and legitimate writes are confined to the tenant directory with `0600` file permissions.
2. **Full Multi-Language & Dependency Verification:**
   - Verified `0` npm vulnerabilities (`npm audit` and `npm audit --omit=dev`), `npx eslint firestore.rules` pass, `npm run verify:all` (design-token drift check, OpenAPI contract drift check, TypeScript typecheck, security lint, full Node/TS regression suite, and production release pre-flight checks), full Python FastAPI unit test suite, and the adversarial AI evaluation suite with zero failures.

---

### Previous Four-Portal Audit Verification

All four security findings discovered in the full-portal audit were reproduced and verified as closed by live automated regression tests in `src/server/__tests__/fullPortalAuditHardening.test.ts`:

1. **Command Portal Wildcard Tenant Bypass & Denial Log Isolation (`GET /api/v1/command/overview`):**
   - **Before:** A non-admin Command Portal operator bound only to `tenant-audit-alpha` could request `GET /api/v1/command/overview?tenantId=*` and receive metrics from `tenant-bd-sovereign-pilot` plus `PORTAL_ACCESS_DENIED` events from `tenant-audit-beta`.
   - **After (Verified):** Calling `GET /api/v1/command/overview?tenantId=*` as a non-admin operator now returns HTTP `403` (`forbidden-cross-tenant`). Calling with `?tenantId=tenant-audit-alpha` returns HTTP `200` and filters `recentPortalDenials` strictly to `tenant-audit-alpha` (zero leakage from `tenant-audit-beta`). Verified Platform Super Admins retain authorized `?tenantId=*` access (`200`).
2. **Cross-User & Privilege-Escalation Role Request Protection (`POST /api/v1/roles/requests`):**
   - **Before:** A standard `SOC_ANALYST` could submit a role request targeting `targetUid: "uid-other-operator"`, requesting `tenantId: "*"`, or requesting `roles: ["PLATFORM_SUPER_ADMIN"]`.
   - **After (Verified):** All three abusive requests are now blocked with HTTP `403` (`forbidden-privileged-role-request` / tenant org-admin denial), while legitimate self-onboarding requests (`targetUid === caller.uid` on a specific tenant) continue to succeed with HTTP `201`.
3. **Tenant-Scoped Portal Authorization & Accurate Audit Classification on AI Analysis (`POST /api/ai/analyze`):**
   - **Before:** An operator granted `forensics` portal access only in `tenant-ai-alpha` (and `soc` only in `tenant-ai-beta`) passed the unscoped `assignedPortals` check when sending `forensic_report` requests targeting `tenant-ai-beta`, and `forensic_report` / `sigma_draft` / `stride_assessment` were mislogged under `THREAT_TRIAGE_ASSIST`.
   - **After (Verified):** `portalAuthorizationService.isAnyPortalRequirementSatisfied` authorizes `forensics` on `tenant-ai-alpha` (`true`) and blocks `forensics` on `tenant-ai-beta` (`false`), emitting `PORTAL_ACCESS_DENIED` on refusal, and `server.ts` maps `forensic_report -> FORENSIC_SUMMARY`, `sigma_draft -> SIGMA_RULE_DRAFT`, `stride_assessment -> VULN_EXPLOIT_ASSESS`, and `gate_audit -> THREAT_TRIAGE_ASSIST`.
4. **Backup Vault Path Confinement & Safe Download Headers (`OperationsVaultService` & `v1Router.ts`):**
   - **Before:** Passing traversal characters such as `../escape-vault` or `tenant/nested` as `tenantId` to `OperationsVaultService.createAndVerifyBackup` joined directly into the backup vault path without service-layer confinement.
   - **After (Verified):** `OperationsVaultService` rejects `../escape-vault`, `..\\escape`, `tenant/nested`, `a..b/c`, and `*` before touching disk, while valid tenant backups complete `CHECKSUM_VERIFIED` and pass isolated restore drills (`PASSED`). Evidence and export-pack downloads sanitize filenames strictly to `[a-zA-Z0-9._-]` before writing `Content-Disposition`.
5. **Full Regression, Lint, Rules, and Build Verification:**
   - Executed `npm test` (full Node/TypeScript security and portal regression suite including `fullPortalAuditHardening.test.ts`), `npx eslint firestore.rules`, `npm run lint` (`tsc --noEmit`), and `npm run build` (`vite build`) with zero failures.

