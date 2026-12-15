# GovShield AI Technologies — System Architecture & Trust Zone Demarcation

Version: 2.0 · Date: 14 December 2026 · Scope: Full-Stack Sovereign Platform (Z1–Z4)

---

## 1. System Trust Zoning (Z1–Z4)

GovShield AI isolates public-facing web surfaces from Security Operations, Telemetry Ingestion, and National Command workflows:

| Trust Zone | Surface / Module | Primary Entry Point | Security Boundary & Controls |
| :--- | :--- | :--- | :--- |
| **Z1 — Public Trust** | Bilingual Corporate Web (`/bn`, `/en`), Public Docs, Contact API | `apps/corporate-web/` or `/` (`src/site/`) | Zero privileged credentials or control APIs. Zero CDN fonts (`@fontsource/*`). Strict Zod validation, honeypot, CSRF header (`X-GovShield-Request: 1`), and distributed rate limit on `POST /api/contact`. |
| **Z2 — SOC Operations** | Enterprise Security Console (`/console`), FastAPI Control Plane | `apps/console/` (Port `3001`), `services/api/` (Port `8000`) | Verified Bearer auth (`adminAuth.verifyIdToken` / OIDC JWT), server-resolved RBAC/ABAC (`identityGovernanceService`), mandatory tenant isolation (`authorizeTenantAccess` / PostgreSQL RLS), WORM SHA-256 audit ledger. |
| **Z3 — Internal Ingest Fabric** | Go Ingestion Gateway, Linux eBPF/FIM Endpoint Agent | `services/ingest/` (Port `8080`), `agents/linux-endpoint/` | mTLS 1.3 transport, OCSF 1.1 / Event Schema v0 strict validation, tenant-scoped TTL deduplication, bounded ring buffers, NATS JetStream persistence. |
| **Z4 — Privileged Strategic Command** | National Command Portal (`/command`), Identity Governance (`/admin/*`), Operations Vault (`/operations/*`) | `src/components/CommandPortal.tsx`, `src/server/v1Router.ts` | `requirePlatformAdmin` (resolved via claims / governance store / `/platformAdmins/{uid}`), `requirePrivilegedMfa`, TTL-bounded break-glass with separation-of-duties review, server-authoritative backup/restore verification. |

---

## 2. Core Module & Package Boundaries

1. **Corporate Web (`apps/corporate-web/` & `src/site/`):** Next.js 15 App Router (standalone) and Vite SPA preview. Imports only shared design tokens and bilingual dictionaries; never imports Firebase Auth or SOC stores.
2. **Enterprise SOC Console (`apps/console/` & `src/components/console/`):** Next.js 15 App Router on Port `3001` with BFF `/api/console/*` proxy, bilingual alert triage, Sigma rule inspector, WORM audit verifier, Pilot/ISO compliance views.
3. **Express Sovereign Control Server (`server.ts`, `src/server/`):** Serves `/api/health`, `/api/contact`, `/api/ai/analyze`, and `/api/v1/*` including `identityGovernanceService.ts`, `rateLimiter.ts` (`ioredis` + Lua), `operationsService.ts`, and `docs` catalog endpoints.
4. **FastAPI Control Plane & Go/eBPF Telemetry (`services/api/`, `services/ingest/`, `agents/linux-endpoint/`):** Sovereign Sigma rule correlator, 4-Eyes Human Approval Registry, passive OT/SCADA telemetry handling, and CO-RE eBPF FIM sensor.
5. **Documentation & Help Center Portal (`src/components/docs/HelpCenterPortal.tsx`):** Public setup/architecture documentation freely accessible (`windows`, `docker`, `websites_50k`, `system_docs`), plus live read-only Master Docs inspection via allowlisted `/api/v1/docs/*` and authenticated restricted runbook metadata via `/api/v1/docs/restricted`.

---

## 3. Website Sitemap & Route Matrix

| Route (Bengali — Default) | Route (English) | Purpose |
| :--- | :--- | :--- |
| `/bn` (`/` redirects here) | `/en` | Full 15-section Corporate Homepage |
| `/bn/platform` | `/en/platform` | Core Product Suite (`ENDPOINT`, `INGEST`, `DETECT`, `INTELLIGENCE`) |
| `/bn/solutions` | `/en/solutions` | Connected On-Premises & Air-Gapped On-Premises Deployment Profiles |
| `/bn/technology` | `/en/technology` | Approved Tech Stack, ADR-001–006 & ADR-013, Engineering Targets |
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

- **Canvas / Surfaces / Accents:** `#0B1120` deep slate base, `#0F172A` / `#111827` / `#162033` surfaces with `1px` `#1E293B` borders, `#06B6D4` tactical cyan and `#10B981` sovereign emerald accents, paired with explicit text labels and provenance metadata (`REAL`, `DEMO`, `SIMULATED`, `UNVERIFIED`).
- **Self-Hosted Zero-CDN Typography:** `@fontsource/hind-siliguri`, `@fontsource/inter`, `@fontsource/plus-jakarta-sans`, and `@fontsource/jetbrains-mono` bundled locally.
- **WCAG 2.2 AA:** Semantic landmarks, keyboard navigation, `:focus-visible` outlines, ≥ 44px mobile touch targets, and `prefers-reduced-motion` support.
