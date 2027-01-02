# GovShield AI — Phase 0 Read-Only UI/UX Audit (D001–D275 Spec v1.1)

**Status:** `PARTIALLY VERIFIED` — Read-Only Discovery Complete; Zero Application Code Modified  
**Source Specification:** `GovShield_AI_Complete_UI_UX_Master_Specification_D001-D275_c4c9f743.md` (v1.1, dated 2 January 2027)  
**Audit Date:** 1 January 2027  
**Approval Gate:** Explicit written approval is required before executing any change request in `03_D001_D275_SCREEN_TRACEABILITY_AND_GAP_REGISTER.md`.

---

## 1. Non-Negotiable Preservation Confirmation

In strict compliance with Section 1.1, Section 12, Section 18, and Appendix A.6 of the UI/UX Master Specification:

- **Application source code modified:** `0` files
- **Routes or API contracts modified:** `0` files
- **Database schemas or historical migrations (`001`–`031`) modified:** `0` files
- **Dependencies (`package.json`, lockfiles) modified:** `0` files
- **Deployment / infrastructure config modified:** `0` files
- **Existing tests or security controls modified:** `0` files

All outputs in this folder are **read-only documentation artefacts** grounded directly in live repository inspection.

---

## 2. Verified Repository Snapshot (Measured Counts)

| Dimension | Track B (Root Preview: Express + React/Vite) | Track A (Production: FastAPI + Next.js) | Evidence Label |
| :--- | :--- | :--- | :--- |
| Public experiences | Corporate Website (`/en`, `/bn`, 15 subpages + product slug routes), Help/Docs Portal (`/docs`, `/manual`, `/help`) | `apps/corporate-web/` (`19` localized page routes, `32` public Zone Z1 docs) | `VERIFIED` |
| Secure operational portals | `5` portals (`command`, `soc`, `forensics`, `rules`, `executive`) | `apps/console/` (`10+` sections via `/[section]`) | `VERIFIED` |
| Console modules registered | `36` `ConsoleSection` modules in `src/localization/platformCatalog.ts` + `20` Command tabs (`10` canonical domains + `10` non-duplicate legacy views) | `apps/console/src/components/` (`12` primary views + `EnterpriseGovernancePanel`) | `VERIFIED` |
| Backend route declarations | `176` route declarations across `20` router files in `src/server/routers/` (`159` entries in `V1_OPENAPI_SPEC`) | `98` FastAPI routes / `80` unique paths in `packages/contracts/schemas/govshield-api-routes.contract.json` | `VERIFIED` |
| RBAC / Governance taxonomy | `TrackBRole` (`11` roles) ↔ `TrackARole` (`6` roles) ↔ `41` National Governance roles (`RL-N01..I03`) | PostgreSQL `025`–`031` `FORCE RLS` + WORM audit chains + Keycloak OIDC | `VERIFIED` (code) / `UNVERIFIED` (live Postgres absent in sandbox) |
| Test files | `48` files (`241` `test(` declarations in `src/server/__tests__/`) | `5` files (`33` `test(` declarations in `apps/console/tests/`) | `VERIFIED` |
| Table `<th>` `scope="col"` parity | `89 / 89` (`100%`) across `src/components/console/` & `apps/console/src/components/` | Included in `89 / 89` count | `VERIFIED` |
| Native `window.alert/confirm/prompt` | `0` occurrences | `0` occurrences | `VERIFIED` |
| Self-hosted font files (`.woff`/`.woff2`/`.ttf`) | `0` files, `0` `@font-face` rules | `0` files, `0` `next/font` imports | `NOT IMPLEMENTED` (**Gap F-02**) |

---

## 3. Specification Counts Audited

From `GovShield_AI_Complete_UI_UX_Master_Specification_D001-D275_c4c9f743.md`:

- **Section 14 (`D001–D275` table):** `275` rows = `56` `UI REQUIRED` + `86` `UI PARTIAL` + `47` `BACKEND / GOVERNANCE ONLY` + `86` `TITLE VALIDATION REQUIRED` (`D003–D088`).
- **Appendix A.2 (`D001–D088` re-review):** `88` rows superseding the placeholder titles in Section 14 (with `D081–D084` still flagged for PDF boundary verification against `Stranex Core.pdf`).
- **Section 15 (lettered subdocuments `26A–29L`):** `28` rows = `17` `UI REQUIRED` + `4` `UI PARTIAL` + `7` `BACKEND / GOVERNANCE ONLY`.
- **Appendix A.4 (proposed screens):** `20` screens (`GOV-001..005`, `SOC-001..005`, `ENG-001..002`, `FORENSIC-001..002`, `CORP-001..006`).

---

## 4. Top 5 High-Priority Audit Findings

1. **Gap F-01 — 3-Way Design Token Drift (`PARTIALLY VERIFIED`):** Live CSS in `src/index.css`, `apps/console/src/app/globals.css`, and `apps/corporate-web/src/app/globals.css` is synchronized with each other (`#0a0b0d` / `#111316` / `#2eb88a` dark; `#f6f5f1` / `#ffffff` / `#0f4c3a` light), matching `index.html` `<meta name="theme-color">`, **but contradicts both** `docs/design/DESIGN_SYSTEM.md` (`#080c14` / `#0d131f` / `#10b981` / `#f6f8fb`) **and** the attached UI/UX Spec (`#080C14` / `#0D131F` / `#10B981` / `#F5F7FA`).
2. **Gap F-02 — Missing Self-Hosted Font Binaries (`NOT IMPLEMENTED`):** CSS stacks declare `"Plus Jakarta Sans"`, `"Hind Siliguri"`, and `"JetBrains Mono"`, and `src/data/masterPlanData.ts` claims self-hosted zero-CDN fonts, yet **zero font files and zero `@font-face` rules exist** anywhere in `src/`, `apps/`, or `public/`. In air-gapped deployments, Bengali and monospace typography silently fall back to OS defaults.
3. **Gap F-03 — Corporate vs. Government Portal Boundary (`PARTIALLY VERIFIED`):** Corporate-only governance workflows (`M1` Board/DoA `DOC-089`–`092`, `M7` ERP/HR/Insurance `DOC-111`–`133`, `187`–`195`) are currently mounted inside the `executive` portal (`EnterpriseGovernanceSuitePanel.tsx` / `EnterpriseGovernancePanel.tsx`). There is **no dedicated separate Corporate Workspace (`CORP-001`–`CORP-006`)** isolated from Government/agency compliance navigation.
4. **Gap F-04 — Legacy Hardcoded Dark Surfaces (`PARTIALLY VERIFIED`):** `4` console files still contain raw `bg-slate-900`/`bg-slate-950` classes (`AuditChainVerifier.tsx`, `PilotReportView.tsx`, `NotificationCenterPopover.tsx`, `UnifiedCommandPalette.tsx`).
5. **Gap F-05 — Track A / Track B Runtime Evidence & Unverified External Controls (`BLOCKED` / `UNVERIFIED`):** Track B preview uses an in-memory store for `M1`–`M7`; live PostgreSQL execution of `025`–`031` and standalone `apps/console` Next.js build cannot execute in this sandbox (`node_modules` / PostgreSQL absent). Non-code items (`GATE-01`–`10`, `LEG-01`–`08`, `TBC-GOV-01`–`32`) remain honestly `PENDING` / `TBC`.
6. **Gap F-06 — Sub-12px Typography Floor Regression (`NOT IMPLEMENTED` fix pending):** Running `designSystemParity.test.ts` passed `16/17` tests and caught `9` `text-[11px]` classes in `src/components/console/EnterpriseGovernanceSuitePanel.tsx` (lines `333`, `408`, `463`, `469`, `549`, `632`, `638`, `716`, `722`). Left unmodified under Phase 0 read-only rules; queued as **`CR-UIUX-08`**.

---

## 5. Artefact Index (Maps to Spec Section 13 Outputs 1–10)

| File | Covers Section 13 Outputs |
| :--- | :--- |
| `01_PORTAL_SCREEN_ROUTE_API_PERMISSION_INVENTORY.md` | Output 1 (Portal/module/route inventory), Output 3 (User journeys), Output 4 (Screen/API/permission matrix), Output 5 (Role-to-nav & denial tests), Output 7 (Duplicate/overlap register) |
| `02_DESIGN_SYSTEM_A11Y_RESPONSIVE_AUDIT.md` | Output 2 (Design token & light/dark parity report), Output 6 (Accessibility & responsive defect register) |
| `03_D001_D275_SCREEN_TRACEABILITY_AND_GAP_REGISTER.md` | Output 8 (D001–D275 UI/UX gap register), Output 9 (`PROPOSED` wireframe/screen scope notes), Output 10 (Numbered Change Requests awaiting written approval) |
