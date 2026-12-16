# ADR-008: Canonical Sovereign Production Control Plane vs. Prototype Preview Portal

- **Status:** Accepted
- **Date:** 2026-12-15
- **Audit References:** `HIGH-02`, `HIGH-08`
- **Owners:** GovShield AI Principal Architecture & Sovereign Security Engineering

---

## 1. Context

During repository evolution, GovShield AI accumulated two distinct application stacks inside the same monorepo:

1. **Track A — Sovereign Enterprise Platform Stack:**
   - **Control Plane API:** `services/api/` (Python 3.11 / FastAPI, OIDC/Keycloak RS256/ES256 JWKS, Redis-backed JTI revocation & sliding-window rate limiting, PostgreSQL 16 + TimescaleDB with forced RLS & WORM hash chain, NATS JetStream durable consumer, deterministic Sigma engine, governed local AI advisor).
   - **Telemetry Ingestion Gateway:** `services/ingest/` (Go 1.23, mTLS client-certificate tenant binding, post-ack JetStream deduplication, dedicated internal admin/probe/metrics port `:9091`, bounded per-client rate limiting).
   - **Enterprise Security Console:** `apps/console/` (Next.js 15 App Router, strictly decoupled, AES-256-GCM `HttpOnly` BFF OIDC PKCE session cookies, SSRF-hardened upstream proxy, bilingual BN/EN air-gap fonts).
   - **Linux Endpoint Sentinel:** `agents/linux-endpoint/` (Go + Linux eBPF CO-RE sensor + FIM + gzip mTLS batching + persistent disk spool).
   - **Public Corporate Website:** `apps/corporate-web/` (Next.js 15, air-gapped from SOC runtime, public-facing marketing and vetted contact intake).
   - **Canonical Deployment Packaging:** `infrastructure/helm/govshield-platform/` (`values.yaml`, `values-production.yaml`, `values-airgapped.yaml`, `values-south-asia.yaml`, `values-gcc.yaml`) and `infrastructure/docker/docker-compose.platform.yml`.

2. **Track B — Root Express + Vite SPA Portal:**
   - **Runtime:** Root `server.ts` (Express 4 + `src/server/*`) and Vite React SPA (`src/*`), plus legacy manifest `infrastructure/k8s/production-stack.yaml`.
   - **Limitations for Sovereign CII Production:**
     - Relies on Firebase Auth/Firestore client credentials for interactive login and keeps several operational/case/ASM/SOC sub-stores in-process or local-disk JSON rather than PostgreSQL RLS.
     - Ships a single monolithic Vite SPA rather than the air-gapped BFF-isolated Next.js Console.
     - `infrastructure/k8s/production-stack.yaml` lacks the 3-node HA topology, Vault ExternalSecrets, DR CronJob, PodSecurity restricted enforcement, and full NetworkPolicy isolation of the Helm chart.

Operating both tracks without an explicit boundary created deployment ambiguity and risked operators deploying the prototype portal (`server.ts` / `production-stack.yaml`) into a sovereign CII or banking environment.

---

## 2. Decision

1. **Track A (`services/api`, `services/ingest`, `apps/console`, `agents/linux-endpoint`, `apps/corporate-web`, deployed via `infrastructure/helm/govshield-platform/`) is the sole canonical production runtime** for:
   - Controlled sovereign pilots (100–500 endpoints)
   - Enterprise & banking SOC deployments (5,000–30,000 endpoints)
   - Future national-scale Bangladesh CII architecture (100,000–300,000+ endpoints)

2. **Track B (Root `server.ts`, `src/*`, and `infrastructure/k8s/production-stack.yaml`) is formally classified as the Development, Architecture Explorer, and Interactive Prototype Portal.**
   - It remains actively maintained, hardened (including `HIGH-01` role-level RBAC and MFA enforcement), and tested in CI for rapid UI/UX prototyping, stakeholder walkthroughs, and local workspace previews.
   - It **MUST NOT** be deployed as a sovereign production SOC or connected to classified government/CII telemetry.
   - `infrastructure/k8s/production-stack.yaml` is **deprecated for sovereign production** in favor of `infrastructure/helm/govshield-platform/` with `values-production.yaml` or `values-airgapped.yaml`.

3. **Data Plane & Database Convergence:**
   - All durable relational migrations live exclusively in `database/migrations/` (currently `001` through `013`) and are applied via `database/migrate.sh` with checksum ledger verification.
   - Any prototype workflow promoted from Track B to production MUST be implemented in `services/api` + PostgreSQL RLS + `apps/console` BFF rather than exposing root `server.ts` in production clusters.

---

## 3. Consequences

### Positive
- Eliminates architectural ambiguity for on-premises deployment teams, external auditors, and BGD e-GOV CIRT reviewers.
- Ensures every production deployment inherits PostgreSQL `FORCE ROW LEVEL SECURITY`, Keycloak OIDC/MFA, mTLS endpoint ingestion, NATS JetStream durability, and zero-egress Kubernetes NetworkPolicies.
- Preserves 100% of existing root workspace features and preview ergonomics without destructive rewrites.

### Trade-offs & Follow-Up
- Prototype features present only in Track B (e.g., interactive ASM/Case Management/SOAR explorer views) are clearly labeled as prototype/preview capabilities until ported into Track A (`services/api` + `apps/console`) in future roadmap phases.
- Future CI gates will continue validating both Track A and Track B while preventing unreviewed production references to `infrastructure/k8s/production-stack.yaml`.
