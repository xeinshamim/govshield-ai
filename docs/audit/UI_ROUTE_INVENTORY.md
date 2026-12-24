# GovShield AI — Complete UI Route Inventory

- **Audit Date:** 2026-12-24 (Cycle 2 Cross-App Inventory & Control Verification)
- **Commit / Workspace Ref:** Workspace Container Snapshot (`/app/applet`; no `.git` metadata in sandbox)
- **Discovery Basis:** Direct source inspection of `src/App.tsx`, `src/components/console/EnterpriseConsolePortal.tsx`, `src/localization/platformCatalog.ts`, `src/components/CommandPortal.tsx`, `apps/console/src/`, and `apps/corporate-web/src/`.
- **Preservation Guarantee:** All 5 portals (`soc`, `forensics`, `rules`, `executive`, `command`) and all existing routes across all 3 frontend apps were preserved intact.

---

## 1. Root SPA Routes (`src/App.tsx`)

| Route Pattern | Component | Portal / Owning Layer | Access & Auth Policy | Cycle 2 Status |
|---|---|---|---|---|
| `/`, `/en`, `/bn` | `HomePage` inside `SiteLayout` | Corporate Website | Public | Preserved & Verified |
| `/{en\|bn}/{platform\|solutions\|products\|capabilities\|technology\|industries\|security\|resources\|company\|contact\|demo\|privacy\|terms\|responsible-disclosure\|sign-in}` | Corporate public pages | Corporate Website | Public | Preserved & Verified |
| `/{en\|bn}/products/{slug}` | `ProductsPage` | Corporate Website | Public | Preserved & Verified |
| `/docs`, `/manual`, `/help`, `/{en\|bn}/docs` | `HelpCenterPortal` (lazy) | Documentation Portal | Public guides + role-gated restricted runbooks | Preserved & Verified |
| `/command`, `/command/{tab}` | `CommandPortal` (lazy) | Command Portal (19 tabs, incl. National Federated Benchmarking) | `SovereignAuthGate` + idle monitor (25m/30m) + cross-tab session sync + `SessionExpiryDialog` | **Hardened (`UI-SEC-09`, `UI-DS-01`)** |
| `/console`, `/console/{section}` | `EnterpriseConsolePortal` (lazy) | Enterprise Console (4 primary portals, 36+ modules) | `SovereignAuthGate` + server-authoritative RBAC + idle monitor + cross-tab session sync + `SessionExpiryDialog` | **Hardened (`UI-SEC-07`–`10`, `UI-DS-01`–`03`, `UI-A11Y-01`–`02`)** |

---

## 2. Enterprise Console Module Routes (`/console/{section}`)

| Section ID | Primary Portal | Component | Key Security & Accessibility Controls |
|---|---|---|---|
| `soc_siem` | SOC Analyst Console | `SocCoreSiemPanel` | OCSF ingestion, tenant-scoped queries, `scope="col"` tables, semantic contrast tokens (`UI-DS-01`, `UI-DS-02`) |
| `alerts` | SOC Analyst Console | `LiveAlertsWorkbench` | State machine transitions, AI provenance badge + 4-eyes review (`UI-SEC-03`), semantic contrast tokens |
| `threat_map` / `network_topology` / `bgp_dns` / `cirt_feed` / `dark_web` / `deepfake_radar` / `satellite_maritime` / `scada_ics` | SOC Analyst Console | Operational Radar & Sector Views | Tenant-scoped telemetry, passive OT guardrails, WCAG AA semantic button contrast (`UI-DS-01`) |
| `intel_vuln` / `asm_scanner` / `defacement_sim` | SOC Analyst Console | `ThreatIntelVulnPanel`, `AttackSurfaceView`, `DefacementSimulatorView` | Evidence-gated `PATCH_VERIFIED` (`UI-SEC-01`), registered asset scoping (`UI-SEC-04`), semantic contrast tokens |
| `soar_playbooks` / `soar_approvals` / `approvals` | SOC Analyst Console | `SoarPlaybooksView`, `SoarApprovalsPanel`, `DualControlApprovalsView` | Decoupled dry-run vs live execution (`UI-SEC-02`), 4-eyes approvals, `scope="col"` tables, semantic contrast tokens |
| `hybrid_siem_coverage` | SOC Analyst Console | `SocHybridSiemCoveragePanel` | Multi-SIEM coverage visibility, `scope="col"` tables, semantic contrast tokens |
| `forensic_custody` / `forensic_dossier` / `audit` | AI Forensic Studio | `ForensicCustodyPanel`, `ForensicDossierView` | Immutable WORM SHA-256 chain of custody, `scope="col"` tables, semantic contrast tokens |
| `detection_workbench` / `ai_rule_builder` / `rules` / `multi_siem_transpiler` | AI Rule Builder | `DetectionEngineeringPanel`, `AiRuleBuilderView`, `LiveSigmaRulesView`, `MultiSiemTranspilerPanel` | AI draft provenance & 4-eyes guard (`UI-SEC-05`), `ConfirmationDialog` + `ReauthenticationDialog` (`TRANSPILER_DEPLOY`) with `X-GovShield-MFA-Assertion` (`UI-SEC-07`), semantic contrast tokens |
| `cyber_range` / `terminal` | AI Rule Builder | `CyberRangeView`, `SovereignCliTerminalView` | Live verification pipeline; restricted allowlisted API dispatcher (`UI-ARCH-01`) |
| `ciso_hub` / `pilots` / `compliance` / `assurance_evidence` / `federated_benchmarking` | Executive CISO & Governance | `CisoExecutiveView`, `LivePilotReadinessView`, `LiveComplianceLicenseView`, `AssuranceEvidencePanel`, `FederatedBenchmarkTenantPanel` | Server-authoritative Gate G6 attestation; focus-trapped `<ModalDialog>`, ARIA tablist/tabs, labeled peer-review textarea (`UI-A11Y-02`); `scope="col"` tables (`UI-A11Y-01`); privacy-preserving federated metrics |
| `foundation` / `asset_registry` / `sector_modules` / `platform_admin` / `session` | Governance & Admin | `PlatformFoundationPanel`, `ServerRbacGovernanceTab`, `NationalAssetRegistryPanel`, `SectorModulesPanel`, `PlatformAdminWorkspace` | Tenant isolation, 4-eyes RBAC, destructive `ConfirmationDialog` on `Logout All Devices` (`UI-SEC-10`), zero undefined `--accent-secondary` tokens (`UI-DS-02`) |

---

## 3. Standalone Next.js 15 Sub-Applications (Preserved & Hardened)

- **`apps/console`** (21 enterprise console routes with AES-256-GCM BFF session cookies, OIDC PKCE + back-channel logout):
  - `apps/console/src/app/layout.tsx`: Hardened with `export const dynamic = "force-dynamic"` and `x-nonce` binding (`UI-SEC-06`).
  - `AlertsWorkbench`, `AuditChainVerifier`, `PlatformAdminView`, `RulesInspector`, `AgencyWorkspaceView`, `ComplianceLicensingView`, `PilotReportView`, `SessionPanel`: Remediated `scope="col"` table headers (`UI-A11Y-01`) and WCAG AA button contrast (`UI-DS-01`).
- **`apps/corporate-web`** (26 bilingual routes): Preserved intact (`9/9` tests passing, nonce CSP verified).
