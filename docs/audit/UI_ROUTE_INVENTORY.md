# GovShield AI — Complete UI Route Inventory

- **Audit Date:** 2026-12-22
- **Commit / Workspace Ref:** Workspace Container Snapshot (`/app/applet`)
- **Discovery Basis:** Direct source inspection of `src/App.tsx`, `src/components/console/EnterpriseConsolePortal.tsx`, `src/localization/platformCatalog.ts`, `src/components/CommandPortal.tsx`, and `apps/`.

---

## 1. Root SPA Routes (`src/App.tsx`)

| Route Pattern | Component | Portal / Owning Layer | Access & Auth Policy |
|---|---|---|---|
| `/`, `/en`, `/bn` | `HomePage` inside `SiteLayout` | Corporate Website | Public |
| `/{en\|bn}/{platform\|solutions\|products\|capabilities\|technology\|industries\|security\|resources\|company\|contact\|demo\|privacy\|terms\|responsible-disclosure\|sign-in}` | Corporate public pages | Corporate Website | Public |
| `/{en\|bn}/products/{slug}` | `ProductsPage` | Corporate Website | Public |
| `/docs`, `/manual`, `/help`, `/{en\|bn}/docs` | `HelpCenterPortal` (lazy) | Documentation Portal | Public guides + role-gated restricted runbooks |
| `/command`, `/command/{tab}` | `CommandPortal` (lazy) | Command Portal (19 tabs) | `SovereignAuthGate` (Firebase verified email + `/api/v1/auth/session`) |
| `/console`, `/console/{section}` | `EnterpriseConsolePortal` (lazy) | Enterprise Console (4 primary portals, 36 modules) | `SovereignAuthGate` + server-authoritative RBAC |

---

## 2. Enterprise Console Module Routes (`/console/{section}`)

| Section ID | Primary Portal | Component | Key Security Controls |
|---|---|---|---|
| `soc_siem` | SOC Analyst Console | `SocCoreSiemPanel` | OCSF ingestion, tenant-scoped queries |
| `alerts` | SOC Analyst Console | `LiveAlertsWorkbench` | State machine transitions, AI provenance badge + 4-eyes human review (`UI-SEC-03`) |
| `threat_map` | SOC Analyst Console | `ThreatRadarView` | Read-only live threat telemetry |
| `intel_vuln` | SOC Analyst Console | `ThreatIntelVulnPanel` | STIX 2.1, 4-eyes risk acceptance, evidence-gated `PATCH_VERIFIED` (`UI-SEC-01`) |
| `asm_scanner` | SOC Analyst Console | `AttackSurfaceView` | SSRF-guarded passive probe, registered asset scoping (`UI-SEC-04`), evidence-gated `PATCH_VERIFIED` (`UI-SEC-01`) |
| `defacement_sim` | SOC Analyst Console | `DefacementSimulatorView` | Asset-bound passive FIM SHA-256 sentinel; no auto-escalation on unregistered hosts (`UI-SEC-04`) |
| `soar_playbooks` | SOC Analyst Console | `SoarPlaybooksView` | Separated Dry-Run Simulation vs Confirmed Live Execution + rollback (`UI-SEC-02`) |
| `soar_approvals` / `approvals` | SOC Analyst Console | `SoarApprovalsPanel` / `DualControlApprovalsView` | Strict 4-eyes separation of duties |
| `forensic_custody` / `forensic_dossier` / `audit` | AI Forensic Studio | `ForensicCustodyPanel` / `ForensicDossierView` | Immutable WORM SHA-256 chain of custody |
| `detection_workbench` / `ai_rule_builder` / `rules` | AI Rule Builder | `DetectionEngineeringPanel` / `AiRuleBuilderView` / `LiveSigmaRulesView` | AI draft provenance badge, ReDoS/eBPF validation, 4-eyes self-approval block (`UI-SEC-05`) |
| `cyber_range` | AI Rule Builder | `CyberRangeView` | Live SIEM -> Sigma -> SOAR dry-run verification pipeline |
| `terminal` | AI Rule Builder | `SovereignCliTerminalView` | Restricted allowlisted API dispatcher; default-deny OS shell (`UI-ARCH-01`) |
| `ciso_hub` / `pilots` / `compliance` | Executive CISO & Governance | `CisoExecutiveView` / `LivePilotReadinessView` / `LiveComplianceLicenseView` | Server-authoritative Gate G6 HMAC-SHA256 attestation |
| `foundation` / `asset_registry` / `agency_workspace` / `platform_admin` / `session` | Governance & Admin | Foundation / Registry / Agency / Admin panels | Tenant isolation, step-up MFA, role request 4-eyes governance |

---

## 3. Standalone Next.js 15 Sub-Applications (Preserved)

- `apps/corporate-web`: 26 bilingual routes (independently built/tested).
- `apps/console`: 21 enterprise console routes with AES-256-GCM BFF session cookies (independently built/tested).
