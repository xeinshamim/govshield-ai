# GovShield AI Technologies — Master Execution Roadmap (24 Months)

Version: 1.0 · Date: 12 December 2026 · Scope: Phase 0 → Phase 8 (KPI Gates G1–G7)

## Strategic Profile
- **Company**: GovShield AI Technologies
- **Category**: Sovereign, Autonomous Cyber Defense for Critical Infrastructure
- **Primary Market**: Bangladesh (Commercial Banks, Central Financial Institutions, Ministries, BGD e-GOV CIRT, Critical National Infrastructure)
- **Expansion Markets**: South Asia & Gulf Region (GCC)
- **Deployment Profiles (Single Codebase)**:
  - **Profile A — Connected On-Premises**: All databases, telemetry, and AI remain inside customer infrastructure with controlled outbound updates.
  - **Profile B — Air-Gapped On-Premises**: Cryptographically signed (`cosign`) offline container bundles, `Syft` SBOMs, offline license verification, and zero outbound egress.

## Master Phase & Gate Schedule

| Phase | Timeline | Scope | KPI Gate | Current Status |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Month 0–1 | Company formation (RJSC), legal/IP, policies, brand identity | G0 | Tracked in `/command` |
| **Phase 1** | Month 1–2 | Bilingual Corporate Website (`/bn` default, `/en`, zero-CDN Next.js 15, hardened contact API, Docker) | **G1** | **Completed** (pending live Lighthouse & SMTP config) |
| **Phase 2** | Month 2–4 | Monorepo Architecture, ADRs 001–005, STRIDE, RBAC/ABAC, Event Schema v0, TimescaleDB+WORM+RLS SQL, Docker Compose Infra, Service Skeletons, CI | **G2** | **Completed** (host Go/Docker smoke pending) |
| **Phase 3** | Month 3–7 | Core Cybersecurity Modules: Linux Endpoint FIM/eBPF & mTLS, Go Ingest Dedup/JetStream, Python Sigma Detection Engine & Correlator, Parameterized Storage + OIDC/JWT Verification | **G3** | **Completed** (Core Verified; Host Go/Docker Pending) |
| **Phase 4** | Month 6–8 | Authenticated Enterprise Security Console (`apps/console`, decoupled from corporate web) | **G4** | **Completed** (Build & Contract Tests Verified; Live Stack Smoke Pending) |
| **Phase 5** | Month 7–9 | Local AI Intelligence (`vLLM`/`Ollama`, prompt-injection guardrails, bilingual forensic briefs, deterministic fallback) | **G4** | **Completed** (Core Verified; Live Ollama/vLLM Smoke Pending) |
| **Phase 6** | Month 8–11 | Security Hardening, Independent VAPT, 5k–10k EPS Load Testing, Air-Gap Zero-Egress Proof, 3-Node HA Helm/K8s | **G5** | **Completed** (Helm/Air-Gap/Benchmark Verified; Live Cluster & External VAPT Pending) |
| **Phase 7** | Month 9–12 | Parallel Authorized Pilots (Bank Revenue Track + Government Reference Track, 30–60 day PoC) | **G6** | **Completed** (API, Console & Onboarding Kit Verified; Live Customer PoC Pending) |
| **Phase 8** | Month 12–24 | First Paid Enterprise Contract, ISO/IEC 27001 Certification Readiness, South Asia & Gulf Expansion | **G7** | **Completed** (API, Licensing, Console & Helm Overlays Verified; Host Accredited Audit & Live Deploy Pending) |

## Non-Negotiable Engineering Invariants
1. Zero fabricated customers, certifications, partnerships, or unmeasured performance benchmarks.
2. Strict decoupling between public corporate website (`apps/corporate-web`) and authenticated enterprise security console (`apps/console`).
3. Append-only WORM audit trail enforced both cryptographically (SHA-256 chain) and at PostgreSQL trigger level.
4. AI remains strictly advisory with human-in-the-loop approval for every consequential response action.
