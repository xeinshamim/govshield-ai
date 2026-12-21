# GovShield AI — Repository Baseline Audit

**Audit Date:** 2026-12-21  
**Scope:** Full monorepo source inspection, toolchain verification, database migration integrity baseline, and Phases 1–4 post-remediation status reconciliation.  
**Verification Taxonomy:** `NOT_STARTED` | `IN_PROGRESS` | `IMPLEMENTED` | `UNIT_TESTED` | `INTEGRATION_TESTED` | `DEPLOYED` | `LIVE_VERIFIED` | `EXTERNALLY_AUDITED` | `ACCEPTED` | `BLOCKED` | `NOT_EXECUTED`

---

## 1. Host & Toolchain Baseline (Observed Directly)

| Capability / Tool | Observed Host State | Evidence / Impact |
| :--- | :--- | :--- |
| OS & Sandbox | Linux x86_64 gVisor container (no `.git` directory in workspace root) | Local unit/build verification only; unsuitable for live HA cluster, eBPF kernel, or endurance proof |
| Node.js / npm | Installed (`/usr/local/bin/node`, `/usr/local/bin/npm`) | Root `npm test` (`109` deduplicated tests: `87` Track B + `9` `apps/corporate-web` + `13` `apps/console`), standalone `apps/corporate-web` (`9`) & `apps/console` (`13`), `tsc`, Vite, Next.js builds executable |
| Python 3 | `Python 3.11.2` (`stdlib` + `unittest` available; `pip` and `pytest` absent) | `services/api` `78` stdlib `unittest` tests executable; third-party ASGI/Postgres runtime (`fastapi`, `uvicorn`, `psycopg`, `PyJWT`) requires container/CI |
| Go (`go`) | **NOT INSTALLED** (`exit 127`) | `BLOCKED` locally: `go test -race ./...`, `go vet ./...`, and `services/ingest/go.sum` generation must execute on Go 1.23 CI runner |
| Docker / Compose | **NOT INSTALLED** | `BLOCKED` locally: container builds, image digest verification, and compose smoke tests |
| Kubernetes / Helm | **NOT INSTALLED** (`kubectl`, `helm`) | `BLOCKED` locally: template rendering, PodSecurity/NetPol enforcement, and 3-node HA drills |
| Security Scanners | **NOT INSTALLED** (`trivy`, `syft`, `cosign`, `gitleaks`, `semgrep`) | `BLOCKED` locally: CVE scanning, CycloneDX SBOM attestation, and Cosign signature verification |
| PostgreSQL Client | **NOT INSTALLED** (`psql`, `pg_dump`, `pg_restore`) | `BLOCKED` locally: live migration replay, `NOBYPASSRLS` isolation suite, and DR restore drill |

---

## 2. Repository Architecture & Module Inventory

| Track | Module Path | Runtime / Stack | Current Verified Status |
| :--- | :--- | :--- | :--- |
| **Track A (Canonical Sovereign)** | `services/api` | Python 3.11 + FastAPI (24 routes) | `UNIT_TESTED` (`78/78` Python `unittest` PASS) |
| **Track A (Canonical Sovereign)** | `services/ingest` | Go 1.23 + NATS JetStream (5 routes on `:8081`/`:9091`) | `IMPLEMENTED` / `BLOCKED` (`go` absent; `go.sum` missing) |
| **Track A (Canonical Sovereign)** | `agents/linux-endpoint` | Go 1.23 + C (`libbpf` CO-RE 312-byte ringbuf + FIM) | `IMPLEMENTED` / `BLOCKED` (Phase 1 defects `DEF-001`, `DEF-002` fixed in source; Go CI execution pending) |
| **Track A (Canonical Sovereign)** | `agents/windows-endpoint` | Go 1.23 + Sysmon/EVTX XML + WiX v4 MSI | `IMPLEMENTED` / `BLOCKED` (Phase 1 defect `DEF-003` fixed in source; Go CI execution pending) |
| **Track A (Canonical Sovereign)** | `apps/console` | Next.js 15 + React 19 (18 BFF routes, 21 built routes) | `UNIT_TESTED` (`13/13` tests, `tsc`, `next build` PASS) |
| **Track A (Canonical Sovereign)** | `apps/corporate-web` | Next.js 15 + React 19 (2 API routes, 26 static pages) | `UNIT_TESTED` (`9/9` tests, `tsc`, `next build` PASS) |
| **Track A (Data & Contracts)** | `database/migrations/` | PostgreSQL 16 + TimescaleDB (`001`–`016` SQL) | `IMPLEMENTED` / `BLOCKED` (checksums intact; live DB replay requires `psql`) |
| **Track A (Data & Contracts)** | `packages/contracts/` | JSON Schema (`event-v0.schema.json`), shared design tokens | `UNIT_TESTED` |
| **Track A (Infrastructure)** | `infrastructure/` | Helm v3, Docker Compose, DR scripts, Air-Gap scripts, Benchmarks | `IMPLEMENTED` / `BLOCKED` (static preflight `0 issues`; live cluster execution pending) |
| **Track B (Hybrid Dev/Hub)** | `server.ts` + `src/` | Node 22 + Express (150 routes) + React 19 + Vite + Firebase | `UNIT_TESTED` (`87/87` Track B / `109/109` root `npm test`, `tsc`, `eslint firestore.rules`, `vite build` PASS) |

---

## 3. Reconciled Discrepancies Against Legacy Audit Snapshots

Prior snapshot reports in `docs/audit/` (dated 2026-12-12 through 2026-12-16) contained statements that drifted from the current repository state:

1. **Dockerfiles Inventory:** All 6 Dockerfiles (`Dockerfile`, `services/api/Dockerfile`, `services/ingest/Dockerfile`, `agents/linux-endpoint/Dockerfile`, `apps/console/Dockerfile`, `apps/corporate-web/Dockerfile`) exist in this repository, pin immutable `@sha256:` base digests, run as numeric non-root UIDs, and have completed Phase 2 hardening (`DEF-005` `IMPLEMENTED`; `verify-production-release.sh` `0 issues`; Harbor `DRY_RUN=1` PASS). Live Docker/Trivy/Syft/Cosign verification and `services/ingest/go.sum` generation (`DEF-004`) remain `BLOCKED` on target Linux CI infrastructure.
2. **Database Migration Coverage:** `docs/MIGRATIONS.md` previously documented only `001`–`012` and `docs/architecture/MODULE_DEPENDENCY_MAP.md` referenced `001`–`013`. The repository contains 16 intact forward-only migrations (`001`–`016`), cryptographically locked via `database/migrations/CHECKSUMS.sha256` (`16/16 OK`); both documents have been reconciled.
3. **Go Agent Source Defects (Now Remediated in Phase 1):** Legacy reports dated 2026-12-16 stated `0` open P0/P1 repository defects. Direct Phase 0 inspection uncovered 3 real Go agent defects (`DEF-001` Linux FIM test return-value compile error, `DEF-002` Linux eBPF test stale 312-byte ABI offsets, `DEF-003` Windows `<Events>` prefix-collision XML parser bug) plus 1 missing Go lockfile (`DEF-004` `services/ingest/go.sum`). `DEF-001`, `DEF-002`, and `DEF-003` are now fixed in source; Go execution verification remains `BLOCKED` until run on a Go 1.23 runner.
4. **Automated Test Accounting:** Legacy reports cited `132/132` tests. Current deduplicated locally executable test count is **`187/187`** (`109` via root `npm test` [`87` Track B + `9` `apps/corporate-web` + `13` `apps/console`] + `78` `services/api` Python tests; standalone sub-app runs also verified independently), excluding Go module tests (`BLOCKED` locally).

---

## 4. Authoritative Readiness Verdict

- **Earned Status:** `UNIT_TESTED` (TypeScript/Node.js/Python suites) and `IMPLEMENTED` (Go agents/ingest, PostgreSQL 16 migrations, Helm/DR manifests).
- **NOT Claimed:** `DEPLOYED`, `LIVE_VERIFIED`, `EXTERNALLY_AUDITED`, or `ACCEPTED`. No production deployment, live multi-tenant PostgreSQL RLS test, live Keycloak MFA E2E, live DR restore drill, or independent third-party VAPT has been executed in this environment.
