# GovShield AI — Enterprise UI Security & UX Remediation Plan

- **Audit Date:** 2026-12-24 (Cycle 2 Full Cross-App Audit & Remediation; preserves Cycle 1 2026-12-22 baseline)
- **Workspace Snapshot:** Local sandbox snapshot (`/app/applet`; no `.git` metadata present in workspace)
- **Status:** Implemented & Verified (Cycle 1 Phases 1–6 + Cycle 2 Stages 1–6)
- **Preservation Policy:** All 5 portals (`soc`, `forensics`, `rules`, `executive`, `command`), all routes, all API contracts, `firestore.rules`, and all 21 PostgreSQL migrations (`001`–`021`) preserved intact without destructive changes.

---

## 1. Cycle 2 Prioritized Finding Backlog & Closure Status (2026-12-24)

| ID | Severity | Category | Summary | Affected Modules | Status |
|---|---|---|---|---|---|
| `UI-SEC-06` | P0 (Critical) | CSP Nonce SSR Safety | Enforce `dynamic = "force-dynamic"` and bind `x-nonce` onto `/theme-init.js` in Next.js Console root layout | `apps/console/src/app/layout.tsx`, `apps/console/tests/console-contracts.test.ts` | **Remediated** |
| `UI-SEC-07` | P0 (Critical) | Step-Up MFA & Destructive Confirmation | Gate Multi-SIEM rule production deploy behind `ConfirmationDialog` + `ReauthenticationDialog` (`TRANSPILER_DEPLOY`) and send `X-GovShield-MFA-Assertion` | `src/components/detections/MultiSiemTranspilerPanel.tsx`, `src/lib/transpilationClient.ts` | **Remediated** |
| `UI-SEC-08` | P1 (High) | PII Redaction & Error Sanitization | Redact `email` and `providerInfo` from `handleFirestoreError()`; sanitize runtime error boundaries and bilingual auth errors | `src/lib/firebase.ts`, `src/components/ErrorBoundary.tsx`, `src/components/foundation/SovereignAuthGate.tsx` | **Remediated** |
| `UI-SEC-09` | P1 (High) | Session Lifecycle & Multi-Tab Sync | Implement 25m warning / 30m idle timeout hook (`useIdleSessionMonitor`), cross-tab `BroadcastChannel('govshield:session-sync')` including `'revoked'` events, and `SessionExpiryDialog` in SPA portals | `src/hooks/useIdleSessionMonitor.ts`, `src/lib/firebase.ts`, `src/components/console/EnterpriseConsolePortal.tsx`, `src/components/CommandPortal.tsx` | **Remediated** |
| `UI-SEC-10` | P1 (High) | Dangerous Action Confirmation | Gate `Logout All Devices` behind destructive `ConfirmationDialog` (`confirmLogoutAllOpen`) | `src/components/console/PlatformAdminWorkspace.tsx` | **Remediated** |
| `UI-DS-01` | P1 (High) | WCAG 2.2 AA Contrast Tokens | Define `--status-{success,warning,danger}-fg` in `src/index.css` (dark & light) and eliminate all low-contrast `text-white` on bright semantic/600 button fills across SPA & Console | `src/index.css` + 55 SPA & Next.js Console views | **Remediated** |
| `UI-DS-02` | P1 (High) | Undefined CSS Token Removal | Replace all 14 undefined `var(--accent-secondary)` references with defined semantic tokens | `ServerRbacGovernanceTab.tsx`, `PlatformFoundationPanel.tsx`, `SocCoreSiemPanel.tsx`, `NationalAssetRegistryPanel.tsx` | **Remediated** |
| `UI-DS-03` | P1 (High) | Canonical Accessible Dialogs | Replace un-trapped raw `z-50 bg-black/60` overlays in `AssuranceEvidencePanel.tsx` with `<ModalDialog>` | `src/components/console/AssuranceEvidencePanel.tsx` | **Remediated** |
| `UI-A11Y-01` | P1 (High) | Table Header Semantics (WCAG 1.3.1) | Add explicit `scope="col"` to every `<th>` across `src/` and `apps/console/src/` (0 remaining violations) | 14 SPA & Next.js Console table views | **Remediated** |
| `UI-A11Y-02` | P1 (High) | ARIA Tablist & Form Labeling | Add `role="tablist"`, `role="tab"`, `aria-selected`, and peer-review `<textarea>` `aria-label` in `AssuranceEvidencePanel.tsx` | `src/components/console/AssuranceEvidencePanel.tsx` | **Remediated** |

---

## 2. Cycle 1 Backlog Preserved & Verified (2026-12-22)

- `UI-SEC-01` (Authoritative `PATCH_VERIFIED` SHA-256 evidence) — **Preserved & PASS**
- `UI-SEC-02` (SOAR dry-run vs live execution separation) — **Preserved & PASS**
- `UI-SEC-03` (AI triage provenance & 4-eyes review) — **Preserved & PASS**
- `UI-SEC-04` (Registered asset scoping & external authorization consent) — **Preserved & PASS**
- `UI-SEC-05` (AI Rule Builder draft provenance & 4-eyes guard) — **Preserved & PASS**
- `UI-ARCH-01` (Restricted CLI dispatcher disclosure) — **Preserved & PASS**
- `UI-UX-01` (Bengali optical typography floor outside `@layer base`) — **Preserved & PASS**
- `UI-UX-02` (Command Palette ARIA combobox & Notification Center pointer/focus parity) — **Preserved & PASS**

---

## 3. Cycle 2 Execution Stages Completed

1. **Stage 1 — Baseline & Repository Inspection:** Inventoried all 3 apps (`src/`, `apps/console/`, `apps/corporate-web/`), design tokens, auth/session flows, migrations `001`–`021`, and `firestore.rules`.
2. **Stage 2 — Auth, Session, CSP Nonce & Step-Up MFA Hardening:** Implemented `UI-SEC-06` through `UI-SEC-10`.
3. **Stage 3 — Accessibility & Semantic Dialog Remediation:** Implemented `UI-A11Y-01`, `UI-A11Y-02`, and `UI-DS-03` across SPA and Next.js Console.
4. **Stage 4 — Cross-App Contrast & Semantic Token Cleanup:** Defined `--status-*-fg` tokens and remediated all low-contrast `text-white` fills and undefined `--accent-secondary` usages across all views (`0` remaining violations).
5. **Stage 5 — Automated Regression Tests & Full Verification:** Authored `src/server/__tests__/uiSecurityComplianceAudit.test.ts` (6 tests), registered it in `package.json`, and verified `tsc --noEmit`, `eslint firestore.rules`, `npm test` (`156/156`), `npm run build`, `apps/console` (`32/32`), `apps/corporate-web` (`9/9`), `npm audit --omit=dev` (`0`), and `verify-production-release.sh` (`39/39`).
6. **Stage 6 — Audit Documentation & Release Acceptance:** Updated all 10 deliverables in `docs/audit/UI_*.md`.

---

## 4. Rollback Strategy

All Cycle 2 remediations are additive UI/client hardening changes with zero destructive database, API contract, or `firestore.rules` mutations:
1. Revert the modified files listed in `docs/audit/UI_CHANGELOG.md` and remove `src/hooks/useIdleSessionMonitor.ts` and `src/server/__tests__/uiSecurityComplianceAudit.test.ts` (plus its entry in `package.json`).
2. Zero database rollback or Firestore rules rollback is required (`database/migrations/001`–`021` and `firestore.rules` were not modified).
