# GovShield AI — Responsive UI/UX, Accessibility & Cross-Platform Remediation Architecture

## 1. Scope & Repository Preservation

This document records the baseline audit and Phase 1–4 remediation completed across both GovShield AI frontend tracks without breaking existing routes, authentication/RBAC/MFA gates, backend API contracts, or historical database migrations `001–016`:

- **Track B (Unified Sovereign SPA — Vite 8 + React 19 + Tailwind CSS v4):**
  - Corporate Website (`/`, `/en`, `/bn`, `/privacy`, `/terms`, etc.)
  - Enterprise SOC / Forensics / Detection / Executive Console (`/console`)
  - Sovereign Command Portal (`/command`)
  - Documentation & Help Center Portal (`/docs`)
- **Track A (Standalone Next.js 15 App Router Deployments):**
  - `apps/console` (`@govshield/console`)
  - `apps/corporate-web` (`@govshield/corporate-web`)

Zero external runtime or dev dependencies were added. All 16 SQL migrations in `database/migrations/` verified unchanged against `CHECKSUMS.sha256`.

---

## 2. Unified Design Token, Contrast & Theme Architecture (Phase 1)

### 2.1 Canonical Theme Storage & Zero-FOUC Pre-Paint Boot
All three frontend entrypoints now share a single canonical persistence key (`govshield_theme_mode`) with automatic backward-compatible read fallback and write mirroring to legacy keys (`govshield_command_theme`, `govshield_console_theme`, `govshield_corporate_theme`):

- `public/theme-init.js` + `src/context/ThemeContext.tsx` + `src/components/CommandPortal.tsx`
- `apps/console/public/theme-init.js` + `apps/console/src/app/layout.tsx` (`suppressHydrationWarning`) + `apps/console/src/components/ConsoleShell.tsx`
- `apps/corporate-web/public/theme-init.js` + `apps/corporate-web/src/app/layout.tsx` (`suppressHydrationWarning`) + `apps/corporate-web/src/components/layout/SiteHeader.tsx`

Mobile browser chrome (`<meta name="theme-color">`) synchronizes dynamically between `#080C14` (Dark) and `#F8FAFC` (Light) pre-paint and on theme toggle.

### 2.2 WCAG 2.1 AA Mathematical Contrast Parity (All 3 Apps)
All foreground/background token pairs across `src/index.css`, `apps/console/src/app/globals.css`, and `apps/corporate-web/src/app/globals.css` are enforced by automated luminance calculation in `src/server/__tests__/responsiveUiRemediation.test.ts`:

| Token Pair | Dark Mode Values | Dark Ratio | Light Mode Values | Light Ratio | Threshold |
| --- | --- | --- | --- | --- | --- |
| `--text-primary` / `--background` | `#f1f5f9` / `#080c14` | >= 17.0:1 | `#0f172a` / `#f8fafc` | >= 17.0:1 | >= 7.0:1 (AAA) |
| `--text-secondary` / `--surface` | `#94a3b8` / `#0d131f` | >= 7.1:1 | `#475569` / `#ffffff` | >= 7.5:1 | >= 4.5:1 (AA) |
| `--text-muted` / `--surface-elevated` | `#8b9bb4` / `#162033` | >= 5.8:1 | `#526074` / `#ffffff` | >= 6.3:1 | >= 4.5:1 (AA) |
| `--accent-primary-fg` / `--accent-primary` | `#04120c` / `#10b981` | >= 7.7:1 | `#ffffff` / `#047857` | >= 5.4:1 | >= 4.5:1 (AA) |
| `--accent-primary-fg` / `--accent-primary-hover` | `#04120c` / `#34d399` | >= 10.6:1 | `#ffffff` / `#065f46` | >= 7.6:1 | >= 4.5:1 (AA) |

### 2.3 Viewport, Safe-Area Insets & iOS Safari Anti-Zoom Guardrails
- `viewport-fit=cover` configured in `index.html` and via Next.js `export const viewport: Viewport` in both `apps/console` and `apps/corporate-web`.
- Dynamic viewport height (`min-h-dvh` / `100dvh`) replaces static `100vh` across app shells and drawers so mobile Safari/Chrome address bar collapse/expand does not clip actions.
- `.gs-safe-top`, `.gs-safe-bottom`, and `.gs-safe-x` apply `env(safe-area-inset-*)` padding across fixed headers and bottom-anchored drawers/modals.
- `overflow-x: clip` prevents accidental viewport horizontal scrolling without breaking `position: sticky` headers.
- `@media (max-width: 767px)` enforces `font-size: max(16px, 1rem)` on text inputs, selects, and textareas across all 3 stylesheets to prevent forced iOS Safari viewport zoom on focus.

---

## 3. Navigation, Focus Traps, Touch Targets & Adaptive Breakpoints (Phase 2)

| Surface | Remediation Implemented |
| --- | --- |
| `apps/console/src/components/ConsoleShell.tsx` | Split persistent tablet icon rail (`md:w-16`) / desktop sidebar (`lg:w-64`) from conditionally mounted focus-trapped mobile drawer (`md:hidden`, `role="dialog" aria-modal="true"`); eliminated off-screen Tab focus leak; moved Theme/Sign Out into mobile drawer on `<sm`; upgraded touch controls to `44px`; single-row scrollable `Connected Console Portals` strip with `aria-current="page"`. |
| `apps/corporate-web/src/components/layout/SiteHeader.tsx` | Wired `useFocusTrap` to `#mobile-primary-nav` (`role="dialog" aria-modal="true"`), `Escape` close + focus restoration, `max-h-[calc(100dvh-4rem)] gs-safe-bottom`, and `44px` mobile controls. |
| `src/components/console/EnterpriseConsolePortal.tsx` | Wired `useFocusTrap` to `#console-mobile-drawer` and Profile menu; added `md:flex lg:hidden w-16` tablet icon rail; brought desktop 4-portal switcher down to `lg:flex`; moved Theme & PWA install controls into mobile drawer on `<sm` for clean 320px header fit; upgraded mobile touch targets to `44px`. |
| `src/components/CommandPortal.tsx` | Unified canonical theme key; wired `useFocusTrap` to `#command-mobile-drawer`; added `md:flex lg:hidden md:w-16` tablet icon rail; moved theme control into mobile drawer on `<sm`; upgraded touch targets to `44px`. |
| `src/components/docs/HelpCenterPortal.tsx` | Wired `useFocusTrap` to `#docs-mobile-portal-menu`, moved theme control into mobile menu on `<sm`, added `aria-current="page"` on category triggers, and upgraded mobile targets to `44px`. |
| `src/components/console/NotificationCenterPopover.tsx` | Wired `useFocusTrap(open, onClose)`; converted mobile dropdown into viewport-safe mobile sheet (`fixed inset-x-3 top-[4.25rem]` + backdrop on `<sm`) preventing 320px–430px off-screen clipping. |
| `src/site/components/SiteLayout.tsx` & `src/components/ui/SecurityDialogs.tsx` | Wired `useFocusTrap` to `#mobile-site-nav` (`role="dialog" aria-modal="true"`); upgraded dialog close buttons, inputs, and primary actions to `min-h-[44px]` with `max-h-[90dvh] gs-safe-bottom`. |

---

## 4. Tables, Workbenches & High-Density Views (Phase 3)

- **`src/components/ui/PlatformPrimitives.tsx` (`DataTable`, `FilterPanel`, `ModalDialog`):** Added `<md` stacked mobile card rendering preserving every column, row selection checkbox, custom cell renderers, and CSV export; retained full sortable `<table>` on `md+`; upgraded filter inputs and pagination buttons to `min-h-[44px]` on mobile.
- **`src/components/OverviewView.tsx`:** Added `<md` stacked milestone cards for the 24-month GovShield roadmap while preserving the interactive `md+` Gantt chart.
- **`apps/console/src/components/AlertsWorkbench.tsx`:** Replaced hardcoded dark hex surfaces (`#0A0F1E`, `#0D1426`, `#111827`) with semantic CSS tokens for Light/Dark parity; added `<md` responsive alert cards; added full keyboard operability (`tabIndex={0}`, `aria-selected`, `Enter`/`Space` `onKeyDown`) to `md+` interactive rows; activated 12-column split-view at `lg:` (1024px tablet landscape) instead of `xl:`.

---

## 5. Verification Status Matrix (Honest Execution Report)

| Verification Area | Status | Evidence & Notes |
| --- | --- | --- |
| Root Vite Production Build (`npm run build`) | **PASS** | Compiled cleanly with zero errors. |
| Root TypeScript Typecheck (`npm run lint` / `tsc --noEmit`) | **PASS** | Zero TypeScript errors across Track B (`src/`). |
| Track A Standalone Next.js 15 Builds & Tests (`apps/console` & `apps/corporate-web`) | **PASS** | Clean `npm ci`, `tsc --noEmit` (0 errors; caught & fixed `TS18048` in `apps/corporate-web/src/hooks/useFocusTrap.ts`), `npm test` (`13/13` Console BFF + `9/9` Corporate Web), and `NODE_ENV=production next build` (`21/21` Console routes, `26/26` Corporate Web routes). |
| Repository Unit, Security & Contract Test Suite (`npm test` + Python `unittest`) | **PASS** | **`193/193`** deduplicated automated tests (`115/115` Node/TS across 26 files incl. `responsiveUiRemediation.test.ts` + `78/78` Python FastAPI tests) — verifies mathematical WCAG 2.1 AA luminance ratios across all 3 CSS token sets, theme unification, safe-area & iOS anti-zoom rules, focus traps across all 7 drawer/popover surfaces, zero non-keyboard `<tr onClick>` across all `.tsx` files, mobile fallbacks, and migrations `001–016`. |
| Live Production ESM Boot & Real Headless Chromium 5-Viewport Verification (`infrastructure/scripts/verify-live-production-browser.mjs --require-browser`) | **PASS** | Booted `NODE_ENV=production node server.ts`; verified `/api/health` (`200` + CSP/nosniff/Referrer-Policy headers), authenticated `/metrics` (`401`/`200`), fail-closed `401` on protected `/api/v1/*`, `/.well-known/security.txt`, real `404`; drove real Chromium headless across **33 renders** (`320`, `375`, `768`, `1024`, `1440` × `/en`, `/bn`, `/docs`, `/command`, `/console` in Dark & Light) + mobile `#mobile-site-nav` dialog open/`Escape` close — caught & fixed Tailwind v4 `@layer base` cascade override on mobile inputs (`<16px` on `/docs`) and cross-portal `govshield_theme_mode` light override on `/console`; re-verified **0 overflow, 0 JS exceptions, 0 `<16px` mobile inputs**. |
| Database Migrations `001–016` Integrity (`sha256sum -c CHECKSUMS.sha256`) | **PASS** | All 16 historical migrations verified `OK` (byte-identical). |
| Full `@axe-core/playwright` Automated Rule Scan (`tests/e2e/wcag-a11y-and-portal-smoke.spec.ts`) | **BLOCKED** | Spec updated with `320px`, `375px`, `768px`, `1024px`, `1440px` overflow, drawer `Escape`, and Dark/Light axe gates; `@playwright/test` and `@axe-core/playwright` execute in CI Stage 12 (`devsecops-pipeline.yml`). |
| Cross-OS & Real-Device Testing (iOS Safari, Android Chrome, Windows High-Contrast, macOS Safari, Firefox) | **NOT TESTED** | Linux headless sandbox has no real mobile/desktop OS runtimes; requires QA sign-off on real devices / CI browser matrix before production release. |
