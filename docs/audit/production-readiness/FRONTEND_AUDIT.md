# GovShield AI — Frontend Applications Audit

- **Audit Date:** 2026-12-15
- **Applications Audited:**
  1. **Root Sovereign Portal SPA** (`/src/`, React 19 + Vite 6 + Tailwind CSS)
  2. **Enterprise Security Console** (`apps/console/`, Next.js 15 standalone + React 19 + Tailwind)
  3. **Corporate Website** (`apps/corporate-web/`, Next.js 15 standalone + React 19 + Tailwind)

---

## 1. Frontend Engineering & Security Posture Summary

| Dimension | Root SPA (`src/`) | Enterprise Console (`apps/console/`) | Corporate Web (`apps/corporate-web/`) |
|---|---|---|---|
| **Build Verification (Live)** | `vite build` **PASSED** (2.71s); 4 chunks >500 kB | `NOT VERIFIED` (`node_modules` absent in container) | `NOT VERIFIED` (`node_modules` absent in container) |
| **Type Safety** | `tsc --noEmit` **PASSED** (`EXIT 0`) | `NOT VERIFIED` live | `NOT VERIFIED` live |
| **XSS / DOM Injection** | Clean (safe React rendering, zero `innerHTML`) | Clean | Clean (static JSON-LD only in `layout.tsx:54`) |
| **Token Storage** | Firebase SDK managed auth (zero `localStorage` secrets) | Encrypted `HttpOnly` BFF cookie (`sso_cookie`) + optional RAM Bearer | Public (no auth tokens) |
| **Mock / Simulated UI Data** | Clean (`LiveTenantEmptyState.tsx` explicitly enforces zero mock data) | Clean (queries live BFF `/api/console/*`) | Clean (static corporate marketing copy) |
| **Bilingual EN / BN Support** | Verified across views | Verified (`i18n.ts`), with copy drift (`MED-08`) | Verified EN/BN routes |
| **Security Headers / CSP** | Express Helmet headers | Missing HSTS & `object-src 'none'`; `unsafe-inline` CSP (`MED-06`) | Has HSTS & `object-src 'none'`; `unsafe-inline` CSP (`MED-06`) |

---

## 2. Detailed Frontend Findings

### Finding `MED-06` — CSP Permits `script-src 'unsafe-inline'`, Missing Console HSTS & Large Unsplit Vite Client Bundles (>500 kB)
- **Unique ID:** `MED-06`
- **Title:** Relaxed CSP (`unsafe-inline`), Missing Console HSTS Header, and 4 Oversized Vite Client Chunks (>500 kB)
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/apps/console/next.config.ts`, `/apps/corporate-web/next.config.ts`, `/vite.config.ts`
- **Exact code references:**
  - `apps/console/next.config.ts:4-23`: sets `script-src 'self' 'unsafe-inline'` and omits `Strict-Transport-Security` and `object-src 'none'`.
  - `apps/corporate-web/next.config.ts:12-23`: sets `script-src 'self' 'unsafe-inline'`.
  - Live `npm run build` (`vite build`) output: `index` = **777 kB**, `SectorModulesPanel` = **761 kB**, `CommandPortal` = **678 kB**, `firebase` = **582 kB** (all exceeding Vite's 500 kB chunk warning threshold).
- **Technical evidence:** Direct inspection of both `next.config.ts` files and live execution of `npm run build`.
- **Impact:** `'unsafe-inline'` weakens XSS defense-in-depth; missing HSTS on `apps/console` exposes analyst sessions to protocol downgrade if Ingress HSTS is misconfigured; 580–777 kB JS bundles degrade First Load / TTI across bandwidth-constrained Bangladesh government/district WAN connections.
- **Exploitability or failure scenario:** An analyst connecting to the Console over a compromised transit link or misconfigured reverse proxy encounters an HTTP downgrade without HSTS, or experiences slow (>8s) dashboard hydration over low-bandwidth regional links.
- **Recommended remediation:**
  1. Add `Strict-Transport-Security` and `object-src 'none'` to `apps/console/next.config.ts` and transition both Next.js apps to nonce-based CSP in `middleware.ts`.
  2. Configure `build.rollupOptions.output.manualChunks` and `React.lazy()` route/tab code-splitting for `CommandPortal`, `SectorModulesPanel`, and Firebase modules in Vite to keep initial chunks under 250 kB gzipped.
- **Required regression tests:** Automated HTTP security header tests for `apps/console` and `apps/corporate-web`; Vite bundle size budget assertion in CI.
- **Verification criteria:** Zero Vite chunks >500 kB; Console emits `Strict-Transport-Security` and `object-src 'none'`; nonce CSP verified in browser tests.

### Finding `MED-07` (Frontend/Web Component) — Non-Persistent Contact Intake Fallback on Corporate Website
- **Unique ID:** `MED-07` (see also Infrastructure Supply-Chain portion in `INFRASTRUCTURE_AUDIT.md`)
- **Title:** Corporate Website `POST /api/contact` Returns HTTP `200 OK` Without Durable Lead Persistence When SMTP Is Unconfigured
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/apps/corporate-web/src/app/api/contact/route.ts`
- **Exact code references:** `apps/corporate-web/src/app/api/contact/route.ts:113-206`
- **Technical evidence:** When `SMTP_HOST`, `SMTP_USER`, or `SMTP_PASS` is absent, lines 191–206 emit a non-PII JSON line (`event: 'contact_inquiry_validated'`) to container stdout and return `200 OK` (`deliveryMode: 'validated_queue'`) while silently discarding the user's name, email, organization, and message. Furthermore, `contactRateLimiter` is process-local in-memory (`apps/corporate-web/src/lib/rateLimit.ts`) and resets on pod restart or across replicas.
- **Impact:** Government/bank procurement inquiries submitted to `govshield.ai` are silently lost while the user receives a confirmation reference ID (`GS-...`).
- **Exploitability or failure scenario:** Production `corporate-web` deploys with a missing `SMTP_PASS` secret; dozens of enterprise pilot requests receive `GS-XXXXXXXX` confirmation tickets that never reach the GovShield team.
- **Recommended remediation:** In `NODE_ENV=production`, fail closed (`503 Service Unavailable`) if neither SMTP nor a durable webhook/database intake sink is configured, and surface a `/api/health` readiness warning when lead delivery is unconfigured.
- **Required regression tests:** Unit test in `apps/corporate-web` verifying `POST /api/contact` in `NODE_ENV=production` returns `503` (not `200`) when SMTP and durable sink are absent.
- **Verification criteria:** Zero silent lead drops possible in production mode.

### Finding `MED-08` — Console UI Copy & README Contradict BFF `HttpOnly` Cookie Session Architecture
- **Unique ID:** `MED-08`
- **Title:** Bilingual Console Security Notices (`i18n.ts`) and `apps/console/README.md` Contradict Live `HttpOnly` Cookie Session Persistence
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/apps/console/src/lib/i18n.ts`, `/apps/console/README.md`, `/apps/console/src/context/ConsoleSessionContext.tsx`, `/apps/console/src/lib/oidcSession.ts`
- **Exact code references:**
  - `apps/console/src/lib/i18n.ts:234, 362, 465, 593`: Claims tokens are held strictly in React RAM and cleared immediately on tab refresh.
  - `apps/console/README.md:8`: Repeats the obsolete "Zero-Persistence Token Policy ... strictly in React JavaScript memory" claim.
  - `apps/console/src/context/ConsoleSessionContext.tsx:47, 87` & `apps/console/src/lib/oidcSession.ts:192`: Primary auth mode (`sso_cookie`) persists AES-256-GCM encrypted OIDC tokens in an `HttpOnly` cookie across page refreshes.
- **Technical evidence:** Direct text comparison between `i18n.ts`/`README.md` and `oidcSession.ts`.
- **Impact:** Misleads SOC analysts and security auditors during ISO 27001 / VAPT reviews about session lifetime and browser logout hygiene (analysts may close a tab assuming the session is wiped when the `HttpOnly` cookie remains valid until expiry or explicit logout).
- **Exploitability or failure scenario:** An analyst on a shared SOC workstation closes the browser tab without clicking Logout, relying on the UI notice stating "closing the tab clears session state immediately", leaving an active `HttpOnly` session cookie in the browser profile.
- **Recommended remediation:** Update English and Bangla copy in `apps/console/src/lib/i18n.ts` and `apps/console/README.md` to accurately document the BFF AES-256-GCM `HttpOnly` cookie architecture, instruct analysts to click explicit **Sign Out**, and consider session-scoped (non-persistent `Max-Age` omitted) cookies for high-security shared SOC terminals.
- **Required regression tests:** Copy/documentation consistency review check in PR checklist and Console session expiry test.
- **Verification criteria:** UI notices, README, and `oidcSession.ts` implementation match 100%.
