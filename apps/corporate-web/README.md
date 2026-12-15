# GovShield AI Technologies — Corporate Website (Next.js App Router)

**Defending Digital Sovereignty.**
Autonomous Intelligence. Sovereign Infrastructure. Trusted Cyber Defense.

## Architecture Overview

Standalone, self-hosted **Next.js 15 App Router** corporate website (`apps/corporate-web`) built with TypeScript (strict mode), Tailwind CSS v4, zero-CDN bundled fonts (`@fontsource/hind-siliguri`, `@fontsource/plus-jakarta-sans`, `@fontsource/jetbrains-mono`), bilingual routing (`/bn` default, `/en`), hardened `POST /api/contact`, and Docker standalone packaging.

## Implemented Pages & Endpoints

- `/` — Middleware & server redirect to `/bn`
- `/bn` & `/en` — Full 15-section Corporate Homepage
- `/bn/platform` & `/en/platform` — Core Product Modules (`ENDPOINT`, `INGEST`, `DETECT`, `INTELLIGENCE`) & planned console roadmap
- `/bn/solutions` & `/en/solutions` — Dual Deployment Profiles (Connected On-Premises & Air-Gapped On-Premises), authorized pilots & commercial engagement
- `/bn/technology` & `/en/technology` — Approved Technology Stack, ADR-001 through ADR-005, and honest engineering design targets
- `/bn/industries` & `/en/industries` — Banking, Government & CIRT, Critical National Infrastructure, and regional expansion
- `/bn/security` & `/en/security` — Security pillars, compliance roadmap, and responsible disclosure
- `/bn/company` & `/en/company` — Mission, leadership structure, and 24-month execution discipline
- `/bn/contact` & `/en/contact` — Hardened Enterprise Contact & Custom Quote intake
- `/privacy` & `/terms` — Bilingual Privacy Policy & Terms of Service
- `/robots.txt` & `/sitemap.xml` — Native Next.js Metadata Routes
- `GET /api/health` — Container health endpoint
- `POST /api/contact` — CSRF-checked, rate-limited, honeypot-protected, Zod-validated contact endpoint with optional server-side SMTP

## Local Development

```bash
cd apps/corporate-web
cp .env.example .env
npm install
npm run dev
```

Visit `http://localhost:3000` (redirects to `http://localhost:3000/bn`).

## Typecheck, Tests & Production Build

```bash
cd apps/corporate-web
npm run typecheck
npm test
npm run build
npm run start
```

## Docker Deployment (Connected & Air-Gapped)

```bash
cd apps/corporate-web
docker compose up --build -d
```

For air-gapped transfer:

```bash
docker build -t govshield/corporate-web:1.0.0 .
docker save govshield/corporate-web:1.0.0 | gzip > govshield-corporate-web-1.0.0.tar.gz
# Transfer tarball offline and load inside target perimeter:
docker load < govshield-corporate-web-1.0.0.tar.gz
docker compose up -d
```
