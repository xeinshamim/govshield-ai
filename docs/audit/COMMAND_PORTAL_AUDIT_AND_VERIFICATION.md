# GovShield AI — Command Portal (`Z4-Privileged-Management`) Audit & Verification Report

- **Date:** 2026-12-16
- **Application Entry Point:** `src/App.tsx` (`/command` and additive `/command/:subpath`) -> lazy-loaded `src/components/CommandPortal.tsx`
- **Trust Zone:** `Z4-Privileged-Management` (distinct from Public Corporate Site, SOC Analyst Console `/console/soc`, AI Forensic Studio `/console/forensics`, AI Rule Builder `/console/rules`, and Executive CISO `/console/executive`)
- **State Provider:** Dedicated `WorkspaceProvider` (`src/context/WorkspaceContext.tsx`) + server-verified identity (`fetchVerifiedSession` -> `/api/v1/me`) + tenant agency list (`listAccessibleTenants`)

---

## 1. Complete Inventory of Existing Command Portal Modules (`19 / 19` Preserved)

| Group | Module ID (`TabKey`) | Code | Component | Backend / Data Integration | Approval / Auth Requirement |
|---|---|---|---|---|---|
| **1. Executive Command & Programme Governance** | `overview` | `CMD` | `OverviewView` | `Firestore users/{uid}` + `masterPlanData` | Authenticated Workspace |
| | `soar_approvals` | `4-EYES` | `SoarApprovalsPanel` | `/api/v1/soar/*` | **Four-Eyes Dual Control + MFA** |
| | `risks` | `RISK` | `RisksView` | `Firestore users/{uid}/customRisks` | Authenticated Workspace |
| | `gates` | `GATES` | `GatesChecklistView` | `Firestore users/{uid}` (`gateStatuses`, `checklistDone`) | Authenticated Workspace |
| | `finance` | `CAPEX` | `FinanceHiringView` | `Firestore users/{uid}` (`budgetActuals`, `hiringStatuses`) | Authenticated Workspace |
| **2. Privileged Operations & SRE Resilience** | `backup` | `DR-MFA` | `SovereignBackupPanel` | `GET/POST /api/v1/operations/backups`, `POST .../drill` | **MFA Step-Up + Admin/Manager RBAC** |
| | `logs` | `WORM` | `UnifiedPlatformLogsPanel` | `/api/v1/audit/verify-jobs`, `/api/v1/siem/audit-logs` | Verified Auth + WORM Read |
| | `finops` | `FINOPS` | `FinOpsCostPanel` | `operationsStore` (`DEMO_FINOPS` withheld in prod build) | Provenance-Tagged Baseline |
| | `comms` | `COMMS` | `SecureTeamCommsPanel` | `GET/POST /api/v1/operations/bulletins`, `POST .../ack` | **Tenant Isolation + Auth** |
| | `roadmap` | `RELEASE` | `RoadmapGovernanceView` | `operationsStore` (`DEMO_ROADMAP` withheld in prod build) | Provenance-Tagged Baseline |
| | `phases` | `ADR` | `PhasesView` | `Firestore users/{uid}` (`taskStatuses`, `adrNotes`) | Authenticated Workspace |
| | `forensics` | `AI-LAB` | `ForensicStudioView` | `POST /api/ai/analyze` + `users/{uid}/forensicReports` | **Human Verification Required** |
| **3. Sovereign Control Plane Oversight (P1–P8)** | `foundation` | `P1` | `PlatformFoundationPanel` | `/api/v1/me`, `/api/v1/admin/roles/*`, `/api/v1/admin/break-glass` | **Platform Admin + MFA Step-Up** |
| | `registry` | `P2` | `NationalAssetRegistryPanel` | `/api/v1/registry/*` + Firestore | Tenant-Scoped RBAC |
| | `siem` | `P3` | `SocCoreSiemPanel` | `/api/v1/siem/*` | Tenant-Scoped RBAC |
| | `detections` | `P4` | `DetectionEngineeringPanel` | `/api/v1/detections/*` | **Separation of Duties + 4-Eyes** |
| | `forensic_custody` | `P5` | `ForensicCustodyPanel` | `/api/v1/forensics/*` | **Separation of Duties + WORM** |
| | `intel_vuln` | `P6` | `ThreatIntelVulnPanel` | `/api/v1/intel/*`, `/api/v1/vulnerabilities/*` | Tenant-Scoped RBAC |
| | `sector_modules` | `P8` | `SectorModulesPanel` | `/api/v1/governance/attestations`, `/api/v1/sector/*` | **4-Eyes + Passive OT 403 Interlock** |

---

## 2. Route, Shell & Security Boundary Preservation

- **Distinct Application Boundaries Preserved:**
  1. **Public Corporate Website:** `/bn`, `/en`, `/privacy`, `/terms` (`SiteLayout`).
  2. **Enterprise SOC Console & Portals:** `/console` (`/console/soc`, `/console/forensics`, `/console/rules`, `/console/executive`) (`EnterpriseConsolePortal` + `ThemeProvider`).
  3. **Command Portal (`Z4-Privileged-Management`):** `/command` (`/command/:tab`) (`CommandPortal` + `WorkspaceProvider`).
  4. **Operator Documentation Portal:** `/docs` (`HelpCenterPortal`).
- **Independent Theme Preference Preserved:** Command Portal persists its own dedicated theme key (`localStorage.govshield_command_theme_mode`, with fallback to `govshield_theme_mode` / `'dark'`) so switching to Executive CISO Light mode inside `/console` never overrides an operator's Z4 Command Portal theme preference.
- **Data Ownership & Agency Isolation:**
  - Personal programme governance workspace data (`taskStatuses`, `checklistDone`, `gateStatuses`, `budgetActuals`, `customRisks`, `forensicReports`) is strictly scoped to `users/{uid}` in Firestore (`where('ownerId', '==', uid)`).
  - Multi-tenant agency data (backups, bulletins, approvals, attestations, executive summary KPIs) is authorized server-side via `authorizeTenantAccess(req, res, tenantId, requiredRoles)` and PostgreSQL RLS (Migrations `001–013` untouched).

---

## 3. Audit Findings Remediated in Command Portal

1. **Removed Fabricated Live Status Badge:** Replaced the hardcoded `DEFCON 4 · Active` pulsing pill with live `/api/health` + `/api/v1/events/stream?once=true` status indicators and real `ExecutivePlatformSummary` KPIs (`/api/v1/governance/executive-summary`) that explicitly display `Select agency` / `Syncing...` / `Data unavailable` when unconnected.
2. **Exposed Previously Hidden Programme Modules:** `overview`, `gates`, `finance`, and `forensics` were already rendered in `CommandPortal.tsx` but omitted from sidebar navigation; all 19 modules are now organized across 3 Z4 Executive Command groups in `src/localization/commandPortalCatalog.ts`.
3. **Wired Real Server-Verified Session & MFA Assurance:** `CommandPortal.tsx` now calls `fetchVerifiedSession()` (`/api/v1/me`) and `listAccessibleTenants()` to display verified operator identity, localized role, MFA assurance state, and active agency scope inside `CommandExecutiveHeader.tsx` (instead of rendering static `"Server-Verified Session"` text before verification).
4. **Added Destructive Sign-Out Confirmation:** Privileged Z4 session termination now prompts via `ConfirmationDialog` before invoking `handleSignOut()`.

---

## 4. Post-Implementation Verification Results

- **`npm test`:** **63 / 63 PASS** (including 3 dedicated Command Portal tests in `src/server/__tests__/commandPortalAudit.test.ts` validating all 19 `TabKey` modules, `/command` route separation, dedicated theme key, zero `DEFCON 4` fabricated badge, and server-side RBAC/MFA middleware on `/operations/backups` and `/admin/*`).
- **Python FastAPI `unittest`:** **76 / 76 PASS** (`139 / 139` total unique automated tests PASS).
- **`bash infrastructure/scripts/verify-production-release.sh`:** **28 / 28 PASS**.
- **`tsc --noEmit` (`lint_applet`) & `vite build` (`compile_applet`):** **PASS (0 errors)**.
