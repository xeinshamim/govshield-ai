# GovShield AI — Test Execution Report

**Report Date:** 2026-12-21 (Post-Phase 4 Cross-Schema RLS Audit, Migration Serialization & Compose/Lockfile Hardening)  
**Environment:** Sandbox Linux x86_64 (`node`, `npm`, `python3 3.11.2`; `go`, `docker`, `psql`, `helm`, `kubectl`, `trivy`, `syft`, `cosign` not installed).  
**Honesty Standard:** Only tests actually executed in this session are marked `PASS`. Unexecuted Go, Docker, Database, Kubernetes, Load, and VAPT suites are explicitly marked `BLOCKED` or `NOT_EXECUTED`.

---

## 1. Executed Local Verification Suites

| Suite / Command | Scope | Observed Result | Status |
| :--- | :--- | :--- | :--- |
| `npm run lint` (`tsc --noEmit`) | Root Track B TypeScript (`server.ts`, `src/`) | `0` errors | `UNIT_TESTED` (**PASS**) |
| `npx eslint firestore.rules` | Firestore security rules | `0` errors | `UNIT_TESTED` (**PASS**) |
| `npm test` (Root Workspace: Track B + Corporate Web + Console BFF) | Auth/RBAC, Redis revocation, WORM, SIEM, Forensics, SOAR, AI Kill-Switch, Critical Actions, Portal UX, Website Hardening, Release Verifier/Checksum Tamper & Staging Pack (`releaseAcceptancePack.test.ts`), Corporate Web (`9`), Console BFF (`13`) | **`109 / 109` PASS** (`87` root Track B + `9` Corporate Web + `13` Console BFF; `0` fail, `0` skipped) | `UNIT_TESTED` (**PASS**) |
| `npm run build` (`vite build`) | Root Track B SPA production bundle | Built cleanly | `UNIT_TESTED` (**PASS**) |
| `bash infrastructure/scripts/verify-production-release.sh` | Release preflight static & security checks (post-Phase 2 Dockerfiles) | **`0 issues`** | `UNIT_TESTED` (**PASS**) |
| `DRY_RUN=1 bash infrastructure/harbor/harbor-build-sign-push.sh` | Release supply-chain manifest & Dockerfile target validation (5 Harbor images) | **Exit 0** (all build contexts, tags, Cosign/Syft/Trivy pipeline steps validated in dry-run) | `UNIT_TESTED` (**PASS**) |
| `npm --prefix apps/corporate-web ci --no-audit --no-fund && typecheck && test && build` | Track A Corporate Web lockfile install (exact Dockerfile `npm ci`), BN/EN, `/api/contact` fail-closed `503`, nonce CSP, 26 static routes | **`9 / 9` PASS**, `tsc` clean, `26/26` pages built | `UNIT_TESTED` (**PASS**) |
| `npm --prefix apps/console ci --no-audit --no-fund && typecheck && test && build` | Track A SOC Console BFF lockfile install (exact Dockerfile `npm ci`), PKCE, AES-256-GCM cookies, Back-Channel Logout, Merkle UI, SSRF/CSRF, 21 routes | **`13 / 13` PASS**, `tsc` clean, `21/21` routes built | `UNIT_TESTED` (**PASS**) |
| `cd services/api && GOVSHIELD_ENV=testing PYTHONPATH=. python3 -m unittest discover -s tests -p "test_*.py" -v` | Track A Control Plane (Schema, RBAC/ABAC, Sigma, WORM, OIDC/MFA, Local AI, Pilots, ISO 27001, Licensing, Approvals, ClickHouse, DR round-trip, Rate Limiter) | **`78 / 78` PASS** (`0` fail, `0` error) | `UNIT_TESTED` (**PASS**) |
| `cd services/api && PYTHONPATH=. python3 -m unittest discover -s tests -p "test_*.py"` | Same suite under default environment (non-testing env) | **`78 / 78` PASS** (`0` fail, `0` error) | `UNIT_TESTED` (**PASS**) |
| `bash database/verify_migration_checksums.sh` | Cryptographic `sha256sum -c` lock verification for untouched `001`–`016` migrations (`DEF-009`) + temp-copy negative tamper test | **16/16 OK** (positive PASS; tampered temp copy failed non-zero as required) | `UNIT_TESTED` (**PASS**) |
| `bash infrastructure/scripts/run-staging-acceptance-pack.sh --mode local` | One-command local baseline acceptance pack (`manifest.json` + `SHA256SUMS.txt`) (`DEF-010`) | **`LOCAL_BASELINE_PASSED_STAGING_PENDING`** (`9` PASS, `0` FAIL, `5` `SKIPPED_LOCAL_MODE`, `SHA256SUMS.txt` verified) | `UNIT_TESTED` (**PASS**) |
| Workflow YAML & Shell Syntax Validation | `bash -n` on modified scripts + structural UTF-8/no-tab check on `.github/workflows/*.yml` (`DEF-007`, `DEF-008`) | **PASS** (0 syntax errors; full GitHub Actions schema lint runs on CI host) | `UNIT_TESTED` (**PASS**) |
| `bash -n database/migrate.sh` + SQL/Compose/Lockfile Check (`DEF-011`–`DEF-013`) | Shell syntax check on advisory-locked `migrate.sh`, stray `/bun.lock` absent, `docker-compose.yml` Node `fetch` healthcheck aligned | **PASS** (0 syntax errors; live PG16 execution `BLOCKED` locally) | `UNIT_TESTED` (**PASS**) |
| Phase 1 Go Static ABI & XML Model Check (`python3` verification) | 312-byte C struct vs Go `loader.go` offsets (`0..312`), balanced syntax on 6 modified Go files, 5-scenario Windows `<Event>` parser model | **PASS** (static/model verification only — does NOT substitute for `go test`) | `IMPLEMENTED` |

**Total Deduplicated Locally Executed Automated Tests:** **`187 / 187` PASS** (`109` via root `npm test` [`87` Track B + `9` Corporate Web + `13` Console BFF] + `78` `services/api` Python tests; standalone `apps/corporate-web` `9/9` and `apps/console` `13/13` lockfile builds/tests also verified independently).

---

## 2. Blocked & Unexecuted Suites (Must Execute on Target CI / Staging Host)

| Suite | Exact Required Command(s) | Status | Blocker |
| :--- | :--- | :--- | :--- |
| **Linux Endpoint Agent (`DEF-001`, `DEF-002`)** | `cd agents/linux-endpoint && go test -v -race ./... && go vet ./...` | `BLOCKED` | `go` toolchain not installed in sandbox |
| **Windows Endpoint Agent (`DEF-003`)** | `cd agents/windows-endpoint && go test -v -race ./... && go vet ./...` | `BLOCKED` | `go` toolchain not installed in sandbox |
| **Go Ingest Gateway (`DEF-004`)** | `cd services/ingest && go mod tidy && go mod verify && go test -v -race ./... && go vet ./...` | `BLOCKED` | `go` toolchain not installed (`go.sum` generation required) |
| **PostgreSQL 16 Migrations & RLS** | `./database/migrate.sh && ./database/tests/run_postgres_rls_tests.sh` | `BLOCKED` | `psql` & PostgreSQL 16 + TimescaleDB absent |
| **Container Build, SBOM, CVE & Signing** | `docker build`, `syft`, `trivy`, `cosign verify`, `cosign verify-attestation` | `BLOCKED` | Phase 2 Dockerfiles & `.dockerignore` files hardened; live Docker/Trivy/Syft/Cosign execution requires CI runner with Docker daemon |
| **Live Keycloak 26 OIDC + MFA E2E** | Browser/BFF OIDC PKCE + TOTP/WebAuthn + Back-Channel Logout test | `BLOCKED` | Live Keycloak 26 cluster absent |
| **Staging 60-Min Endurance & Burst** | `python3 infrastructure/benchmarks/staging_endurance_test.py --duration-seconds 3600` | `BLOCKED` | Staging cluster absent |
| **Live DR Backup/Restore Drill** | `backup-sovereign-state.sh` + `restore-sovereign-state.sh` + `verify_audit_worm_chain()` | `BLOCKED` | Live PostgreSQL + MinIO + NATS cluster absent |
| **Independent Third-Party VAPT** | Accredited external penetration test + re-test sign-off | `NOT_EXECUTED` | Requires external assessor |
