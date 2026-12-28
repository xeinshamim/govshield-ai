# GovShield AI — Master Remediation Register (`AUDIT-2026-12-28`)

**Audit Date:** 2026-12-28  
**Governance Rule:** Every finding tracks exact root cause, affected paths, disposition, and verifiable evidence.

---

## 1. Closed Findings (Implemented & Verified Locally)

| ID | Severity | Finding | Remediation Implemented | Verification Evidence |
|---|:---:|---|---|---|
| **DEF-01** | **CRITICAL** | `infrastructure/helm/govshield-platform/values.yaml` (`drBackup.image`) referenced `govshield/dr-tools:1.0.0` with no Dockerfile or Harbor build entry. | Created digest-pinned non-root `infrastructure/dr/Dockerfile` (`alpine:3.21@sha256:...`, UID `10001`, `postgresql16-client`, `age`, `openssl`, DR scripts at `/opt/govshield/dr/`) and added `govshield-dr-tools` to `infrastructure/harbor/harbor-build-sign-push.sh`. | `verify-production-release.sh`, `DRY_RUN=1 harbor-build-sign-push.sh`, `deploymentIntegrityRemediation.test.ts` (PASS). |
| **DEF-02** | **HIGH** | Root `/Dockerfile` copied `services/pysigma_worker` into `node:22-slim` without clarifying or supporting Python/pySigma runtime. | Added opt-in `ARG GOVSHIELD_ENABLE_PYSIGMA=0` installing isolated `/opt/pysigma-venv` when set to `1`, while documenting slim fail-closed default (`pysigma-runtime-unavailable`). | `/Dockerfile`, `deploymentIntegrityRemediation.test.ts` (PASS). |
| **DEF-03** | **HIGH** | `infrastructure/scripts/verify-production-release.sh` contained false-positive gaps (`>= 13` migrations, unanchored YAML grep, 6 Dockerfiles, unused `isPlatformAdmin()` check, no hygiene/asset parity). | Upgraded to block-scoped `awk` YAML checks on 8 production sections, `>= 22` migrations + checksum execution, all `7` Dockerfiles, Harbor `DRY_RUN`, lockfile/engines sync, workspace hygiene, active `isPlatformAdmin()` reference count (`115`), strict CI check, and mirrored asset SHA-256 parity. | `bash infrastructure/scripts/verify-production-release.sh` → **PASS (0 issues, 46 checks)**. |
| **DEF-04** | **HIGH** | Node 22 vs Node 24 runtime skew across Dockerfiles & GitHub Actions, missing `"engines"` in `apps/console` & `apps/corporate-web`, and silent `npm ci \|\| npm install` fallbacks in CI. | Standardized Node `22` LTS across `.github/workflows/ci-platform.yml` & `devsecops-pipeline.yml`, added `"engines": { "node": ">=22.24.0" }` to both sub-apps, and replaced all `\|\| npm install` fallbacks with strict `npm ci`. | `deploymentIntegrityRemediation.test.ts` & `verify-production-release.sh` (PASS). |
| **DEF-05** | **HIGH** | Root/database docs and CI step labels cited outdated `001–016`/`017` migrations and `129`/`201` test totals instead of `001–022` and `298` tests. | Reconciled `README.md`, `DEPLOYMENT.md`, `PROJECT_STATUS.md`, `docs/MIGRATIONS.md`, `docs/DATABASE_SCHEMA.md`, `devsecops-pipeline.yml`, and published the 9 canonical reports in `docs/audit/`. | `database/verify_migration_checksums.sh` (`22/22` OK), `npm test` (`177/177`), `unittest` (`121` OK). |
| **DEF-06** | **MEDIUM** | Compose tag drift (`corporate-web:0.1.0` vs `1.0.0`), missing healthcheck & optional metrics token in `docker-compose.platform.yml`, `wget` healthcheck in `apps/corporate-web/docker-compose.yml`, and `.gitlab-ci.yml` missing root/RLS/Trivy/Cosign gates. | Unified `govshield/corporate-web:1.0.0` + `node fetch` healthcheck, enforced required `GOVSHIELD_METRICS_SCRAPE_TOKEN` on `govshield-api`, documented `docker-compose.dev.yml` bootstrap vs `migrate.sh`, and hardened `.gitlab-ci.yml` (`root-workspace-test`, `postgres-migrations-rls`, `supply-chain-trivy-scan`, Alpine `3.21`, mandatory `cosign verify` before `deploy_production`). | `deploymentIntegrityRemediation.test.ts` (PASS). |
| **DEF-07** | **MEDIUM** | Orphaned `public/assets/aistudio/` (10 files), stale `test-results/`, `bun.lock`, `apps/*/tsconfig.tsbuildinfo`, and `infrastructure/benchmarks/__pycache__/` checked into workspace. | Purged all orphaned/stale artifacts and hardened `.gitignore`, `.dockerignore`, and `verify-production-release.sh`. | `verify-production-release.sh` & `deploymentIntegrityRemediation.test.ts` (PASS). |

---

## 2. Open External & Operational Action Items (Tracked for Staging/Production)

| ID | Priority | Action Required | Owner |
|---|:---:|---|---|
| **EXT-01** | **P0** | Record authoritative Git commit SHA on Git-backed CI runner and run full `.github/workflows/ci-platform.yml` + `devsecops-pipeline.yml` (Go, eBPF `clang`, live TimescaleDB `001–022` RLS, Helm 11 overlays, Terraform, Trivy, Syft, Cosign, Playwright, ZAP, k6). | DevSecOps |
| **EXT-02** | **P0** | Build, scan, sign, and push all 6 Track A images (including `govshield-dr-tools`) to Sovereign Harbor via `harbor-build-sign-push.sh` and capture immutable `@sha256:` digests. | SRE / Release |
| **EXT-03** | **P0** | Execute timed staging DR backup/restore drill using `govshield-sovereign-dr-backup` CronJob + `restore-sovereign-state.sh` + `verify_audit_worm_chain()` and 24-hour endurance soak. | SRE / DBRE |
| **EXT-04** | **P1** | Complete independent external VAPT + retest and accredited ISO/IEC 27001 / sovereign CISO sign-off prior to production cutover. | Security / Governance |
