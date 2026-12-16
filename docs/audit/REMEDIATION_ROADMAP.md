# GovShield AI — Controlled Pilot Remediation Roadmap

- **Updated:** 2026-12-16
- **Current Stage:** **`READY FOR INTERNAL LAB`** *(All Repository Engineering Phases 1–10 Complete)*
- **Next Milestone:** **`READY FOR CONTROLLED PILOT`**

## Completed Engineering Sprint (Repo-Complete — Done)
- [x] Phase 1: Full codebase & 17-report discrepancy audit (`AUDIT_DISCREPANCY_REPORT.md`, `D-01`..`D-07`).
- [x] Phase 2: Distributed Redis session revocation, fail-closed `401`/`503`, `POST /api/v1/admin/sessions/revoke`, 11-scenario `authPhase2.test.ts`.
- [x] Phase 3: Pre-deploy `cosign verify` + `cosign verify-attestation --type cyclonedx` & deployment evidence artifact in `cd-release-rollback.yml`.
- [x] Phase 4: Real PostgreSQL 16 `NOBYPASSRLS` SQL isolation suite (`database/tests/verify_postgres_rls_isolation.sql` + `run_postgres_rls_tests.sh`) wired to `ci-platform.yml`.
- [x] Phase 5: Keycloak refresh token rotation (`revokeRefreshToken: true`, `refreshTokenMaxReuse: 0`) + `test_phase5_keycloak_mfa.py`.
- [x] Phase 6: Remote MinIO `mc mirror` support, strict WORM fail-closed check, and measured `RTO_SECONDS` in DR scripts.
- [x] Phase 7: Repeatable `infrastructure/benchmarks/staging_endurance_test.py` harness + local 3s smoke check.
- [x] Phase 8: Defensive OWASP ASVS tests + `docs/audit/VAPT_READINESS_PACKAGE.md`.
- [x] Step 1 Staging Discovery: Executable 19-dependency probe (`infrastructure/scripts/discover-staging-environment.sh`) + full provisioning & execution plan (`docs/audit/STAGING_VALIDATION_PLAN.md`).

## Remaining Staging & Governance Execution Sequence (Required for Controlled Pilot Sign-Off)
0. **Prerequisite — Provision Authorized Staging & CI Host:** Provision all 19 dependencies per `docs/audit/STAGING_VALIDATION_PLAN.md` until `bash infrastructure/scripts/discover-staging-environment.sh` reports `ABSENT=0/19`.
1. **Week 1 — Live CI & Harbor Supply-Chain Activation:** Run `ci-platform.yml` (Go, eBPF, PostgreSQL 16 RLS suite, Helm template/lint) and `harbor-build-sign-push.sh` against the sovereign Harbor registry; archive Trivy, CycloneDX SBOM, and Cosign digests.
2. **Week 1–2 — Staging Cluster Deployment, Keycloak & DR Drill:** Deploy immutable digests via `cd-release-rollback.yml` (verify Cosign pre-deploy gate + rollback drill), validate live Keycloak TOTP/WebAuthn MFA + Back-Channel Logout, and execute a live DR backup/restore drill recording `RTO_SECONDS` and `verify_audit_worm_chain() == 0`.
3. **Week 2 — 60-Minute Endurance & Alerting Verification:** Run `staging_endurance_test.py --duration-seconds 3600` against staging while confirming Prometheus/Alertmanager scrape targets (`:9091`, `:9092`) and alert routing.
4. **Week 3–4 — Independent Third-Party VAPT & Operator Training:** Hand over `VAPT_READINESS_PACKAGE.md` to an accredited assessor, remediate any Critical/High findings, train pilot SOC analysts/administrators, and execute formal Controlled Pilot sign-off.
