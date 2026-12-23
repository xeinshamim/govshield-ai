# STAGE 1 — Baseline Repository & Environment Audit (`GovShield AI Technologies`)

**Audit Date:** 12 December 2026 (`2026-12-12T04:01Z`)  
**Audit Method:** Direct filesystem inspection, toolchain discovery, and read-only command execution (`no production configuration modified during Stage 1`).

---

## 1. Git & Host Environment Snapshot

| Check | Measured Output / Status | Assessment |
| :--- | :--- | :--- |
| Git status & branch | `fatal: not a git repository (or any of the parent directories): .git` (`git 2.34.1` binary installed) | **GAP** — Workspace lacks `.git` history; local Git commit traceability unavailable here. |
| OS & Compute | `Linux-4.19.0-gvisor-x86_64-with-glibc2.36`, `x86_64`, `2 vCPU` (gVisor sandbox) | Sandbox execution environment only; unsuitable for HA cluster or 5k–10k EPS networked proof. |
| Python Runtime | `Python 3.11.2`, `pip3: MISSING`; third-party packages (`fastapi`, `uvicorn`, `PyJWT`, `psycopg`, `nats-py`, `pyyaml`) NOT installed | **PARTIAL** — Core domain modules run via stdlib, but live FastAPI ASGI server & Postgres driver cannot boot on this host. |
| Go Toolchain | `go: MISSING` | **BLOCKED ON HOST** — Go 1.23+ required for `services/ingest` and `agents/linux-endpoint`. |
| Containers & K8s | `docker: MISSING`, `helm: MISSING`, `kubectl: MISSING` | **BLOCKED ON HOST** — Full-stack Compose smoke & disposable K8s validation require Linux host. |
| Supply Chain Tools | `cosign: MISSING`, `syft: MISSING`, `trivy: MISSING`, `psql: MISSING` | **BLOCKED ON HOST** — `openssl`, `sha256sum`, and `tar` are installed. |
| Node.js Runtime | `node v22.23.5`, `npm 10.9.9`, `bun 1.4.5` | **AVAILABLE** — `apps/corporate-web`, `apps/console`, and root Vite app build cleanly. |

---

## 2. Verified vs. Unverified Baseline Components

### Verified Locally (Compile / Unit / Static / In-Process)
- **Corporate Website (`apps/corporate-web`)**: `tsc --noEmit`, `6/6` tests, and `next build` (26 routes) verified.
- **Enterprise Security Console (`apps/console`)**: `tsc --noEmit`, `6/6` contract/SSRF/CSRF/JWT tests, and `next build` verified.
- **Control Plane Core Domain (`services/api`)**: Python `py_compile` across 15 modules, `33/33` unittest suites (Schema, RBAC/ABAC, Sigma Detection, WORM Chain, OIDC HS256/claims, Local AI Guardrails/No-Redirect, Pilots KPI, HMAC-SHA256 Licensing, ISO Evidence, Dual-Control Approvals), and in-process unit test benchmark verified.
- **Shell Scripts (`infrastructure/airgap/`, `infrastructure/pilots/`)**: Validated via `bash -n` and `DRY_RUN=1` flags.

### Unverified at Runtime (Require External Toolchain / Live Dependencies)
- `services/ingest` and `agents/linux-endpoint`: Go compilation, `-race` tests, and TLS 1.3 mTLS handshake against live endpoints.
- `services/api/app/main.py` FastAPI HTTP server routing, `PostgresSovereignRepository` SQL queries against live TimescaleDB 2.17 + RLS triggers, and `RS256` JWKS verification against live Keycloak 26.
- Multi-container `docker compose` stack, live NATS JetStream broker durability, live Ollama/vLLM GPU inference, 3-node Kubernetes HA failover, zero-egress CNI enforcement, live Cosign/Syft image export, live DR restore, and external VAPT/ISO 27001 certification audits.

---

## 3. Concrete Defects & Configuration Gaps Found During Audit

| ID | Affected File(s) | Concrete Defect / Gap Identified | Severity |
| :--- | :--- | :--- | :--- |
| **D1** | `infrastructure/helm/govshield-platform/templates/_helpers.tpl` | `govshield.image` reads `.image.tag` only and ignores `.Values.global.imageTag`, causing `--set global.imageTag=...` in `.github/workflows/cd-release-rollback.yml` and `.gitlab-ci.yml` to deploy stale default tags (`0.2.0`/`0.1.0`) rather than the released milestone tag. | **High** |
| **D2** | `database/migrations/001_initial_sovereign_schema.sql`, `services/api/app/approvals/workflow.py` | Dual-control human approvals exist solely in process memory (`self._requests`). Under 3-replica HA Kubernetes (`api.replicaCount: 3`), requests created on Pod A fail (`404`) on Pod B and vanish on restart; `human_approvals` table with PostgreSQL RLS is missing. | **High** |
| **D3** | `infrastructure/docker/docker-compose.platform.yml`, `infrastructure/helm/govshield-platform/templates/deployments.yaml`, `services/api/app/main.py` | `govshield-ingest` now fails closed unless mTLS or `GOVSHIELD_INGEST_SHARED_TOKEN` is set, but neither Compose nor Helm wires `GOVSHIELD_INGEST_SHARED_TOKEN` / TLS paths. Also, `services/api/app/main.py` hardcodes `jwks_url` derivation instead of honoring an explicit `GOVSHIELD_OIDC_JWKS_URL`, and Compose lacks `GOVSHIELD_LICENSE_VERIFICATION_KEY`. | **High** |
| **D4** | `services/api/app/main.py` | FastAPI HTTP layer lacks API rate limiting (`429 Too Many Requests` / `Retry-After`) to defend authentication, licensing, and AI analysis routes from abusive request floods. | **Medium** |
| **D5** | `services/api/app/repositories/storage.py` | `PostgresSovereignRepository.append_audit_log` selects `ORDER BY id DESC LIMIT 1` without a per-tenant transaction advisory lock (`pg_advisory_xact_lock`), risking concurrent hash-chain forks under parallel workers; `list_audit_logs` caps at `LIMIT 500`, which truncates full WORM audit verification on busy tenants. | **High** |
| **D6** | `services/ingest/cmd/ingest/main.go`, `services/ingest/go.mod` | `govshield-ingest` validates JSON payloads, enforces mTLS/token auth, and deduplicates IDs in memory, but does not yet publish accepted events onto a live NATS JetStream socket (`GOVSHIELD_NATS_URL` is configured but unused in Go source). | **High** |
| **D7** | `infrastructure/helm/govshield-platform/`, `infrastructure/dr/` (missing) | Helm chart defines NetPol egress rules for `timescaledb`, `nats`, `keycloak`, and `ollama`/`vllm`, but relies on pre-installed external stateful pods and lacks automated encrypted backup/restore tooling and DR runbooks. | **Medium** |
| **D8** | `services/api/rules/*.json` & `services/api/app/main.py` rate/exception parity | `apps/console` and `apps/corporate-web` rely on Next.js 15 (`^15.3.3`) whose internal `postcss` transitive dependency has a known upstream advisory requiring Next 16 major evaluation. | **Low** |

---

## 4. Security Concerns & Host Requirements

### Security Concerns
1. **Unverified Live Cryptographic Auth**: `RS256` JWKS verification (`PyJWT`) and Linux endpoint mTLS certificate rotation are statically implemented and code-reviewed, but unexecuted end-to-end against Keycloak and a live Go mTLS listener.
2. **In-Memory Deduplication & Broker Gap**: Restarting `govshield-ingest` clears its TTL deduplication map; until live NATS JetStream publishing (`D6`) and PostgreSQL `ON CONFLICT` persistence run end-to-end, delivery durability cannot be claimed.
3. **Ephemeral vs. Persistent Approvals**: Defect `D2` would break dual-control auditability across HA pods unless backed by PostgreSQL + RLS.

### Mandatory Target Host Requirements (to Complete Full External Validation)
- **OS**: Ubuntu 24.04 LTS / RHEL 9+ x86_64 host (minimum 8 vCPU / 32 GB RAM / 200 GB SSD for full Docker + K8s + Load testing).
- **Toolchains**: `git` (initialized repository), `go >= 1.23`, `python >= 3.11` with `pip` (`requirements.txt` installed), `docker >= 26` + `compose v2`, `kubectl >= 1.30`, `helm >= 3.15`, disposable K8s cluster (`k3s` or 3-node `kind`/`kubeadm`), `cosign >= 2.2`, `syft >= 1.0`, `trivy >= 0.50`, `postgresql-client` (`psql`, `pg_dump`, `pg_restore`).

---

## 5. Recommended Sequential Execution Order
1. **Stage 2 (Host Verification & Remediation)**: Record exact sandbox Go/Python/Next.js baselines; implement safe code fixes for **D1** (Helm `global.imageTag`), **D2** (`human_approvals` SQL migration + Postgres repository support), **D3** (Compose/Helm OIDC JWKS & ingest token wiring), **D4** (API rate-limiting guard), **D5** (PostgreSQL WORM advisory lock & unpaginated chain verification), and **D7** (encrypted DR backup/restore scripts), then re-run full local tests.
2. **Stages 3–5 (Docker, K8s & Air-Gap)**: Execute static/template verification locally where possible and produce strict host execution checklists for Docker Compose, disposable 3-node K8s failover, and Cosign/Syft offline bundle verification.
3. **Stages 6–8 (Security, Performance & DR)**: Execute safe automated rate-limit, SQL/approval persistence, local loopback load benchmark, and encrypted DR archive round-trip tests; define accredited VAPT scope.
4. **Stages 9–12 (ISO 27001 Gap, Pilot Onboarding, Release Governance & Final Decision)**: Document honest operational vs. administrative ISO 27001 gaps, Bank & Gov pilot onboarding packs, GitHub/GitLab governance controls, and final **Go / Conditional Go / No-Go** readiness determination.
