# 03 — D001–D275 Screen Traceability, Gap Register & Change Requests (`PROPOSED`)

**Evidence Labels Used Strictly per Spec Section 1.1:** `VERIFIED`, `PARTIALLY VERIFIED`, `PROPOSED`, `UNVERIFIED`, `NOT IMPLEMENTED`, `BLOCKED`, `TBC`, `NOT APPLICABLE`.

---

## 1. Appendix A.4 Proposed Screen Inventory (`20` Screens) Mapped to Actual Repo

| Screen ID | Proposed Screen | Portal / Workspace (Spec) | Observed Repo Surface (Exact Files) | Backing API | Status Label | Key Gap / Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GOV-001` | Governance Document Register | Executive CISO & Governance | `src/components/console/EnterpriseGovernanceSuitePanel.tsx` (`m2`), `src/components/docs/MasterDocsReader.tsx` | `/api/v1/governance-suite`, `/api/v1/governance/obligations`, `/api/v1/governance/policies` | `PARTIALLY VERIFIED` | Needs Track B persistent Postgres backing (currently in-memory preview) |
| `GOV-002` | Pilot Readiness & Acceptance | Command / Governance | `src/components/console/LivePilotReadinessView.tsx`, `src/components/GatesChecklistView.tsx`, `apps/console/src/components/PilotReportView.tsx` | `/api/v1/pilots/report`, `/api/v1/governance-suite?module=overview` | `VERIFIED` (code) | Live `GATE-01`–`10` approvals remain honestly `PENDING` |
| `GOV-003` | Risk & Control Register | Executive CISO & Governance | `src/components/console/GovernancePolicyRiskPanel.tsx`, `src/components/RisksView.tsx`, `EnterpriseGovernanceSuitePanel.tsx` (`m6`) | `/api/v1/governance/risks`, `/api/v1/assurance/*`, `/api/v1/governance-suite` | `VERIFIED` (code) | `isCertified: false` enforced; real external audits pending |
| `GOV-004` | Data Classification & Retention | Executive CISO & Governance | `EnterpriseGovernanceSuitePanel.tsx` (`m3`: `dsar`, `tia`, `breach_clock`, `disposal_approval`), `ForensicCustodyPanel.tsx` | `/api/v1/privacy/*`, `/api/v1/forensics/legal-holds/*`, `/api/v1/governance-suite/actions` | `VERIFIED` (code) | Legal-hold disposal block enforced (`409`); live DPO opinion `LEG-01`–`08` pending |
| `GOV-005` | AI Model & Agent Governance | Executive CISO & Governance | `src/components/console/PlatformAdminWorkspace.tsx` (5-level AI kill switch), `AgencySelfServiceWorkspace.tsx` (Level-4 agency AI policy), `caseAsmAiGovRoutes.ts` | `/api/v1/ai/*` (11 FastAPI routes + Track B gateway) | `VERIFIED` (code) | Human approval enforced before privileged action |
| `SOC-001` | Threat Intelligence & Hunt Workspace | SOC Analyst Console | `src/components/intel/ThreatIntelVulnPanel.tsx`, `CirtThreatFeedView.tsx`, `DarkWebIntelView.tsx` | `intelVulnSoarRoutes.ts`, `sectorAndLiveSensorsRoutes.ts` | `VERIFIED` (Track B) / `NOT IMPLEMENTED` (standalone in `apps/console`) | Track A `apps/console` lacks dedicated threat-intel workbench |
| `SOC-002` | National Incident Command | Command Portal | `src/components/CommandPortal.tsx` (`cmd_incident_command`), `src/components/operations/CommandDomainWorkspace.tsx`, `SecureTeamCommsPanel.tsx` | `/api/v1/command/overview`, `/api/v1/incidents/*` | `VERIFIED` (Track B) / `PARTIALLY VERIFIED` (Track A) | Track A has backend `/api/v1/incidents` but no dedicated Next.js `/command` app |
| `SOC-003` | Asset & Exposure Workspace | SOC Analyst Console | `src/components/registry/NationalAssetRegistryPanel.tsx`, `AttackSurfaceView.tsx`, `DefacementSimulatorView.tsx` | `assetRegistryRoutes.ts`, `caseAsmAiGovRoutes.ts` | `VERIFIED` (Track B) / `NOT IMPLEMENTED` (standalone in `apps/console`) | Track B includes live TLS/DNS/FIM probes |
| `SOC-004` | Network & Integration Health | SOC / restricted admin | `NetworkTopologyView.tsx`, `BgpDnsSentinelView.tsx`, `ScadaIcsDefenseView.tsx`, `SatelliteMaritimeView.tsx` | `sectorAndLiveSensorsRoutes.ts` | `VERIFIED` (Track B) | Passive-only OT interlock (`403` on active write) verified |
| `SOC-005` | SOC Shift & Service Operations | SOC Analyst Console | `src/components/siem/SocCoreSiemPanel.tsx`, `LiveAlertsWorkbench.tsx`, `apps/console/src/components/AlertsWorkbench.tsx` | `siemSocRoutes.ts`, `/api/v1/alerts/*` | `PARTIALLY VERIFIED` | Alert triage/SLA exists; **shift roster & formal shift-handover workflow (`DOC-004`) is NOT IMPLEMENTED** |
| `ENG-001` | Detection & Automation Catalogue | AI Rule Builder / SOC | `DetectionEngineeringPanel.tsx`, `AiRuleBuilderView.tsx`, `LiveSigmaRulesView.tsx`, `SoarPlaybooksView.tsx`, `apps/console/src/components/RulesInspector.tsx` | `detectionEngineeringRoutes.ts`, `multiSiemTranspilerRoutes.ts`, `/api/v1/rules` | `VERIFIED` (Track B) / `PARTIALLY VERIFIED` (Track A) | 4-eyes approval enforced; `apps/console` is read-only inspector |
| `ENG-002` | Supply Chain Assurance | Restricted engineering | `src/components/console/SupplyChainSbomView.tsx` | `sectorAndLiveSensorsRoutes.ts` | `PARTIALLY VERIFIED` | OSV/CycloneDX/SPDX inspection exists; signed artifact provenance registry & release gate UI incomplete |
| `FORENSIC-001` | Case & Evidence Register | AI Forensic Studio | `ForensicCustodyPanel.tsx`, `ForensicCustodyLedgerTab.tsx`, `ForensicTimelineExportTabs.tsx` | `forensicsCustodyRoutes.ts` (21 routes) | `VERIFIED` (Track B) / `NOT IMPLEMENTED` (standalone in `apps/console`) | Track B implements immutable WORM custody chain & SHA-256 checks |
| `FORENSIC-002` | Forensic Report Review & Release | AI Forensic Studio | `ForensicDossierView.tsx`, `ForensicAiStudioTab.tsx` | `forensicsCustodyRoutes.ts` | `VERIFIED` (Track B) / `NOT IMPLEMENTED` (standalone in `apps/console`) | Requires 4-eyes sealing and separates AI hypotheses from evidence |
| `CORP-001` | Corporate Board & Decision Register | **Separate corporate workspace** | Currently inside `executive`: `EnterpriseGovernanceSuitePanel.tsx` (`m1`), `EnterpriseGovernancePanel.tsx` (`M1`) | `/api/v1/governance/board/*`, `/api/v1/governance/doa-thresholds`, `/api/v1/governance-suite` | `PARTIALLY VERIFIED` (**Gap F-03**) | Workflow logic exists, **must be split out of Government/agency `executive` portal boundary** |
| `CORP-002` | Corporate Contract & Procurement Register | **Separate corporate workspace** | Currently minimal obligation metadata in `m2` (`obligation`) & `FinanceHiringView.tsx` | `/api/v1/governance/obligations` | `NOT IMPLEMENTED` | Full tender/contract lifecycle/vendor due-diligence workspace absent |
| `CORP-003` | Corporate Finance & Investment Dashboard | **Separate corporate workspace** | `EnterpriseGovernanceSuitePanel.tsx` (`m7`: `budget_snapshot`, `insurance_policy`), `FinOpsCostPanel.tsx`, `FinanceHiringView.tsx` | `/api/v1/integrations/erp/*` | `PARTIALLY VERIFIED` (**Gap F-03**) | Stub/snapshot ledger only; no live ERP integration |
| `CORP-004` | Corporate People & Competency Workspace | **Separate corporate workspace** | `EnterpriseGovernanceSuitePanel.tsx` (`m7`: `clearance` minimal pseudonymous metadata) | `/api/v1/integrations/hris/workforce-clearances` | `PARTIALLY VERIFIED` | Intentionally minimal metadata only; full HRIS/training ROI absent |
| `CORP-005` | Corporate Research & IP Portfolio | **Separate corporate workspace** | None observed | None observed | `NOT IMPLEMENTED` | No UI or API (`DOC-081`–`084`, `231`–`234`) |
| `CORP-006` | Corporate Process & Excellence Workspace | **Separate corporate workspace** | None observed | None observed | `NOT IMPLEMENTED` | No UI or API (`DOC-069`, `087`, `088`, `226`, `249`, `251`) |

---

## 2. D001–D275 & Subdocument Coverage Summary

- **Section 14 (`D001–D275`):** `275` entries total (`56` `UI REQUIRED`, `86` `UI PARTIAL`, `47` `BACKEND / GOVERNANCE ONLY`, `86` `TITLE VALIDATION REQUIRED`).
- **Appendix A.2 (`D001–D088` re-review):** Resolves most `TITLE VALIDATION REQUIRED` labels into concrete subjects, while **preserving source validation flags** for:
  - `D081–D084` (PDF extraction boundary verification required against original `Stranex Core.pdf`).
  - `D094` vs. `D097` (both cover corporate litigation/dispute resolution; preserved separately per spec Section 16 until formal scope review).
  - Packaging note mismatch in source collection (notes D111–275 presence vs. incomplete compilation disclaimer).
- **Section 15 (`26A–29L`, `28` lettered subdocuments):**
  - Cryptographic suite (`26A–26J`): Partial UI in `PqcInventoryView.tsx` + `EnterpriseGovernanceSuitePanel.tsx` (`m4`: `crypto_asset`, `pqc_wave`, metadata-only 60d expiry scan, PEM rejection). `26C` HSM ceremony remains `BLOCKED` (hardware/external ceremony).
  - Network suite (`27A–27L`): Partial UI in `NetworkTopologyView.tsx`, `BgpDnsSentinelView.tsx`, `ScadaIcsDefenseView.tsx`.
  - DevSecOps (`28L–28M`): Partial in `SupplyChainSbomView.tsx` & release verification scripts.
  - SOC suite (`29E`, `29H`, `29J`, `29L`): `29E` ATT&CK coverage verified in `SocCoreSiemPanel.tsx` & `DetectionEngineeringPanel.tsx`; `29H` shift/QA workforce UI **NOT IMPLEMENTED**.
- **Existing Cross-Document Master Register:** Detailed row-by-row `D001–D275` document mapping continues to live in `docs/governance/enterprise-governance-suite/02_MASTER_D001_D275_INDEX_AND_CROSS_DOCUMENT_REGISTER.md` (`v2.2.0`).

---

## 3. Formal Change Requests (`PROPOSED` — Do NOT Implement Without Explicit Written Approval)

| CR ID | Priority | Title | Exact Affected Files (Proposed) | Compatibility / Rollback | Approval Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`CR-UIUX-01`** | P1 | Reconcile 3-Way Design Token Drift (`#0a0b0d/#f6f5f1` vs. `#080c14/#f5f7fa`) | Updated `docs/design/DESIGN_SYSTEM.md` to match live WCAG-verified v2.0 tokens across all 3 apps | Zero CSS change; single-commit revert; `designSystemParity.test.ts` passes | `VERIFIED` |
| **`CR-UIUX-02`** | P1 | Font Self-Hosting Honesty & Air-Gapped `.woff2` Plan | Updated `src/data/masterPlanData.ts` to remove overclaim; `.woff2` binary bundling + licensing remains pending | Zero CDN calls; system fallback preserved until `.woff2` binaries supplied | `PARTIALLY VERIFIED` |
| **`CR-UIUX-03`** | P0 (Governance Boundary) | Isolate Corporate Entity (`M1`, `M7`) vs. Government/Agency (`M2–M6`) Authority | `enterpriseGovernanceSuiteRoutes.ts` (`governanceBoundary` + vendor `403` write block), `EnterpriseGovernanceSuitePanel.tsx` (Scope Filter + boundary banner), `enterpriseGovernanceSuite.test.ts` | Zero breaking changes to `5`-portal contract; full separate corporate app remains optional follow-up | `PARTIALLY VERIFIED` |
| **`CR-UIUX-04`** | P2 | Replace Remaining Legacy `bg-slate-900` Cards with Semantic Tokens | `apps/console/src/components/AuditChainVerifier.tsx:283`, `apps/console/src/components/PilotReportView.tsx:251` | Pure CSS utility cleanup; zero logic/API change | `VERIFIED` |
| **`CR-UIUX-05`** | P2 | Unify Shared Approval & Alert-Detail Drawers (No Route Removal) | Deferred pending UX sign-off on drawer consolidation (`DualControlApprovalsView`, `SoarApprovalsPanel`, `LiveAlertsWorkbench`, `SocAlertsWorkbenchTab`) | Keeps all existing routes/subpaths intact | `PROPOSED` |
| **`CR-UIUX-06`** | P2 | Add SOC Shift Handover API (`SOC-005` / `DOC-004` / `29H`) | Additive Track B `GET /api/v1/siem/shifts` & `POST /api/v1/siem/shifts/handover` in `siemSocRoutes.ts` + `openapiV1Spec.ts` + test (in-memory preview; Postgres migration `032` deferred) | Additive only; never modifies `001`–`031` | `PARTIALLY VERIFIED` |
| **`CR-UIUX-07`** | P1 (Docs/Source) | Validate `D081–D084` Boundaries & `D094`/`D097` Scope Against Original `Stranex Core.pdf` | Documentation-only update to `docs/governance/enterprise-governance-suite/02_MASTER_D001_D275_INDEX_AND_CROSS_DOCUMENT_REGISTER.md` | Blocked until original `Stranex Core.pdf` is reviewed by Document Owner | `BLOCKED` |
| **`CR-UIUX-08`** | P1 (Regression Fix) | Restore `>= 12px` Typography Floor (`text-xs`) in `EnterpriseGovernanceSuitePanel.tsx` | Replaced all `9` `text-[11px]` lines (`333`, `408`, `463`, `469`, `549`, `632`, `638`, `716`, `722`) with `text-xs` | Restores `designSystemParity.test.ts` to `100%` pass | `VERIFIED` |

---

## 4. Non-Code Blockers (Honestly Kept `PENDING` / `TBC`)

- Written Government/Board approvals (`GATE-01`–`10`), legal counsel opinions (`LEG-01`–`08`), and policy decisions (`TBC-GOV-01`–`32`).
- Independent accredited audits (`ISO 27001`, `SOC 2`, `ISO 22301`, `ISO 42001`), live ERP/HRIS/insurance contracts, physical source-code escrow custodian, and FIPS 140-3 HSM key ceremonies.
- Live PostgreSQL execution of migrations `025`–`031` + guarded rollbacks, and standalone `apps/console` Next.js production build (both unavailable in this sandbox).
