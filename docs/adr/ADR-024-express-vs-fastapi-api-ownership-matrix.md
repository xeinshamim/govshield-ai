# ADR-024: Express vs. FastAPI Authoritative API Ownership Matrix & Track B Cutover Policy

- **Status:** Accepted & Enforced
- **Date:** 2027-01-01
- **Decision Makers:** GovShield AI Principal Architecture, Backend & Security Engineering Group
- **Extends / Clarifies:** `ADR-001` (Dual Runtime), `ADR-008` (Canonical Sovereign Control Plane), `ADR-015` (Sovereign Track Convergence), `ADR-018` (`ADR-018A`: Canonical Track A Boundary)
- **Automated Verification Gate:** `node scripts/verify-api-ownership.mjs` (`npm run ownership:check`)

---

## 1. Context

GovShield AI operates two HTTP API runtimes inside the monorepo:
1. **Track A — Python FastAPI Control Plane (`services/api/`):** `102` registered endpoints across `84` unique paths (`packages/contracts/schemas/govshield-api-routes.contract.json`), backed by Keycloak OIDC/JWKS, Redis distributed revocation, and PostgreSQL 16 / TimescaleDB with `FORCE ROW LEVEL SECURITY` (`database/migrations/001–032`).
2. **Track B — Node/Express Interactive Preview & Lab Hub (`server.ts` + `src/server/routers/`):** `178` `/api/v1/*` route handlers across `20` router modules (plus `11` root `server.ts` health/public/SEO routes), backed by Firebase RS256 verification and hybrid PostgreSQL/S3/local preview stores.

Prior audits flagged an explicit architectural ambiguity: **both Express and FastAPI expose overlapping `/api/v1/*` endpoints and semantic domains.** Without an endpoint-level ownership matrix and automated CI guard, new features risk split-brain authorization, schema drift, or accidental production routing to Track B.

---

## 2. Authoritative Ownership Policy

| Runtime / Service | Production Authority Status | Scope & Ownership Rule |
|---|---|---|
| **Go Telemetry Ingest (`services/ingest`)** | **SOLE AUTHORITATIVE OWNER (Telemetry Edge)** | Owns mTLS endpoint ingestion (`:8081`), SPIFFE/CN tenant binding, post-ack dedup, NATS JetStream publishing, and isolated admin/metrics (`:9091`). Neither Express nor FastAPI may replace `:8081`. |
| **Python FastAPI (`services/api`)** | **SOLE AUTHORITATIVE OWNER (Sovereign Control Plane)** | Owns all production identity (`/me`, `/navigation`, `/auth/*`), alerts/triage/incidents, detection rule governance, 4-eyes approvals, WORM/Merkle audit, AI kill-switch/model-cards/rollouts/FinOps, licensing, assurance (`VAPT`, `CAPA`, `assessor-grants`), continuity/escrow, privacy (`DSAR`, `TIA`, `breach-clocks`), crypto/PQC, cross-agency grants, legal holds, board governance, and ERP/HR stubs. |
| **Next.js Console BFF (`apps/console`)** | **AUTHORITATIVE UI BFF PROXY (Track A)** | Owns browser OIDC PKCE S256 session cookies (`25` `/api/*` BFF routes) and proxies domain mutations strictly to `services/api`. Must never hold independent authoritative domain state. |
| **Next.js Corporate Web (`apps/corporate-web`)** | **AUTHORITATIVE PUBLIC EDGE (Zone Z1)** | Owns public localized pages and `/api/contact`, `/api/health`, `/api/live-status`. Zero SOC/CII operational data access. |
| **Root Express (`server.ts` + `src/server/routers/`)** | **NON-AUTHORITATIVE PREVIEW & LAB ADAPTER (Track B)** | Permitted strictly for interactive workspace preview, stakeholder demos, and prototype verification harnesses (`ADR-008`). Must never be deployed as a sovereign national SOC production backend. Any overlapping or prototype capability promoted to sovereign production must target `services/api` + PostgreSQL RLS + `apps/console`. |

---

## 3. Direct Method + Path Collision Matrix (`19` Exact Overlaps Across `17` Paths)

Every exact normalized `METHOD + PATH` endpoint implemented in both Express (`src/server/routers/`) and FastAPI (`services/api/app/`) is bound to the following single authoritative owner:

| Method & Normalized Path | FastAPI Source (Authoritative Owner) | Express Source (Preview Adapter Only) | Production Disposition |
|---|---|---|---|
| `GET /api/v1/me` | `services/api/app/main.py` | `commandReadinessRoutes.ts` | FastAPI + Keycloak OIDC authoritative; Express Firebase preview-only |
| `GET /api/v1/navigation` | `services/api/app/main.py` | `commandReadinessRoutes.ts` | FastAPI authoritative; synced via `contracts:check` |
| `GET /api/v1/events/stream` | `services/api/app/main.py` | `sseStreamRoutes.ts` | FastAPI SSE (`authorize_action` + tenant isolation) authoritative |
| `GET /api/v1/admin/portal-assignments` | `services/api/app/main.py` | `identityGovernanceAdminRoutes.ts` | FastAPI + PostgreSQL `018` authoritative |
| `POST /api/v1/admin/portal-assignments` | `services/api/app/main.py` | `identityGovernanceAdminRoutes.ts` | FastAPI + PostgreSQL `018` authoritative |
| `POST /api/v1/admin/portal-assignments/{param}/renew` | `services/api/app/main.py` | `identityGovernanceAdminRoutes.ts` | FastAPI authoritative |
| `POST /api/v1/admin/portal-assignments/{param}/revoke` | `services/api/app/main.py` | `identityGovernanceAdminRoutes.ts` | FastAPI authoritative |
| `GET /api/v1/ai/kill-switch/status` | `services/api/app/main.py` | `track1SecurityHardeningRoutes.ts` | FastAPI + `015` authoritative |
| `POST /api/v1/ai/kill-switch/global` | `services/api/app/main.py` | `track1SecurityHardeningRoutes.ts` | FastAPI + `015` dual-control authoritative |
| `POST /api/v1/assurance/assessor-grants` | `services/api/app/routers/national_governance.py` | `assuranceEvidenceRoutes.ts` | FastAPI + `019` authoritative |
| `POST /api/v1/assurance/assessor-grants/{param}/revoke` | `services/api/app/routers/national_governance.py` | `assuranceEvidenceRoutes.ts` | FastAPI + `019` authoritative |
| `POST /api/v1/assurance/vapt-findings` | `services/api/app/routers/national_governance.py` | `assuranceEvidenceRoutes.ts` | FastAPI + `019` authoritative |
| `PATCH /api/v1/assurance/vapt-findings/{param}` | `services/api/app/routers/national_governance.py` | `assuranceEvidenceRoutes.ts` | FastAPI + `019` authoritative |
| `GET /api/v1/governance/policies` | `services/api/app/routers/national_governance.py` | `governancePolicyDeviceRoutes.ts` | FastAPI + `015` authoritative |
| `POST /api/v1/governance/policies` | `services/api/app/routers/national_governance.py` | `governancePolicyDeviceRoutes.ts` | FastAPI + `015` authoritative |
| `GET /api/v1/governance/risks` | `services/api/app/routers/national_governance.py` | `governancePolicyDeviceRoutes.ts` | FastAPI + `015` authoritative |
| `POST /api/v1/governance/risks/{param}/accept` | `services/api/app/routers/national_governance.py` | `governancePolicyDeviceRoutes.ts` | FastAPI + `015` authoritative |
| `GET /api/v1/siem/shifts` | `services/api/app/main.py` | `siemSocRoutes.ts` | FastAPI + `032` WORM authoritative (`CR-UIUX-06` promoted) |
| `POST /api/v1/siem/shifts/handover` | `services/api/app/main.py` | `siemSocRoutes.ts` | FastAPI + `032` WORM authoritative (`CR-UIUX-06` promoted) |

---

## 4. Semantic Domain Ownership & Promotion Matrix (Non-Identical Paths)

Where Express exposes preview routes not yet matched 1:1 by identical FastAPI paths, ownership and promotion boundaries are governed as follows:

| Domain | Express Router(s) (Track B Preview) | FastAPI Authoritative Counterpart (Track A) | Convergence Status |
|---|---|---|---|
| **SIEM Alerts, Triage, Incidents, Shift Handover** | `siemSocRoutes.ts` (`17` routes, `/siem/*`) | `main.py` + `national_governance.py` (`/alerts*`, `/incidents*`, `/events/ingest`, `/siem/shifts*`) | Core alerts, incidents & `CR-UIUX-06` shift handovers (`032`) live in Track A; telemetry connectors queued for Phase 2 promotion |
| **Detection Rules & Multi-SIEM Transpiler** | `detectionEngineeringRoutes.ts` (`14`), `multiSiemTranspilerRoutes.ts` (`7`), `pysigma_worker` | `main.py` (`/rules`) + `services/api/app/detection/*` | Rule read + Sigma engine in Track A; transpiler/publish lifecycle promoted via migration `021` + future FastAPI endpoints |
| **4-Eyes Critical Approvals** | `track1SecurityHardeningRoutes.ts` (`/critical-actions/*`) | `main.py` (`/approvals/requests`, `/decide`, `/execute`) | Track A `/approvals/*` is authoritative; Express uses distinct preview path |
| **Audit WORM Chain & Merkle** | `auditWormChainRoutes.ts` (`3`) | `main.py` (`/audit/logs`, `/audit/verify-chain`, `/audit/merkle/verify`) | Track A authoritative; unified 64-zero genesis hash verified by `contracts:check` |
| **Forensics, Custody, Dossiers & Legal Holds** | `forensicsCustodyRoutes.ts` (`21`), `caseAsmAiGovRoutes.ts` (`8`) | `national_governance.py` (`/forensics/legal-holds*`, `/exports/watermark`) | Legal holds & watermarking live in Track A (`024`); full interactive forensic studio workflows queued for Track A porting |
| **Enterprise Governance Suite (`M1–M7`)** | `enterpriseGovernanceSuiteRoutes.ts` (`4`, `/governance-suite*`) | `national_governance.py` (`44` granular endpoints across board, obligations, privacy, crypto/PQC, continuity, assurance, ERP/HR) | Track A granular endpoints + `025–031` migrations are authoritative; Express serves consolidated preview adapter with `M1/M7` vs `M2–M6` vendor isolation |
| **Device Posture, Registry, Sector, Live Sensors, Federated Benchmarks** | `governancePolicyDeviceRoutes.ts` (`/devices*`), `assetRegistryRoutes.ts`, `sectorAndLiveSensorsRoutes.ts`, `federatedBenchmarkRoutes.ts`, `intelVulnSoarRoutes.ts`, `operationsVaultRoutes.ts` | Database schemas `006`, `009`, `015`, `016`, `020`, `028`, `029` exist; FastAPI endpoint porting ongoing (Phases 1–3) | Preview/lab only in Express until Track A endpoints & `contracts:check` registration complete |
| **Public Docs & Health** | `docsCatalogRoutes.ts` (`4`), `server.ts` (`/api/health*`, `/api/public/live-status`, `/api/contact`) | `main.py` (`/health`, `/livez`, `/readyz`, `/metrics`) & `apps/corporate-web` | Track A `apps/corporate-web` owns Zone Z1 public edge; `services/api` owns control-plane health/metrics |

---

## 5. Governance & CI Enforcement Rules

1. **Zero Silent New Collisions:** Any new Express `/api/v1/*` route whose normalized `METHOD + PATH` matches FastAPI `govshield-api-routes.contract.json` MUST be explicitly registered in Section 3 of `ADR-024` and verified by `node scripts/verify-api-ownership.mjs`. Failure fails CI.
2. **Track A First for Production Features:** New sovereign production endpoints MUST be implemented in `services/api` first, exported via `services/api/scripts/export_openapi.py --write`, and consumed by `apps/console` BFF proxies.
3. **Deprecation Path for Track B Preview Overlaps:** Once `apps/console` reaches 100% UI parity for a domain, Track B preview adapters remain strictly isolated behind `export-track-a-release.sh --check` (excluded from Track A release tarballs and Helm deployments).
