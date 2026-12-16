# GovShield AI — Automated Test & Live Verification Results

- **Audit Date:** 2026-12-15
- **Execution Environment:** Linux container (`/app/applet`)
  - **Available Toolchains:** `node v22.24.0`, `npm 10.9.9`, `npx 10.9.9`, `python3 3.11.2`, `gcc 12.2.0`, `bash`, `openssl`, `curl`.
  - **Absent Toolchains:** `pip3`, `go`, `clang`/`libbpf`, `docker`, `helm`, `kubectl`, `psql`, and sub-app `node_modules` (`apps/console/node_modules`, `apps/corporate-web/node_modules`).

---

## 1. Live Commands Executed During This Audit

| # | Check / Suite | Exact Command Executed | Exit Code | Actual Measured Result | Status |
|---|---|---|---:|---|---|
| 1 | Root TypeScript Typecheck | `npm run lint` (`tsc --noEmit`) | `0` | 0 type errors across root TS codebase | **PASS** |
| 2 | Firestore Security Rules Lint | `npx eslint firestore.rules` | `0` | 0 lint/security rule errors | **PASS** |
| 3 | Root Frontend Production Build | `npm run build` (`vite build`) | `0` | Built in `2.71s`; **4 chunks > 500 kB warning** (`index` 777 kB, `SectorModulesPanel` 761 kB, `CommandPortal` 678 kB, `firebase` 582 kB) | **PASS (with size warnings)** |
| 4 | Root Node/TS Test Suite | `npm test` | `0` | **42/42 tests passed**, 0 failed (`20.0s`) | **PASS** |
| 5 | Native Node 22 ESM Prod Smoke | `make smoke-boot` (`NODE_ENV=production node server.ts` on `:3099`) | `0` | `/api/health`=200, unauth `/metrics`=401, auth `/metrics`=200 | **PASS** |
| 6 | Root Dependency Audit | `npm audit --json` | `0` | **0 vulnerabilities** (`info:0, low:0, moderate:0, high:0, critical:0`, 556 packages audited) | **PASS** |
| 7 | Python Bytecode Syntax Check | `python3 -m compileall -q services/api/app services/api/tests services/api/benchmarks` | `0` | 0 syntax/import compilation errors | **PASS** |
| 8 | Python API Unit & Integration Suite | `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests` | `0` | **43/43 tests passed**, 0 failed (`1.57s`) | **PASS** |
| 9 | Python In-Process Benchmark | `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 services/api/benchmarks/load_benchmark.py --events 2000 --tenants 3` | `0` | 2,000 events (`1,901` unique, `99` dupes), `297` alerts, 0 errors, `33,850.99 EPS` (in-memory only), p50 `0.0164ms`, p99 `0.1818ms`, `worm_chain_all_valid: true` | **PASS (in-memory only)** |
| 10 | Shell Script Syntax Checks | `bash -n database/migrate.sh infrastructure/dr/*.sh infrastructure/airgap/*.sh infrastructure/pilots/onboard-pilot-tenant.sh` | `0` | All 6 operational bash scripts parse cleanly | **PASS** |

---

## 2. Unverified Test Suites & Toolchains (`HIGH-06`)

### Finding `HIGH-06` — Core Production Subsystems Unverified Live Due to Absent Local Toolchains
- **Unique ID:** `HIGH-06`
- **Title:** Go Ingest/Agent Tests, eBPF CO-RE Compilation, Live PostgreSQL/TimescaleDB Migrations & RLS, Helm Rendering, and Next.js Builds Not Verified Live
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `NOT VERIFIED`
- **Affected files:**
  - `/services/ingest/**` (`go vet`, `go test -race`, `go build`)
  - `/agents/linux-endpoint/**` (`go test -race`, `clang -target bpf`, `gcc -lbpf`)
  - `/database/migrations/001..012` + `/database/migrate.sh` (live TimescaleDB execution & RLS cross-tenant SQL verification)
  - `/infrastructure/helm/govshield-platform/**` (`helm lint`, `helm template` across connected/air-gapped/south-asia/gcc profiles)
  - `/apps/console/**` & `/apps/corporate-web/**` (`npm ci`, `npm run typecheck`, `npm test`, `npm run build`)
  - All `Dockerfile` builds & Trivy container image scans
- **Exact code references:** Defined in `.github/workflows/ci-platform.yml:46-235`.
- **Technical evidence:** Direct environment inspection confirmed `go`, `clang`, `libbpf-dev`, `psql`, `docker`, `helm`, and sub-app `node_modules` are absent from the audit workspace container.
- **Impact:** Static source review cannot substitute for compiler, race-detector, SQL execution, and Helm YAML rendering checks. Hidden compile regressions, Go data races, PostgreSQL migration ordering conflicts, or Helm template syntax defects cannot be ruled out until all CI jobs pass on full runners.
- **Exploitability or failure scenario:** A Helm template whitespace error or PostgreSQL `010`/`012` migration conflict breaks first-time pilot deployment on a clean customer cluster.
- **Recommended remediation:** Trigger `.github/workflows/ci-platform.yml` and `.github/workflows/devsecops-pipeline.yml` on GitHub Actions (with all 9 jobs enabled and green) and archive job logs + Trivy SARIF + Syft SBOM artifacts as a mandatory prerequisite to Pilot Go.
- **Required regression tests:** Full green run of all 9 CI jobs (`root-workspace`, `postgres-migrations-and-rls`, `corporate-web`, `enterprise-console`, `python-api`, `helm-and-airgap`, `go-services`, `ebpf-sensor-compile`, `supply-chain-scan`).
- **Verification criteria:** 100% green CI run URL/commit SHA verified after P0 fixes are merged.

---

## 3. Missing Test Categories Across Codebase

1. **Negative RBAC Tests for 6 Express Routes (`HIGH-01`):** No test currently verifies `AUDITOR` receives `403` on `/cases/*`, `/asm/scan-surface`, `/operations/bulletins`, `/ai/governance/audit-inference`.
2. **Go Ingest Retry-After-Broker-Failure Test (`CRIT-02`):** Current tests do not cover retry of the same `event_id` after a failed `PublishEvent` call.
3. **FastAPI Rate-Limit Bypass & Chunked Body Tests (`HIGH-04`):** No test exercises random `Bearer` header rotation or `Transfer-Encoding: chunked` >256 KiB.
4. **End-to-End Browser / Playwright Tests:** No automated E2E workflow tests cover `Keycloak OIDC PKCE Login -> Console BFF -> Alert Triage -> AI Advisory -> Approval Execute`.
5. **Networked Load / Soak & Chaos Failover Tests (`LOW-03`):** Absent.
