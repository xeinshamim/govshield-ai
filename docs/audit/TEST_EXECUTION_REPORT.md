# GovShield AI — Test Execution & Verification Report

**Audit Date:** 2026-12-28  
**Runtime Environment:** Local Sandbox Container (`node v22.24.0`, `npm 10.9.9`, `python3 3.11.2`; no `.git` metadata in snapshot).

---

## 1. Executed Local Verification Suites (100% Real Execution)

| Suite / Command | Result | Verified Counts / Output |
|---|:---:|---|
| `npm test` (35 test files: 32 root `src/server/__tests__/*` + 3 sub-app contract suites) | **PASS** | **`177 / 177` PASS**, `0` fail, `0` skipped (`36.7s`) — includes new `deploymentIntegrityRemediation.test.ts` (5 tests) and `fullPortalAuditHardening.test.ts` |
| `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -t services/api` | **PASS** | **`121` tests OK** (`4` skipped, `2.18s`) |
| `npx eslint firestore.rules` | **PASS** | `0` errors, `0` warnings |
| `bash database/verify_migration_checksums.sh` | **PASS** | **`22 / 22` migrations OK** (`16/16` protected `001–016` + `6/6` additive `017–022`) |
| `bash infrastructure/scripts/verify-production-release.sh` | **PASS** | **`0` issues** (`46` hardened pre-flight checks PASS) |
| `DRY_RUN=1 bash infrastructure/harbor/harbor-build-sign-push.sh` | **PASS** | Verified all `6` Track A service Dockerfiles (incl. `govshield-dr-tools`) with zero fabricated digests |
| `npm run lint` (`tsc --noEmit`) & `npm run build` (`vite build`) | **PASS** | Verified via final co-executed `compile_applet` + `lint_applet` gate |

**Combined Locally Executed Automated Tests:** **`298` tests** (`177` Node 22 + `121` Python 3.11; `0` failures).

---

## 2. Blocked / External CI & Staging Suites (Not Executed Locally — Toolchains Absent)

The following verification suites were **NOT** executed in this container because their toolchains or live dependencies are not installed locally. They must pass in CI/staging before any production go-live:

| Suite | Missing Local Prerequisite | Authoritative Execution Location |
|---|---|---|
| Go Ingest & Endpoint Agent (`go vet`, `go test -race ./...`) | `go` toolchain | `.github/workflows/ci-platform.yml` (`go-services`) & `.gitlab-ci.yml` (`go-services-test`) |
| Linux eBPF CO-RE Compile & Bridge | `clang`, `llvm`, `libbpf-dev`, Linux 5.8+ kernel BTF | `.github/workflows/ci-platform.yml` (`ebpf-sensor-compile`) + bare-metal staging host |
| Windows MSI WiX v4 & GPO PowerShell Check | `windows-latest`, `wix`, `pwsh` | `.github/workflows/ci-platform.yml` (`windows-msi-package`) |
| Live PostgreSQL 16 / TimescaleDB Replay & RLS Tests | `psql` & live TimescaleDB `2.17.2-pg16` | `.github/workflows/ci-platform.yml` (`postgres-migrations-and-rls`) & `.gitlab-ci.yml` (`postgres-migrations-rls`) |
| Docker Builds, Helm Lint/Template (11 overlays), Terraform Validate | `docker`, `helm`, `kubectl`, `terraform` | `.github/workflows/devsecops-pipeline.yml` (`iac-and-helm-validation`) & Harbor runner |
| Trivy CVE/Secret Scan, Syft SBOM, Cosign Attestation | `trivy`, `syft`, `cosign` | `.github/workflows/devsecops-pipeline.yml` (`supply-chain-sbom`) & `harbor-build-sign-push.sh` |
| Playwright WCAG 2.2 AA E2E, OWASP ZAP DAST & k6 SLO | `playwright`, Dockerized `zaproxy`, `grafana/k6` | `.github/workflows/devsecops-pipeline.yml` (`e2e-a11y-and-dast`, `performance-slo-gate`) |
| Standalone `apps/console` & `apps/corporate-web` full Next.js `npm ci && build` | `apps/*/node_modules` not pre-installed in container | `.github/workflows/ci-platform.yml` (`corporate-web`, `enterprise-console`) |
