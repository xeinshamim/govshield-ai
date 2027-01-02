# GovShield AI Technologies — Sovereign Cybersecurity Platform & Execution Workspace

**Defending Digital Sovereignty.**
Autonomous Intelligence. Sovereign Infrastructure. Trusted Cyber Defense.

---

## 1. Top-Level Application Matrix (Canonical Entry Points)

GovShield AI is organized as a multi-runtime monorepo. Each deployable unit owns its own dependencies, lockfile, build pipeline, and test suite. Never treat a single unit's build or test run as validation of the entire platform.

| Deployable Unit | Path | Purpose & Trust Zone | Package Manager / Lockfile | Port | Env File | Build Command | Test Command | Deployment Artifact | Owner |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Root Preview & Control Hub** | `/` (`server.ts`, `src/`) | Integrated preview hub, Express v1 API (`/api/v1/*`), Command Center (`/command`), Docs Portal (`/docs`) (Hardened Track B workspace) | `npm` (`package-lock.json`) | `3000` | `.env.example` → `.env` | `npm run build` (`vite build`) & `npm run lint` (`tsc --noEmit`) | `npm test` (`35` test files, `177` Node 22 tests) | `dist/` + `server.ts` (`npm start`) | Platform Core |
| **Corporate Website** | `apps/corporate-web/` | Standalone bilingual public website (`/bn` default, `/en`), hardened `POST /api/contact`, strict CSP/HSTS (Z1-Public) | `npm` (`package-lock.json`) | `3000` | `apps/corporate-web/.env.example` | `npm --prefix apps/corporate-web ci && npm --prefix apps/corporate-web run build` | `npm --prefix apps/corporate-web run typecheck && npm --prefix apps/corporate-web test` | `.next/standalone` (`docker-compose.yml`) | Web / Product |
| **Enterprise Security Console** | `apps/console/` | Canonical SOC UI (Z2-SOC): Keycloak OIDC PKCE S256 BFF cookies, triage, Sigma inspector, WORM verifier, Pilot/ISO views | `npm` (`package-lock.json`) | `3001` | `apps/console/.env.example` | `npm --prefix apps/console ci && npm --prefix apps/console run build` | `npm --prefix apps/console run typecheck && npm --prefix apps/console test` | `.next/standalone` (`infrastructure/docker/docker-compose.platform.yml`) | SOC Engineering |
| **Core API Control Plane** | `services/api/` | Canonical Python 3.11 FastAPI control plane (Z2/Z4): durable NATS JetStream consumer, pooled TimescaleDB RLS, Redis limiter/correlator, cached JWKS, 4-Eyes SOAR | `pip` / Python `3.11` (`requirements.txt`) | `8000` | `infrastructure/docker/.env.platform.example` | `python3 -m compileall -q app` + Docker build | `GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v` (`121` tests) | `govshield/api` container | Backend Security |
| **Ingestion Gateway** | `services/ingest/` | Canonical Go 1.26 OCSF/Event Schema v0 validator (Z3-Ingest): mTLS cert-to-tenant binding (`:8081`), internal admin/metrics (`:9091`), O(1) bounded LRU dedup, synchronous NATS JetStream publisher | Go Modules (`go.mod`) | `8081` / `9091` | Container env (`GOVSHIELD_NATS_URL`, `GOVSHIELD_TLS_*`) | `go build ./cmd/ingest` (via CI / Docker) | `go vet ./... && go test -race ./...` | `govshield/ingest` container | Telemetry / Data |
| **Linux Endpoint Sentinel** | `agents/linux-endpoint/` | Go FIM + C CO-RE eBPF sensor + TLS 1.3 mTLS hot-reload + crash-resilient disk spool (CI-built binaries only) | Go + `clang`/`libbpf` (`Makefile`) | N/A (Agent) | `/etc/govshield/agent.env` | `make -C agents/linux-endpoint all` (emits `SHA256SUMS` + `.build-provenance.json`) | `make -C agents/linux-endpoint test` | CI-signed release binaries + `SHA256SUMS` + CycloneDX SBOM | Endpoint Systems |
| **Sovereign DR Tools** | `infrastructure/dr/` | Non-root Alpine 3.21 encrypted DR backup/restore CronJob container (`psql`, `pg_dump`, `age`, `openssl`) | Alpine 3.21 (`Dockerfile` `@sha256:` pinned) | N/A (CronJob) | Helm `drBackup` values + Vault secret | `docker build -f infrastructure/dr/Dockerfile infrastructure/dr` | `DRY_RUN=1 bash infrastructure/dr/backup-sovereign-state.sh /tmp/dr` | `govshield/dr-tools` container (Harbor Cosign signed) | SRE / DR |

> **Canonical On-Premises Production Architecture (`ADR-008`):** Track A (`agents/linux-endpoint` → `services/ingest` → NATS JetStream → `services/api` → PgBouncer + TimescaleDB/MinIO/Redis/Keycloak → `apps/console` + `apps/corporate-web`, plus `govshield/dr-tools` CronJob) is the canonical zero-cloud, air-gap-compatible production stack deployed via `infrastructure/helm/govshield-platform` (`values-production.yaml` or `values-airgapped.yaml`). Protected database migrations (`001`–`016`, enforcing explicit RLS `WITH CHECK` write predicates) and additive enterprise migrations (`017`–`022`) are applied idempotently via `database/migrate.sh` and verified via `database/verify_migration_checksums.sh` (with `012`/`015` remediation documented in `ADR-022`). The root Express + Vite app (`server.ts`) is an isolated Development & Reference Portal (Track B) and must not be exposed as the sovereign SOC control plane.
>
> **Reproducibility Rule (Clean Checkout):** `apps/corporate-web/` and `apps/console/` maintain standalone `node_modules` and `package-lock.json` files excluded from the root `tsconfig.json`. Before running `test`, `typecheck`, or `build` inside either `apps/*` directory on a clean checkout, execute `npm ci --legacy-peer-deps` inside that directory (requires Node `22.x`). Pre-compiled agent binaries are excluded from source control and generated solely by CI or local `make all`.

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

- `/` — Redirects to `/bn` in standalone `apps/corporate-web` (defaults to `/en` in Track B Vite preview `src/App.tsx`)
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
13. **`docs/OPERATIONAL_RUNBOOKS.md`** & **`docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md`** — Standard Operating Procedures (SOPs) for SOC triage, 4-Eyes SOAR, break-glass, key rotation, and production launch/DR drills.
14. **`docs/TROUBLESHOOTING.md`** — Diagnostic procedures for port conflicts, auth failures, Redis rate limits, and restore drills.
15. **`docs/adr/`** & **`docs/architecture/adrs/`** — Architecture Decision Records (`ADR-001`–`006`, `ADR-008`, `ADR-009`, `ADR-013`–`017`, `ADR-018`–`021`, `ADR-022` Proposed).

### Proprietary Licensing & Enterprise AI Governance Suite (Phases 1–9)
- **`LICENSE`** — Proprietary commercial & sovereign license owned by **GovShield AI Technologies** (all `package.json` manifests enforce `"private": true` and `"license": "SEE LICENSE IN LICENSE"`).
- **`docs/security/`** — `ENTERPRISE_IP_PROTECTION_ARCHITECTURE.md`, `CRYPTOGRAPHIC_LICENSE_OPERATIONS.md`, `MODEL_ARTIFACT_PROTECTION.md`, `CONTAINER_HARDENING_STANDARD.md`, `SECURITY_CONTROL_MATRIX.md`.
- **`docs/ai/`** — `GOLDEN_EVALUATION_FRAMEWORK.md`, `AI_SECURITY_AND_PII_GUARDRAILS.md`, `STRUCTURED_OUTPUT_CONTRACTS.md`, `INFERENCE_RELIABILITY_AND_BACKPRESSURE.md`, `MODEL_ROLLOUT_AND_ROLLBACK.md`, `MODEL_CARD_STANDARD.md`.
- **`docs/operations/`** — `AI_FINOPS_METERING.md`, `AI_MODEL_PLATFORM_RUNBOOK.md`.
- **`docs/audit/PRODUCTION_SECURITY_VERIFICATION_MATRIX.md`** & **`docs/audit/MIGRATION_012_015_REMEDIATION_PLAN.md`** — Evidence-based verification matrix, residual risk register & approved-gate remediation plan for migrations `012`/`015`.
- **`packages/contracts/schemas/`** — Versioned JSON Schema contracts (`license_v2`, `model_manifest_v1`, `forensic_brief_ocsf_v1`, `eval_dataset_v1`, `model_card_v1`, `ai_audit_event_v1`, `ai_metering_record_v1`).
- **`database/migrations/017`–`031`** — Strictly additive RLS-enforced migrations (`017_enterprise_ip_ai_governance_finops.sql`–`024_forensic_legal_holds.sql` plus Enterprise Governance Suite **M1–M7**: `025_board_doa_and_decision_registry.sql`, `026_obligations_claims_and_policy_register.sql`, `027_privacy_dsar_and_breach_clocks.sql`, `028_crypto_inventory_and_pqc_roadmap.sql`, `029_escrow_deposits_and_continuity_vault.sql`, `030_assurance_cert_evidence_vault.sql`, `031_finance_hr_integration_stubs_and_ledgers.sql`), pinned independently in `CHECKSUMS_ADDITIVE.sha256` leaving protected `001`–`016` untouched.
- **`docs/governance/enterprise-governance-suite/`** — Complete 275-document governance specification (`DOC-001`–`DOC-275`), approval/legal/TBC register (`03_...md`), implementation blueprint (`04_...md`), and reproducible `.xlsx`/`.docx`/`.pdf` exports under `exports/`. External certifications, legal counsel sign-offs, physical escrow custodians, HSM ceremonies, and live ERP/HRIS contracts remain explicitly `PROPOSED`/`TBC` pending external institutional action.

### Additional Reference Guides & Indexed Records
- `apps/corporate-web/README.md` — Dedicated Next.js corporate app guide
- `IMPLEMENTATION_PLAN.md` & `MASTER_ROADMAP.md` — Enterprise roadmap & acceptance gates
- `PROJECT_STATUS.md` — Evidence-linked gate & verification ledger (canonical readiness status)
- `CHANGELOG.md` — Versioned release history
- `HANDOVER.md` — Engineering phase handover
- `security_spec.md` — Firestore security invariants (Phases 1–8) & adversarial payloads
- `security/RBAC_MATRIX.md` & `security/STRIDE_THREAT_MODEL.md` — Authorization matrix & threat model
- `docs/architecture/API_AND_ROUTE_INVENTORY.md` — Consolidated API & route inventory
- `docs/deployment/CONTAINER_AND_RELEASE_GUIDE.md` — Container build & release guide
- `docs/governance/AI_AND_SECURITY_GOVERNANCE.md` — AI & security governance controls
- `docs/testing/TEST_EXECUTION_REPORT.md` — Historical test execution record
- `docs/production/` (`BASELINE_AUDIT.md`, `PRODUCTION_READINESS_GATES.md`, `FINAL_ACCEPTANCE_REPORT.md`) — Production baseline & gate archive
- `docs/audit/` & `docs/audit/production-readiness/` (`EXECUTIVE_SUMMARY.md`, `PRODUCTION_GO_NO_GO.md`, `REMEDIATION_REGISTER.md`, `REPOSITORY_BASELINE_AUDIT.md`, `VERIFICATION_EVIDENCE.md`, `CRITICAL_FINDINGS.md`, `PRODUCTION_READINESS_REPORT.md`, and domain audits) — Complete engineering & security audit archive
- `walkthrough.md` — Security Audit Remediation PoC & Verification Record
