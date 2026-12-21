# GovShield AI — Container & Release Guide

**Last Reconciled:** 2026-12-20 (Post-Phase 2 Container Hardening)  
**Scope:** Architecture-derived hardening across all 6 existing service Dockerfiles and all 6 build-context `.dockerignore` files. Zero speculative Dockerfiles added; zero base-image `@sha256:` digests weakened.

---

## 1. Hardened Container Inventory (Derived From Helm, Compose & Systemd Boundaries)

| Dockerfile Path | Service / Track | Base Images (Immutable `@sha256:`) | Numeric Runtime UID:GID | Build Context `.dockerignore` | Hardening Applied in Phase 2 | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `Dockerfile` | Track B Hybrid Hub (`server.ts` + `dist/`) | `node:22-slim@sha256:bb1bfa8e...` | `10001:10001` | `/.dockerignore` *(added)* | Strict `package-lock.json` `npm ci`, root-owned immutable `/app`, dedicated `0700` writable `GOVSHIELD_DATA_DIR=/var/lib/govshield`, `nologin` shell | `IMPLEMENTED` (Docker build `BLOCKED` locally) |
| `services/api/Dockerfile` | Track A Control Plane API (`:8000`) & Correlator (`:9092`) | `python:3.11-slim@sha256:70328419...` | `1001:1001` | `services/api/.dockerignore` *(added)* | Air-gap `--disable-pip-version-check`, root-owned read-only `app/` + `rules/`, numeric UID `1001:1001` (matches Helm `podSecurityContext`), 3s HTTP-200 healthcheck, dual API/Correlator contract documented | `IMPLEMENTED` (Docker build `BLOCKED` locally) |
| `services/ingest/Dockerfile` | Track A Go Ingest Gateway (`:8081`/`:9091`) | `golang:1.23-alpine@sha256:383395b7...` -> `alpine:3.21@sha256:bc214871...` | `1001:1001` | `services/ingest/.dockerignore` *(added)* | `go.mod` + `go.sum*` conditional `go mod download && go mod verify`, `ca-certificates`, default `GOVSHIELD_ADMIN_LISTEN_ADDR=":9091"`, strict `:9091/healthz` healthcheck (removed `:8081` plaintext fallback) | `IMPLEMENTED` / `BLOCKED` on `DEF-004` (`go.sum`) & Docker |
| `agents/linux-endpoint/Dockerfile` | Track A Linux Endpoint Agent (CO-RE eBPF + FIM) | `golang:1.23-bookworm@sha256:167053a2...` -> `debian:bookworm-slim@sha256:e67eeead...` | `1001:1001` | `agents/linux-endpoint/.dockerignore` *(added)* | **Fixed `DEF-005`**: removed silent `go mod download \|\| true`, added `ca-certificates`, pre-created `0700` `/var/lib/govshield-agent/spool`, documented canonical host systemd (`deploy/govshield-agent.service`) vs DaemonSet boundary | `IMPLEMENTED` (Docker/Go build `BLOCKED` locally) |
| `apps/console/Dockerfile` | Track A SOC Console BFF (`:3001`) | `node:22-alpine@sha256:2dcba0c1...` | `1001:1001` | `apps/console/.dockerignore` | Strict `package-lock.json` `npm ci` (removed unpinned `npm install` fallback), root-owned read-only standalone bundle, numeric UID `1001:1001`, Alpine BusyBox `-S -g/-u -G` flags | `IMPLEMENTED` (Docker build `BLOCKED` locally) |
| `apps/corporate-web/Dockerfile` | Track A Public Corporate Web (`:3000`) | `node:22-alpine@sha256:2dcba0c1...` | `1001:1001` | `apps/corporate-web/.dockerignore` *(tightened)* | Strict `package-lock.json` `npm ci`, root-owned read-only bundle, numeric UID `1001:1001`, Node `fetch` healthcheck aligned with Console/Hub, `.env.*`/`tests` excluded | `IMPLEMENTED` (Docker build `BLOCKED` locally) |

---

## 2. Supply-Chain & Release Governance Pipeline

- **Harbor On-Premises Release Script (`infrastructure/harbor/harbor-build-sign-push.sh`):** Builds the 5 Track A images with Buildx (`--provenance=true --sbom=true`), captures immutable `@sha256:` digests, enforces `trivy image --severity CRITICAL,HIGH --exit-code 1`, generates CycloneDX SBOMs (`syft`), and signs/attests with `cosign`. Verified locally via `DRY_RUN=1 bash infrastructure/harbor/harbor-build-sign-push.sh`.
- **CD & Rollback Pipeline (`.github/workflows/cd-release-rollback.yml`):** Enforces immutable `@sha256:` image digests, pre-deploy `cosign verify` and `cosign verify-attestation --type cyclonedx`, Helm deployment via `infrastructure/helm/govshield-platform/`, and hashed deployment evidence archiving.
- **Existing Release References:** `docs/RELEASE_ROLLBACK_GOVERNANCE.md`, `docs/release/RELEASE_ACCEPTANCE_DOSSIER.md`.

---

## 3. Remaining External Container Build & Release Gates (`BLOCKED` Locally)

Because `docker`, `go`, `trivy`, `syft`, `cosign`, and `helm` are not installed in this sandbox, live container verification must execute on the target Linux CI/build host:
1. Resolve `DEF-004` on Go 1.23 runner: `cd services/ingest && go mod tidy && go mod verify` (commit authentic `services/ingest/go.sum`).
2. Build all 6 images locally/in CI (`docker buildx build`) and verify non-root read-only startup (`--read-only --tmpfs /tmp` + volume mount for Track B `/var/lib/govshield` and Linux agent `/var/lib/govshield-agent/spool`).
3. Run `infrastructure/harbor/harbor-build-sign-push.sh` against private Harbor registry and confirm `0` Critical/High Trivy CVEs, CycloneDX SBOM attestation, and Cosign signature verification.
4. Execute `cd-release-rollback.yml` staging deploy + rollback drill with Helm `values-production.yaml` and `values-airgapped.yaml`.
