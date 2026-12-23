# GovShield AI — Enterprise UI Security & UX Remediation Plan

- **Audit Date:** 2026-12-22
- **Workspace Snapshot:** Local sandbox snapshot (`/app/applet`; no `.git` metadata present in workspace)
- **Status:** Implemented & Verified (Phases 1–6)
- **Preservation Policy:** All existing routes, portals, API contracts, `firestore.rules`, and PostgreSQL migrations `001`–`017` preserved without destructive schema changes.

---

## 1. Prioritized Finding Backlog & Remediation Status

| ID | Severity | Category | Summary | Affected Modules | Status |
|---|---|---|---|---|---|
| `UI-SEC-01` | P0 (Critical) | Data Integrity / Authorization Evidence | Prevent unattested one-click `PATCH_VERIFIED` transitions; require cryptographic SHA-256 verification proof and verified UID | `src/shared/patchVerificationPolicy.ts`, `src/lib/threatVulnStore.ts`, `src/components/console/AttackSurfaceView.tsx`, `src/components/intel/ThreatIntelVulnPanel.tsx` | **Remediated** |
| `UI-SEC-02` | P0 (Critical) | Dangerous Action Protection | Decouple SOAR dry-run simulation from live playbook execution; enforce target-matched dry-run gate, `ACTIVE` status check, and explicit blast-radius `ConfirmationDialog` | `src/components/console/SoarPlaybooksView.tsx` | **Remediated** |
| `UI-SEC-03` | P1 (High) | AI Governance & Human Verification | Add explicit `AI GENERATED — UNVERIFIED` vs `ANALYST REVIEWED` provenance badges, non-authoritative disclaimers, and inline 4-eyes human sign-off calling `reviewAiInvocation` | `src/components/console/LiveAlertsWorkbench.tsx` | **Remediated** |
| `UI-SEC-04` | P1 (High) | Target Authorization / Third-Party Protection | Remove hardcoded external defaults (`google.com`); default to registered tenant assets; require explicit authorization consent before passive checks on unregistered domains; suppress automated SIEM/CRITICAL alerts and baseline pinning for unregistered targets | `src/components/console/AttackSurfaceView.tsx`, `src/components/console/DefacementSimulatorView.tsx` | **Remediated** |
| `UI-SEC-05` | P1 (High) | AI Rule Governance & 4-Eyes Separation | Label synthesized rules as `AI GENERATED — EXPERIMENTAL DRAFT` and enforce UI-level 4-eyes self-approval guard aligned with Firestore rules | `src/components/console/AiRuleBuilderView.tsx` | **Remediated** |
| `UI-ARCH-01` | P2 (Medium) | UI Honesty / Restricted Shell Disclosure | Replace ambiguous `REAL API SHELL` label with `GOVERNED API DISPATCHER (RESTRICTED)` and disclose default-deny OS shell (`bash`/`sh`/`exec`) policy | `src/components/console/SovereignCliTerminalView.tsx` | **Remediated** |
| `UI-UX-01` | P2 (Medium) | Bilingual Typography (Bengali) | Extend `html[lang="bn"]` optical line-height (`1.65`) and minimum legible size (`0.75rem`) across table headers, buttons, and dense badges to prevent stacked diacritic clipping | `src/index.css` | **Remediated** |
| `UI-UX-02` | P2 (Medium) | WCAG 2.2 AA Focus & ARIA Semantics | Add full ARIA combobox/listbox/option linkage to Command Palette and touch-compatible `pointerdown` outside-dismiss + autofocus target to Notification Center | `src/components/console/UnifiedCommandPalette.tsx`, `src/components/console/NotificationCenterPopover.tsx` | **Remediated** |

---

## 2. Phase-by-Phase Execution Architecture

### Phase 1 — Patch Verification Evidence Enforcement (`UI-SEC-01`)
- Introduced shared pure policy module `src/shared/patchVerificationPolicy.ts` defining `PatchVerificationMethod`, `PatchVerificationEvidence`, `validatePatchVerificationEvidence()`, `hasAuthoritativePatchEvidence()`, and WebCrypto `sha256HexBrowser()`.
- Enforced server-aligned proof serialization in `src/lib/threatVulnStore.ts` (`[PATCH_VERIFIED_EVIDENCE method=... ref=... sha256=... at=...]`) inside `remediationNotes` (<= 500 chars), preserving 100% compatibility with live `firestore.rules` allowed update keys (`['status', 'remediationNotes', 'updatedAt']`) and emitting WORM audit action `vuln.patch_verified`.
- Replaced instant remediation buttons in `AttackSurfaceView.tsx` and `ThreatIntelVulnPanel.tsx` with `IN_REMEDIATION` workflow transitions and an authoritative `Verify Patch (Evidence)` `ModalDialog` supporting live re-scan SHA-256 binding or manual SHA-256 attestation.
- Legacy `PATCH_VERIFIED` records lacking cryptographic proof render `VERIFICATION PENDING (UNATTESTED)` instead of falsely asserting verified closure.

### Phase 2 — SOAR Simulation vs. Live Execution Separation (`UI-SEC-02`)
- Eliminated the combined dry-run-and-execute handler in `SoarPlaybooksView.tsx`.
- Implemented a two-stage operational sequence:
  1. **Step 1 — Dry-Run Simulation (`handleRunDryRunOnly`):** Executes sandboxed blast-radius calculation and renders a distinct `[SIMULATION ONLY — NO LIVE STATE CHANGED]` evidence card with SHA-256 digest.
  2. **Step 2 — Live Execution Request (`handleRequestLiveExecution` -> `ConfirmationDialog` -> `handleConfirmLiveExecution`):** Requires `pb.status === 'ACTIVE'`, a matching target-bound passing dry-run, and explicit operator confirmation disclosing environment, target asset, criticality, blast radius, dry-run SHA-256, and 4-eyes policy state.
- Ledger badges strictly differentiate `SIMULATION (DRY_RUN)`, `LIVE EXECUTION`, and `BLOCKED_POLICY`.

### Phase 3 — AI Provenance & 4-Eyes Analyst Sign-Off (`UI-SEC-03`, `UI-SEC-05`)
- `LiveAlertsWorkbench.tsx` captures the persisted `invocationId` from `recordAiInvocation()`, renders explicit `AI GENERATED — UNVERIFIED` vs `ANALYST REVIEWED — APPROVED` / `REJECTED` badges, separates telemetry facts from advisory recommendations, and wires inline analyst sign-off via `reviewAiInvocation()` with a 4-eyes self-review guard (`brief.actorUid === currentUid && !isPlatformAdmin`, matching `firestore.rules` line 2601).
- `AiRuleBuilderView.tsx` labels AI-synthesized Sigma/YARA/KQL drafts as `AI GENERATED — EXPERIMENTAL DRAFT` and blocks self-approval of `PENDING_APPROVAL` rules when `createdBy === currentUid && !isPlatformAdmin`.

### Phase 4 — Authorized Target Scoping & Restricted CLI Honesty (`UI-SEC-04`, `UI-ARCH-01`)
- Removed hardcoded third-party `google.com` defaults in `AttackSurfaceView.tsx` and `DefacementSimulatorView.tsx`.
- Scoped inspection targets to registered tenant digital assets by default; unregistered external domains require an explicit `externalTargetAuthorized` attestation checkbox and suppress automated SIEM connector provisioning, `CRITICAL` alert creation, and baseline pinning.
- Renamed `DefacementSimulatorView` header to `Web Integrity & Defacement Sentinel (FIM · SHA-256)`.
- Relabeled `SovereignCliTerminalView` badge to `GOVERNED API DISPATCHER (RESTRICTED)` with a visible default-deny OS shell notice.

### Phase 5 — Bilingual Optical Typography & WCAG 2.2 AA Remediation (`UI-UX-01`, `UI-UX-02`)
- Extended `html[lang="bn"]` optical line-height (`1.65`) and minimum font sizing (`0.75rem`, `line-height: 1.55`) in `src/index.css`.
- Added ARIA `combobox`, `listbox`, `option`, `aria-controls`, `aria-expanded`, `aria-activedescendant`, and `aria-selected` semantics to `UnifiedCommandPalette.tsx`.
- Upgraded `NotificationCenterPopover.tsx` outside-dismiss listener to `pointerdown` for unified pointer/touch handling and set `data-autofocus="true"` on the close button.

### Phase 6 — Automated Regression & Security Verification
- Added `src/server/__tests__/uiSecurityCompliance.test.ts` (8 automated checks covering all 8 findings plus XSS/secret hygiene).
- Registered the suite in `package.json` `"test"` script and verified via `npm run verify:all`.

---

## 3. Rollback Strategy

All UI remediations are additive or client-workflow-hardening changes with zero destructive database or `firestore.rules` mutations:
1. Revert the modified files listed in `docs/audit/UI_CHANGELOG.md` and remove `src/shared/patchVerificationPolicy.ts` and `src/server/__tests__/uiSecurityCompliance.test.ts` (and its entry in `package.json`).
2. Existing Firestore vulnerability documents remain fully readable under both versions because proof annotations are stored inside the existing `remediationNotes` string field.
3. No PostgreSQL migrations (`001`–`017`) or Firestore rules were modified, so zero database rollback is required.
