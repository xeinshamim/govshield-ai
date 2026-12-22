# GovShield AI — Repository Structure & Monorepo Architecture

This document outlines the organization, module boundaries, package managers, and architectural responsibilities across the GovShield AI monorepo.

---

## 1. Directory Tree Overview

```text
govshield-ai/
├── apps/
│   ├── corporate-web/        # Standalone Next.js 15 App Router bilingual corporate portal (package-lock.json)
│   └── console/              # Standalone Enterprise Security Console (Port 3001, package-lock.json)
├── services/
│   ├── api/                  # Python 3.11 / FastAPI Sovereign Control Plane & Sigma correlator
│   └── ingest/               # Go 1.23 High-throughput Ingestion Gateway (Event Schema v0, OCSF 1.1)
├── agents/
│   ├── linux-endpoint/       # Go 1.23 + C CO-RE eBPF Linux Endpoint Sentinel (source + Makefile only; binaries built in CI)
│   └── windows-endpoint/     # Go 1.23 Passive Windows Event/ETW Telemetry Collector + WiX/GPO deployment descriptors
├── packages/
│   └── contracts/            # Shared TypeScript DTOs, Zod schemas, and OCSF event models (packages/contracts/schemas/)
├── infrastructure/
│   ├── docker/               # Production container compositions (platform, air-gap, monitoring)
│   ├── dr/                   # Encrypted sovereign DR backup & restore scripts (age / Encrypt-then-MAC)
│   ├── airgap/               # Sovereign air-gap staging scripts, offline wheels, and checksums
│   ├── helm/                 # 3-Node HA Kubernetes Helm charts (Ingress, HPA, DR CronJob, Vault ExternalSecrets)
│   ├── keycloak/             # Hardened Keycloak realm export (MFA TOTP, govshield-api audience)
│   ├── monitoring/           # Prometheus ServiceMonitor/PrometheusRule, Grafana SLO dashboard, OTel Collector
│   ├── nats/                 # Authenticated TLS NATS JetStream configuration
│   └── pilots/               # Authorized pilot deployment configurations (Banking, GoB CIRT)
├── database/
│   ├── migrate.sh            # Idempotent checksum-tracked migration runner & RLS verifier
│   └── migrations/           # Reconciled PostgreSQL + TimescaleDB SQL migrations (001–016 protected + 017 additive)
├── docs/
│   ├── adr/                  # Architecture Decision Records (ADR-001 through ADR-022)
│   ├── architecture/         # System SRS, sequence diagrams, and physical baseline
│   ├── audit/                # Full Production Readiness Audit & Post-Remediation Verification Report
│   ├── production/           # Pre-flight audit checklists and release governance
│   └── *.md                  # Runbooks, API specs, schemas, testing, and troubleshooting
├── security/
│   ├── RBAC_MATRIX.md        # Multi-tenant Zero-Trust Capability & Role Matrix
│   ├── STRIDE_THREAT_MODEL.md# Threat modeling and mitigation across trust boundaries
│   └── *.md                  # Cryptographic baselines and security reviews
├── src/                      # Root Workspace Express + Vite React SPA Preview & Control Plane
│   ├── components/           # Enterprise SOC Console, National Command Portal, Docs Portal
│   ├── site/                 # Corporate bilingual web components, layouts, and page routes
│   ├── server/               # Express v1Router, authMiddleware, identityGovernanceService, rateLimiter, wormObjectStore
│   └── localization/         # Bilingual dictionary (BN/EN), SEO routes, and site content
├── Makefile                  # Unified lint, build, test, Python, Go, script, JSON, migration & smoke targets
├── server.ts                 # Root workspace Express server (native Node 22 ESM entrypoint)
├── firestore.rules           # Firebase Firestore security rules (backed by /platformAdmins/{uid})
├── firebase-blueprint.json   # Firestore schema blueprint
├── ARCHITECTURE.md           # Master System Architecture, Sitemap & Trust Demarcation
├── DEPLOYMENT.md             # Connected & Air-Gapped Deployment Guides
├── SECURITY.md               # Security controls, IAM policy, and threat boundary
└── README.md                 # Canonical Top-Level Application Matrix & Quick Start Guide
```

---

## 2. Package Boundaries & Lockfiles

| Package | Lockfile | Excluded From Root `tsconfig.json`? | Notes |
| :--- | :--- | :--- | :--- |
| Root `/` | `package-lock.json` (`package.json`) | No (`src/`, `server.ts`) | Serves `/api/*`, `/api/v1/*`, React preview shell (`npm run dev`, `npm test`, `npm run build`, `node server.ts`) |
| `apps/corporate-web/` | `package-lock.json` | Yes | Requires `npm ci` inside `apps/corporate-web/` before `typecheck`/`test`/`build` |
| `apps/console/` | `package-lock.json` | Yes | Requires `npm ci` inside `apps/console/` before `typecheck`/`test`/`build` |
| `services/api/` | `requirements.txt` (Python 3.11) | N/A | Tested via `PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v` |
| `services/ingest/` & `agents/linux-endpoint/` | `go.mod` | N/A | Tested via `go test -race ./...`; compiled artifacts kept out of source control |

---

## 3. Monorepo Layer Responsibilities

### 3.1 Corporate Website (`apps/corporate-web/` & `src/site/`)
- **Responsibility:** Public-facing sovereign corporate portal, bilingual (BN/EN) information architecture, product catalog, compliance overview, and rate-limited enterprise contact intake (`POST /api/contact`).
- **Security Boundary:** Zone 1 (Public Trust Zone). Zero privileged credentials or internal control APIs exposed.

### 3.2 Enterprise SOC Console (`apps/console/` & `src/components/console/`)
- **Responsibility:** Real-time SOC Alert Triage, OCSF 1.1 telemetry stream, Sigma Detection Studio, Dark Web & CIRT feeds, Attack Surface Management (ASM), and WORM Merkle audit verification.
- **Security Boundary:** Zone 2 (SOC Operations). Server-resolved RBAC/ABAC roles, tenant-isolated queries, mandatory provenance banners.

### 3.3 National Command Portal (`src/components/CommandPortal.tsx`)
- **Responsibility:** Z4-Privileged executive dashboard covering 4-Eyes SOAR approvals, National Asset Registry, SCADA/OT passive defense, PQC inventory, server-authoritative backup vault & isolated restore drills (`/api/v1/operations/backups*`), and tactical bulletins (`/api/v1/operations/bulletins*`).
- **Security Boundary:** Zone 4 (Privileged Strategic Management). MFA step-up + dual-control governance required for administrative role bindings, emergency break-glass grants, and backup/drill execution.

### 3.4 Express Sovereign Server Modules (`src/server/`)
- **`authMiddleware.ts`**: Verifies Firebase/OIDC tokens, delegates role & tenant resolution to `identityGovernanceService`, enforces `requirePrivilegedMfa`, and blocks cross-tenant access via `authorizeTenantAccess`.
- **`identityGovernanceService.ts`**: Hash-chained identity governance ledger (`grantRole`, `revokeRole`, TTL-bounded emergency `issueBreakGlassGrant`, separation-of-duties review). Zero hardcoded email identities.
- **`rateLimiter.ts`**: Distributed atomic Lua-scripted Redis limiter (`ioredis`) keyed by `routeClass + tenantId + uid/ip`, with strict fail-closed protection (`503`) and readiness telemetry.
- **`operationsService.ts`**: Server-authoritative backup lifecycle (`REQUESTED → RUNNING → STORED → CHECKSUM_VERIFIED → RESTORE_TESTED | FAILED`), isolated disposable restore drills, and tenant-scoped tactical bulletins.
