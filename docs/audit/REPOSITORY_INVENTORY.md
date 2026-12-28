# GovShield AI — Authoritative Repository Inventory

**Audit Date:** 2026-12-28  
**Authoritative Git Commit SHA:** `UNAVAILABLE` (workspace snapshot contains no `.git` metadata; record `git rev-parse HEAD` during CI checkout before tagging a release).  
**Post-Cleanup Workspace Scope:** Clean of orphaned `public/assets/aistudio/`, stale `test-results/`, `bun.lock`, `apps/*/tsconfig.tsbuildinfo`, and `infrastructure/benchmarks/__pycache__/`.

---

## 1. Directory Inventory

| Directory | Role | Primary Tech / Artifacts |
|---|---|---|
| `/` (root) | Track B Hybrid Hub & workspace manifests | `server.ts`, `Dockerfile`, `package.json`, `package-lock.json`, `docker-compose.yml`, `docker-compose.dev.yml`, `firestore.rules`, `.gitlab-ci.yml`, `.gitignore`, `.dockerignore` |
| `src/` | Track B React 19 + Vite SPA + Express v1 backend | `src/server/*`, `src/server/__tests__/*` (32 root test suites), `src/components/*`, `src/pages/*`, `src/services/*` |
| `apps/console/` | Track A Sovereign Enterprise Security Console (Z2-SOC) | Next.js `15.3.3`, standalone `package-lock.json`, `Dockerfile`, OIDC PKCE S256 BFF, 4 portal boundaries |
| `apps/corporate-web/` | Standalone Bilingual Corporate Website (Z1-Public) | Next.js `15.3.3`, standalone `package-lock.json`, `Dockerfile`, `docker-compose.yml`, `/bn` & `/en` routes |
| `services/api/` | Track A Core Sovereign API & Correlator Worker (Z2/Z4) | Python 3.11 FastAPI, `app/workers/correlator_main.py`, `Dockerfile`, `121` unit tests |
| `services/ingest/` | Track A High-Throughput Telemetry Ingest (Z3-Ingest) | Go 1.26, mTLS `:8081`, internal admin/metrics `:9091`, NATS JetStream publisher, `Dockerfile` |
| `services/pysigma_worker/` | Isolated LGPL-3.0 pySigma Transpiler Subprocess | `transpile_worker.py`, `requirements-pysigma.txt` (opt-in `/opt/pysigma-venv` in root `Dockerfile`) |
| `agents/linux-endpoint/` | Linux Host FIM & CO-RE eBPF Sensor | Go + C eBPF (`bpf/`), `Makefile`, `Dockerfile` (no pre-compiled binaries committed) |
| `agents/windows-endpoint/` | Passive Windows Telemetry Collector | Go + WiX v4 MSI, GPO PowerShell deployer, passive Sysmon XML (`deploy/`) |
| `database/` | PostgreSQL 16 + TimescaleDB Schema & Verification | `22` numbered SQL migrations (`001–016` protected + `017–022` additive), `CHECKSUMS.sha256`, `CHECKSUMS_ADDITIVE.sha256`, `migrate.sh`, `verify_migration_checksums.sh`, `tests/run_postgres_rls_tests.sh`, ClickHouse DDL |
| `infrastructure/` | Sovereign Deployment, DR, Air-Gap, IaC & Release Gates | Helm chart (`infrastructure/helm/govshield-platform/` with `11` overlays), Terraform (`infrastructure/terraform/`), Docker Compose platform stack, `infrastructure/dr/Dockerfile` + backup/restore scripts, Harbor Cosign script, Keycloak realm, Prometheus/Falco/OPA configs, `scripts/verify-production-release.sh` |
| `packages/` | Cross-Track Contracts & JSON Schemas | `packages/contracts/src/governance.ts`, `packages/contracts/schemas/*.json` |
| `docs/` | Engineering, Security, API, ADR, Runbook & Audit Suite | `docs/api/openapi.yaml` (OpenAPI 3.1.0), `docs/adr/`, `docs/runbooks/`, `docs/audit/` |
| `.github/workflows/` | GitHub Actions CI, DevSecOps & CD Pipelines | `ci-platform.yml`, `devsecops-pipeline.yml`, `cd-release-rollback.yml` |
| `security/`, `config/`, `scripts/`, `tests/`, `.zap/` | Threat models, RBAC matrix, SBOM validation, Playwright E2E/WCAG, ZAP baseline rules | `security/RBAC_MATRIX.md`, `security/STRIDE_THREAT_MODEL.md`, `scripts/validate-sbom.py`, `tests/e2e/wcag-a11y-and-portal-smoke.spec.ts`, `.zap/rules.tsv` |

---

## 2. Deployable Workloads & Container Matrix (7 Digest-Pinned Dockerfiles)

| Workload | Dockerfile | Pinned Base Image | Non-Root User | Track |
|---|---|---|---|---|
| Root Hybrid Hub | `/Dockerfile` | `node:22-slim@sha256:bb1bfa8e...` | `10001:10001` | Track B |
| Sovereign Console | `apps/console/Dockerfile` | `node:22-alpine@sha256:2dcba0c1...` | `nextjs` (`1001`) | Track A |
| Corporate Website | `apps/corporate-web/Dockerfile` | `node:22-alpine@sha256:2dcba0c1...` | `nextjs` (`1001`) | Public Edge |
| Sovereign API & Correlator | `services/api/Dockerfile` | `python:3.11-slim@sha256:70328419...` | non-root | Track A |
| Telemetry Ingest | `services/ingest/Dockerfile` | `golang:1.26-alpine@sha256:4d2cf55d...` → `alpine:3.21@sha256:bc214871...` | non-root | Track A |
| Linux Endpoint Agent | `agents/linux-endpoint/Dockerfile` | `golang:1.26-bookworm@sha256:d82c8c8d...` → `debian:bookworm-slim@sha256:e67eeead...` | non-root | Track A |
| Sovereign DR Tools | `infrastructure/dr/Dockerfile` | `alpine:3.21@sha256:bc214871...` | `10001:10001` | Track A DR |

---

## 3. Quarantine & Legacy Artifact Register
- `infrastructure/k8s/production-stack.yaml` — Explicitly marked `DEPRECATED LEGACY MANIFEST` under `ADR-008`. Retained for historical reference only; production must deploy exclusively via `infrastructure/helm/govshield-platform/`.
- `.aistudio/` & `.govshield-data/` — Local harness and dev runtime directories excluded via `.gitignore` and `.dockerignore`; never shipped in containers.
