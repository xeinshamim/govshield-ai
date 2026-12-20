# ADR-015: Sovereign Track Convergence & Unified RBAC Taxonomy

- **Status:** Accepted
- **Date:** 2026-12-16
- **Deciders:** GovShield AI Principal Architecture & Security Engineering Board
- **Supersedes / Extends:** Extends ADR-001 (Dual Runtime), ADR-004 (Keycloak RBAC), ADR-008 (Canonical Sovereign Control Plane), ADR-014 (Canonical On-Prem Production Stack)

---

## 1. Context

GovShield AI evolved along two parallel application tracks:

- **Track A (Canonical Sovereign On-Premises Production Stack):**
  - `services/api` (Python FastAPI + PostgreSQL/TimescaleDB with Row-Level Security + Redis + Keycloak OIDC)
  - `services/ingest` (Go telemetry ingest gateway + mTLS + NATS JetStream)
  - `apps/console` (Next.js BFF Enterprise SOC Console with PKCE S256 + encrypted server-side session cookies)
  - `apps/corporate-web` (Isolated public corporate portal)
  - `infrastructure/helm/govshield-platform` (Canonical Kubernetes/Helm production deployment)

- **Track B (Hybrid Sovereign Command Portal & Preview Runtime):**
  - Root Vite React SPA + Express BFF (`server.ts`, `src/server/v1Router.ts`)
  - Optional Firebase Auth / Firestore sync + MinIO WORM object storage + PostgreSQL pool manager (`src/server/db/pgClient.ts`)
  - Local JSON sandbox persistence (`.govshield-data/`) for non-production preview and offline unit verification

Running two divergent backend architectures without an explicit convergence contract creates operational risk:
1. Divergent RBAC role strings (`platform_superadmin`, `tenant_admin`, `soc_lead`, `soc_analyst`, `auditor_readonly` in Track A vs. `PLATFORM_SUPER_ADMIN`, `ORG_ADMIN`, `SOC_MANAGER`, `SOC_ANALYST`, `FORENSIC_INVESTIGATOR`, `DETECTION_ENGINEER`, `AUDITOR` in Track B).
2. Risk of horizontal pod scaling against ephemeral local `.govshield-data/` JSON files if Track B is deployed in multi-replica production without PostgreSQL + MinIO enforcement.
3. Duplicated audit and compliance trails unless both tracks share canonical identity, WORM storage, and database immutability guarantees.

---

## 2. Decision (Option 1 — Canonical Track A Authority + Hardened Track B Bridge)

We adopt **Track Convergence Option 1**:

1. **Single Production Authority (Track A):**
   - Sovereign government pilot and production deployments **MUST** run Track A via `infrastructure/helm/govshield-platform/` with `values-production.yaml` (connected) or `values-airgapped.yaml` (air-gapped).
   - PostgreSQL/TimescaleDB (migrations `001–014`, enforcing `NOBYPASSRLS` `govshield_runtime` and immutable forensic/audit triggers), NATS JetStream, Redis, Keycloak, and MinIO Object Lock (`COMPLIANCE` mode) are the authoritative stateful services.

2. **Track B Scoped as Command Portal Bridge & Preview Runtime:**
   - The root Express/Vite application (`server.ts` + `src/server/v1Router.ts`) remains preserved and backward-compatible for unified portal demos, interactive command workflows, and federated BFF previews.
   - In production (`NODE_ENV=production`) or when `GOVSHIELD_STORAGE_BACKEND=postgres`, Track B **fails closed** unless `DATABASE_URL` and MinIO WORM (`GOVSHIELD_S3_*` / `MINIO_*`) are configured, unless an explicit non-production waiver (`GOVSHIELD_ALLOW_LOCAL_PERSISTENCE=true` / `GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK=true`) is set.
   - Track B MUST NOT be scaled across multiple replicas using ephemeral `emptyDir` local JSON storage.

3. **Unified Bidirectional RBAC Role Taxonomy (`src/server/rbacTaxonomyAdapter.ts`):**
   - Both tracks interoperate through a single canonical bidirectional role mapping layer:

| Track A (Keycloak / FastAPI) | Track B (Express BFF / Firestore) | Privileged (MFA Mandatory) |
| --- | --- | --- |
| `platform_superadmin` | `PLATFORM_SUPER_ADMIN` | Yes |
| `tenant_admin` | `ORG_ADMIN` | Yes |
| `soc_lead` | `SOC_MANAGER` | Yes |
| `soc_analyst` | `SOC_ANALYST` | No (step-up on sensitive actions) |
| `soc_analyst` | `FORENSIC_INVESTIGATOR` | Yes (custody & evidence signing) |
| `soc_lead` | `DETECTION_ENGINEER` | Yes (rule sign-off & deploy) |
| `auditor_readonly` | `AUDITOR` / `SECURITY_AUDITOR` | Yes |
| `agent_ingestor` | `SERVICE_INGESTOR` | Machine mTLS / scoped token |

4. **Shared Security Invariants Across Both Tracks:**
   - Strict 4-Eyes Separation of Duties across rule approval, SOAR containment execution, break-glass review, and role elevation — **no Platform Admin self-approval bypass**.
   - Single-use `jti`-bound MFA step-up assertions and fail-closed revocation checking.
   - External AI egress restricted to `PUBLIC` and `OFFICIAL` classifications by default; `CONFIDENTIAL` and above require sovereign local enclave (`ollama`/`vllm`) or explicit governance override.

---

## 3. Phased Cutover Milestones

- **Phase 1 (Completed):** Enforce WORM async S3 Object Lock, PostgreSQL migration `014` (`govshield_runtime` + immutable triggers), strict 4-eyes rules, fail-closed Redis revocation, unified RBAC adapter (`src/server/rbacTaxonomyAdapter.ts`), and fail-closed storage checks.
- **Phase 2 (Staging Pilot):** Route Track B frontend Command/Forensic/Detection portals directly against Track A FastAPI + Keycloak endpoints behind unified OIDC BFF, retiring duplicate local JSON write paths in production images.
- **Phase 3 (Production Cutover):** Decommission legacy `infrastructure/k8s/production-stack.yaml` after full staging endurance, penetration, and live PostgreSQL/MinIO/Keycloak DR drill sign-off.

---

## 4. Consequences

- **Positive:** Eliminates role-name drift between Keycloak/FastAPI and Express/Firestore, preserves 100% backward compatibility across existing routes and migrations `001–014`, and prevents accidental production deployment on ephemeral local disk.
- **Trade-off:** Maintaining the Track B bridge during Phase 2 requires keeping API contract parity tests running in CI (`npm run verify:all`) until Phase 2 cutover completes.
