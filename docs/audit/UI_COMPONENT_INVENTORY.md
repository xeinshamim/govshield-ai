# GovShield AI — Enterprise UI Component Inventory

- **Audit Date:** 2026-12-22
- **Commit / Workspace Ref:** Workspace Container Snapshot (`/app/applet`)

---

## 1. Shared Design System & Security Primitives

| Component / Module | Path | Responsibility | Security & Accessibility Notes |
|---|---|---|---|
| `PlatformPrimitives` | `src/components/ui/PlatformPrimitives.tsx` | `SeverityBadge`, `StatusBadge`, `MetricTile`, `WorkflowGuidanceBanner`, `ModalDialog`, `ConfirmationDialog`, `DataTable`, `FilterPanel`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `PermissionDeniedState`, `CodeViewer`, `ThemeModeSegmentedControl` | WCAG 2.2 AA icons + text, `useFocusTrap` modals, CSV export sanitization |
| `SecurityDialogs` | `src/components/ui/SecurityDialogs.tsx` | `PermissionGate`, `ReauthenticationDialog`, `SessionExpiryDialog`, `ClassificationBanner`, `OfflineIndicator`, `PWAInstallButton` | Server-verified step-up MFA assertion (`POST /api/v1/auth/step-up/verify`), revocation modal |
| `useFocusTrap` | `src/hooks/useFocusTrap.ts` | Keyboard focus trapping, Escape handler, previous-focus restoration | Shared across all dialogs, modals, command palette, and popovers |
| `patchVerificationPolicy` | `src/shared/patchVerificationPolicy.ts` | Pure validation & SHA-256 proof formatter for authoritative `PATCH_VERIFIED` evidence | Shared across frontend stores and Node compliance test suite |

---

## 2. Remediated Operational Console Components

| Component | Path | Remediations Applied |
|---|---|---|
| `AttackSurfaceView` | `src/components/console/AttackSurfaceView.tsx` | Registered-asset target scoping, external authorization gate, Authoritative Patch Verification `ModalDialog` (`UI-SEC-01`, `UI-SEC-04`) |
| `ThreatIntelVulnPanel` | `src/components/intel/ThreatIntelVulnPanel.tsx` | Authoritative Patch Verification `ModalDialog` and unattested `VERIFICATION PENDING` badge protection (`UI-SEC-01`) |
| `SoarPlaybooksView` | `src/components/console/SoarPlaybooksView.tsx` | Decoupled `Run Dry-Run Simulation` vs confirmed `Execute Live Playbook` via `ConfirmationDialog` (`UI-SEC-02`) |
| `LiveAlertsWorkbench` | `src/components/console/LiveAlertsWorkbench.tsx` | Explicit AI provenance badges (`AI GENERATED — UNVERIFIED` / `ANALYST REVIEWED`) + `reviewAiInvocation` human sign-off (`UI-SEC-03`) |
| `DefacementSimulatorView` | `src/components/console/DefacementSimulatorView.tsx` | Asset-bound passive FIM SHA-256 sentinel, removed `google.com` default, suppressed auto-SIEM escalation for unregistered hosts (`UI-SEC-04`) |
| `AiRuleBuilderView` | `src/components/console/AiRuleBuilderView.tsx` | `AI GENERATED — EXPERIMENTAL DRAFT` badge and 4-eyes self-approval block (`UI-SEC-05`) |
| `SovereignCliTerminalView` | `src/components/console/SovereignCliTerminalView.tsx` | `GOVERNED API DISPATCHER (RESTRICTED)` badge & default-deny OS shell notice (`UI-ARCH-01`) |
| `UnifiedCommandPalette` | `src/components/console/UnifiedCommandPalette.tsx` | `role="combobox"`, `role="listbox"`, `role="option"`, `aria-activedescendant` (`UI-UX-02`) |
| `NotificationCenterPopover` | `src/components/console/NotificationCenterPopover.tsx` | `pointerdown` outside dismissal and `data-autofocus="true"` (`UI-UX-02`) |
