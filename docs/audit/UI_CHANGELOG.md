# GovShield AI — Enterprise UI Security & UX Remediation Changelog

- **Date:** 2026-12-24 (Cycle 2 Cross-App Hardening & Contrast/Accessibility Sweep)
- **Prior Baseline:** 2026-12-22 Cycle 1 Remediation (`UI-SEC-01`–`UI-SEC-05`, `UI-ARCH-01`, `UI-UX-01`, `UI-UX-02` — all preserved intact)
- **Cycle 2 Release Scope:** `UI-SEC-06`–`UI-SEC-10`, `UI-DS-01`–`UI-DS-03`, `UI-A11Y-01`–`UI-A11Y-02` (2 created source/test files, 64 modified code/config files, 10 updated audit docs)

---

## Cycle 2 — Files Created

1. **`src/hooks/useIdleSessionMonitor.ts`** (`UI-SEC-09`)
   - Client-side inactivity monitor enforcing a 25-minute warning threshold and 30-minute automatic sign-out for authenticated operational portals.
2. **`src/server/__tests__/uiSecurityComplianceAudit.test.ts`** (Regression Gate)
   - Automated 6-test compliance suite enforcing WCAG AA semantic foreground token contrast (`>= 4.5:1`), zero low-contrast `text-white` semantic/600 fills, zero undefined `--accent-secondary` references, 100% `<th scope=...>` table headers across `src/` & `apps/console/src/`, Multi-SIEM deploy confirmation + MFA step-up (`X-GovShield-MFA-Assertion`), Platform Admin `Logout All Devices` confirmation, `AssuranceEvidencePanel` `<ModalDialog>`/tablist/textarea semantics, Firebase PII redaction, portal idle/cross-tab sync wiring, and Next.js Console `force-dynamic` + `x-nonce` binding.

---

## Cycle 2 — Files Modified (64 Code/Config Files)

### A. Authentication, Session Lifecycle, CSP Nonce & Error Sanitization (9 files)
1. **`apps/console/src/app/layout.tsx`** (`UI-SEC-06`) — Exported `dynamic = "force-dynamic"` and bound middleware `x-nonce` header to `<script nonce={nonce} src="/theme-init.js" />`.
2. **`apps/console/tests/console-contracts.test.ts`** (`UI-SEC-06`) — Updated contract verification for dynamic nonce SSR in Next.js Console.
3. **`src/lib/firebase.ts`** (`UI-SEC-08`, `UI-SEC-09`) — Redacted `email` and `providerInfo` from `handleFirestoreError()`; added `BroadcastChannel('govshield:session-sync')` helpers (`broadcastSessionSync`, `subscribeCrossTabSessionSync`) including `'revoked'` event propagation.
4. **`src/components/ErrorBoundary.tsx`** (`UI-SEC-08`, `UI-DS-01`) — Sanitized displayed error fallback text and migrated CTA buttons to semantic contrast tokens.
5. **`src/components/foundation/SovereignAuthGate.tsx`** (`UI-SEC-08`) — Added bilingual user-safe error sanitization for authentication failures.
6. **`src/components/console/EnterpriseConsolePortal.tsx`** (`UI-SEC-09`) — Wired `subscribeCrossTabSessionSync`, `useIdleSessionMonitor`, and `<SessionExpiryDialog>`.
7. **`src/components/CommandPortal.tsx`** (`UI-SEC-09`) — Wired `subscribeCrossTabSessionSync`, `useIdleSessionMonitor`, and `<SessionExpiryDialog>`.
8. **`src/lib/transpilationClient.ts`** (`UI-SEC-07`) — Added `X-GovShield-MFA-Assertion` header pass-through for production rule deployment.
9. **`src/components/detections/MultiSiemTranspilerPanel.tsx`** (`UI-SEC-07`, `UI-DS-01`) — Gated deployment behind `ConfirmationDialog` + `ReauthenticationDialog` (`TRANSPILER_DEPLOY`) and updated button contrast tokens.

### B. Design Tokens, Table Accessibility, Dialog Semantics & Destructive Guards (55 files)
10. **`src/index.css`** (`UI-DS-01`) — Added WCAG AA `--status-success-fg`, `--status-warning-fg`, and `--status-danger-fg` tokens for both `[data-theme="dark"]` and `[data-theme="light"]`.
11. **`src/components/console/AssuranceEvidencePanel.tsx`** (`UI-A11Y-01`, `UI-A11Y-02`, `UI-DS-03`) — Replaced raw `z-50 bg-black/60` overlays with `<ModalDialog>`, added `role="tablist"`/`role="tab"`/`aria-selected`, labeled peer-review `<textarea>`, and added `scope="col"` on table headers.
12. **`src/components/console/PlatformAdminWorkspace.tsx`** (`UI-SEC-10`, `UI-DS-01`) — Gated `Logout All Devices` with destructive `ConfirmationDialog` (`confirmLogoutAllOpen`) and fixed button contrast tokens.
13. **Next.js Console Views (`UI-A11Y-01`, `UI-DS-01` — 8 files):** `apps/console/src/components/{AgencyWorkspaceView,AlertsWorkbench,AuditChainVerifier,ComplianceLicensingView,PilotReportView,PlatformAdminView,RulesInspector,SessionPanel}.tsx` — Added `scope="col"` on all `<th>` headers and updated primary/destructive buttons to WCAG AA contrast tokens (`--accent-primary-fg`, `bg-rose-700 text-white`).
14. **Root SPA Top-Level & Core Feature Panels (`UI-DS-01`, `UI-DS-02`, `UI-A11Y-01` — 18 files):** `src/App.tsx`, `src/components/{ForensicStudioView,GatesChecklistView,OverviewView,RisksView}.tsx`, `src/components/detections/DetectionEngineeringPanel.tsx`, `src/components/forensics/ForensicCustodyPanel.tsx`, `src/components/foundation/{PlatformFoundationPanel,ServerRbacGovernanceTab}.tsx`, `src/components/intel/ThreatIntelVulnPanel.tsx`, `src/components/operations/{FederatedBenchmarkNationalPanel,SecureTeamCommsPanel,SovereignBackupPanel,UnifiedPlatformLogsPanel}.tsx`, `src/components/registry/NationalAssetRegistryPanel.tsx`, `src/components/sector/SectorModulesPanel.tsx`, `src/components/siem/SocCoreSiemPanel.tsx`, `src/components/soar/SoarApprovalsPanel.tsx` — Eliminated all low-contrast `text-white` fills on semantic/600 backgrounds, replaced all 14 undefined `--accent-secondary` references, and verified 100% `<th scope="col">`.
15. **Root SPA Operational Console Views (`UI-DS-01`, `UI-A11Y-01` — 25 files):** `src/components/console/{AiRuleBuilderView,AttackSurfaceView,BgpDnsSentinelView,CirtThreatFeedView,CisoExecutiveView,CyberRangeView,DarkWebIntelView,DeepfakeRadarView,DefacementSimulatorView,DualControlApprovalsView,FederatedBenchmarkTenantPanel,ForensicDossierView,LiveAlertsWorkbench,LiveComplianceLicenseView,LivePilotReadinessView,LiveSigmaRulesView,NetworkTopologyView,PqcInventoryView,SatelliteMaritimeView,ScadaIcsDefenseView,SoarPlaybooksView,SocHybridSiemCoveragePanel,SupplyChainSbomView,ThreatRadarView,VoiceDispatcherView}.tsx` — Migrated all solid semantic CTA buttons to `--accent-primary-fg` / `--status-*-fg` tokens and ensured 100% `<th scope="col">`.
16. **`package.json`** — Registered `src/server/__tests__/uiSecurityComplianceAudit.test.ts` in `scripts.test`.

### C. CI, Live Browser Verification, Release Pre-Flight & Python Test Hardening (4 files)
17. **`infrastructure/scripts/verify-live-production-browser.mjs`** — Added Cycle 2 fail-closed 401 probes (`/api/v1/assurance/overview`, `/api/v1/benchmarks/tenant/overview`, `/api/v1/transpiler/targets`, `POST /api/v1/transpiler/artifacts/probe-id/deploy`), live rendered `<th scope>` DOM checks, and computed CSS variable resolution checks for `--accent-primary-fg` and `--status-{success,warning,danger}-fg`.
18. **`infrastructure/scripts/verify-production-release.sh`** — Added Cycle 2 `uiSecurityComplianceAudit.test.ts` and `useIdleSessionMonitor.ts` existence checks to Section `8i`.
19. **`.github/workflows/ci-platform.yml`** — Added `Live Production HTTP & Headless Browser Gate (Cycle 2 UI Security)` step (`node infrastructure/scripts/verify-live-production-browser.mjs`) to `root-workspace`.
20. **`services/api/tests/test_portal_access_control.py`** — Fixed `load_settings()` import from `app.core.config`, aligned `FakeDbCursor` revoke SQL matching with `updated_at = NOW()`, and guarded optional `fastapi.testclient` tests (`@unittest.skipUnless(_HAS_FASTAPI, ...)`) matching `test_phase0_auth_containment.py`, unblocking `g02_python_tests` in the Phase 12 Local Acceptance Pack.
21. **`src/components/docs/HelpCenterPortal.tsx`** — Fixed WCAG 2.2 AA `target-size` (2.5.8) violation on all footer navigation buttons/links (`inline-flex items-center min-h-[24px] py-1`) and `scrollable-region-focusable` (2.1.1) on scrollable `<pre>` code snippet blocks (`tabIndex={0}` + `aria-label` + focus-visible ring) uncovered by live `axe-core` Chromium auditing.
22. **`src/components/docs/MasterDocsReader.tsx`** & **`src/components/foundation/PlatformFoundationPanel.tsx`** — Added `tabIndex={0}`, `aria-label`, and focus-visible rings to scrollable `<pre>` code/payload blocks for WCAG 2.1.1 keyboard accessibility.

### D. Audit Documentation Updated (10+ files)
- `docs/audit/UI_SECURITY_AUDIT.md`, `UI_DESIGN_SYSTEM_AUDIT.md`, `UI_ACCESSIBILITY_AUDIT.md`, `UI_ROUTE_INVENTORY.md`, `UI_COMPONENT_INVENTORY.md`, `UI_REMEDIATION_PLAN.md`, `UI_SECURITY_TEST_REPORT.md`, `UI_DESIGN_VALIDATION_REPORT.md`, `UI_CHANGELOG.md`, `UI_RELEASE_ACCEPTANCE_REPORT.md`.

---

## Explicitly Preserved (Unchanged)

- All 5 operational portals (`soc`, `forensics`, `rules`, `executive`, `command`) and all public/console routes.
- `firestore.rules` (0 ESLint errors).
- All 21 PostgreSQL migrations (`database/migrations/001`–`021`).
- Backend Express/FastAPI/Go API contracts and Firestore schemas.
