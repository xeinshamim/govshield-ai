# Deliverables A, B & C — Source, Cybersecurity Feature & Portal Inventories

**Baseline:** Reconciled live repository state (`2027-01-01`).

---

## Deliverable A — Source Inventory (Directories, Workloads & File Counts)

| Subsystem / Directory | Runtime / Stack | Verified File Count | Role & Authoritative Track |
|---|---|---:|---|
| `src/` + `server.ts` | React 19 + Vite 8 + Express 4 (`TypeScript`) | `263` (`src/`) | **Track B** Interactive Preview, Architecture Explorer & Dev Hub |
| `apps/console/` | Next.js `15.3.3` App Router (`standalone`) | `73` | **Track A** Sovereign Security Console UI + OIDC PKCE BFF (`25` API routes) |
| `apps/corporate-web/` | Next.js `15.3.3` App Router (`standalone`) | `78` | **Track A / Zone Z1** Public Bilingual Website & Allowlisted Docs (`3` API routes) |
| `services/api/` | Python `3.11` FastAPI + Pydantic v2 + Correlator | `111` | **Track A** Authoritative Sovereign Control Plane API & NATS Correlator |
| `services/ingest/` | Go `1.26` mTLS Gateway + NATS JetStream | `14` | **Track A** High-Throughput Telemetry Ingest Edge (`:8081` mTLS, `:9091` admin) |
| `services/pysigma_worker/` | Isolated LGPL-3.0 Python pySigma Subprocess | `2` | Isolated Sigma transpiler subprocess (opt-in `/opt/pysigma-venv` in root image) |
| `agents/linux-endpoint/` | Go + C eBPF CO-RE (`ringbuf`) + FIM + mTLS | `20` | **Track A** Linux Server/Host Telemetry & Integrity Agent |
| `agents/windows-endpoint/` | Go + Passive `wevtutil` / Sysmon + FIM + WiX v4 MSI | `17` | **Track A** Passive Windows Event/Sysmon Agent & GPO Deployer |
| `database/` | PostgreSQL `16` / TimescaleDB + ClickHouse DDL + RLS tests | `48` | `31` SQL migrations (`001–031`), checksum manifests, `verify_postgres_rls_isolation.sql` |
| `infrastructure/` | Helm (`11` overlays), Terraform, Harbor, Keycloak, DR, Benchmarks | `66` | Sovereign K8s/HA deployment, DR (`age` + MinIO `mc`), Air-gap bundle, pre-flight gates |
| `packages/contracts/` | Shared JSON Schemas & TypeScript Governance Contracts | `13` | `EventV0`, `govshield-api-routes.contract.json`, `governance.ts`, `ai_audit_event_v1` |
| `docs/` | ADRs (`19`), OpenAPI `3.1.0`, Runbooks, Governance & Audit Packs | `236` | Architecture, SRS, compliance, operating model, UI/UX & Phase 0 reconciliation specs |
| `scripts/`, `security/`, `tests/`, `.github/` | CI/Security gates, Playwright WCAG E2E, Threat models | `19` | `verify-api-ownership.mjs`, `verify-openapi-contracts.mjs`, `lint-ts-security.mjs`, CI/CD |

> **Container Packaging Parity:** `7` digest-pinned (`@sha256:`) non-root Dockerfiles exist (`/Dockerfile`, `apps/console/Dockerfile`, `apps/corporate-web/Dockerfile`, `services/api/Dockerfile`, `services/ingest/Dockerfile`, `agents/linux-endpoint/Dockerfile`, `infrastructure/dr/Dockerfile`).

---

## Deliverable B — Cybersecurity & Governance Feature Inventory

| Domain / Capability | Code & Schema Evidence | Live Production Status | Notes / Authoritative Owner |
|---|---|---|---|
| **National Asset Registry** | `006`, `assetRegistryRoutes.ts`, `NationalAssetRegistryPanel.tsx` | `VERIFIED IN SOURCE (TRACK B)` / `SCHEMA READY (TRACK A)` | Schema in `006`; FastAPI porting queued in Phase 1 |
| **SIEM Event Management, Alerts & Incidents** | `001`, `003`, `007`, `010`, `022`, `services/api`, `siemSocRoutes.ts`, `AlertsWorkbench.tsx` | `VERIFIED IN SOURCE (BOTH TRACKS)` | Core ingest/alerts/incidents live in Track A + Console; `/siem/shifts*` Track B preview |
| **Detection Workbench, AI Rule Builder & Multi-SIEM Transpiler** | `008`, `021`, `detectionEngineeringRoutes.ts`, `multiSiemTranspilerRoutes.ts`, `pysigma_worker`, `RulesInspector.tsx` | `VERIFIED IN SOURCE (TRACK B)` / `PARTIAL IN TRACK A` | Rule list/inspect + Sigma engine in Track A; interactive transpiler/rollout UI in Track B |
| **Forensic Cases, WORM Evidence, Custody, Dossiers & Legal Holds** | `009`, `010`, `024`, `forensicsCustodyRoutes.ts`, `national_governance.py` (`/legal-holds*`, `/watermark`) | `VERIFIED IN SOURCE` | Legal holds & watermark live in Track A (`024`); full interactive Studio in Track B |
| **SOAR Playbooks & 4-Eyes Dual-Control Approvals** | `002`, `009`, `015`, `intelVulnSoarRoutes.ts`, `ApprovalsCenterView.tsx`, `main.py` (`/approvals/*`) | `VERIFIED IN SOURCE` | Strict 4-eyes no-self-approval enforced in both FastAPI & Express |
| **Threat Intel (STIX), Vuln Risk (EPSS), ASM & SBOM** | `003`, `009`, `011`, `intelVulnSoarRoutes.ts`, `caseAsmAiGovRoutes.ts`, `sectorAndLiveSensorsRoutes.ts` | `VERIFIED IN SOURCE (TRACK B)` | Live probe adapters + STIX/CVE scoring in Express; Track A API promotion in Phase 1 |
| **OT/ICS/SCADA Passive Defense** | `sectorAndLiveSensorsRoutes.ts`, `ScadaIcsDefenseView.tsx`, `ADR-014` passive interlock | `PARTIAL FOUNDATION` | Passive monitoring enforced by policy; live industrial protocol sensors unverified externally |
| **Network Topology, BGP/DNS, Dark Web, Deepfake, Sat/Maritime, Cyber Range** | `sectorAndLiveSensorsRoutes.ts`, `src/components/siem/*`, `CyberRangeView.tsx` | `TRACK B PROTOTYPE / PREVIEW` | Interactive operator panels + bounded probes; not yet promoted to Track A FastAPI |
| **Post-Quantum Cryptography (PQC) Inventory** | `028_crypto_inventory_and_pqc_roadmap.sql`, `crypto_pqc.py`, `national_governance.py` (`/crypto-inventory*`, `/pqc-waves`), `PqcInventoryView.tsx` | `VERIFIED IN SOURCE (BOTH TRACKS)` | Track A DB (`028`) + API endpoints implemented; UI console integration queued |
| **AI Governance, Kill-Switch, Model Cards, FinOps & Eval** | `015`, `017`, `main.py`, `golden_dataset_v1.json`, `aiGatewayRoutes.ts` | `VERIFIED IN SOURCE (BOTH TRACKS)` | `6` canonical AI features, 20-case safety eval, `64`-zero WORM audit chain |
| **Enterprise Governance Suite (`M1–M7`: Board, Obligations, Privacy, Continuity, Assurance, ERP/HR)** | `025–031`, `national_governance.py`, `enterpriseGovernanceSuiteRoutes.ts`, `EnterpriseGovernanceSuitePanel.tsx` | `VERIFIED IN SOURCE (BOTH TRACKS)` | `44` granular FastAPI endpoints + Track B consolidated workspace with `M1/M7` vs `M2–M6` vendor `403` isolation (`CR-UIUX-03`) |

---

## Deliverable C — Portal Inventory (`2` Public Surfaces + `5` Operational Portals)

| Portal / Surface | Portal ID | Track B Entry Route(s) & Modules | Track A Equivalent | Access & Boundary Enforcement |
|---|---|---|---|---|
| **Corporate Website** | `public` | `/`, `/en`, `/bn`, `19` localized info pages (`src/App.tsx`) | `apps/corporate-web` (`19` localized routes, Zone Z1) | Public read-only; zero SOC telemetry; `/assets/aistudio` blocked (`404`) |
| **Documentation Portal** | `docs` | `/docs*`, `/manual*`, `/help*` | `apps/corporate-web/src/app/[locale]/docs/*` (`32` docs) | Allowlisted-only public access (`docsService.ts`); restricted docs server-gated |
| **Command Portal** | `command` | `/command`, `/command/:subpath` (**`20` modules**: `10` canonical domains + `10` non-duplicate views) | Mapped inside `apps/console` (`PilotReportView`, `ApprovalsCenterView`, `ComplianceLicensingView`) | Strictly excluded unless `PLATFORM_SUPER_ADMIN` or active `PortalAssignment` |
| **SOC Analyst Console** | `soc` | `/console/soc`, `/console/:module` (**`21` modules** across groups `01–03`, `06–10`) | `AlertsWorkbench.tsx`, `ApprovalsCenterView.tsx` | Assigned `soc` portal + MFA step-up on triage/SOAR mutations |
| **AI Forensic Studio** | `forensics` | `/console/forensics`, `forensic_custody`, `forensic_dossier`, `audit` (**`3` modules**) | `AuditChainVerifier.tsx` (audit ledger; full studio porting in Phase 1) | Assigned `forensics` portal (`FORENSIC_INVESTIGATOR`, `SOC_MANAGER`, scoped `AUDITOR`) |
| **AI Rule Builder** | `rules` | `/console/rules`, `detection_workbench`, `ai_rule_builder` (**`3` modules**) | `RulesInspector.tsx` (read-only inspector in Next.js) | Assigned `rules` portal + dual-control 4-eyes publish/rollback |
| **Executive CISO & Governance** | `executive` | `/console/executive`, `ciso`, `compliance`, `agency`, `admin` (**`9` modules**) | `ComplianceLicensingView`, `EnterpriseGovernancePanel`, `AgencyWorkspaceView`, `PlatformAdminView`, `SessionPanel`, `PilotReportView` | Assigned `executive` portal; Corporate (`M1/M7`) vs Gov (`M2–M6`) scope guard enforced server-side (`CR-UIUX-03`) |

- **Total Canonical Operational Module IDs:** **`56`** (`20` Command + `36` Console across `soc`/`forensics`/`rules`/`executive`), expanded from the historical `34`-module snapshot.
- **Role Taxonomy Parity:** `41` National Governance roles (`RL-N01..N10`, `RL-A01..A10`, `RL-S01..S10`, `RL-V01..V08`, `RL-I01..I03`) mapped bidirectionally in `src/server/rbacTaxonomyAdapter.ts` and `services/api/app/core/security.py`. Vendor (`RL-V*`) and Independent (`RL-I*`) tiers carry **zero standing `platform_superadmin` bindings**.
