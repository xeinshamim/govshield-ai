# GovShield AI — Phase 0 Full Source Audit & UI/UX Architecture Preservation Report

- **Audit Date:** 2026-12-16
- **Scope:** Full inspection of frontend (`src/`), backend (`server.ts`, `src/server/`), sub-apps (`apps/console`, `apps/corporate-web`), FastAPI (`services/api`), Go Ingest (`services/ingest`), PostgreSQL/TimescaleDB migrations (`001–013`), and tests prior to UI/UX unification.

---

## 1. Repository Architecture Report (Verified From Source)

| Layer | Technology & Entrypoints | Status | Preservation Policy |
| :--- | :--- | :--- | :--- |
| **Root Web SPA** | React 19 + Vite 8 + Tailwind CSS v4 (`src/main.tsx`, `src/App.tsx`, `src/index.css`) | **Implemented & Verified** | Preserve entrypoint & all routes (`/bn`, `/en`, `/console`, `/command`, `/docs`) |
| **Root Express Gateway** | Node 22 + Express 4 (`server.ts`, `src/server/v1Router.ts`, `authMiddleware.ts`, `identityGovernanceService.ts`) | **Implemented & Verified (`56/56` Node/TS tests)** | Preserve unchanged — zero breaking API/auth changes |
| **Standalone Next.js Sub-Apps** | `apps/corporate-web` (Next.js 16) & `apps/console` (Next.js 16) | **Implemented & Verified (`20` sub-app tests)** | Preserve independently deployed apps unchanged |
| **Sovereign FastAPI + Go Services** | `services/api` (`76/76` Python tests), `services/ingest` (Go), `agents/` | **Implemented (Python verified; Go/eBPF/WiX CI-gated)** | Preserve unchanged |
| **PostgreSQL 16 + TimescaleDB** | `database/migrations/001`–`013` + `database/tests/verify_postgres_rls_isolation.sql` | **Migrations preserved; live PG CI-gated** | Migrations `001–013` strictly untouched |

---

## 2. Existing Route-to-Component Mapping (`src/App.tsx`)

| Route Pattern | Component | Auth Requirement | Status |
| :--- | :--- | :--- | :--- |
| `/`, `/bn`, `/en`, `/{locale}/{platform\|solutions\|technology\|industries\|security\|company\|contact\|privacy\|terms}` | `SiteLayout` + public pages | Public | **Implemented & Verified** |
| `/docs`, `/manual`, `/help`, `/{locale}/docs` | `HelpCenterPortal` (lazy) | Public + role-gated restricted runbooks | **Implemented & Verified** |
| `/console` (and `/console/*`) | `EnterpriseConsolePortal` (lazy) | `SovereignAuthGate` (Firebase verified email + `/api/v1/auth/session`) | **Implemented & Backend-Integrated** |
| `/command` (and `/command/*`) | `CommandPortal` (lazy) | `SovereignAuthGate` + `WorkspaceProvider` | **Implemented & Backend-Integrated** |

---

## 3. Existing Module Inventory (34 Console Sections + 19 Command Tabs)

Every existing `ConsoleSection` in `EnterpriseConsolePortal.tsx` maps to a real component wired to Firestore/Express APIs (`src/lib/*Store.ts`, `src/lib/liveOpsClient.ts`):
- **Core Workbenches (10):** `foundation`, `asset_registry`, `soc_siem`, `detection_workbench`, `forensic_custody`, `intel_vuln`, `soar_approvals`, `sector_modules`, `audit`, `session`
- **Command & Operations (3):** `threat_map`, `alerts`, `ciso_hub`
- **Threat Intel & Detection (7):** `dark_web_intel`, `cirt_feed`, `asm_scanner`, `ai_rule_builder`, `defacement_sim`, `deepfake_radar`, `rules`
- **Critical Infrastructure & PQC (6):** `scada_ics_defense`, `satellite_maritime`, `bgp_dns_sentinel`, `network_topology`, `pqc_inventory`, `supply_chain_sbom`
- **SOAR, CLI & Governance (8):** `soar_playbooks`, `voice_dispatcher`, `terminal`, `approvals`, `forensic_dossier`, `compliance`, `pilots`, `cyber_range`
- **Command Portal SRE Modules (Preserved in `/command`):** `backup`, `logs`, `finops`, `comms`, `roadmap`, `phases`, `risks`, `overview`, `gates`, `finance`, `forensics`

---

## 4. Authentication, Authorization & Agency Context Flow

1. Client authenticates via Firebase Auth (`src/lib/firebase.ts`) with verified email enforcement.
2. `authFetch()` attaches the live Firebase ID token (`Authorization: Bearer <token>`) and auto-refreshes on RFC 6750 `token_expired`.
3. Backend `requireVerifiedAuth` (`src/server/authMiddleware.ts`) validates signature, `iss`, `aud`, `exp`, and distributed session revocation (`RedisSessionRevocationBackend`), returning `401` on invalid/revoked tokens and fail-closed `503` on IAM/revocation-store outage.
4. `fetchVerifiedSession()` returns authoritative server roles (`PLATFORM_SUPER_ADMIN`, `ORG_ADMIN`, `SOC_MANAGER`, `SOC_ANALYST`, `DETECTION_ENGINEER`, `FORENSIC_INVESTIGATOR`, `AUDITOR`, `CISO_VIEWER`, `READ_ONLY`), MFA status (`mfaVerified`, `mfaMethod`), and `tenantRoles`.
5. `listAccessibleTenants(isPlatformAdmin)` loads strictly authorized tenants; every backend store enforces tenant isolation server-side.

---

## 5. Design-System & UX Gap Analysis (Remediated in Phases 1–5)

| Gap ID | Finding | Severity | Remediation Plan |
| :--- | :--- | :--- | :--- |
| **UX-01** | `src/index.css` missing Tailwind v4 `@custom-variant dark`; `EnterpriseConsolePortal` hardcoded dark (`bg-[#0A0F1E]`) with no Light/Dark toggle; `index.html` causes theme flicker on Light preference | **High** | Phase 1: Add `@custom-variant dark`, pre-paint theme init in `index.html`, semantic Dark (`#0B1220`/`#111B2E`/`#172338`) & Light (`#F8FAFC`/`#FFFFFF`) tokens, and shared `ThemeProvider`. |
| **UX-02** | No unified 4-portal switcher (`SOC Analyst Console`, `AI Forensic Studio`, `AI Rule Builder`, `Executive CISO & Governance`), no `Ctrl+K` Command Palette, no live Notification Center, no collapsible desktop sidebar, no live `/api/health` System Health Bar | **High** | Phase 2: Build unified `EnterpriseConsolePortal` shell with 4-portal switcher, 14-group permission-aware collapsible sidebar, `Ctrl+K` Command Palette, live Notification Center (`/api/v1/events/stream` + `/api/health`), User Profile & Session popover, and System Health indicator. |
| **UX-03** | No shared UI primitive library (`SeverityIndicator`, `StatusIndicator`, `DataTable`, `FilterPanel`, `TimelineList`, `EvidenceCard`, `ApprovalPanel`, `AuditTrailPanel`, `ChartPanel`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `PermissionDeniedState`, `ConfirmationDialog`) | **Medium** | Phase 1: Create `src/components/ui/PlatformPrimitives.tsx` following anti-slop, tabular-numeral, WCAG AA contrast principles. |
| **UX-04** | Four primary portals lack unified live context headers, honest telemetry freshness bars, and permission-aware sub-view navigation | **Medium** | Phase 3–5: Integrate `PortalWorkspaceHeader` & real-API overview strips across SOC, Forensic, Rule Builder, and Executive CISO portals without replacing existing backend panels or fabricating metrics. |

---

## 6. Baseline Verification Before UI Edits
- Verified baseline prior to Phase 1 edits: `132 / 132` deduplicated tests PASS (`56` Node/TS + `76` Python), `28 / 28` sovereign pre-flight checks PASS, `compile_applet` & `lint_applet` (`tsc --noEmit`) PASS, `0` High/Critical production npm vulnerabilities.
