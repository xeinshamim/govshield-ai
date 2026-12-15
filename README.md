# GovShield AI Technologies — Sovereign Cybersecurity Platform & Execution Workspace

**Defending Digital Sovereignty.**
Autonomous Intelligence. Sovereign Infrastructure. Trusted Cyber Defense.

---

## 1. Top-Level Application Matrix (Canonical Entry Points)

GovShield AI is organized as a multi-runtime monorepo. Each deployable unit owns its own dependencies, lockfile, build pipeline, and test suite. Never treat a single unit's build or test run as validation of the entire platform.

| Deployable Unit | Path | Purpose & Trust Zone | Package Manager / Lockfile | Port | Env File | Build Command | Test Command | Deployment Artifact | Owner |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Root Preview & Control Hub** | `/` (`server.ts`, `src/`) | AI Studio preview shell, Express v1 API (`/api/v1/*`), Command Center (`/command`), Docs Portal (`/docs`) (Z1–Z4 preview) | `npm` / `bun.lock` (`package.json`) | `3000` | `.env.example` → `.env` | `npm run build` (`vite build`) & `npm run lint` (`tsc --noEmit`) | `npm test` (`tsx --test src/server/__tests__/securityRemediation.test.ts apps/corporate-web/tests/corporate-web.test.ts`) | `dist/` + `server.ts` (`npm start`) | Platform Core |
| **Corporate Website** | `apps/corporate-web/` | Standalone bilingual public website (`/bn` default, `/en`), hardened `POST /api/contact` (Z1-Public) | `npm` (`package-lock.json`) | `3000` | `apps/corporate-web/.env.example` | `npm --prefix apps/corporate-web ci && npm --prefix apps/corporate-web run build` | `npm --prefix apps/corporate-web run typecheck && npm --prefix apps/corporate-web test` | `.next/standalone` (`docker-compose.yml`) | Web / Product |
| **Enterprise Security Console** | `apps/console/` | Decoupled SOC triage, Sigma inspector, WORM Merkle verifier, Pilot/ISO views (Z2-SOC) | `npm` (`package-lock.json`) | `3001` | `apps/console/.env.example` | `npm --prefix apps/console ci && npm --prefix apps/console run build` | `npm --prefix apps/console run typecheck && npm --prefix apps/console test` | `.next/standalone` (`infrastructure/docker/docker-compose.platform.yml`) | SOC Engineering |
| **Core API Control Plane** | `services/api/` | Python 3.11 FastAPI control plane, OIDC JWT verifier, RBAC/ABAC, Sigma correlator, 4-Eyes SOAR (Z2/Z4) | `pip` / Python `3.11` (`requirements.txt` / stdlib) | `8000` | `infrastructure/docker/.env.example` | `python3 -m py_compile ...` + Docker build | `python3 -m unittest discover -s services/api/tests -v` | `govshield/api` container | Backend Security |
| **Ingestion Gateway** | `services/ingest/` | Go 1.23 OCSF/Event Schema v0 validator, tenant-scoped TTL deduplicator, NATS JetStream publisher (Z3-Ingest) | Go Modules `1.23` (`go.mod`) | `8080` | Container env (`NATS_URL`, `MTLS_*`) | `go build ./cmd/ingest` (via CI / Docker) | `go vet ./... && go test -race ./...` | `govshield/ingest` container | Telemetry / Data |
| **Linux Endpoint Sentinel** | `agents/linux-endpoint/` | Go 1.23 FIM + C CO-RE eBPF probe + TLS 1.3 mTLS agent (Host-deployed, CI-built binaries only) | Go `1.23` + `clang`/`libbpf` (`Makefile`) | N/A (Agent) | `/etc/govshield/agent.env` | `make -C agents/linux-endpoint all` (emits `SHA256SUMS` + `.build-provenance.json`) | `make -C agents/linux-endpoint test` | CI-signed release binaries + `SHA256SUMS` + CycloneDX SBOM | Endpoint Systems |

> **Reproducibility Rule (Clean Checkout):** `apps/corporate-web/` and `apps/console/` maintain standalone `node_modules` and `package-lock.json` files excluded from the root `tsconfig.json`. Before running `test`, `typecheck`, or `build` inside either `apps/*` directory on a clean checkout, execute `npm ci` inside that directory (requires Node `22.x`). Pre-compiled agent binaries are excluded from source control and generated solely by CI or local `make all`.

---

## 2. Quick Start by Workflow

### A. Root Express + Vite Workspace (Port 3000)
```bash
cp .env.example .env
npm install
npm run lint        # tsc --noEmit
npm test            # securityRemediation + corporate-web unit/security suites
npm run dev         # Starts Express + Vite SSR middleware on http://localhost:3000
```

### B. Standalone Corporate Website (`apps/corporate-web`, Port 3000)
```bash
cd apps/corporate-web
cp .env.example .env
npm ci
npm run typecheck
npm test
npm run build
npm run start
```

### C. Standalone Enterprise Security Console (`apps/console`, Port 3001)
```bash
cd apps/console
npm ci
npm run typecheck
npm test
npm run build
npm run start
```

### D. Container Orchestration
- Corporate Web standalone: `docker compose up --build -d`
- Full sovereign platform (TimescaleDB, NATS, MinIO, Keycloak, Vault, API, Console): `docker compose -f infrastructure/docker/docker-compose.platform.yml up --build -d`

---

## 3. Implemented Corporate Routes & Core Security Controls

- `/` — Redirects to `/bn`
- `/bn` & `/en` — Bilingual Corporate Homepage (15 sections)
- `/bn/platform`, `/bn/solutions`, `/bn/technology`, `/bn/industries`, `/bn/security`, `/bn/company`, `/bn/contact` (and `/en/*` equivalents)
- `/console` — Enterprise SOC Console (`/api/v1/*` authenticated live telemetry, RBAC/ABAC, Sigma rules, WORM ledger)
- `/command` — National Command Portal (KPI governance, 4-Eyes SOAR, PQC readiness, Server Backup Vault & Isolated Restore Drills, Tactical Bulletins)
- `/docs` — Bilingual Engineering & Operations Documentation Center
- `GET /api/health` — Service & distributed rate-limiter health probe
- `POST /api/contact` — CSRF-guarded, Redis-rate-limited, honeypot-protected, Zod-validated contact intake
- `/api/v1/admin/*` — Server-governed RBAC role grants/revocations & TTL-bounded emergency break-glass lifecycle (MFA step-up required)
- `/api/v1/operations/backups*` & `/api/v1/operations/bulletins*` — Server-authoritative backup verification lifecycle (`REQUESTED → RUNNING → STORED → CHECKSUM_VERIFIED → RESTORE_TESTED`) & tenant-scoped tactical communications with mandatory provenance metadata

---

## 4. Standard Documentation Directory (15 Master Artifacts)

1. **`README.md`** — Platform overview, Top-Level Application Matrix, and quick start guide.
2. **`ARCHITECTURE.md`** — System Architecture, Z1–Z4 Trust Zoning, and module boundaries.
3. **`docs/REPOSITORY_STRUCTURE.md`** — Monorepo structure, layer boundaries, and directory layout.
4. **`docs/ENVIRONMENT_VARIABLES.md`** — Client and backend environment variables across all runtimes.
5. **`docs/INSTALLATION.md`** — Step-by-step local, Docker, and sovereign air-gap installation guide.
6. **`docs/DEVELOPMENT.md`** — Coding standards, TypeScript strict guidelines, and verification checklist.
7. **`docs/API_DOCUMENTATION.md`** — REST v1 endpoints, governance/backup contracts, OCSF 1.1 telemetry models.
8. **`docs/DATABASE_SCHEMA.md`** — PostgreSQL physical models, RLS policies, and WORM Merkle ledger schemas.
9. **`docs/MIGRATIONS.md`** — Zero-downtime database migration rules and safe rollback procedures.
10. **`DEPLOYMENT.md`** — Production deployment, container orchestration, and air-gapped staging.
11. **`SECURITY.md`** — Multi-tenant Zero-Trust IAM policy, RBAC matrix, and threat mitigations.
12. **`docs/TESTING.md`** — Automated testing strategy, security assertions, and clean-checkout CI execution.
13. **`docs/OPERATIONAL_RUNBOOKS.md`** — Standard Operating Procedures (SOPs) for SOC triage, 4-Eyes SOAR, break-glass, and key rotation.
14. **`docs/TROUBLESHOOTING.md`** — Diagnostic procedures for port conflicts, auth failures, Redis rate limits, and restore drills.
15. **`docs/adr/`** — Architecture Decision Records (ADR-001 through ADR-006, ADR-013).

### Additional Reference Guides
- `apps/corporate-web/README.md` — Dedicated Next.js corporate app guide
- `IMPLEMENTATION_PLAN.md` — Enterprise Roadmap & Acceptance Gates
- `PROJECT_STATUS.md` — Evidence-Linked Gate & Verification Ledger
- `CHANGELOG.md` — Versioned Release History
- `HANDOVER.md` — Engineering Phase Handover
- `security/RBAC_MATRIX.md` & `security/STRIDE_THREAT_MODEL.md` — Authorization matrix & threat model
- `walkthrough.md` — Security Audit Remediation PoC & Verification Record
