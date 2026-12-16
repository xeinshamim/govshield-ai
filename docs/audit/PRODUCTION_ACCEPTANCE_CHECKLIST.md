# GovShield AI — Production & Controlled Pilot Acceptance Checklist

- **Updated:** 2026-12-16
- **Honest Status Legend:** `PASS` = live-executed and verified | `PASS (LOCAL/STATIC)` = verified in repo/unit tests only | `BLOCKED` = requires live CI runner, staging cluster, external registry/IdP/DB, or independent assessor.

| # | Acceptance Gate | Criticality | Status | Evidence / Blocker |
| :--- | :--- | :--- | :--- | :--- |
| 0 | Authorized staging & CI environment provisioned (19 dependencies) | Critical | **BLOCKED** | `bash infrastructure/scripts/discover-staging-environment.sh` (`2026-12-16T11:35:32Z`): `PRESENT=0/19`, `ABSENT=19/19` in sandboxed gVisor container; see `docs/audit/STAGING_VALIDATION_PLAN.md` |
| 1 | All JS/TS & Python services build, lint, and pass deduplicated automated tests | Critical | **PASS** | `compile_applet`, `lint_applet`, `make smoke-boot`, `132/132` unique tests (`56` Node/TS + `76` Python), `28/28` pre-flight checks |
| 2 | Go ingest, Linux eBPF sensor & Windows MSI build in CI | Critical | **BLOCKED** | `go`, `clang`, `bpftool`, `wix` absent in local container; wired in `.github/workflows/ci-platform.yml` |
| 3 | All 4 connected portals & critical APIs fail closed and pass contract/security tests | Critical | **PASS (LOCAL)** | `npm test` (`56/56`) + Python (`76/76`); live staging E2E pending cluster |
| 4 | Zero unresolved Critical/High production npm dependency vulnerabilities | Critical | **PASS** | `npm audit --audit-level=high --omit=dev`: `0` vulnerabilities across root, `console`, `corporate-web` |
| 5 | Auth Phase 2 multi-instance session revocation, fail-closed `401`/`503`, zero token logging | Critical | **PASS (LOCAL)** | `src/server/__tests__/authPhase2.test.ts` (11 scenarios + Phase 8 guard); live staging Redis E2E pending |
| 6 | Multi-tenant PostgreSQL 16 `NOBYPASSRLS` RLS isolation verified on live PostgreSQL | Critical | **BLOCKED** | Suite authored (`database/tests/verify_postgres_rls_isolation.sql`) and wired in CI; `psql`/Postgres absent locally |
| 7 | Keycloak OIDC, PKCE `S256`, TOTP/WebAuthn MFA, refresh rotation & Back-Channel Logout | Critical | **BLOCKED (Live IdP)** | Realm & Python verifier `PASS` (`test_phase5_keycloak_mfa.py`); live Keycloak staging IdP E2E pending |
| 8 | Container image signing (Cosign), CycloneDX SBOM & pre-deploy attestation verification | Critical | **BLOCKED (Live Registry)** | Workflows & Harbor script hardened (`cd-release-rollback.yml`, `harbor-build-sign-push.sh`); live Harbor/Cosign run pending |
| 9 | CI/CD staging deployment & rollback verified with deployment evidence bundle | Critical | **BLOCKED** | Live Kubernetes cluster & Helm execution required |
| 10 | Encrypted database + MinIO backup and restore tested with measured `RTO_SECONDS` & WORM check | Critical | **BLOCKED (Live DB/MinIO)** | Synthetic encrypted round-trip `PASS`; live staging `pg_dump`/`pg_restore`/`mc` drill pending |
| 11 | 60-minute staging load, burst & endurance testing passed | High | **BLOCKED** | Harness ready (`staging_endurance_test.py`) + 3s local smoke `PASS`; 60m staging run pending |
| 12 | Monitoring and Alertmanager alert routing operational in staging | High | **BLOCKED** | Manifests & fail-closed `/metrics` verified; live Prometheus/Alertmanager firing drill pending |
| 13 | Independent third-party VAPT completed and all Critical/High findings resolved | Critical | **BLOCKED** | `docs/audit/VAPT_READINESS_PACKAGE.md` ready; independent assessor engagement not yet run |
| 14 | Pilot users & SOC operators trained and formal Controlled Pilot acceptance signed | Critical | **BLOCKED** | Governance & operational sign-off pending completion of Gates 2, 6–13 |
