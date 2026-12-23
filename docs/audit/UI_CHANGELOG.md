# GovShield AI — Enterprise UI Security & UX Remediation Changelog

- **Date:** 2026-12-22
- **Release Scope:** Enterprise UI Security, Design System & UX Compliance Remediation (`UI-SEC-01` through `UI-SEC-05`, `UI-ARCH-01`, `UI-UX-01`, `UI-UX-02`)

---

## Files Created

1. **`src/shared/patchVerificationPolicy.ts`**
   - Pure shared policy helpers for authoritative patch verification: `PatchVerificationMethod`, `PatchVerificationEvidence`, `validatePatchVerificationEvidence()`, `hasAuthoritativePatchEvidence()`, and browser WebCrypto `sha256HexBrowser()`.
2. **`src/server/__tests__/uiSecurityCompliance.test.ts`**
   - Automated regression and security-compliance test suite (8 tests) validating patch-verification policy rules, SOAR dry-run/live separation, AI provenance and 4-eyes review controls, third-party target authorization scoping, restricted CLI disclosure, Bengali optical typography rules, ARIA combobox/popover accessibility attributes, and absence of unsafe XSS sinks or hardcoded secrets.
3. **Enterprise UI Audit Documentation (`docs/audit/`)**
   - `docs/audit/UI_SECURITY_AUDIT.md`
   - `docs/audit/UI_DESIGN_SYSTEM_AUDIT.md`
   - `docs/audit/UI_ACCESSIBILITY_AUDIT.md`
   - `docs/audit/UI_ROUTE_INVENTORY.md`
   - `docs/audit/UI_COMPONENT_INVENTORY.md`
   - `docs/audit/UI_REMEDIATION_PLAN.md`
   - `docs/audit/UI_SECURITY_TEST_REPORT.md`
   - `docs/audit/UI_DESIGN_VALIDATION_REPORT.md`
   - `docs/audit/UI_CHANGELOG.md`
   - `docs/audit/UI_RELEASE_ACCEPTANCE_REPORT.md`

---

## Files Modified

1. **`src/lib/threatVulnStore.ts`** (`UI-SEC-01`)
   - Re-exported patch verification policy helpers from `src/shared/patchVerificationPolicy.ts`.
   - Hardened `updateVulnerabilityWorkflow()` to verify authenticated actor UID (`requireVerifiedAuthUid()`), reject `PATCH_VERIFIED` transitions lacking valid cryptographic SHA-256 verification evidence, serialize structured `[PATCH_VERIFIED_EVIDENCE ...]` proof into `remediationNotes` within existing `firestore.rules` allowed update keys (`['status', 'remediationNotes', 'updatedAt']`), and record WORM audit event `vuln.patch_verified`.
2. **`src/components/console/AttackSurfaceView.tsx`** (`UI-SEC-01`, `UI-SEC-04`)
   - Removed hardcoded `google.com` default target; auto-selected registered tenant assets when available.
   - Added explicit `externalTargetAuthorized` consent gate for passive inspection of unregistered external domains.
   - Replaced instant remediation button with `Start Remediation` (`IN_REMEDIATION`) + `Verify Patch (Evidence)` `ModalDialog` supporting one-click live re-scan SHA-256 proof binding or manual cryptographic attestation.
   - Displayed `VERIFICATION PENDING (UNATTESTED)` for legacy `PATCH_VERIFIED` items missing proof.
3. **`src/components/intel/ThreatIntelVulnPanel.tsx`** (`UI-SEC-01`)
   - Intercepted `→ PATCH_VERIFIED` status actions to open the Authoritative Patch Verification `ModalDialog`.
   - Flagged legacy unattested `PATCH_VERIFIED` badges as `VERIFICATION PENDING (UNATTESTED)`.
4. **`src/components/console/SoarPlaybooksView.tsx`** (`UI-SEC-02`)
   - Removed combined `handleDryRunAndExecute` shortcut.
   - Separated Step 1 (`handleRunDryRunOnly` with `[SIMULATION ONLY — NO LIVE STATE CHANGED]` report card) from Step 2 (`handleRequestLiveExecution` -> `ConfirmationDialog` -> `handleConfirmLiveExecution`).
   - Enforced `pb.status === 'ACTIVE'` and target-matched passing dry-run prerequisites before live execution, disclosing blast radius, asset criticality, dry-run SHA-256, and 4-eyes status.
   - Separated ledger badges into `SIMULATION (DRY_RUN)`, `LIVE EXECUTION`, and `BLOCKED_POLICY`.
5. **`src/components/console/LiveAlertsWorkbench.tsx`** (`UI-SEC-03`)
   - Captured `invocationId` from `recordAiInvocation()`.
   - Added explicit `AI GENERATED — UNVERIFIED` vs `ANALYST REVIEWED — APPROVED` / `REJECTED` provenance badges and non-authoritative provenance notice.
   - Separated referenced telemetry facts from advisory recommendations.
   - Wired inline human analyst sign-off (`reviewAiInvocation()`) with 4-eyes self-review guard (`brief.actorUid === currentUid && !isPlatformAdmin`).
6. **`src/components/console/DefacementSimulatorView.tsx`** (`UI-SEC-04`)
   - Renamed header to `Web Integrity & Defacement Sentinel (FIM · SHA-256)`.
   - Removed hardcoded `google.com` default; scoped defaults to registered tenant digital assets.
   - Required explicit `externalTargetAuthorized` attestation before inspecting unregistered domains and suppressed automated SIEM connector creation, `CRITICAL` alert ingestion, and baseline pinning on unregistered targets.
7. **`src/components/console/AiRuleBuilderView.tsx`** (`UI-SEC-05`)
   - Added `AI GENERATED — EXPERIMENTAL DRAFT` provenance badge on synthesized rules.
   - Disabled `Approve` button with `4-EYES REVIEW REQUIRED` banner when `r.status === 'PENDING_APPROVAL' && r.createdBy === currentUid && !isPlatformAdmin`.
8. **`src/components/console/SovereignCliTerminalView.tsx`** (`UI-ARCH-01`)
   - Replaced `REAL API SHELL` label with `GOVERNED API DISPATCHER (RESTRICTED)` and added explicit default-deny OS shell (`bash`/`sh`/`exec`) policy notice.
9. **`src/index.css`** (`UI-UX-01`)
   - Extended `html[lang="bn"]` optical line-height (`1.65`) across `th`, `button`, `.bn-dense-label` and placed the `0.75rem` minimum font floor (`line-height: 1.55`) for `.text-[9px]`, `.text-[10px]`, `.text-[11px]`, and `.bn-dense-label` outside `@layer base` so it beats Tailwind v4 `@layer utilities` in real browsers (verified in Headless Chromium).
10. **`src/components/console/UnifiedCommandPalette.tsx`** (`UI-UX-02`)
    - Added ARIA `combobox`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `listbox`, `option`, and `aria-selected` semantics.
11. **`src/components/console/NotificationCenterPopover.tsx`** (`UI-UX-02`)
    - Switched outside-dismiss handler to `pointerdown` for touch parity and added `data-autofocus="true"` on the close control.
12. **`package.json`**
    - Registered `src/server/__tests__/uiSecurityCompliance.test.ts` in the `"test"` script.
13. **`infrastructure/scripts/verify-live-production-browser.mjs`**
    - Expanded live production Headless Chromium gate with portal CSP/header checks, fail-closed privileged POST 401/503 checks, 5-route live WCAG 2.2 AA DOM checks (accessible names, `alt` attributes, `<html lang>`, `<title>`), live `/bn` Bengali optical legibility checks, Console auth-gate fail-closed check, zero-secret-leak check, and live keyboard `Tab` focus verification.

---

## Explicitly Preserved (Unchanged)

- All existing routes, portals, and navigation structures.
- `firestore.rules` (no security-rule relaxations or schema breaks).
- PostgreSQL migrations `001`–`017`.
- Backend Express/API contracts and Firestore collections.
