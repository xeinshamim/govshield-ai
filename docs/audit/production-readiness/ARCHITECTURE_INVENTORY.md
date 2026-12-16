# GovShield AI — Architecture Inventory & Drift Analysis

- **Audit Date:** 2026-12-15
- **Scope:** Phase 1 Repository Discovery & Phase 2 Architecture / Engineering Evaluation

---

## 1. Complete Deployable Applications & Services Inventory

| # | Component | Path | Language / Runtime | Framework / Key Deps | Port | Lockfile / Deps | Production Role |
|---|---|---|---|---|---:|---|---|
| 1 | **Root Sovereign Portal & Express API** | `/server.ts`, `/src/` | TypeScript / Node 22 ESM | Express 4, React 19, Vite 6, Firebase SDK, `pg`, `zod`, `@google/genai` | `3000` | `package-lock.json` **+ stray `bun.lock`** | Legacy/unified sovereign command portal + Express `/api/v1/*` control plane |
| 2 | **Corporate Website** | `apps/corporate-web/` | TypeScript / Node 22 | Next.js 15 (standalone), React 19, Zod, Nodemailer | `3000` | `apps/corporate-web/package-lock.json` | Public marketing/company website + `/api/contact` lead intake |
| 3 | **Enterprise Security Console** | `apps/console/` | TypeScript / Node 22 | Next.js 15 (standalone), React 19, Tailwind | `3001` | `apps/console/package-lock.json` | Track A decoupled SOC Operator UI + OIDC PKCE BFF (`/api/auth/*`, `/api/console/*`) |
| 4 | **Core Control Plane API** | `services/api/` | Python 3.11 | FastAPI, Uvicorn, Pydantic v2, `psycopg` + `psycopg_pool`, `nats-py`, `redis`, `PyJWT` | `8000` | `services/api/requirements.txt` (no hash lockfile) | Track A sovereign detection, alert triage, WORM audit, human approvals, sovereign AI advisor, NATS consumer |
| 5 | **Telemetry Ingestion Gateway** | `services/ingest/` | Go 1.23 | Go `net/http`, `github.com/nats-io/nats.go` | `8081` | `services/ingest/go.mod` | Track A high-throughput mTLS/SPIFFE HTTP telemetry intake -> NATS JetStream |
| 6 | **Linux Endpoint Sentinel Agent** | `agents/linux-endpoint/` | Go 1.23 + C (eBPF CO-RE) | Go stdlib + `libbpf` C bridge (`govshield_sensor.bpf.c`, `govshield_ebpf_bridge.c`) | N/A (outbound mTLS) | `agents/linux-endpoint/go.mod` | Linux 5.8+ kernel eBPF ringbuf + userspace `/proc` + SHA-256 FIM endpoint collector |

---

## 2. Supporting Modules, Contracts, Database & Infrastructure

| Asset | Path | Purpose & Current State |
|---|---|---|
| **Shared Event Contracts** | `packages/contracts/` | JSON Schemas (`event-v0.schema.json`, `alert-v0.schema.json`) + TS interfaces (`src/events.ts`). Note: Go & Python validate against structural copies rather than code-generated bindings. |
| **Database Migrations** | `database/migrations/001..012` + `database/migrate.sh` | 12 sequential SQL migrations for PostgreSQL 16 + TimescaleDB 2.x with SHA-256 checksum ledger (`schema_migrations`). No rollback (`*.down.sql`) files. |
| **Firebase / Firestore Config** | `firestore.rules`, `firebase-blueprint.json`, `firebase-applet-config.json` | Client/server RBAC rules used exclusively by the Root Express + Vite portal (`src/`). Passes `npx eslint firestore.rules`. |
| **Helm Chart (3-Node HA)** | `infrastructure/helm/govshield-platform/` | Deploys **Track A only** (`govshield-api`, `govshield-ingest`, `govshield-console`) with PDB, HPA, NetworkPolicy, PSA Restricted, ExternalSecrets, DR CronJob, and regional overlays (`values-airgapped`, `values-south-asia`, `values-gcc`). |
| **Standalone K8s Blueprint** | `infrastructure/k8s/production-stack.yaml` | Deploys **Root Express (`govshield-app`)** (`replicas: 4`, HPA `4–16`) with ephemeral `emptyDir` at `/app/.govshield-data`. |
| **Docker Compose Topologies** | `/docker-compose.yml`, `/docker-compose.dev.yml`, `infrastructure/docker/docker-compose.platform.yml` | Root compose deploys `corporate-web`; dev compose boots PG/Redis/NATS/MinIO; platform compose deploys full Track A stack (TimescaleDB, Redis, NATS, MinIO, Keycloak, Ollama, Vault, Ingest, API, Console). |
| **Observability & DR & Air-Gap** | `infrastructure/monitoring/`, `infrastructure/dr/`, `infrastructure/airgap/`, `infrastructure/pilots/`, `infrastructure/hardening/`, `infrastructure/secrets/vault/` | Grafana SLO dashboard, Prometheus `ServiceMonitor` & alert rules, OTel Collector config, encrypted DR backup/restore scripts, air-gap bundle builder/verifier, Linux kernel sysctl + auditd hardening, Vault bootstrap & HCL policies. |
| **CI/CD Pipelines** | `.github/workflows/{ci-platform,devsecops-pipeline,cd-release-rollback}.yml`, `.gitlab-ci.yml` | GitHub Actions & GitLab CI pipelines covering Node, Python, Go, eBPF clang, PostgreSQL/TimescaleDB RLS, Helm, Syft SBOM, Trivy, Gitleaks, Semgrep, Cosign. |
| **Security & Architecture Docs** | `security/`, `docs/`, root `*.md` | STRIDE threat model, RBAC matrix, ADRs, runbooks, compliance guides, architecture docs. |

---

## 3. Trust Boundaries & Data Flows

### Track A (Target Sovereign Microservice Architecture)
```
[Linux Endpoint Agent (eBPF + FIM + DiskSpool)]
   --(TLS 1.3 mTLS + SPIFFE X.509, Gzip Batch POST /v0/ingest/batch)-->
[Go Ingest Gateway (:8081)]  [TRUST BOUNDARY 1: Endpoint -> Edge]
   --(NATS JetStream GOVSHIELD_TELEMETRY events.<tenant>.<type>)-->
[NATS JetStream (:4222)]     [TRUST BOUNDARY 2: Edge -> Internal Mesh]
   --(Pull Consumer govshield-api-correlator)-->
[Python Control Plane API (:8000)]
   ├── TimescaleDB/PostgreSQL (:5432, per-tx RLS app.current_tenant_id, WORM audit_logs)
   ├── Redis (:6379, distributed rate limit + correlation windows)
   └── Sovereign Local AI (Ollama :11434 / vLLM :8000, SSRF allowlist)
   ^--(Bearer OIDC JWT verified via Keycloak JWKS)--
[Enterprise Console BFF (Next.js :3001)] [TRUST BOUNDARY 3: Browser -> BFF]
   ^--(AES-256-GCM HttpOnly SameSite=Lax Cookie + Origin/CSRF check)--
[SOC Analyst Browser] <-> [Keycloak OIDC PKCE S256 (:8080)]
```

### Track B / Legacy Root Portal Architecture (Co-existing in Same Repo)
```
[Browser SPA (Vite React 19)]
   ├── Direct Firestore SDK (governed by firestore.rules)
   └── HTTPS /api/v1/* (Firebase ID Token / Bearer) -> [Root Express server.ts (:3000)]
         ├── PostgreSQL (socStore, forensicStore, detectionStore, governanceStore)
         ├── Local Disk JSON (.govshield-data/: caseAsm, operations, identityGovernance)
         ├── Pure In-Memory Maps (soar, threatVuln, registry)
         └── Gemini API (server-side proxy only via @google/genai)
```

---

## 4. Architectural Findings

### Finding `HIGH-08` — Dual/Fragmented Control-Plane Architecture & Three Divergent Deployment Topologies
- **Unique ID:** `HIGH-08`
- **Title:** Dual Overlapping Control Planes and Three Disconnected Deployment Topologies Create Architectural Drift
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:**
  - `/server.ts`, `/src/server/v1Router.ts`
  - `/services/api/app/main.py`
  - `/Dockerfile`, `/docker-compose.yml`, `/infrastructure/docker/docker-compose.platform.yml`, `/infrastructure/k8s/production-stack.yaml`, `/infrastructure/helm/govshield-platform/`
- **Exact code references:**
  - Root Express control plane: `server.ts:1-220`, `src/server/v1Router.ts:1-5100+` (Firebase Auth + 14+ RBAC roles + Gemini proxy + local `.govshield-data` / memory stores)
  - Track A Python control plane: `services/api/app/main.py:163-660` (Keycloak OIDC JWT + 6 RBAC roles + local Ollama/vLLM + NATS JetStream)
  - Deployment divergence: `/Dockerfile:1-26` builds Root Express; `/docker-compose.yml:1-31` builds `apps/corporate-web`; `infrastructure/helm/govshield-platform/templates/deployments.yaml:1-5` deploys `api`, `ingest`, `console`; `infrastructure/k8s/production-stack.yaml:76-153` deploys `govshield-app` (Root Express).
- **Technical evidence:** Both backends expose `/api/v1/*` routes with incompatible authentication providers (Firebase vs. Keycloak OIDC), incompatible RBAC role taxonomies (`TENANT_OWNER`/`SOC_LEAD`/`PLATFORM_ADMIN` vs. `platform_superadmin`/`tenant_admin`/`soc_lead`/`soc_analyst`/`auditor_readonly`/`agent_ingestor`), incompatible PostgreSQL schema usage (`tenant_key` text + `soc_*` tables in Migration `010`/`011` vs. UUID `tenant_id` + `security_events`/`security_alerts` in `001`–`004`), and completely separate Docker/Kubernetes deployment manifests.
- **Impact:** Operators deploying from root `Dockerfile` or `infrastructure/k8s/production-stack.yaml` run the Firebase-coupled monolith lacking Go mTLS ingestion and eBPF telemetry, while Helm deployments run Track A lacking SOAR playbooks, ASM, case management, and sector modules implemented only in Root Express. Security fixes applied to one control plane frequently miss the other (as confirmed by `HIGH-01`, `HIGH-02`, and `HIGH-04`).
- **Exploitability or failure scenario:** An organization deploys `infrastructure/k8s/production-stack.yaml` expecting the sovereign air-gapped Track A architecture documented in `docs/ARCHITECTURE.md`, inadvertently deploying Firebase-dependent Express pods with ephemeral `emptyDir` data stores and missing role checks on 6 endpoints.
- **Recommended remediation:** Adopt a binding Architectural Decision Record (ADR) declaring **Track A (`services/ingest` + `services/api` + `apps/console` + `agents/linux-endpoint`)** as the sole sovereign production runtime, formally deprecate or quarantine `server.ts` / `infrastructure/k8s/production-stack.yaml` as `dev/demo-portal` (or migrate required SOAR/Case/ASM modules into `services/api` behind PostgreSQL), and remove ambiguous root deployment artifacts once approved.
- **Required regression tests:** CI contract test verifying canonical deployment manifests (`Helm` + `docker-compose.platform.yml`) reference only approved production services and matching schema versions.
- **Verification criteria:** Signed ADR approved by architecture owners; single unambiguous production deployment topology documented across `README.md`, `DEPLOYMENT.md`, and Helm charts.

### Finding `MED-04` — CI vs. Dockerfile Peer-Dependency Mismatch (`typescript: ^7.0.2`), Node Engine Warnings & Reintroduced `bun.lock`
- **Unique ID:** `MED-04`
- **Title:** Root Lockfile Drift (`bun.lock`), `npm ci` Peer-Dependency Conflict (`typescript ^7.0.2`), and Node Engine Mismatch
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/package.json`, `/bun.lock`, `/Dockerfile`, `/.github/workflows/ci-platform.yml`, `/.github/workflows/devsecops-pipeline.yml`
- **Exact code references:**
  - `Dockerfile:7, 16`: `RUN npm ci --legacy-peer-deps` and `RUN npm ci --omit=dev --legacy-peer-deps`
  - `.github/workflows/ci-platform.yml:21` & `.github/workflows/devsecops-pipeline.yml:53`: `run: npm ci` (without `--legacy-peer-deps`)
  - Workspace root: `/bun.lock` (148,838 bytes) present alongside `/package-lock.json`
  - `package.json`: `typescript: ^7.0.2` conflicts with `@typescript-eslint/parser` peer range (`<6.1.0`), and `@firebase/*` packages declare `engines.node >= 24.12.0` against Node `22.24.0`.
- **Technical evidence:** Direct inspection of root files confirms both `bun.lock` and `package-lock.json` coexist, while `Dockerfile` explicitly worked around peer conflicts via `--legacy-peer-deps` that GitHub Actions does not pass.
- **Impact:** Unpredictable CI failures on `npm ci` during clean runner builds, non-deterministic lockfile resolution if engineers run `bun` vs `npm`, and potential runtime incompatibilities from Node 24 engine declarations on Node 22 LTS.
- **Exploitability or failure scenario:** A clean GitHub Actions runner executes `npm ci` and fails with `ERESOLVE` peer dependency conflict, blocking emergency security patch releases.
- **Recommended remediation:** Remove `/bun.lock` (enforce `npm` solely across repo via `.npmrc`/`packageManager`), pin `typescript` to a version compatible with `@typescript-eslint/*` (or upgrade ESLint TS plugins to TS 7-compatible versions), verify `npm ci` cleanly without `--legacy-peer-deps`, and align Firebase SDK versions with Node 22 LTS.
- **Required regression tests:** Clean-cache `npm ci` execution inside CI without `--legacy-peer-deps`; CI check failing if `bun.lock` or `yarn.lock` exists.
- **Verification criteria:** `npm ci` succeeds cleanly with zero `ERESOLVE` and zero `EBADENGINE` warnings on Node 22; only `package-lock.json` lockfiles exist.
