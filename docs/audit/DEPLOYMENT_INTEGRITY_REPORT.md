# GovShield AI — Deployment Integrity & Supply-Chain Report

**Audit Date:** 2026-12-28  
**Pre-Flight Verification Gate:** `bash infrastructure/scripts/verify-production-release.sh` → **PASS (0 issues, 46 checks verified)**.

---

## 1. Container & Image Integrity Matrix

| Service | Dockerfile | Base Image Pinning | Harbor Pipeline | Helm / Compose Parity |
|---|---|---|---|---|
| Root Hybrid Hub (Track B) | `/Dockerfile` | `node:22-slim@sha256:bb1bfa8e...` | Track B (non-sovereign) | Supports opt-in `GOVSHIELD_ENABLE_PYSIGMA=1` for `/opt/pysigma-venv`; slim fail-closed default (`0`) |
| Sovereign API & Correlator | `services/api/Dockerfile` | `python:3.11-slim@sha256:70328419...` | Included (`govshield-api`) | Shared image for `govshield-api` (`:8000`) and `govshield-correlator` (`:9092`) |
| Telemetry Ingest | `services/ingest/Dockerfile` | `golang:1.26-alpine@sha256:4d2cf55d...` → `alpine:3.21@sha256:bc214871...` | Included (`govshield-ingest`) | Aligned `:8081` mTLS intake and `:9091` internal admin/metrics |
| Sovereign Console | `apps/console/Dockerfile` | `node:22-alpine@sha256:2dcba0c1...` | Included (`govshield-console`) | Copies `/app/public ./public` (`/theme-init.js`); `:3001` healthcheck |
| Corporate Website | `apps/corporate-web/Dockerfile` | `node:22-alpine@sha256:2dcba0c1...` | Included (`govshield-corporate-web`) | Tag unified to `govshield/corporate-web:1.0.0` + `node fetch` healthcheck across all compose files |
| Linux Endpoint Agent | `agents/linux-endpoint/Dockerfile` | `golang:1.26-bookworm@sha256:d82c8c8d...` → `debian:bookworm-slim@sha256:e67eeead...` | Included (`govshield-linux-agent`) | Zero pre-compiled binaries committed |
| **Sovereign DR Tools (NEW)** | `infrastructure/dr/Dockerfile` | `alpine:3.21@sha256:bc214871...` | **Included (`govshield-dr-tools`)** | Resolves `DEF-01` for `dr-backup-cronjob.yaml` (`govshield/dr-tools:1.0.0`); non-root `10001:10001` |

---

## 2. Runtime, Lockfile & CI/CD Alignment

| Check | Before Remediation | After Remediation |
|---|---|---|
| Node.js Runtime Version | Drift: Node `22` in Dockerfiles/root vs Node `24` in GitHub Actions | **Unified Node 22 LTS (`>=22.24.0`)** across `package.json` (all 3 workspaces), all 3 Node Dockerfiles, GitHub Actions, and GitLab CI |
| Lockfile Enforcement | Silent `npm ci \|\| npm install` fallbacks in CI + obsolete `bun.lock` | **Strict `npm ci`** everywhere; `bun.lock` removed; all 3 `package-lock.json` (`lockfileVersion: 3`) verified synced |
| GitLab CI Security Parity | Missing root tests, PG RLS tests, Trivy scan, and Cosign verify before deploy | **Added** `root-workspace-test`, `postgres-migrations-rls`, `supply-chain-trivy-scan`, `GOVSHIELD_TESTING=1`, Alpine `3.21`, and mandatory `cosign verify` before `deploy_production` |
| Release Pre-Flight Gate | Checked `>= 13` migrations, unanchored YAML keys, and 6 Dockerfiles | **Hardened** to enforce `>= 22` migrations + checksum script, block-scoped YAML `enabled: true` across 8 production sections, all `7` Dockerfiles, Harbor `DRY_RUN=1`, strict CI, hygiene, and mirrored asset SHA-256 parity |

---

## 3. External Deployment Gates Still Required Before Cutover
Because `docker`, `helm`, `kubectl`, `terraform`, `trivy`, `syft`, and `cosign` are not installed in this container, operators must execute the following on the CI/staging runner:
1. Build and push all 6 Track A images (including `govshield-dr-tools`) via `infrastructure/harbor/harbor-build-sign-push.sh` and capture immutable `@sha256:` image digests.
2. Execute `helm lint` and `helm template` across all 11 environment overlays and `terraform init -backend=false && terraform validate`.
3. Run a live staging deployment and timed DR backup + restore drill (`docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md`) verifying `govshield-sovereign-dr-backup` CronJob execution and `verify_audit_worm_chain()`.
