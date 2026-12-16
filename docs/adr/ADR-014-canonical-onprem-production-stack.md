# ADR-014: Canonical On-Premises Production Architecture & Dual-Stack Governance

- **Status:** Accepted
- **Date:** 2026-12-14
- **Deciders:** Principal Software Architect, Staff Security Engineer, Sovereign CISO Review
- **Related Findings:** `CRIT-01`, `CRIT-02`, `CRIT-04`, `CRIT-06`, `CRIT-07`, `CRIT-08`, `CRIT-09`

## 1. Context

During the independent Full Production Readiness Audit (`docs/audit/production-readiness/`), the repository was found to host two distinct application stacks:

1. **Track A — Sovereign Microservices Stack (On-Premises / Air-Gap Native):**
   - `agents/linux-endpoint` (Go 1.23 + Linux CO-RE eBPF sensor, mTLS + crash-resilient disk spool)
   - `services/ingest` (Go 1.23 mTLS ingest gateway with certificate identity binding, O(1) bounded LRU deduplication, and synchronous NATS JetStream publisher)
   - `services/api` (Python 3.11 FastAPI control plane with durable NATS JetStream consumer `govshield-api-correlator`, pooled PostgreSQL/TimescaleDB RLS repository, Redis sliding-window limiter & multi-replica correlation, cached Keycloak JWKS verification, and four-eyes approvals)
   - `apps/console` (Next.js 15 SOC Console with BFF OIDC Authorization Code + PKCE S256 & AES-256-GCM encrypted `HttpOnly` cookies)
   - `apps/corporate-web` (Next.js 15 bilingual corporate web portal, Z1-Public)
   - Sovereign data plane: TimescaleDB/PostgreSQL 16 (with Row-Level Security & WORM hash chaining), NATS JetStream (token/mTLS authenticated), Redis 7.4 (authenticated), MinIO (S3 Object Lock COMPLIANCE), Keycloak 26 (PostgreSQL-backed, mandatory MFA), and optional air-gapped Ollama/vLLM.

2. **Track B — Root Express + Vite Control Hub (`server.ts`, `src/`):**
   - Provides the integrated AI Studio workspace preview, Command Center, Docs Portal, and Express `/api/v1/*` operational endpoints with optional Firebase/Firestore integration and real S3/MinIO Object Lock WORM storage (`@aws-sdk/client-s3`).

Prior to ADR-014, ambiguity between Track A and Track B caused drifted Dockerfiles, inconsistent PostgreSQL RLS GUC variable names (`app.current_tenant_id` vs `app.current_org_id` vs `app.tenant_id`), and conflicting deployment guides.

## 2. Decision

1. **Track A is the Canonical On-Premises & Air-Gapped Production Architecture** for all national SOC, CII, banking, and government sovereign deployments in Bangladesh and regional overlays (`bd_primary`, `south_asia`, `gcc`). Track A has **zero Firebase or external cloud runtime dependencies** and is deployed via `infrastructure/helm/govshield-platform` (3-node HA Kubernetes) or `infrastructure/docker/docker-compose.platform.yml`.
2. **Track B (Root Express + Vite Workspace) is Maintained and Independently Hardened** as the integrated portal/preview control hub and Firebase-compatible workspace, enforcing full server-side RBAC (`requireAnyRole`), MFA step-up, DNS-pinned SSRF protection, global distributed rate limiting, real `@aws-sdk/client-s3` MinIO WORM compliance lock, authenticated `/metrics`, and native Node 22 ESM boot compatibility.
3. **Unified PostgreSQL Schema & RLS Contract (`database/migrations/001`–`012` + `database/migrate.sh`):**
   - All 12 migrations are reconciled to execute cleanly from an empty PostgreSQL 16 + TimescaleDB database via the SHA-256 checksum-verified runner `database/migrate.sh`.
   - A single canonical helper `govshield_active_tenant_uuid()` bridges `app.current_tenant_id`, `app.current_org_id`, and `app.tenant_id` across every tenant-scoped RLS policy so no `FORCE ROW LEVEL SECURITY` table can silently lock out authorized queries (`v_rls_policy_audit` must report 0 orphan tables).

## 3. Consequences

- **Positive:**
  - Unambiguous production deployment target for sovereign Bangladesh infrastructure with 100% air-gap compliance.
  - Closed end-to-end telemetry loop: `eBPF/FIM Agent -> mTLS Go Ingest (cert-bound) -> NATS JetStream (GOVSHIELD_TELEMETRY) -> Durable Python Consumer -> TimescaleDB (RLS + Compression/Retention) + Sigma Correlator -> Console BFF (OIDC PKCE)`.
  - Eliminated stray root `Dockerfile` and conflicting `bun.lock` lockfile.
- **Trade-offs & Operational Duties:**
  - Both Track A and Track B CI jobs must remain green in `.github/workflows/ci-platform.yml`.
  - Any future SQL migration must be added sequentially (`013+`), verified idempotently via `database/migrate.sh`, and audited against `v_rls_policy_audit`.
