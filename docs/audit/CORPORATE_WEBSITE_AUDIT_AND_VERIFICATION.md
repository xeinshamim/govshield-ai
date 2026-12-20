# GovShield AI — Corporate Website Audit, Architecture Mapping & Verification Report

**Date:** 2026-12-16  
**Scope:** Public-facing Corporate Website (`Z0-Public-Edge`)  
**Status:** Implemented & Verified (Internal Lab Baseline)

---

## 1. Phase 0–1 Source Audit & Architecture Preservation

| Boundary | Routes | Trust Zone | Separation Status |
| :--- | :--- | :--- | :--- |
| **Public Corporate Website** | `/`, `/en`, `/bn`, `/:locale/*`, `/privacy`, `/terms`, `/responsible-disclosure`, `/sign-in` | `Z0-Public-Edge` | Visually distinct primarily light (`#F8FAFC` / `#FFFFFF`) brand with selected Deep Navy (`#0B1220`) hero and CTA bands |
| **Documentation / Help Center** | `/docs`, `/:locale/docs`, `/manual`, `/help` | `Z0-Public-Edge` | Existing `HelpCenterPortal` preserved intact |
| **Enterprise Console (4 Portals)** | `/console`, `/console/:subpath` | `Z2-SOC-Operations` | Isolated behind `SovereignAuthGate` and server-side RBAC; disallowed in `/robots.txt` |
| **Command Portal** | `/command`, `/command/:subpath` | `Z4-Privileged-Management` | Isolated behind `SovereignAuthGate`, Platform Admin RBAC, and MFA step-up; disallowed in `/robots.txt` |

### Preserved Backend & Infrastructure Contracts
- `POST /api/contact` preserved intact in `/server.ts` (CSRF custom header `X-GovShield-Request: 1`, `Origin` validation, distributed rate limiter `5 req / 15 min` fail-closed, server-side Zod validation with CR/LF injection blocking, honeypot anti-bot field `companyWebsite`, and fail-closed production SMTP relay behavior).
- `/robots.txt` and `/sitemap.xml` dynamically served by `/server.ts`; `/robots.txt` strictly disallows `/api/`, `/command`, and `/console`.
- PostgreSQL migrations `001–013` and `/apps/corporate-web` untouched.

---

## 2. Complete 16-Page Route Mapping

| # | Required Page | Route(s) | Component |
| :-: | :--- | :--- | :--- |
| 1 | Home | `/`, `/en`, `/bn` | `src/site/pages/HomePage.tsx` |
| 2 | About Us | `/:locale/company` (alias `/:locale/about`) | `src/site/pages/SecurityCompanyContactPages.tsx` (`CompanyPage`) |
| 3 | Platform Overview | `/:locale/platform` | `src/site/pages/PlatformPage.tsx` |
| 4 | Solutions | `/:locale/solutions` | `src/site/pages/SolutionsPage.tsx` |
| 5 | Products (4 Deep Dives) | `/:locale/products`, `/:locale/products/:slug` | `src/site/pages/ProductsPage.tsx` |
| 6 | Capabilities (+ Technology) | `/:locale/capabilities`, `/:locale/technology` | `src/site/pages/CapabilitiesPage.tsx`, `TechnologyPage.tsx` |
| 7 | Industries (6 Sectors) | `/:locale/industries` | `src/site/pages/IndustriesPage.tsx` |
| 8 | Security and Trust | `/:locale/security` | `src/site/pages/SecurityCompanyContactPages.tsx` (`SecurityPage`) |
| 9 | Resources | `/:locale/resources` | `src/site/pages/ResourcesPage.tsx` |
| 10 | Documentation | `/docs`, `/:locale/docs`, `/manual`, `/help` | `src/components/docs/HelpCenterPortal.tsx` |
| 11 | Contact | `/:locale/contact` | `src/site/pages/SecurityCompanyContactPages.tsx` (`ContactPage`) |
| 12 | Request a Demo | `/:locale/demo` | `src/site/pages/DemoDisclosureSignInPages.tsx` (`DemoPage`) |
| 13 | Privacy Policy | `/privacy`, `/:locale/privacy` | `src/site/pages/SecurityCompanyContactPages.tsx` (`LegalPage`) |
| 14 | Terms of Service | `/terms`, `/:locale/terms` | `src/site/pages/SecurityCompanyContactPages.tsx` (`LegalPage`) |
| 15 | Responsible Disclosure | `/responsible-disclosure`, `/:locale/responsible-disclosure` | `src/site/pages/DemoDisclosureSignInPages.tsx` (`ResponsibleDisclosurePage`) |
| 16 | Sign In | `/sign-in`, `/:locale/sign-in` | `src/site/pages/DemoDisclosureSignInPages.tsx` (`SignInPage`) |

---

## 3. Remediations Completed During Redesign
1. **Light/Dark Brand Differentiation:** Converted public corporate shell from all-dark `#0B1120` to a primarily light enterprise layout (`#F8FAFC` / `#FFFFFF`, `#0F172A` text) with Deep Navy (`#0B1220` / `#111B2E`) hero, air-gap contrast cards, and closing CTA bands plus Emerald (`#10B981`) and Blue (`#3B82F6`) accents.
2. **Removed Anti-Slop & Unverified Claims:** Removed decorative pulsing header/footer status dots (`animate-pulse`), removed unverified cost-savings / measured-throughput marketing claims, and clearly separated **Verified Platform Capabilities** from **Planned Roadmap / Engineering Targets**.
3. **Bespoke Hero Visual:** Replaced legacy hero asset with original enterprise cybersecurity visual (`corporate_hero_cyber_defense_1797430153548.jpg`) and honest, schema-grounded `ProductPreviewFrame` previews (zero fabricated mock UI screenshots or fake customer logos).
4. **Public Isolation:** Replaced direct operational links in the public header with a clean **Sign In** gateway (`/:locale/sign-in`) that routes authorized users intentionally to `/console` (`Z2`) or `/command` (`Z4`) without exposing internal dashboards or telemetry on the public site.
5. **SEO & Accessibility:** Added unique per-route and per-product `<title>`, `<meta name="description">`, Open Graph, Twitter cards, `hreflang` (`en`/`bn`/`x-default`), canonical URLs, Schema.org `Organization` + `SoftwareApplication` JSON-LD, updated `/sitemap.xml`, skip links, `44px` mobile touch targets, `aria-invalid`/`aria-describedby` form validation, and `Escape`-dismissible mobile navigation drawer.
