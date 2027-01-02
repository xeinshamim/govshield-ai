# 01 — Portal, Screen, Route, API & Permission Inventory (Read-Only Audit)

**Evidence Basis:** Direct inspection of `src/App.tsx`, `src/shared/portalAccess.ts`, `src/localization/platformCatalog.ts`, `src/localization/commandPortalCatalog.ts`, `src/server/portalAuthorizationService.ts`, `src/server/rbacTaxonomyAdapter.ts`, `src/server/routers/`, `apps/console/src/`, `apps/corporate-web/src/`, and `packages/contracts/schemas/govshield-api-routes.contract.json`.

---

## 1. Product Surfaces & Observed Routes

### 1.1 Public Experiences (Zone Z1)

| Experience | Track B Observed Routes (`src/App.tsx`) | Track A Observed Routes (`apps/corporate-web/src/app/`) | Access / Safeguard | Evidence Label |
| :--- | :--- | :--- | :--- | :--- |
| Corporate Website | `/`, `/en`, `/bn`, `/:locale/(platform\|solutions\|products\|products/:slug\|capabilities\|technology\|industries\|security\|resources\|company\|about\|contact\|demo\|privacy\|terms\|responsible-disclosure\|sign-in)`, `/privacy`, `/terms`, `/responsible-disclosure`, `/sign-in` | `19` localized pages under `[locale]/` + `/api/contact`, `/api/health`, `/api/live-status`, `robots.ts`, `sitemap.ts` | Public read-only; no operational telemetry; `docsAndCorporateCompleteness.test.ts` blocks restricted docs from Zone Z1 | `VERIFIED` |
| Documentation Portal | `/docs`, `/docs/*`, `/manual`, `/manual/*`, `/help`, `/help/*`, `/:locale/(docs\|manual\|help)` | `apps/corporate-web/src/app/[locale]/docs/page.tsx` & `[docId]/page.tsx` (`32` public Zone Z1 docs) | `docsService.ts` enforces `restricted` isolation (`loadAllowlistedDocument()` returns `null` for restricted entries) | `VERIFIED` |

### 1.2 Secure Operational Portals (Assigned-Portal-Only)

Server-authoritative enforcement lives in `src/server/portalAuthorizationService.ts` (`PortalAuthorizationService.isPortalModuleAuthorized`) and `src/shared/portalAccess.ts` (`PORTAL_OWNED_MODULES`, `resolveBootstrapPortalModulesForRoles`). Empty-role, `READ_ONLY`, and `AUTHENTICATED_OPERATOR` identities resolve strictly to `[]`.

| Portal ID | Observed Entry Route | Module Count | Key Track B Components | Track A Equivalent (`apps/console/`) | Default Theme | Bootstrap Allowed Roles (`platformCatalog.ts` / `portalAccess.ts`) | Evidence Label |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `command` | `/command`, `/command/:subpath` | `20` (`10` canonical domains + `10` non-duplicate views) | `CommandPortal.tsx`, `CommandDomainWorkspace.tsx`, `CommandExecutiveHeader.tsx`, `OverviewView.tsx`, `PhasesView.tsx`, `GatesChecklistView.tsx`, `FinanceHiringView.tsx`, `RisksView.tsx`, `SovereignBackupPanel.tsx`, `UnifiedPlatformLogsPanel.tsx`, `FinOpsCostPanel.tsx`, `SecureTeamCommsPanel.tsx`, `RoadmapGovernanceView.tsx` | Mapped across `PilotReportView`, `ApprovalsCenterView`, `ComplianceLicensingView` (no standalone `/command` Next.js app) | Dark (canonical configurable) | Strictly excluded unless `PLATFORM_SUPER_ADMIN` or explicit `PortalAssignment` | `VERIFIED` (Track B) / `PARTIALLY VERIFIED` (Track A) |
| `soc` | `/console`, `/console/soc`, `/console/:module` | `21` modules across groups `01`–`03`, `06`–`10` | `SocCoreSiemPanel.tsx`, `LiveAlertsWorkbench.tsx`, `ThreatRadarView.tsx`, `ThreatIntelVulnPanel.tsx`, `CirtThreatFeedView.tsx`, `DarkWebIntelView.tsx`, `SoarApprovalsPanel.tsx`, `SoarPlaybooksView.tsx`, `DualControlApprovalsView.tsx`, `VoiceDispatcherView.tsx`, `NationalAssetRegistryPanel.tsx`, `AttackSurfaceView.tsx`, `DefacementSimulatorView.tsx`, `NetworkTopologyView.tsx`, `ScadaIcsDefenseView.tsx`, `BgpDnsSentinelView.tsx`, `SatelliteMaritimeView.tsx`, `SectorModulesPanel.tsx`, `PqcInventoryView.tsx`, `SupplyChainSbomView.tsx`, `DeepfakeRadarView.tsx` | `AlertsWorkbench.tsx`, `ApprovalsCenterView.tsx` | Dark | `PLATFORM_SUPER_ADMIN`, `SOC_MANAGER`, `SOC_ANALYST`, `SOAR_OPERATOR` | `VERIFIED` |
| `forensics` | `/console/forensics`, `/console/forensic_custody`, `/console/forensic_dossier`, `/console/audit` | `3` modules | `ForensicCustodyPanel.tsx`, `ForensicCustodyLedgerTab.tsx`, `ForensicAiStudioTab.tsx`, `ForensicTimelineExportTabs.tsx`, `ForensicDossierView.tsx` | `AuditChainVerifier.tsx` (audit ledger only; no full forensic studio in `apps/console`) | Dark | `PLATFORM_SUPER_ADMIN`, `SOC_MANAGER`, `FORENSIC_INVESTIGATOR`, `AUDITOR` (`audit` only) | `VERIFIED` (Track B) / `PARTIALLY VERIFIED` (Track A) |
| `rules` | `/console/rules`, `/console/detection_workbench`, `/console/ai_rule_builder` | `3` modules | `DetectionEngineeringPanel.tsx`, `DetectionAiTestCoverageTabs.tsx`, `MultiSiemTranspilerPanel.tsx`, `AiRuleBuilderView.tsx`, `LiveSigmaRulesView.tsx` | `RulesInspector.tsx` (read-only inspector in `apps/console`) | Dark | `PLATFORM_SUPER_ADMIN`, `SOC_MANAGER`, `DETECTION_ENGINEER` | `VERIFIED` (Track B) / `PARTIALLY VERIFIED` (Track A) |
| `executive` | `/console/executive`, `/console/ciso`, `/console/compliance`, `/console/agency`, `/console/admin` | `9` modules | `CisoExecutiveView.tsx`, `LiveComplianceLicenseView.tsx`, `EnterpriseGovernanceSuitePanel.tsx`, `GovernancePolicyRiskPanel.tsx`, `AssuranceEvidencePanel.tsx`, `AgencySelfServiceWorkspace.tsx`, `PlatformFoundationPanel.tsx`, `PlatformAdminWorkspace.tsx`, `LivePilotReadinessView.tsx`, `CyberRangeView.tsx`, `SovereignCliTerminalView.tsx` | `ComplianceLicensingView.tsx`, `EnterpriseGovernancePanel.tsx`, `AgencyWorkspaceView.tsx`, `PlatformAdminView.tsx`, `SessionPanel.tsx`, `PilotReportView.tsx` | Light | `PLATFORM_SUPER_ADMIN`, `ORG_ADMIN` (excl. `platform_admin`), `CISO_VIEWER` (excl. `platform_admin`), `AUDITOR` (scoped subset) | `VERIFIED` |
| *Corporate-Only Workspace* | **None observed** | `0` | Currently nested inside `executive` (`EnterpriseGovernanceSuitePanel.tsx` M1 & M7) | Currently nested inside `executive` (`EnterpriseGovernancePanel.tsx`) | N/A | Must be separated from Government command/agency authority | `NOT IMPLEMENTED` (**Gap F-03**) |

---

## 2. Backend API Inventory (Measured)

### 2.1 Track B Express Routers (`src/server/routers/`, `176` route declarations across `20` files)

| Router File | Declarations | Primary Domain |
| :--- | ---: | :--- |
| `sectorAndLiveSensorsRoutes.ts` | `21` | Sector CII, SCADA passive, BGP/DNS, maritime, SBOM live probes |
| `forensicsCustodyRoutes.ts` | `21` | Case tree, WORM evidence acquisition, custody chain, exports |
| `siemSocRoutes.ts` | `15` | OCSF SIEM ingestion, alerts triage, incidents |
| `identityGovernanceAdminRoutes.ts` | `14` | Role requests, portal assignments, revocations, admin controls |
| `detectionEngineeringRoutes.ts` | `14` | Sigma rules, positive/negative fixtures, 4-eyes publish/rollback |
| `track1SecurityHardeningRoutes.ts` | `13` | Security hardening & dual-control critical actions |
| `assuranceEvidenceRoutes.ts` | `13` | VAPT findings, assessor grants, assurance evidence packs |
| `governancePolicyDeviceRoutes.ts` | `9` | Governance policies, risks, device posture |
| `intelVulnSoarRoutes.ts` | `8` | STIX/IOC feeds, CVE/EPSS, SOAR playbooks |
| `caseAsmAiGovRoutes.ts` | `8` | Cases, ASM findings, AI governance |
| `multiSiemTranspilerRoutes.ts` | `7` | Multi-SIEM rule transpilation |
| `operationsVaultRoutes.ts` | `6` | Backup vault, restore checks, operational logs |
| `commandReadinessRoutes.ts` | `6` | `/openapi.json`, `/me`, `/session`, `/navigation`, `/command/overview` |
| `federatedBenchmarkRoutes.ts` | `5` | Federated cross-agency benchmarking |
| `enterpriseGovernanceSuiteRoutes.ts` | `4` | `GET /governance-suite`, `GET /governance-suite/audit/verify`, `POST /governance-suite/records`, `POST /governance-suite/actions` |
| `docsCatalogRoutes.ts` | `4` | Public/restricted catalog & document reader |
| `auditWormChainRoutes.ts` | `3` | WORM SHA-256 chain & Merkle verification |
| `assetRegistryRoutes.ts` | `3` | National asset registry staging & grants |
| `sseStreamRoutes.ts` | `1` | `GET /events/stream` SSE telemetry |
| `aiGatewayRoutes.ts` | `1` | Governed AI inference gateway |
| **Total** | **`176`** | **`159` path entries documented in `src/server/routers/openapiV1Spec.ts`** |

### 2.2 Track A FastAPI Routes (`packages/contracts/schemas/govshield-api-routes.contract.json`)

- **Verified total:** `98` FastAPI routes / `80` unique API paths (`npm run contracts:check` PASS).
- **Governance Suite M1–M7 paths:** `/api/v1/governance/board/*`, `/api/v1/governance/doa-thresholds`, `/api/v1/governance/decisions`, `/api/v1/governance/public-claims/*`, `/api/v1/governance/obligations`, `/api/v1/governance/regulatory-changes`, `/api/v1/privacy/*`, `/api/v1/forensics/legal-holds/*`, `/api/v1/security/crypto-inventory/*`, `/api/v1/security/pqc-waves`, `/api/v1/continuity/*`, `/api/v1/assurance/*`, `/api/v1/integrations/erp/*`, `/api/v1/integrations/hris/*`, `/api/v1/integrations/erp-hr/summary`.

---

## 3. Role-to-Navigation & 41-Role Taxonomy Verification

- **Source:** `src/server/rbacTaxonomyAdapter.ts` (`NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A`)
- **Tier 1 (National Government, `RL-N01..N10`):** `gov_nca_commander`, `gov_platform_owner`, `gov_system_owner`, `gov_giso` → `platform_superadmin`; `gov_infra_ops` → `tenant_admin`; others (`ncgb_chair`, `data_governance`, `procurement_officer`, `audit_authority`, `bcdr_authority`) → `auditor_readonly`.
- **Tier 2 (Agency, `RL-A01..A10`):** `agency_ciso`, `agency_security_officer`, `agency_admin` → `tenant_admin`; `agency_soc_manager`, `agency_incident_commander`, `agency_forensic_investigator` → `soc_lead`; analysts → `soc_analyst`; `agency_head`, `agency_evidence_custodian` → `auditor_readonly`.
- **Tier 3 (National SOC, `RL-S01..S10`):** leads/L3/commander → `soc_lead`; L1/L2/intel/coordinator/operator → `soc_analyst`.
- **Tier 4 (Vendor Contracted, `RL-V01..V08`):** **Zero standing `platform_superadmin` bindings verified.** All vendor roles resolve strictly to `auditor_readonly` or scoped `soc_analyst`.
- **Tier 5 (Independent Assurance, `RL-I01..I03`):** **All strictly `auditor_readonly`.**
- **Direct-Access Denial Evidence:** Verified by `assignedPortalAccessControl.test.ts`, `phase4NationalGovernanceCcr.test.ts`, `phase4-track-a-portal-access.test.ts`, and `enterpriseGovernanceSuite.test.ts` (unauthenticated `401`, missing MFA `403`, read-only write `403`, self-approval/self-verify `409`).

---

## 4. Duplicate / Overlapping Screen Register (Output 7 — No Deletions Proposed Without Impact Analysis)

| Portal | Overlapping Modules | Current Relationship | Recommendation (Requires Approval) |
| :--- | :--- | :--- | :--- |
| `command` | `9` legacy tabs (`foundation`, `registry`, `siem`, `detections`, `forensic_custody`, `forensics`, `intel_vuln`, `soar_approvals`, `sector_modules`) | **Already relocated** via `REMOVED_DUPLICATE_COMMAND_RELOCATIONS` in `commandPortalCatalog.ts` | `VERIFIED` — retain redirect metadata for link compatibility |
| `soc` | `alerts` vs. `soc_siem` (alerts tab) | Dedicated quick queue vs. integrated OCSF SIEM workbench | Keep both for now; evaluate unifying shared alert-detail drawer in Phase 2 (`CR-UIUX-05`) |
| `soc` | `soar_approvals`, `soar_playbooks`, `approvals` | Overlapping 4-eyes approval surfaces | Consolidate shared approval status component without deleting routes (`CR-UIUX-05`) |
| `forensics` | `forensic_custody` vs. `forensic_dossier` | Case/evidence/custody workbench vs. court dossier sealing view | Logical split — retain both, link directly via case ID |
| `rules` | `detection_workbench`, `ai_rule_builder`, `rules` | Full lab vs. AI drafter vs. read-only inspector | Logical split — clarify role-based entry point & cross-links |
| `executive` | `LiveComplianceLicenseView` + `EnterpriseGovernanceSuitePanel` + `GovernancePolicyRiskPanel` + `AssuranceEvidencePanel` | Multiple compliance/governance tabs co-located; mixes Government & Corporate-only registers (`M1`/`M7`) | Separate corporate-only registers into dedicated Corporate Workspace boundary (`CR-UIUX-03`) |
