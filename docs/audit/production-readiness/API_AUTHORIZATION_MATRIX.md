# GovShield AI — API Authorization & Access Control Matrix

- **Audit Date:** 2026-12-15
- **Scope:** Complete route-by-route authentication, RBAC/ABAC, tenant isolation, CSRF, and rate-limiting audit across all 4 HTTP surfaces:
  1. Track A Core Control Plane API (`services/api/app/main.py`)
  2. Track A Go Ingest Gateway (`services/ingest/cmd/ingest/main.go`)
  3. Track A Enterprise Console BFF (`apps/console/src/app/api/**`)
  4. Root Express Portal API (`server.ts`, `src/server/v1Router.ts`) + Corporate Web (`apps/corporate-web/src/app/api/**`)

---

## 1. Track A — Python Control Plane API (`services/api/app/main.py`)

| Method | Route | Auth Mechanism | RBAC Action / Role Check | Tenant Isolation | Body / Query Validation | Audit Findings |
|---|---|---|---|---|---|---|
| `GET` | `/api/v1/health`, `/api/v1/livez` | Public (Probe) | None | N/A | N/A | OK (rate-limit exempt) |
| `GET` | `/api/v1/readyz` | Public (Probe) | None | N/A | N/A | OK (verifies DB, Redis, NATS) |
| `GET` | `/api/v1/metrics` | Bearer Scrape Token OR OIDC JWT | `platform_superadmin` + `mfa_verified` | Platform-wide | N/A | OK (fail-closed) |
| `GET` | `/api/v1/rules` | OIDC JWT (`verify_oidc_jwt`) | `alerts:read` | `actor.tenant_id` | None | OK |
| `POST` | `/api/v1/events/ingest` | OIDC JWT | `events:ingest` (`agent_ingestor` / admin) | `raw_event.tenant_id == actor.tenant_id` | JSON schema validator in pipeline | `HIGH-04` (rate-limit & chunked body bypass) |
| `GET` | `/api/v1/alerts` | OIDC JWT | `alerts:read` | `tenant_id` verified against actor + PG RLS | Query `tenant_id`, optional `status` | `HIGH-04` (no pagination, silent `LIMIT 200`) |
| `PATCH` | `/api/v1/alerts/{alert_id}/triage` | OIDC JWT | `alerts:triage` | `tenant_id` verified + PG RLS | Pydantic `extra="forbid"` | OK |
| `POST` | `/api/v1/alerts/{alert_id}/analyze` | OIDC JWT | `alerts:analyze` | `tenant_id` verified + PG RLS | Pydantic `extra="forbid"` | OK (AI advisory only, injection sanitized) |
| `GET` | `/api/v1/audit/logs` | OIDC JWT | `audit:read` | `tenant_id` verified + PG RLS | Query `tenant_id` only | **`HIGH-04` (UNBOUNDED query, OOM risk)** |
| `GET` | `/api/v1/audit/verify-chain` | OIDC JWT | `audit:read` | `tenant_id` verified + PG RLS | Query `tenant_id` only | **`HIGH-04` (loads full audit table in RAM)** |
| `GET` | `/api/v1/pilots/report` | OIDC JWT | `reports:read` | `tenant_id` verified + PG RLS | Query `tenant_id`, `track` | OK |
| `GET` | `/api/v1/compliance/iso27001` | OIDC JWT | `compliance:read` | `tenant_id` verified + PG RLS | Query `tenant_id`, `region` | OK |
| `POST` | `/api/v1/licensing/verify` | OIDC JWT | `license:verify` | `tenant_id` verified | Pydantic `extra="forbid"` | OK |
| `POST` | `/api/v1/approvals/requests` | OIDC JWT | `approvals:request` | `tenant_id` verified | Pydantic `extra="forbid"` | OK |
| `POST` | `/api/v1/approvals/{approval_id}/decide` | OIDC JWT | `approvals:decide` + dual-control + MFA | `tenant_id` verified | Pydantic `extra="forbid"` | OK (prevents self-approval) |
| `POST` | `/api/v1/approvals/{approval_id}/execute` | OIDC JWT | `approvals:execute` + MFA + approved token | `tenant_id` verified | Pydantic `extra="forbid"` | OK |

---

## 2. Track A — Go Ingest Gateway (`services/ingest/cmd/ingest/main.go`)

| Method | Route | Auth Mechanism | Identity Binding | Request Caps | Audit Findings |
|---|---|---|---|---|---|
| `GET` | `/healthz`, `/readyz` | Public (Probe) | N/A | N/A | **`CRIT-01`** (fails Kubelet `httpGet` when mTLS enabled on `:8081`) |
| `GET` | `/metrics` | Optional Bearer Token | N/A | N/A | **`HIGH-05`** (fails OPEN if `GOVSHIELD_METRICS_SCRAPE_TOKEN` unset) |
| `POST` | `/v0/ingest` | TLS 1.3 mTLS OR Shared Bearer Token | SPIFFE/OU `tenant_id` + CN `agent_id` **only when mTLS** | 256 KiB + `DisallowUnknownFields` | **`CRIT-02`** (dedup before ack), **`HIGH-05`** (no tenant binding on shared token, no rate limit) |
| `POST` | `/v0/ingest/batch` | TLS 1.3 mTLS OR Shared Bearer Token | SPIFFE/OU `tenant_id` + CN `agent_id` **only when mTLS** | 4 MiB / 100 events | **`CRIT-02`** (dedup before ack), **`HIGH-05`** (no tenant binding on shared token, no rate limit) |

---

## 3. Track A — Enterprise Console BFF (`apps/console/src/app/api/**`)

| Method | Route | Session / Auth | CSRF / Origin Check | Upstream SSRF Guard | Audit Findings |
|---|---|---|---|---|---|
| `GET` | `/api/health` | Public | N/A | N/A | OK |
| `GET` | `/api/auth/login` | Public (PKCE S256 init) | State + PKCE cookie | Keycloak issuer config | `MED-01` (`x-forwarded-host` fallback if `GOVSHIELD_OIDC_REDIRECT_URI` unset) |
| `GET` | `/api/auth/callback` | PKCE State Cookie | State match verified | Keycloak internal issuer | OK (seals AES-256-GCM `HttpOnly` cookie) |
| `GET` | `/api/auth/session` | Encrypted `HttpOnly` Cookie | Read-only | N/A | OK (returns principal metadata only; never exposes raw token) |
| `POST` | `/api/auth/refresh` | Encrypted `HttpOnly` Cookie | `verifyConsoleMutationOrigin` | Keycloak internal issuer | OK |
| `POST` | `/api/auth/logout` | Encrypted `HttpOnly` Cookie | `verifyConsoleMutationOrigin` | Keycloak end-session | `MED-01` (no distributed API JTI revocation) |
| `GET` | `/api/console/alerts` | Cookie or Bearer passthrough | Read-only | `resolveConsoleApiBaseUrl` allowlist | OK |
| `PATCH` | `/api/console/alerts/[alertId]/triage` | Cookie or Bearer | `verifyConsoleMutationOrigin` | Allowlisted upstream host | OK |
| `POST` | `/api/console/alerts/[alertId]/analyze` | Cookie or Bearer | `verifyConsoleMutationOrigin` | Allowlisted upstream host | OK |
| `GET` | `/api/console/audit/logs`, `verify-chain` | Cookie or Bearer | Read-only | Allowlisted upstream host | Inherits `HIGH-04` unbounded upstream query |
| `GET` | `/api/console/rules`, `pilots/report`, `compliance/iso27001` | Cookie or Bearer | Read-only | Allowlisted upstream host | OK |
| `POST` | `/api/console/licensing/verify` | Cookie or Bearer | `verifyConsoleMutationOrigin` | Allowlisted upstream host | OK |

---

## 4. Root Express Portal API (`server.ts`, `src/server/v1Router.ts`) & Corporate Web

| Method | Route | Auth | Role Check (`allowedRoles`) | Persistence | Audit Findings |
|---|---|---|---|---|---|
| `GET` | `/api/health` | Public | None | N/A | OK |
| `GET` | `/metrics` | Bearer Scrape Token (fail-closed) | Token match | In-memory counters | OK (verified 401/200 live) |
| `GET` | `/api/v1/docs/*` | Public (filtered allowlist) | Restricted internal docs blocked (`404`) | Filesystem allowlist | OK (verified `docId=security` -> `404`) |
| `POST/GET` | `/api/v1/soc/*`, `/api/v1/forensics/*`, `/api/v1/detections/*`, `/api/v1/governance/*` | Firebase ID / Bearer Token | Explicit `allowedRoles` + `authorizeTenantAccess` | PostgreSQL (`pgClientManager`) | OK (subject to Migration `010` `HIGH-03`) |
| `POST/GET` | `/api/v1/soar/*`, `/api/v1/threat-vuln/*`, `/api/v1/registry/*` | Firebase ID / Bearer Token | Explicit `allowedRoles` | **Pure In-Memory** | **`HIGH-02`** (all state lost on restart) |
| `POST` | `/api/v1/operations/bulletins` (`:4625`) | Firebase ID / Bearer Token | **MISSING `allowedRoles`** | Local JSON file | **`HIGH-01`**, **`HIGH-02`** |
| `POST` | `/api/v1/cases/create` (`:4816`) | Firebase ID / Bearer Token | **MISSING `allowedRoles`** | Local JSON file | **`HIGH-01`**, **`HIGH-02`** |
| `POST` | `/api/v1/cases/transition` (`:4856`) | Firebase ID / Bearer Token | **MISSING `allowedRoles`** | Local JSON file | **`HIGH-01`**, **`HIGH-02`** |
| `POST` | `/api/v1/cases/seal` (`:4893`) | Firebase ID / Bearer Token | **MISSING `allowedRoles`** | Local JSON file | **`HIGH-01`**, **`HIGH-02`** |
| `POST` | `/api/v1/asm/scan-surface` (`:4933`) | Firebase ID / Bearer Token | **MISSING `allowedRoles`** | Local JSON file | **`HIGH-01`**, **`HIGH-02`** |
| `POST` | `/api/v1/ai/governance/audit-inference` (`:4988`) | Firebase ID / Bearer Token | **MISSING `allowedRoles`** | Local JSON file | **`HIGH-01`**, **`HIGH-02`** |
| `POST` | `/api/contact` (`apps/corporate-web`) | Public | `x-govshield-request: 1` + Origin + Zod + Honeypot + 5/15m IP rate limit | SMTP or stdout-only | `MED-07` (non-persistent fallback if SMTP unset) |
