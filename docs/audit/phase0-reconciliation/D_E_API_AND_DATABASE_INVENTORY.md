# Deliverables D & E — API Ownership & Database Inventories (`001–032`)

**Baseline:** Reconciled live repository state (`2027-01-01`), governed by [`ADR-024`](../../adr/ADR-024-express-vs-fastapi-api-ownership-matrix.md).

---

## Deliverable D — API Inventory & Authoritative Ownership

### D.1 Surface Summary

| Runtime | Protocol / Port | Endpoint Count | Authoritative Role | Contract / Parity Gate |
|---|---|---:|---|---|
| **Go Telemetry Ingest** (`services/ingest`) | HTTP/TLS 1.3 mTLS (`:8081` intake, `:9091` internal admin) | `4` endpoints (`/ingest`, `/healthz`, `/readyz`, `/metrics`) | **Sole Production Telemetry Edge** | `EventV0` JSON schema + Go `FuzzEventV0UnmarshalAndValidate` |
| **Python FastAPI** (`services/api`) | REST + SSE (`:8000`) | **`102` routes** across **`84` unique paths** | **Sole Production Control Plane Owner** | `python3 services/api/scripts/export_openapi.py --check` + `npm run contracts:check` |
| **Root Express** (`server.ts` + `src/server/routers/`) | REST + SSE (`:3000`) | **`178` `/api/v1/*` handlers** (`20` router files) + **`11` root routes** | **Track B Preview & Lab Harness Only** (`ADR-008` / `ADR-024`) | `npm run ownership:check` (`scripts/verify-api-ownership.mjs`) |
| **Next.js Console BFF** (`apps/console`) | Next.js App Router API (`:3001`) | **`29` `/api/*` BFF routes** | **Authenticated UI Proxy & OIDC Cookie Manager** | `apps/console/tests/*.test.ts` + `verify-openapi-contracts.mjs` |
| **Next.js Corporate Web** (`apps/corporate-web`) | Next.js App Router API (`:3000`) | **`3` routes** (`/api/contact`, `/api/health`, `/api/live-status`) | **Public Edge Handler (Zone Z1)** | `apps/corporate-web/tests/corporate-web.test.ts` |

### D.2 FastAPI Authoritative Domain Breakdown (`102` Routes / `84` Unique Paths)
- **Core Control Plane (`services/api/app/main.py` — `37` routes):** `/health`, `/livez`, `/readyz`, `/metrics`, `/me`, `/navigation`, `/events/ingest`, `/events/stream`, `/alerts*`, `/rules`, `/approvals/*`, `/audit/*`, `/auth/*`, `/ai/*` (kill-switch, model-cards, rollouts, finops, reliability, cache, audit/chain), `/admin/portal-assignments*`, `/compliance/iso27001`, `/licensing/verify`, `/pilots/report`, `/exports/watermark`.
- **Phase 1 SOC, Rule Validation & Forensic Custody (`services/api/app/routers/soc_core_hardening.py` — `4` routes):** `/siem/shifts`, `/siem/shifts/handover` (`CR-UIUX-06` promoted with WORM ledger `032`), `/rules/{rule_id}/validate` (deterministic Sigma fixture dry-run), `/forensics/custody/verify-hash` (constant-time SHA-256 + custody link verifier).
- **National Governance & Enterprise Suite (`services/api/app/routers/national_governance.py` — `61` routes):**
  - Board, DoA & Decisions (`/governance/board/*`, `/doa-thresholds`, `/decisions`)
  - Cross-Agency Grants (`/governance/cross-agency-grants*`)
  - Legal Obligations, Reg Changes & Public Claims (`/governance/obligations`, `/regulatory-changes`, `/public-claims*`)
  - Policies & Risk Register (`/governance/policies`, `/governance/risks*`)
  - Incidents (`/incidents*`)
  - Privacy (`DSAR`, `TIA`, `Breach Clocks`, `Disposal` under `/privacy/*`)
  - Forensic Legal Holds (`/forensics/legal-holds*`)
  - Crypto Inventory & PQC Waves (`/security/crypto-inventory*`, `/pqc-waves`)
  - Continuity & Escrow (`/continuity/escrow-deposits*`, `/restore-drills`, `/supplier-exit-plans`)
  - Assurance (`VAPT`, `CAPA`, `Assessor Grants`, `Standard Mappings` under `/assurance/*`)
  - Sovereign ERP & HRIS Adapters (`/integrations/erp/*`, `/integrations/hris/*`, `/integrations/erp-hr/summary`)

### D.3 Express Router Inventory (`178` `/api/v1/*` Handlers Across `20` Routers)
`forensicsCustodyRoutes.ts` (`21`), `sectorAndLiveSensorsRoutes.ts` (`21`), `siemSocRoutes.ts` (`17`, incl. `CR-UIUX-06` shift handover), `detectionEngineeringRoutes.ts` (`14`), `identityGovernanceAdminRoutes.ts` (`14`), `assuranceEvidenceRoutes.ts` (`13`), `track1SecurityHardeningRoutes.ts` (`13`), `governancePolicyDeviceRoutes.ts` (`9`), `caseAsmAiGovRoutes.ts` (`8`), `intelVulnSoarRoutes.ts` (`8`), `multiSiemTranspilerRoutes.ts` (`7`), `commandReadinessRoutes.ts` (`6`), `operationsVaultRoutes.ts` (`6`), `federatedBenchmarkRoutes.ts` (`5`), `docsCatalogRoutes.ts` (`4`), `enterpriseGovernanceSuiteRoutes.ts` (`4`), `assetRegistryRoutes.ts` (`3`), `auditWormChainRoutes.ts` (`3`), `aiGatewayRoutes.ts` (`1`), `sseStreamRoutes.ts` (`1`).

> **Collision Resolution:** All **`19` exact `METHOD+PATH` collisions** over `17` paths between Express and FastAPI (including `CR-UIUX-06` `/api/v1/siem/shifts*` promoted in Phase 1) are formally governed by `ADR-024` (FastAPI authoritative; Express preview-only) and verified in CI by `npm run ownership:check`.

---

## Deliverable E — Database & Migration Inventory (`001–032` + ClickHouse)

- **Relational Engine:** PostgreSQL `16` + TimescaleDB (`2.17.2-pg16` in CI), pooled via PgBouncer (`:6432`), runtime role `govshield_runtime` / `govshield_app` (`NOBYPASSRLS`).
- **Cumulative Metrics Across `database/migrations/`:** **`32`** numbered SQL files, **`119`** `CREATE TABLE` statements across `public` and `soc` schemas, **`184`** `ENABLE/FORCE ROW LEVEL SECURITY` statements.
- **Cold-Tier Telemetry:** `database/clickhouse/001_telemetry_events.sql` (ClickHouse archival DDL).

| Range & Manifest | Migration Files | Tables Created | Key Capabilities & RLS Posture |
|---|---|---:|---|
| **Protected Baseline (`001–016`)**<br>`CHECKSUMS.sha256` (Immutable) | `001_initial_sovereign_schema` .. `016_canonical_domain_views_and_indexes` | `58` | Core tenants/agents/events/alerts/audit (`001`), 4-eyes approvals & RLS (`002`), enterprise master tables (`003`), audit hardening & RLS (`004–005`), national asset registry (`006`), SIEM (`007`), detection rules (`008`), forensics/SOAR (`009`), portal workflows (`010`), cases/ASM/AI ledger (`011`), TimescaleDB retention (`012`), GUC/RLS fixes (`013–014`), AI kill-switch/devices (`015`), `security_invoker` canonical views (`016`) |
| **Additive Track A (`017–024`)**<br>`CHECKSUMS_ADDITIVE.sha256` | `017_enterprise_ip_ai_governance_finops` .. `024_forensic_legal_holds` | `28` | Licensing & AI FinOps (`017`), portal module assignments (`018`), assurance evidence (`019`), federated DP benchmarking (`020`), multi-SIEM transpilation (`021`), SOC RLS hardening (`022`), cross-agency grants (`023`), forensic legal holds (`024`) |
| **Additive Gov Suite & Phase 1 Hardening (`025–032`)**<br>`CHECKSUMS_ADDITIVE.sha256` | `025_board_doa_and_decision_registry` .. `032_soc_shift_handovers` | `33` | Board/DoA (`025`), legal obligations & public claims (`026`), privacy DSAR/TIA/breach (`027`), crypto/PQC (`028`), continuity escrow & exit (`029`), assurance certification vault (`030`), sovereign ERP/HRIS ledgers (`031`), SOC shift handover WORM log & audit chain (`032` + rollback `.down.sql`) |

- **Cryptographic Verification:** `bash database/verify_migration_checksums.sh` passes `16/16` protected + `16/16` additive (`32/32` SHA-256 verified).
- **Live PostgreSQL `NOBYPASSRLS` Isolation Suite:** `database/tests/verify_postgres_rls_isolation.sql` (wired into `.github/workflows/ci-platform.yml`; unexecuted locally due to absent PostgreSQL daemon).
