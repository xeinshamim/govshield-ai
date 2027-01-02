# GovShield AI Technologies — System Architecture & Trust Zone Demarcation

Version: 2.0 · Date: 14 December 2026 · Scope: Full-Stack Sovereign Platform (Z1–Z4)

---

## 1. System Trust Zoning (Z1–Z4)

GovShield AI isolates public-facing web surfaces from Security Operations, Telemetry Ingestion, and National Command workflows:

| Trust Zone | Surface / Module | Primary Entry Point | Security Boundary & Controls |
| :--- | :--- | :--- | :--- |
| **Z1 — Public Trust** | Bilingual Corporate Web (`/bn`, `/en`), Public Docs, Contact API | `apps/corporate-web/` or `/` (`src/site/`) | Zero privileged credentials or control APIs. Zero CDN fonts (`@fontsource/*`). Strict Zod validation, honeypot, CSRF header (`X-GovShield-Request: 1`), and distributed rate limit on `POST /api/contact`. |
| **Z2 — SOC Operations** | Enterprise Security Console (`/console`), FastAPI Control Plane | `apps/console/` (Port `3001`), `services/api/` (Port `8000`) | Verified Bearer auth (`adminAuth.verifyIdToken` / OIDC JWT), server-resolved RBAC/ABAC (`identityGovernanceService`), mandatory tenant isolation (`authorizeTenantAccess` / PostgreSQL RLS), WORM SHA-256 audit ledger. |
| **Z3 — Internal Ingest Fabric** | Go Ingestion Gateway, Linux eBPF/FIM Agent & Passive Windows Collector | `services/ingest/` (Port `8080`), `agents/linux-endpoint/`, `agents/windows-endpoint/` | mTLS 1.3 transport, OCSF 1.1 / Event Schema v0 strict validation, tenant-scoped bounded O(1) LRU deduplication, bounded ring buffers, NATS JetStream persistence. |
| **Z4 — Privileged Strategic Command** | National Command Portal (`/command`), Identity Governance (`/admin/*`), Operations Vault (`/operations/*`) | `src/components/CommandPortal.tsx`, `src/server/v1Router.ts` | `requirePlatformAdmin` (resolved via claims / governance store / `/platformAdmins/{uid}`), `requirePrivilegedMfa`, TTL-bounded break-glass with separation-of-duties review, server-authoritative backup/restore verification. |

---

## 2. Core Module & Package Boundaries (Assigned-Portal-Only Architecture · ADR-023)

1. **Corporate Web (`apps/corporate-web/` & `src/site/`):** Next.js 15 App Router (standalone) and Vite SPA preview. Imports only shared design tokens and bilingual dictionaries; never imports Firebase Auth or SOC stores.
2. **Enterprise Operations Consoles (`apps/console/` & `src/components/console/`):** Next.js 15 App Router (Port `3001` with `/api/console/navigation`) and Track B React console (`EnterpriseConsolePortal.tsx`), governed by server-resolved assigned portals across four operational domains (**SOC Analyst Console**, **AI Forensic Studio**, **AI Rule Builder**, and **Executive CISO & Governance**). Unassigned portals and unauthorized modules are excluded from navigation payloads and blocked on direct URL access (`403` default-deny).
3. **National Command Portal (`src/components/CommandPortal.tsx`, `src/components/operations/CommandDomainWorkspace.tsx`):** Isolated Z4 strategic oversight and governance workspace organized around **10 dedicated Command Domains** (`national_cyber_command`, `agency_coordination`, `national_incident_command`, `cii_oversight`, `national_threat_intel`, `national_ops_coordination`, `strategic_governance`, `platform_ops_sre`, `privileged_approvals`, `national_reporting`) with zero duplicate SOC/Forensic/Detection operational panels. Explicitly assignable via `user_portal_assignments`.
4. **Express & FastAPI Sovereign Control Planes (`server.ts`, `src/server/`, `services/api/`):** Authoritative RBAC/ABAC & portal authorization (`portalAuthorizationService.ts`, `identityGovernanceService.ts`, `services/api/app/core/security.py`), enforcing `requirePortalAccess` / `requireAnyPortalAccess` / `authorize_portal_access`, MFA step-up, distributed Redis revocation/rate limiting, and WORM SHA-256 audit chains.
5. **Documentation & Help Center Portal (`src/components/docs/HelpCenterPortal.tsx`):** Public setup/architecture documentation freely accessible (`windows`, `docker`, `websites_50k`, `system_docs`), plus live read-only Master Docs inspection via allowlisted `/api/v1/docs/*` and authenticated restricted runbook metadata via `/api/v1/docs/restricted`.

---

## 3. Website Sitemap & Route Matrix

| Route (Bengali) | Route (English — Default `/`) | Purpose |
| :--- | :--- | :--- |
| `/bn` | `/en` (`/` resolves to `en`) | Full 15-section Corporate Homepage |
| `/bn/platform` | `/en/platform` | Core Product Suite (`ENDPOINT`, `INGEST`, `DETECT`, `INTELLIGENCE`) |
| `/bn/solutions` | `/en/solutions` | Connected On-Premises & Air-Gapped On-Premises Deployment Profiles |
| `/bn/technology` | `/en/technology` | Approved Tech Stack, ADR-001–ADR-023 (note: two legacy `ADR-018` files preserved for contract compatibility), Engineering Targets |
| `/bn/industries` | `/en/industries` | Banking, Government & CIRT, Critical National Infrastructure |
| `/bn/security` | `/en/security` | Security-by-Design, mTLS, Air-Gap Verification, AI Safety, Responsible Disclosure |
| `/bn/company` | `/en/company` | Mission, Sovereign Independence Thesis, Governance & Leadership Structure |
| `/bn/contact` | `/en/contact` | Hardened Enterprise Contact & Responsible Disclosure Channel |
| `/bn/docs` (`/docs`) | `/en/docs` | Sovereign Knowledge Base, Setup Guides & Live Master Docs Reader |
| `/console` | — | Enterprise SOC Operations Console (Z2) |
| `/command` | — | National Command Portal, Operations Vault & Governance Studio (Z4) |
| `/robots.txt`, `/sitemap.xml` | — | Crawler policy & bilingual XML Sitemap |

---

## 4. Design System & Accessibility Baseline

- **Dual Light/Dark Sovereign Canvas & v2 Token Discipline (`design-tokens/tokens.v2.json`):** Dark mode obsidian canvas (`#0a0b0d` background, `#111316` surface, `#23272e` subtle border, `#f3f2ee` primary text) paired with a single calibrated brand accent (`--accent-primary: #2eb88a` dark) and semantic status tokens synced across `src/index.css`, `apps/console/src/app/globals.css`, and `apps/corporate-web/src/app/globals.css` (`345/345` token parity via `npm run tokens:check`).
- **Air-Gap Zero-CDN Typography:** Self-hosted `.woff2` bundles (`@fontsource/plus-jakarta-sans`, `@fontsource/hind-siliguri`, `@fontsource/jetbrains-mono`) with `[lang="bn"]` optical legibility (`1.04em` / `1.65` line-height) and print-ready terminal overrides (`@media print`).
- **WCAG 2.2 AA & OS Accessibility:** Semantic landmarks, keyboard navigation, `:focus-visible` outlines, ≥ 44px mobile touch targets, `prefers-reduced-motion: reduce`, and `forced-colors: active` fallbacks.
