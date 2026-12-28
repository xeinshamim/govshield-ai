# GovShield AI — Security Audit Findings & Verification Register

**Audit Date:** 2026-12-28  
**Scope:** Multi-portal API authorization, tenant isolation, WORM cryptographic audit integrity, supply-chain signing, container hardening, CI/CD security gates, Firestore security rules, and PostgreSQL RLS invariants.

---

## 1. Remediated & Verified Security Controls

| ID | Domain | Finding / Risk | Status | Verification Evidence |
|---|---|---|---|---|
| **SEC-AUD-01** | Portal Authorization & Tenant Isolation | `/api/v1/command/overview` wildcard tenant leakage and unscoped `recentPortalDenials`. | **VERIFIED FIXED** | `src/server/__tests__/fullPortalAuditHardening.test.ts` (PASS in `npm test`: `177/177`). |
| **SEC-AUD-02** | RBAC Governance | `/api/v1/roles/requests` cross-user, wildcard tenant, and `PLATFORM_SUPER_ADMIN` escalation guardrails. | **VERIFIED FIXED** | `src/server/__tests__/fullPortalAuditHardening.test.ts` (PASS). |
| **SEC-AUD-03** | AI Governance & Portal Auth | `/api/ai/analyze` live tenant-scoped portal authorization and accurate decision type mapping. | **VERIFIED FIXED** | `src/server/__tests__/fullPortalAuditHardening.test.ts` (PASS). |
| **SEC-AUD-04** | Backup Vault Path Confinement | `OperationsVaultService` archive path confinement & `Content-Disposition` filename sanitization. | **VERIFIED FIXED** | `src/server/__tests__/fullPortalAuditHardening.test.ts` (PASS). |
| **SEC-AUD-05** | WORM Cryptographic Verification & Payload Protection | Auth-gated `2mb` JSON limit scoped exclusively to `/api/v1/audit/verify-jobs` & `/api/v1/audit/reconcile-chain` (keeping `128kb` global default), plus raw uncollapsed WORM event chain verification with inline tamper diagnostics. | **VERIFIED FIXED** | `src/server/__tests__/auditRemediation.test.ts` (300-event >128KB chain test PASS). |
| **SEC-AUD-06** | Supply-Chain Signing & DR Container (`DEF-01`, `DEF-06`) | Missing `govshield/dr-tools` Dockerfile bypassed Harbor Trivy/Syft/Cosign signing; `.gitlab-ci.yml` `deploy_production` lacked Cosign image verification and Trivy scanning. | **VERIFIED FIXED** | `infrastructure/dr/Dockerfile` (`alpine:3.21@sha256:...`, UID `10001`), `harbor-build-sign-push.sh`, `.gitlab-ci.yml` (`cosign verify` + Trivy), `deploymentIntegrityRemediation.test.ts` (PASS). |
| **SEC-AUD-07** | Metrics Authentication Parity (`DEF-06`) | `infrastructure/docker/docker-compose.platform.yml` allowed empty `GOVSHIELD_METRICS_SCRAPE_TOKEN` on `govshield-api`. | **VERIFIED FIXED** | Enforced `${GOVSHIELD_METRICS_SCRAPE_TOKEN:?...}` matching `govshield-ingest`; verified in `deploymentIntegrityRemediation.test.ts`. |
| **SEC-AUD-08** | Lockfile Integrity & Supply-Chain Drift (`DEF-04`) | Silent `npm ci || npm install` fallbacks in GitHub Actions could mask lockfile tampering or drift. | **VERIFIED FIXED** | Removed all `|| npm install` fallbacks in `ci-platform.yml` & `devsecops-pipeline.yml`; enforced in `verify-production-release.sh` & `deploymentIntegrityRemediation.test.ts`. |
| **SEC-AUD-09** | Firestore Security Rules | Static rule validation & active `isPlatformAdmin()` privilege enforcement. | **VERIFIED CLEAN** | `npx eslint firestore.rules` (`0` errors) and `verify-production-release.sh` (`115` active references). |
| **SEC-AUD-10** | PostgreSQL Migration Integrity (`001–022`) | Cryptographic tampering protection across historical (`001–016`) and additive (`017–022`) migrations. | **VERIFIED CLEAN** | `bash database/verify_migration_checksums.sh` (`22/22` OK). |

---

## 2. Residual Risks & External Security Gates (Not Verifiable in Local Container)

| ID | Risk / Gate | Why Open | Required Closure Action |
|---|---|---|---|
| **RES-01** | Live PostgreSQL 16 / TimescaleDB RLS & WORM Replay | `psql` and live TimescaleDB instance are not installed in this container. | Execute `.github/workflows/ci-platform.yml` (`postgres-migrations-and-rls`) and verify `0` rows in `v_rls_policy_audit WHERE policy_count = 0` across all `22` migrations. |
| **RES-02** | Go Race Detector & Linux eBPF CO-RE Compilation | `go`, `clang`, `llvm-strip`, and kernel BTF are not installed locally. | Run `go-services` and `ebpf-sensor-compile` CI jobs + bare-metal Linux 5.8+ `CAP_BPF` attach test. |
| **RES-03** | Container Vulnerability Scan, SBOM & Cosign Attestation | `docker`, `trivy`, `syft`, and `cosign` binaries are not installed locally. | Execute `devsecops-pipeline.yml` (`supply-chain-sbom`) and `infrastructure/harbor/harbor-build-sign-push.sh` on staging/Harbor runner with HSM/Vault Cosign key. |
| **RES-04** | Dynamic Security Testing (OWASP ZAP) & WCAG 2.2 AA E2E | `playwright` and Dockerized ZAP are not installed locally. | Execute `devsecops-pipeline.yml` (`e2e-a11y-and-dast`) against staging build. |
| **RES-05** | Independent External VAPT & ISO/IEC 27001 Certification | Requires accredited external assessors against live deployed staging cluster. | Complete third-party VAPT + retest and formal sovereign CISO sign-off before production cutover. |
