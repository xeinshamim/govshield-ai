# GovShield AI — Production & Controlled Pilot Acceptance Checklist

- **Updated:** 2026-12-21 (Phases 1–4 Remediation, Section 14 Pilot Readiness Package & Documentation Reconciliation)
- **Master Ledger:** `docs/audit/PHASE_0_TO_12_MASTER_EXECUTION_LEDGER.md`
- **Honest Status Legend:** `PASS` = live-executed and verified | `PASS (LOCAL/STATIC)` = verified in repo/unit tests only | `BLOCKED` = requires live CI runner, staging cluster, external registry/IdP/DB, or independent assessor.

| # | Acceptance Gate | Criticality | Status | Evidence / Blocker |
| :--- | :--- | :--- | :--- | :--- |
| 0 | Authorized staging & CI environment provisioned (19 dependencies) | Critical | **BLOCKED** | Sandboxed container lacks live `docker`, `helm`, `psql`, `go`, `clang`; staging cluster provisioning required (see `docs/audit/STAGING_VALIDATION_PLAN.md`) |
| 1 | All JS/TS & Python services build, lint, and pass automated tests | Critical | **PASS** | `compile_applet`, `lint_applet`, `109/109` Node/TS (`npm test`: `87` Track B + `9` Corporate Web + `13` Console BFF, including PostgreSQL convergence, release-verifier & tamper checks) + `78/78` Python = `187/187` deduplicated tests + `verify-production-release.sh` (36/36, 0 issues) + `verify_migration_checksums.sh` (`16/16` SHA-256 locked via `CHECKSUMS.sha256`) |
| 2 | Go ingest, Linux eBPF sensor & Windows MSI build in CI | Critical | **BLOCKED** | `go`, `clang`, `bpftool`, `wix` absent in local container; Phase 1 fixes (`DEF-001`..`003`) implemented in source, `DEF-004` (`services/ingest/go.sum`) requires Go 1.23 runner; wired in `.github/workflows/ci-platform.yml` |
| 3 | All 4 connected portals (36 modules), Track A multi-view Console, AI Kill Switch, Dual-Control Auth, Governance Policy/Risk/Device APIs fail closed & converge on PostgreSQL | Critical | **PASS (LOCAL)** | `npm test` (`109/109`, including `postgresWriteThroughConvergence.test.ts` & `releaseAcceptancePack.test.ts`) + Python (`78/78`) = `187/187` deduplicated passing tests; live staging E2E pending cluster |
| 4 | Zero unresolved Critical/High production npm dependency vulnerabilities | Critical | **PASS** | Clean lockfiles verified across root, `apps/console`, `apps/corporate-web` |
| 5 | Auth Phase 2 + Track 1 multi-instance session revocation, BFF Back-Channel Logout, Native PKCE S256 clients, fail-closed `401`/`503` | Critical | **PASS (LOCAL)** | `authPhase2.test.ts`, `track1SecurityHardening.test.ts`, `backchannelLogout.test.ts`, `phase0To12Enterprise.test.ts`; live staging Redis/Keycloak E2E pending |
| 6 | Multi-tenant PostgreSQL 16 `NOBYPASSRLS` RLS isolation verified on live PostgreSQL | Critical | **BLOCKED** | Suite authored (`database/tests/verify_postgres_rls_isolation.sql`) and wired in CI; `psql`/Postgres absent locally |
| 7 | Keycloak OIDC, PKCE `S256`, TOTP/WebAuthn MFA, refresh rotation & Back-Channel Logout | Critical | **BLOCKED (Live IdP)** | Realm & Python verifier `PASS` (`test_phase5_keycloak_mfa.py`); live Keycloak staging IdP E2E pending |
| 8 | Container image signing (Cosign), CycloneDX SBOM & pre-deploy attestation verification | Critical | **BLOCKED (Live Registry)** | Workflows & Harbor script hardened (`cd-release-rollback.yml`, `harbor-build-sign-push.sh`); live Harbor/Cosign run pending |
| 9 | CI/CD staging deployment & rollback verified with deployment evidence bundle | Critical | **BLOCKED** | Live Kubernetes cluster & Helm execution required |
| 10 | Encrypted database + MinIO backup and restore tested with measured `RTO_SECONDS` & WORM check | Critical | **BLOCKED (Live DB/MinIO)** | Synthetic encrypted round-trip `PASS`; live staging `pg_dump`/`pg_restore`/`mc` drill pending |
| 11 | 60-minute staging load, burst & endurance testing passed | High | **BLOCKED** | Harness ready (`staging_endurance_test.py`) + 3s local smoke `PASS`; 60m staging run pending |
| 12 | Monitoring and Alertmanager alert routing operational in staging | High | **BLOCKED** | Manifests & fail-closed `/metrics` verified; live Prometheus/Alertmanager firing drill pending |
| 13 | Independent third-party VAPT completed and all Critical/High findings resolved | Critical | **BLOCKED** | `docs/audit/VAPT_READINESS_PACKAGE.md` ready; independent assessor engagement not yet run |
| 14 | Pilot users & SOC operators trained and formal Controlled Pilot acceptance signed | Critical | **BLOCKED** | `docs/governance/GOVERNMENT_PILOT_READINESS_PACKAGE.md` authored; formal governance & operational sign-off pending completion of Gates 2, 6–13 |
