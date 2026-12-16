# GovShield AI — Critical Findings Register

- **Updated:** 2026-12-16
- **Open Repository-Level P0/P1 Code Defects:** **`0`**
- **Open Controlled Pilot Blocking External/Staging Execution Gates:** **`7`**

## Resolved Repository Findings (Verified Locally in This Cycle)
| Finding ID | Severity | Description | Resolution & Verification |
| :--- | :--- | :--- | :--- |
| **D-01** | **HIGH** | Local-only session revocation did not propagate across multiple Node.js API replicas; no admin session revocation route existed. | **RESOLVED:** Added `RedisSessionRevocationBackend`, `revokeUserSessionsAsync`, `isSessionRevokedAsync`, strict fail-closed `503`, `POST /api/v1/admin/sessions/revoke` (Auth+PlatformAdmin+MFA), and 11-scenario `authPhase2.test.ts` (`PASS`). |
| **D-02** | **HIGH** | `cd-release-rollback.yml` checked digest format but did not verify Cosign signatures or CycloneDX SBOM attestations before Helm deploy. | **RESOLVED IN WORKFLOW:** Added pre-deploy `cosign verify` + `cosign verify-attestation --type cyclonedx` and hashed deployment evidence upload (`cd-release-rollback.yml`). |
| **D-03** | **HIGH** | CI `postgres-migrations-and-rls` lacked an executable real PostgreSQL `NOBYPASSRLS` row-level cross-tenant isolation test. | **RESOLVED IN REPO & CI:** Added `database/tests/verify_postgres_rls_isolation.sql` + `run_postgres_rls_tests.sh` (`SET LOCAL ROLE govshield_app`) and wired into `ci-platform.yml`. |
| **D-04** | **MEDIUM** | `govshield-realm.json` lacked explicit refresh token rotation (`revokeRefreshToken`, `refreshTokenMaxReuse`). | **RESOLVED:** Enabled `revokeRefreshToken: true`, `refreshTokenMaxReuse: 0` and verified via `test_phase5_keycloak_mfa.py` (`PASS`). |
| **D-05** | **MEDIUM** | DR scripts lacked remote MinIO `mc mirror` support, strict WORM query fail-closed mode, and measured `RTO_SECONDS` output. | **RESOLVED:** Implemented in `backup-sovereign-state.sh` and `restore-sovereign-state.sh`; verified via `bash -n`, `DRY_RUN=1`, and Python DR round-trip test (`PASS`). |
| **D-06** | **MEDIUM** | No repeatable staging HTTP load/endurance harness or consolidated VAPT Readiness Package existed. | **RESOLVED:** Created `infrastructure/benchmarks/staging_endurance_test.py` and `docs/audit/VAPT_READINESS_PACKAGE.md`. |
| **D-07** | **MEDIUM** | Prior reports double-counted 20 sub-app tests (`146/146` instead of deduplicated `126`). | **RESOLVED:** Corrected across all audit reports to exact deduplicated count (`132/132` unique automated tests + `28/28` pre-flight checks). |

## Active Controlled Pilot Blockers (External / Live Staging Execution Required)
*Live Step 1 probe (`bash infrastructure/scripts/discover-staging-environment.sh`, `2026-12-16T11:35:32Z`) verified `0 / 19` external staging/CI dependencies available in this container; see `docs/audit/STAGING_VALIDATION_PLAN.md` for provisioning & execution steps.*
1. **GATE-01 (CRITICAL — BLOCKED):** Live CI execution of Go/eBPF/WiX builds, Trivy/Syft/Cosign signing, and Harbor digest push.
2. **GATE-02 (CRITICAL — BLOCKED):** Live PostgreSQL 16 + TimescaleDB execution of `database/tests/run_postgres_rls_tests.sh` in CI/staging.
3. **GATE-03 (CRITICAL — BLOCKED):** Live signed Helm staging deployment & rollback with Cosign attestation verification and deployment evidence bundle.
4. **GATE-04 (CRITICAL — BLOCKED):** Live Keycloak staging IdP OIDC + TOTP/WebAuthn MFA + Back-Channel Logout E2E test.
5. **GATE-05 (HIGH — BLOCKED):** Live staging DR backup & restore drill (PostgreSQL + Keycloak + NATS + remote MinIO) recording measured `RTO_SECONDS` and `verify_audit_worm_chain() == 0`.
6. **GATE-06 (HIGH — BLOCKED):** Live 60-minute staging endurance & burst test (`staging_endurance_test.py --duration-seconds 3600`) + live Prometheus/Alertmanager alert drill.
7. **GATE-07 (CRITICAL — BLOCKED):** Independent accredited third-party VAPT engagement and signed re-test verification (0 Critical / 0 High open).
