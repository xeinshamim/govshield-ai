# GovShield AI — Source-Code Security Audit Report

- **Audit Date:** 2026-12-15
- **Methodology:** Manual source-code review across Identity & Access, API Security, Data Protection, Cryptography, AI Guardrails, Infrastructure Security, and Supply Chain, paired with automated `npm audit`, `eslint firestore.rules`, and live smoke verification.

---

## 1. Verified Security Strengths (Baseline Controls Confirmed Present)

1. **Zero SQL Injection Sinks:** Direct inspection of `src/server/` and `services/api/app/repositories/storage.py` confirms 100% parameterized SQL queries (`$1..$N` in `pg`, `%s` in `psycopg`). Zero raw SQL string interpolation detected.
2. **Zero Untrusted XSS / DOM Injection Sinks:** No `innerHTML`, `eval`, `new Function`, or user-controlled `dangerouslySetInnerHTML` found. The sole `dangerouslySetInnerHTML` (`apps/corporate-web/src/app/layout.tsx:54`) serializes a static JSON-LD object.
3. **Zero Browser Token Storage in `localStorage`/`sessionStorage`:** Confirmed across `src/`, `apps/console/src/`, and `apps/corporate-web/src/`.
4. **OIDC JWT Verification Hardening (`services/api/app/core/oidc.py`):** Explicitly rejects `alg=none`, enforces `iss`, `aud`, `exp`, `nbf`, `sub`, role allowlist, cached `PyJWKClient` for RS256/ES256, and constant-time HMAC for test-only HS256 (`>=32` char secret).
5. **Console BFF CSRF & Encryption (`apps/console/src/lib/oidcSession.ts`):** Uses AES-256-GCM authenticated encryption for `HttpOnly` session cookies and enforces `verifyConsoleMutationOrigin(request)` on all Console BFF `POST`/`PATCH` routes (`logout`, `refresh`, `alerts/*/triage`, `alerts/*/analyze`, `licensing/verify`).
6. **Sovereign AI Prompt-Injection Guardrails (`services/api/app/ai/service.py`, `guardrails.py`):** Untrusted endpoint telemetry is sanitized before LLM invocation, outputs are schema-validated and evidence-grounded against `source_event_ids`, and AI outputs are strictly advisory (`ai_advisory_only: true`, human dual-control approval required for actions).
7. **Zero Root Dependency CVEs:** `npm audit --json` on root workspace (556 dependencies) returned `0` vulnerabilities across all severities.
8. **Restricted Public Docs & Protected `/metrics` (Express & FastAPI):** Native Node 22 smoke test verified `/api/v1/docs/document?docId=security` returns `404`, unauthenticated `/metrics` returns `401`, and authorized `/metrics` returns `200`.

---

## 2. Detailed Security Findings

### Finding `HIGH-01` — Missing Role-Level RBAC (`allowedRoles` / `requireAnyRole`) on 6 Mutation Endpoints in Root Express Control Plane
- **Unique ID:** `HIGH-01`
- **Title:** Horizontal/Vertical Privilege Escalation on 6 Root Express Mutation Routes Lacking Role Enforcement
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/src/server/v1Router.ts`
- **Exact code references:**
  - `POST /api/v1/operations/bulletins` — `src/server/v1Router.ts:4625`
  - `POST /api/v1/cases/create` — `src/server/v1Router.ts:4816`
  - `POST /api/v1/cases/transition` — `src/server/v1Router.ts:4856`
  - `POST /api/v1/cases/seal` — `src/server/v1Router.ts:4893`
  - `POST /api/v1/asm/scan-surface` — `src/server/v1Router.ts:4933`
  - `POST /api/v1/ai/governance/audit-inference` — `src/server/v1Router.ts:4988`
- **Technical evidence:** All six route handlers invoke `authorizeTenantAccess(req, res, tenantId)` without passing the optional `allowedRoles` parameter and without attaching `requireAnyRole(...)` middleware. By contrast, sibling routes in the same file (e.g., SOAR approvals, forensic exports, detection publishing) explicitly pass role arrays to `authorizeTenantAccess`.
- **Impact:** Any authenticated tenant user—including read-only `AUDITOR`, `VIEWER`, or low-privilege `SOC_ANALYST` accounts—can create, transition, and cryptographically seal forensic investigation cases, initiate Attack Surface Management scans, publish operational tactical bulletins, and forge AI governance audit records.
- **Exploitability or failure scenario:** A compromised read-only external auditor account belonging to Tenant A submits `POST /api/v1/cases/seal` on an active investigation case, prematurely sealing forensic state and polluting the AI governance ledger (`POST /api/v1/ai/governance/audit-inference`) to mask malicious activity.
- **Recommended remediation:** Pass explicit least-privilege `allowedRoles` arrays into `authorizeTenantAccess(req, res, tenantId, [...])` (and require MFA for `cases/seal` and `operations/bulletins`):
  - `operations/bulletins`: `['PLATFORM_ADMIN', 'TENANT_OWNER', 'SOC_LEAD']` + MFA
  - `cases/create`, `cases/transition`: `['PLATFORM_ADMIN', 'TENANT_OWNER', 'SOC_LEAD', 'INCIDENT_RESPONDER', 'FORENSIC_INVESTIGATOR']`
  - `cases/seal`: `['PLATFORM_ADMIN', 'TENANT_OWNER', 'SOC_LEAD', 'FORENSIC_INVESTIGATOR']` + MFA
  - `asm/scan-surface`: `['PLATFORM_ADMIN', 'TENANT_OWNER', 'SOC_LEAD', 'VULN_MANAGER']`
  - `ai/governance/audit-inference`: `['PLATFORM_ADMIN', 'TENANT_OWNER', 'SOC_LEAD', 'AI_GOVERNANCE_OFFICER']`
- **Required regression tests:** Negative authorization tests in `src/server/__tests__/securityRemediation.test.ts` proving `AUDITOR` / `VIEWER` tokens receive HTTP `403` on all 6 endpoints while authorized roles succeed.
- **Verification criteria:** All 6 endpoints enforce default-deny role checks and return `403 Forbidden` for unauthorized roles in automated API tests.

### Finding `HIGH-04` — Rate-Limit Bypass via Unverified Bearer Token Hashing, Spoofable `X-Forwarded-For`, Chunked Body Bypass & Unbounded Audit Query in FastAPI
- **Unique ID:** `HIGH-04`
- **Title:** FastAPI Rate-Limit Bypass (`Bearer` Header & XFF Spoofing), Chunked Payload Size Bypass, and Unbounded `audit_logs` OOM Risk
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/api/app/main.py`, `/services/api/app/repositories/storage.py`
- **Exact code references:**
  - `services/api/app/main.py:187-202` (`_extract_rate_limit_key`)
  - `services/api/app/main.py:212-225` (`Content-Length`-only size guard)
  - `services/api/app/main.py:438-449, 499-520` (`get_alerts`, `get_audit_logs`, `verify_worm_audit_chain`)
  - `services/api/app/repositories/storage.py:288, 299, 514-521`
- **Technical evidence:**
  1. `_extract_rate_limit_key()` hashes any `Authorization: Bearer <arbitrary 17+ char string>` into `tok:<sha256>` **before** JWT signature validation runs, giving an unauthenticated attacker infinite fresh rate-limit buckets simply by rotating a random string per request.
  2. When no Bearer header is sent, `_extract_rate_limit_key()` extracts the leftmost `X-Forwarded-For` IP (`split(",")[0]`), which is trivially client-spoofable unless stripped by a trusted reverse proxy.
  3. The 256 KiB payload guard inspects only the `Content-Length` header; `Transfer-Encoding: chunked` requests omit `Content-Length` and bypass the middleware limit completely.
  4. `GET /api/v1/audit/logs` and `GET /api/v1/audit/verify-chain` invoke `repository.list_audit_logs(tenant_id)` with `limit=None`, issuing an unbounded `SELECT ... FROM audit_logs ORDER BY id ASC`.
- **Impact:** An unauthenticated or low-privilege caller can bypass the 240 RPM limit to flood JWKS/OIDC verification or exhaust CPU/memory via chunked bodies or repeated calls to `GET /api/v1/audit/logs` on mature production tenants.
- **Exploitability or failure scenario:** An adversary sends rapid concurrent requests with randomized `Authorization: Bearer aaaaaaaaaaaaaaaaa1`, `...2`, etc. (bypassing rate limiting) or an authenticated auditor triggers `GET /api/v1/audit/logs` on a tenant with 500,000 WORM entries, causing Python worker OOM kills and SOC control-plane downtime.
- **Recommended remediation:**
  1. Key unauthenticated/pre-auth rate limits strictly by verified peer IP (or rightmost untrusted hop from an explicit `GOVSHIELD_TRUSTED_PROXIES` CIDR list); apply per-subject/per-tenant rate limiting *after* JWT verification.
  2. Enforce streaming byte counting (wrapping `request.receive`) to cap chunked request bodies at `MAX_REQUEST_BODY_BYTES`.
  3. Add mandatory bounded pagination (`limit` default `100`, max `500`, cursor `after_id`) to `GET /api/v1/audit/logs` and `GET /api/v1/alerts`, and stream `verify-chain` via server-side PostgreSQL `verify_audit_worm_chain()` or batched DB cursors.
- **Required regression tests:** FastAPI tests proving (a) rotating fake `Bearer` strings still triggers `429`, (b) chunked payload >256 KiB returns `413`, and (c) `GET /api/v1/audit/logs` rejects `limit > 500` and returns paginated slices with cursor metadata.
- **Verification criteria:** All three abuse vectors fail closed under automated tests in `services/api/tests/`.

### Finding `HIGH-05` — Fail-Open `/metrics`, Unbound Shared Bearer Token & Zero Per-Client Rate Limiting in Go Ingest Gateway
- **Unique ID:** `HIGH-05`
- **Title:** Go Ingest Gateway Fails Open on `/metrics`, Allows Arbitrary Tenant Spoofing Under Shared Bearer Token, and Lacks Rate Limiting
- **Severity:** `HIGH`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/ingest/cmd/ingest/main.go`
- **Exact code references:**
  - `services/ingest/cmd/ingest/main.go:128-137` (`GET /metrics` only checks token `if metricsScrapeToken != ""`)
  - `services/ingest/cmd/ingest/main.go:152-196` (`authenticateClient` returns `Verified: false` for shared bearer secret; `verifyIdentityBinding` returns `nil` when `!id.Verified`)
  - `services/ingest/cmd/ingest/main.go:198-417` (no token-bucket / per-tenant rate limiting on `/v0/ingest` and `/v0/ingest/batch`)
- **Technical evidence:** If `GOVSHIELD_METRICS_SCRAPE_TOKEN` is omitted, `/metrics` exposes operational counters publicly. If `GOVSHIELD_INGEST_SHARED_TOKEN` is used without mTLS, any client possessing that single static secret can submit forged events with arbitrary `tenant_id` and `agent_id` values without cross-tenant binding validation. No per-agent or per-tenant rate limiter exists to stop a compromised endpoint from sending continuous 4 MiB batches.
- **Impact:** Cross-tenant telemetry spoofing / alert-fatigue injection under shared-token deployments, information disclosure of ingest telemetry metrics, and NATS JetStream storage exhaustion from a single compromised endpoint.
- **Exploitability or failure scenario:** In a pilot deployment using `GOVSHIELD_INGEST_SHARED_TOKEN`, a single compromised workstation extracts the token and injects fake critical `process_exec` events targeting another ministry's `tenant_id`, flooding their SOC queue and filling JetStream disk quota.
- **Recommended remediation:**
  1. Fail closed on `/metrics` (require `GOVSHIELD_METRICS_SCRAPE_TOKEN` or bind `/metrics` exclusively to an internal admin port behind NetworkPolicy).
  2. Disable shared bearer token fallback in production (`mtls_enabled` mandatory outside explicit dev flag) OR replace shared static token with per-tenant signed JWT/HMAC credentials bound to `tenant_id` + `agent_id`.
  3. Add per-tenant and per-agent token-bucket rate limiting (returning `429 Too Many Requests` + `Retry-After`).
- **Required regression tests:** Go unit tests in `services/ingest/cmd/ingest/main_test.go` verifying `/metrics` returns `401` when scrape token unset, shared-token mode rejects mismatched tenant claims (or is disabled when mTLS active), and bursts above quota return `429`.
- **Verification criteria:** `go test -race ./...` passes with all 3 negative security tests green.

### Finding `MED-01` — Process-Local In-Memory JWT Revocation Set (`_REVOKED_JTIS`) & Host-Header Fallback in Console OIDC Redirect
- **Unique ID:** `MED-01`
- **Title:** Non-Distributed JWT Revocation (`_REVOKED_JTIS`) and Host-Header Fallback in Console OIDC Redirect Resolution
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/services/api/app/core/oidc.py`, `/apps/console/src/lib/oidcSession.ts`, `/apps/console/src/app/api/auth/logout/route.ts`
- **Exact code references:**
  - `services/api/app/core/oidc.py:24-25, 52-68` (`_REVOKED_JTIS: set[str] = set()`, never wired to Redis or an HTTP revocation endpoint)
  - `apps/console/src/lib/oidcSession.ts:160-165, 192` (`x-forwarded-host` / `host` fallback when `GOVSHIELD_OIDC_REDIRECT_URI` unset; `SameSite=Lax`)
- **Technical evidence:** Although `oidc.py` checks `is_jti_revoked(clean_jti)`, `_REVOKED_JTIS` is an in-memory set with no Redis synchronization, no TTL expiration, and no Keycloak backchannel-logout endpoint writing to it. In `apps/console`, if `GOVSHIELD_OIDC_REDIRECT_URI` is unset, the BFF derives `redirect_uri` from request `x-forwarded-host`/`host` headers.
- **Impact:** After an analyst logs out or an administrator revokes a compromised session, previously extracted JWTs remain valid across FastAPI replicas until natural `exp` expiry. Unvalidated `X-Forwarded-Host` on misconfigured proxies could trigger OIDC redirect-URI poisoning (mitigated only by Keycloak's strict redirect URI allowlist).
- **Exploitability or failure scenario:** An analyst's access token is exfiltrated; even after logout via Console BFF, the token continues querying `GET /api/v1/alerts` on replicas until expiry.
- **Recommended remediation:** Back `is_jti_revoked` / `revoke_jti` with Redis (`SETEX jti:<id> <remaining_ttl> 1`), expose a Keycloak OIDC Back-Channel Logout endpoint (`POST /api/v1/auth/backchannel-logout`) verifying signed logout tokens, and require explicit `GOVSHIELD_OIDC_REDIRECT_URI` in production (failing closed instead of trusting `x-forwarded-host`).
- **Required regression tests:** Multi-instance revocation test using Redis-backed JTI store + Console BFF test rejecting missing `GOVSHIELD_OIDC_REDIRECT_URI` in `NODE_ENV=production`.
- **Verification criteria:** Logout immediately invalidates tokens across all API replicas; `x-forwarded-host` is ignored in production OIDC redirect construction.

### Finding `MED-06` — CSP Permits `script-src 'unsafe-inline'` & Console Omits `HSTS` and `object-src 'none'`
- **Unique ID:** `MED-06`
- **Title:** Relaxed Content-Security-Policy (`unsafe-inline`) and Missing `Strict-Transport-Security` on Enterprise Console
- **Severity:** `MEDIUM`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/apps/console/next.config.ts`, `/apps/corporate-web/next.config.ts`, `/vite.config.ts`
- **Exact code references:**
  - `apps/console/next.config.ts:4-23` (`script-src 'self' 'unsafe-inline'`; missing `Strict-Transport-Security` and `object-src 'none'`)
  - `apps/corporate-web/next.config.ts:12-23` (`script-src 'self' 'unsafe-inline'`)
- **Technical evidence:** Direct inspection of Next.js header configurations confirms `'unsafe-inline'` in `script-src` on both apps and missing HSTS / `object-src 'none'` on the privileged SOC Console.
- **Impact:** Weakens defense-in-depth against XSS if any future injection flaw is introduced and relies solely on Ingress for HSTS enforcement on the Console.
- **Exploitability or failure scenario:** A future DOM/template injection in the Console executes inline script unrestricted by CSP because `'unsafe-inline'` is permitted.
- **Recommended remediation:** Add `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` and `object-src 'none'` to `apps/console/next.config.ts`; migrate Next.js CSP to per-request cryptographic nonces via `middleware.ts` (`strict-dynamic`).
- **Required regression tests:** Header assertion tests verifying HSTS, `object-src 'none'`, and absence of `'unsafe-inline'` in `script-src`.
- **Verification criteria:** Automated HTTP header test suite passes for both Next.js apps.
