# GovShield AI — Enterprise UI Component Inventory

- **Audit Date:** 2026-12-24 (Cycle 2 Cross-App Remediation Inventory)
- **Commit / Workspace Ref:** Workspace Container Snapshot (`/app/applet`; no `.git` metadata in sandbox)

---

## 1. Shared Design System, Security & Session Primitives

| Component / Module | Path | Responsibility | Security & Accessibility Controls |
|---|---|---|---|
| `PlatformPrimitives` | `src/components/ui/PlatformPrimitives.tsx` | `SeverityBadge`, `StatusBadge`, `MetricTile`, `WorkflowGuidanceBanner`, `ModalDialog`, `ConfirmationDialog`, `DataTable`, `FilterPanel`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `PermissionDeniedState`, `CodeViewer`, `ThemeModeSegmentedControl` | WCAG 2.2 AA icons + text, `useFocusTrap` modals, mobile card fallbacks, CSV formula sanitization |
| `SecurityDialogs` | `src/components/ui/SecurityDialogs.tsx` | `PermissionGate`, `ReauthenticationDialog`, `SessionExpiryDialog`, `ClassificationBanner`, `OfflineIndicator`, `PWAInstallButton` | Server-verified step-up MFA assertion (`POST /api/v1/auth/step-up/verify`), idle/revocation modal |
| `useFocusTrap` | `src/hooks/useFocusTrap.ts` | Keyboard focus trapping, Escape handler, previous-focus restoration | Shared across all dialogs, modals, command palette, and drawers |
| `useIdleSessionMonitor` *(New)* | `src/hooks/useIdleSessionMonitor.ts` | Client inactivity monitor with 25-minute warning threshold and 30-minute automatic session sign-out | Wired into `EnterpriseConsolePortal.tsx` and `CommandPortal.tsx` (`UI-SEC-09`) |
| `firebase.ts` | `src/lib/firebase.ts` | In-memory Firebase Auth token management, `authFetch()`, cross-tab `BroadcastChannel('govshield:session-sync')`, PII-redacted Firestore error handler | Redacts `email`/`providerInfo`; broadcasts `revoked`/`logout` across browser tabs (`UI-SEC-08`, `UI-SEC-09`) |
| `transpilationClient.ts` | `src/lib/transpilationClient.ts` | Multi-SIEM transpilation API client | Forwards `X-GovShield-MFA-Assertion` header on production deploy (`UI-SEC-07`) |
| `ErrorBoundary` | `src/components/ErrorBoundary.tsx` | Top-level React error boundary | Sanitizes runtime error strings (never exposes raw stack/internal payloads); semantic contrast tokens (`UI-SEC-08`, `UI-DS-01`) |
| `SovereignAuthGate` | `src/components/foundation/SovereignAuthGate.tsx` | Authentication & verified-email entry gate | Bilingual user-safe error sanitization (`UI-SEC-08`) |
| `patchVerificationPolicy` | `src/shared/patchVerificationPolicy.ts` | Pure validation & SHA-256 proof formatter for authoritative `PATCH_VERIFIED` evidence | Shared across frontend stores and Node compliance test suite (`UI-SEC-01`) |

---

## 2. Cycle 2 Hardened Portal, Console & Next.js Components

| Component Group | Paths | Remediations Applied |
|---|---|---|
| **Portal Shells** | `src/components/console/EnterpriseConsolePortal.tsx`, `src/components/CommandPortal.tsx` | Wired `subscribeCrossTabSessionSync`, `useIdleSessionMonitor`, and `<SessionExpiryDialog>` (`UI-SEC-09`) |
| **Multi-SIEM Transpiler** | `src/components/detections/MultiSiemTranspilerPanel.tsx` | Added `ConfirmationDialog` + `ReauthenticationDialog` (`TRANSPILER_DEPLOY`), MFA assertion pass-through (`UI-SEC-07`), semantic contrast tokens |
| **Enterprise Assurance & Evidence** | `src/components/console/AssuranceEvidencePanel.tsx` | Replaced raw `z-50 bg-black/60` overlays with `<ModalDialog>`, added `role="tablist"`/`role="tab"`/`aria-selected`, added peer-review `<textarea>` `aria-label`, added `scope="col"` (`UI-A11Y-01`, `UI-A11Y-02`, `UI-DS-03`) |
| **Platform Admin & RBAC Governance** | `src/components/console/PlatformAdminWorkspace.tsx`, `src/components/foundation/ServerRbacGovernanceTab.tsx`, `src/components/foundation/PlatformFoundationPanel.tsx` | Gated `Logout All Devices` behind `ConfirmationDialog` (`UI-SEC-10`); removed all undefined `--accent-secondary` tokens (`UI-DS-02`); semantic contrast tokens (`UI-DS-01`) |
| **Core Operational Panels (SPA)** | `SocCoreSiemPanel`, `NationalAssetRegistryPanel`, `ForensicCustodyPanel`, `ThreatIntelVulnPanel`, `SectorModulesPanel`, `DetectionEngineeringPanel`, `SoarApprovalsPanel`, `FederatedBenchmarkNationalPanel`, `FederatedBenchmarkTenantPanel`, `SocHybridSiemCoveragePanel`, `DualControlApprovalsView`, `CisoExecutiveView`, `SoarPlaybooksView`, `NetworkTopologyView`, and 22 additional SPA views | Eliminated all low-contrast `text-white` on bright semantic/600 fills (`UI-DS-01`), removed all undefined `--accent-secondary` tokens (`UI-DS-02`), ensured 100% `<th>` carry `scope=` (`UI-A11Y-01`) |
| **Next.js Console (`apps/console`)** | `apps/console/src/app/layout.tsx`, `AlertsWorkbench`, `AuditChainVerifier`, `PlatformAdminView`, `RulesInspector`, `AgencyWorkspaceView`, `ComplianceLicensingView`, `PilotReportView`, `SessionPanel` | Enforced `dynamic = "force-dynamic"` + `x-nonce` (`UI-SEC-06`), remediated `scope="col"` table headers (`UI-A11Y-01`), and fixed WCAG AA button contrast (`UI-DS-01`) |
