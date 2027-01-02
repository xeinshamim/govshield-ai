# 02 — Design System, Theme Parity, Accessibility & Responsive Audit (Read-Only)

**Evidence Basis:** Direct inspection of `src/index.css`, `apps/console/src/app/globals.css`, `apps/corporate-web/src/app/globals.css`, `docs/design/DESIGN_SYSTEM.md`, `index.html`, `src/components/console/`, `apps/console/src/components/`, and automated test files.

---

## 1. Design Token Comparison (3-Way Drift Detected — Gap F-01)

All three live CSS files are **mutually synchronized**, matching `index.html` `<meta name="theme-color" content="#0a0b0d" />`. However, **both** `docs/design/DESIGN_SYSTEM.md` and the attached UI/UX Master Specification v1.1 list different hex values.

| Semantic Token | Live CSS (`src/index.css`, `apps/console`, `apps/corporate-web`) | `docs/design/DESIGN_SYSTEM.md` | UI/UX Master Spec v1.1 (Proposed) | Status |
| :--- | :--- | :--- | :--- | :--- |
| Dark `--background` | `#0a0b0d` | `#080c14` | `#080C14` | `DRIFT` |
| Dark `--surface` | `#111316` | `#0d131f` | `#0D131F` | `DRIFT` |
| Dark `--surface-elevated` | `#1d2127` | `#162033` | N/A | `DRIFT` |
| Dark `--accent-primary` | `#2eb88a` | `#10b981` | `#10B981` | `DRIFT` |
| Dark `--text-primary` | `#f3f2ee` | `#f1f5f9` | `#E5E7EB` | `DRIFT` |
| Dark `--text-secondary` | `#b6b5ae` | `#b6c3d5` | `#9CA3AF` | `DRIFT` |
| Dark `--border-subtle` | `#23272e` | `#1e293b` | `#263244` | `DRIFT` |
| Light `--background` | `#f6f5f1` | `#f6f8fb` | `#F5F7FA` | `DRIFT` |
| Light `--surface` | `#ffffff` | `#ffffff` | `#FFFFFF` | `MATCH` |
| Light `--text-primary` | `#121312` | `#0f172a` | `#111827` | `DRIFT` |
| Light `--accent-primary` | `#0f4c3a` | `#047857` | N/A | `DRIFT` |
| Danger (Light) | `#b31b25` | `#b91c1c` | `#DC2626` | `DRIFT` |

**Audit Conclusion:** Do **not** overwrite live CSS tokens unilaterally. Present `CR-UIUX-01` for stakeholder decision: either update `DESIGN_SYSTEM.md` to reflect the live warm-obsidian/institutional-daylight v2.0 tokens (`#0a0b0d` / `#f6f5f1`), **or** formally approve migrating the 3 stylesheets to `#080c14` / `#f5f7fa`.

---

## 2. Typography & Air-Gapped Font Self-Hosting Audit (Gap F-02)

| Check | Result | Evidence |
| :--- | :--- | :--- |
| CSS font-family declarations | `"Plus Jakarta Sans"`, `"Hind Siliguri"`, `"JetBrains Mono"` across all 3 stylesheets | `VERIFIED` |
| Bengali optical typography rules (`html[lang="bn"]`) | `line-height: 1.65`, `letter-spacing: 0`, `font-size: 0.75rem` floor on micro-labels | `VERIFIED` |
| Self-hosted `.woff` / `.woff2` / `.ttf` binaries in `public/`, `src/`, or `apps/` | **`0` files found** | `NOT IMPLEMENTED` |
| `@font-face` declarations | **`0` rules found** | `NOT IMPLEMENTED` |
| `next/font` or external CDN `<link>` imports | **`0` imports found** | `VERIFIED` (zero CDN leakage) |

**Risk:** Although zero external CDN calls are made (good for air-gapped security), `src/data/masterPlanData.ts` lines 415–416 describe fonts as *"Self-hosted fonts (Hind Siliguri / JetBrains Mono)"* when the binaries are not yet bundled. On locked-down Linux/air-gapped workstations, Bengali rendering may fall back to inconsistent OS fonts. Addressed by **`CR-UIUX-02`**.

---

## 3. Accessibility & UI Hygiene Defect Register (Output 6)

| Check | Measured Result | Evidence / Test Coverage | Label |
| :--- | :--- | :--- | :--- |
| Table header `scope="col"` (`src/components/console/` + `apps/console/src/components/`) | `89 / 89` (`100%`) | Verified via `grep` + `apps/console/tests/console-contracts.test.ts` | `VERIFIED` |
| Native `window.alert` / `window.confirm` / `window.prompt` | `0` occurrences across `src/` & `apps/` | Verified via `grep` | `VERIFIED` |
| Raw HTML injection (`dangerouslySetInnerHTML`) | `1` controlled JSON-LD script in `apps/corporate-web/src/app/layout.tsx:89`; `0` in operational consoles; `MasterDocsReader.tsx` uses safe line-oriented renderer | Verified via `grep` + `uiSecurityCompliance.test.ts` | `VERIFIED` |
| Modal focus trap (`useFocusTrap`) & `role="dialog"` | `11` `role="dialog"` occurrences; `27` `useFocusTrap` references across `src/` & `apps/` | Verified via `grep` + `uiSecurityCompliance.test.ts` | `VERIFIED` |
| Skip-to-content link (`.gs-skip-link`) | Present in all 3 stylesheets | `src/index.css`, `apps/console/globals.css`, `apps/corporate-web/globals.css` | `VERIFIED` |
| Reduced motion (`prefers-reduced-motion: reduce`) & Forced Colors (`forced-colors: active`) | Present in all 3 stylesheets | Verified across all 3 stylesheets | `VERIFIED` |
| Mobile input `16px` auto-zoom guard (`@media (max-width: 767px)`) | Present in all 3 stylesheets | Verified across all 3 stylesheets | `VERIFIED` |
| Print layout (`@media print`) | Present in all 3 stylesheets | Verified across all 3 stylesheets | `VERIFIED` |
| **Sub-12px micro-text (`designSystemParity.test.ts`)** | **1 failing file (`16/17` tests pass):** `src/components/console/EnterpriseGovernanceSuitePanel.tsx` has `9` `text-[11px]` occurrences (lines `333`, `408`, `463`, `469`, `549`, `632`, `638`, `716`, `722`) | Recorded without silent edit per Phase 0 read-only rule; queued as **`CR-UIUX-08`** | `NOT IMPLEMENTED` (fix pending) |
| **Legacy hardcoded dark surface classes** | **`4` console files** contain `bg-slate-900` / `bg-slate-950` (`AuditChainVerifier.tsx:283`, `PilotReportView.tsx:251`, `NotificationCenterPopover.tsx:174`, `UnifiedCommandPalette.tsx:330`) | Note: modal/drawer backdrop overlays (`bg-slate-950/50`, `bg-slate-950/70`) are acceptable scrims; the 2 `apps/console` cards (`AuditChainVerifier.tsx`, `PilotReportView.tsx`) should migrate to semantic tokens (`CR-UIUX-04`) | `PARTIALLY VERIFIED` |
| Live manual NVDA/JAWS screen-reader & physical mobile touch-target audit | Not executable in headless sandbox | Requires QA pass on real devices before Government UAT | `UNVERIFIED` |
| `apps/console` standalone Next.js build | `apps/console/node_modules` absent in sandbox | Cannot execute Next.js production build here | `BLOCKED` |

---

## 4. Light/Dark Theme Parity & Bilingual EN/BN Notes

- Transitional CSS harmonization rules exist in `src/index.css` (lines 393–500) and `apps/console/src/app/globals.css` (lines 359–409) to protect legacy dark-hex sub-views in Light mode, while `.gs-dark-terminal` keeps CLI/Sigma code panels dark in both themes and converts them to high-contrast ink in `@media print`.
- `designSystemParity.test.ts` guards cross-app CSS token synchronization.
- All `CommandPortal`, `EnterpriseConsolePortal`, and `EnterpriseGovernanceSuitePanel` strings support EN/BN toggles with `tabular-nums` on identifiers/hashes/metrics. Full externalized translation key coverage across all `36` legacy sub-views remains a candidate Phase 2 audit item (`UNVERIFIED` at 100% string-key level).
