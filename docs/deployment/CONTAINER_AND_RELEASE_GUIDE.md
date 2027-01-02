# GovShield AI — Container Hardening & Sovereign Release Guide

- **Last Reconciled:** 2026-12-20 (Post-Phase 2 Container Hardening)
- **Classification:** L3 Confidential — DevSecOps, Platform Engineering & Release Governance
- **Scope:** Architecture-derived hardening across all 6 production service Dockerfiles and all 6 build-context `.dockerignore` files. Zero speculative Dockerfiles added; zero base-image `@sha256:` digests weakened.
- **Companion References:** `docs/security/CONTAINER_HARDENING_STANDARD.md`, `docs/RELEASE_ROLLBACK_GOVERNANCE.md`, `docs/guides/AIRGAPPED_SOVEREIGN_DEPLOYMENT_GUIDE.md`

---

## 1. Hardened Container Inventory (Derived From Helm, Compose & Systemd Boundaries)

| Dockerfile Path | Service / Track | Base Images (Immutable `@sha256:`) | Numeric Runtime UID:GID | Build Context `.dockerignore` | Hardening Applied in Phase 2 | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `Dockerfile` | Track B Hybrid Hub (`server.ts` + `dist/`) | `node:22-slim@sha256:bb1bfa8e...` | `10001:10001` | `/.dockerignore` *(added)* | Strict `package-lock.json` `npm ci`, root-owned immutable `/app`, dedicated `0700` writable `GOVSHIELD_DATA_DIR=/var/lib/govshield`, `nologin` shell; tests/docs/dev sources stripped from final runtime stage | `IMPLEMENTED` (Docker build `BLOCKED` locally) |
| `services/api/Dockerfile` | Track A Control Plane API (`:8000`) & Correlator (`:9092`) | `python:3.11-slim@sha256:70328419...` | `1001:1001` | `services/api/.dockerignore` *(added)* | Air-gap `--disable-pip-version-check`, root-owned read-only `app/` + `rules/`, numeric UID `1001:1001` (matches Helm `podSecurityContext`), 3s HTTP-200 healthcheck, dual API/Correlator contract documented | `IMPLEMENTED` (Docker build `BLOCKED` locally) |
| `services/ingest/Dockerfile` | Track A Go Ingest Gateway (`:8081`/`:9091`) | `golang:1.23-alpine@sha256:383395b7...` -> `alpine:3.21@sha256:bc214871...` | `1001:1001` | `services/ingest/.dockerignore` *(added)* | `go.mod` + `go.sum*` conditional `go mod download && go mod verify`, `ca-certificates`, default `GOVSHIELD_ADMIN_LISTEN_ADDR=":9091"`, strict `:9091/healthz` healthcheck (removed `:8081` plaintext fallback) | `IMPLEMENTED` / `BLOCKED` on `DEF-004` (`go.sum`) & Docker |
| `agents/linux-endpoint/Dockerfile` | Track A Linux Endpoint Agent (CO-RE eBPF + FIM) | `golang:1.23-bookworm@sha256:167053a2...` -> `debian:bookworm-slim@sha256:e67eeead...` | `1001:1001` | `agents/linux-endpoint/.dockerignore` *(added)* | **Fixed `DEF-005`**: removed silent `go mod download \|\| true`, added `ca-certificates`, pre-created `0700` `/var/lib/govshield-agent/spool`, documented canonical host systemd (`deploy/govshield-agent.service`) vs DaemonSet boundary | `IMPLEMENTED` (Docker/Go build `BLOCKED` locally) |
| `apps/console/Dockerfile` | Track A SOC Console BFF (`:3001`) | `node:22-alpine@sha256:2dcba0c1...` | `1001:1001` | `apps/console/.dockerignore` | Strict `package-lock.json` `npm ci` (removed unpinned `npm install` fallback), root-owned read-only standalone bundle, numeric UID `1001:1001`, Alpine BusyBox `-S -g/-u -G` flags | `IMPLEMENTED` (Docker build `BLOCKED` locally) |
| `apps/corporate-web/Dockerfile` | Track A Public Corporate Web (`:3000`) | `node:22-alpine@sha256:2dcba0c1...` | `1001:1001` | `apps/corporate-web/.dockerignore` *(tightened)* | Strict `package-lock.json` `npm ci`, root-owned read-only bundle, numeric UID `1001:1001`, Node `fetch` healthcheck aligned with Console/Hub, `.env.*`/`tests` excluded | `IMPLEMENTED` (Docker build `BLOCKED` locally) |

---

## 2. Container Runtime Security Baseline

Every production container deployed via `infrastructure/helm/govshield-platform/` enforces the following non-negotiable Kubernetes `securityContext`:

- `runAsNonRoot: true` with explicit numeric UID/GID (`1001:1001` on Track A, `10001:10001` on Track B) so `PodSecurityAdmission: restricted` passes cleanly.
- `allowPrivilegeEscalation: false` and `capabilities: { drop: ["ALL"] }` (exception: optional Linux eBPF DaemonSet adds strictly `BPF` and `PERFMON` when host systemd is not used).
- `readOnlyRootFilesystem: true` paired with explicit bounded `emptyDir` / `tmpfs` mounts (`/tmp`) and narrow persistent mounts only where stateful spooling is required (`/var/lib/govshield`, `/var/lib/govshield-agent/spool`).
- `seccompProfile: { type: RuntimeDefault }`.
- Zero build toolchains, git metadata, `.env` files, or private keys present in final runtime layers (enforced by `.dockerignore` and multi-stage builds).

---

## 3. Supply-Chain & Release Governance Pipeline

### 3.1 On-Premises Harbor Build, Scan, SBOM & Cosign Script
`infrastructure/harbor/harbor-build-sign-push.sh` orchestrates deterministic, sovereign release artifact creation:
1. Builds all 5 Track A images via `docker buildx build --provenance=true --sbom=true`.
2. Captures immutable `@sha256:` content digests (mutable `:latest` tags are forbidden in staging/production manifests).
3. Enforces vulnerability gate: `trivy image --severity CRITICAL,HIGH --exit-code 1`.
4. Generates CycloneDX 1.5 SBOMs using `syft` for every image digest.
5. Signs each image digest and attaches CycloneDX SBOM attestations via `cosign sign` and `cosign attest` using sovereign offline keys or air-gapped Fulcio/Rekor instances.
6. Local dry-run verification:
   ```bash
   DRY_RUN=1 bash infrastructure/harbor/harbor-build-sign-push.sh
   ```

### 3.2 CD & Rollback Pipeline (`.github/workflows/cd-release-rollback.yml`)
- Rejects any deployment input lacking `@sha256:` immutable digests.
- Runs pre-deploy `cosign verify` and `cosign verify-attestation --type cyclonedx`.
- Requires manual dual-control approval in GitHub Environment `production-approval`.
- Executes Helm upgrade against `infrastructure/helm/govshield-platform/` and archives hashed deployment evidence bundles.
- Companion governance documents: `docs/RELEASE_ROLLBACK_GOVERNANCE.md`, `docs/release/RELEASE_ACCEPTANCE_DOSSIER.md`.

---

## 4. Remaining External Container Build & Release Gates (`BLOCKED` Locally)

Because `docker`, `go`, `trivy`, `syft`, `cosign`, and `helm` are not installed in this sandbox, live container verification must execute on the target Linux CI/build host:

1. **Resolve `DEF-004` on Go 1.23 Runner:**
   ```bash
   cd services/ingest && go mod tidy && go mod verify
   # Commit authentic services/ingest/go.sum
   ```
2. **Build & Verify Read-Only Non-Root Startup Across All 6 Images:**
   ```bash
   docker buildx build -t govshield-hub:verify .
   docker run --rm --read-only --tmpfs /tmp -v /tmp/gs-data:/var/lib/govshield govshield-hub:verify
   ```
3. **Execute Harbor Signed Release Pipeline:**
   - Run `infrastructure/harbor/harbor-build-sign-push.sh` against the private Harbor registry and confirm `0` Critical/High Trivy CVEs, CycloneDX SBOM attestation, and Cosign signature verification.
4. **Execute Staging Deploy + Rollback Drill:**
   - Run `cd-release-rollback.yml` staging deploy and rollback verification with both `values-production.yaml` and `values-airgapped.yaml`.
