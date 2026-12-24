# Security Architecture & Zero-Trust IAM Policies — GovShield AI Technologies

Updated: 14 December 2026

---

## 1. Zero-Trust IAM & Privilege Governance (`F-01`)

- **No Hardcoded Administrator Identities:** Privileged authority is never bound to email literals. Server-side roles (`PLATFORM_SUPER_ADMIN`, `ORG_ADMIN`, `SOC_MANAGER`, `SOC_ANALYST`, `AUDITOR`, `OPERATOR`) resolve exclusively from verified JWT custom claims, server-persisted role bindings (`src/server/identityGovernanceService.ts`), or explicit operator UID bootstrap (`GOVSHIELD_INITIAL_ADMIN_UIDS`).
- **Strict Dual-Track JWT Verification & Cross-Provider Isolation:** Express routes verify Firebase ID tokens against Google public certificates with strict `iss`/`aud`/`uid`/`iat`/`exp` validation and block anonymous or unverified-email identities (`src/server/authMiddleware.ts`). Track A FastAPI and Console BFF verify Keycloak asymmetric RS256/ES256/PS256 JWKS signatures over HTTPS, reject `alg=none` and production `HS256`, enforce access-token type separation (`nonce`/`events`/`logout+jwt` rejection), and require `jti` outside test runs (`services/api/app/core/oidc.py`, `apps/console/src/lib/oidcCrypto.ts`).
- **Confidential OIDC PKCE BFF & Distributed Session Revocation:** Console login uses PKCE `S256` with confidential client authentication (`govshield-console`), atomic single-use `state` redemption, encrypted `__Host-` `HttpOnly` cookies bound via AES-256-GCM AAD, 8-hour absolute session ceilings, OIDC Back-Channel Logout 1.0 (`sid`/`sub`/`jti`), and Redis-backed multi-replica revocation failing closed (`503`) when `GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION=true`.
- **MFA Step-Up Enforcement (`requirePrivilegedMfa`):** Administrative role grants/revocations, emergency break-glass actions, and sovereign backup/restore triggers require verified MFA claims (`amr`/`mfa` in `oidc_claim` mode) or a signed single-use `X-GovShield-MFA-Assertion` header (`src/server/v1Router.ts`, `src/server/identityGovernanceService.ts`) verified via Redis atomic `SET EX NX` in strict/production environments.
- **Emergency Break-Glass Governance:** Temporary elevated access requires an incident ticket reference, strict TTL bounds (`15–240` minutes) with automatic expiry, immediate manual revocation support, and separation-of-duties post-use review (an issuer cannot self-review their own grant).
- **Assigned-Portal-Only Access Control (`ADR-023`, `src/server/portalAuthorizationService.ts`, `services/api/app/core/security.py`):** Operators see and access **only** explicitly assigned portals (`soc`, `forensics`, `rules`, `executive`, `command`) and authorized modules within them. Unauthenticated callers receive HTTP `401`; unassigned, expired, revoked, or cross-tenant/cross-portal callers fail closed with HTTP `403` and emit immutable `PORTAL_ACCESS_DENIED` audit records. `Command Portal` is excluded from default non-superadmin bootstraps, temporary assignments enforce bounded TTL auto-expiry, emergency assignments require an incident ticket reference and enforce Separation of Duties (no self-grant), and portal revocations support immediate session invalidation (`revokeActiveSessions`).
- **Tamper-Chained Audit Ledger:** Every role grant, portal assignment, revocation, access denial (`PORTAL_ACCESS_DENIED`), and break-glass event is appended to a SHA-256 hash-chained audit ledger.
- **Firestore Rules (`firestore.rules`):** Static-verified with `@firebase/eslint-plugin-security-rules`. `isPlatformAdmin()` resolves via server-only `/platformAdmins/{uid}` documents (`status == 'ACTIVE' && role == 'PLATFORM_SUPER_ADMIN'`), client writes to `/platformAdmins` are disabled (`allow write: if false`), and `PLATFORM_SUPER_ADMIN` tenant membership records require `isPlatformAdmin()`.

---

## 2. Multi-Tenant Isolation & Rate Limiting (`F-04`)

- **Server-Side Tenant Boundaries:** Client-supplied `tenantId` parameters are validated on every request via `authorizeTenantAccess()` (Express) and PostgreSQL Row-Level Security (`database/migrations/`). Cross-tenant reads/writes return HTTP `403` and emit `TENANT_ACCESS_DENIED` audit records.
- **Distributed Atomic Rate Limiting (`src/server/rateLimiter.ts`):** All AI, SIEM, Contact, and Operations endpoints enforce sliding/fixed window quotas via atomic Lua scripts (`INCR` + `PEXPIRE`) on shared Redis (`REDIS_URL`), keyed by `routeClass + tenantId + uid/ip`. Under `GOVSHIELD_RATE_LIMIT_FAIL_POLICY="closed"`, unreachable Redis returns HTTP `503` (`rate-limiter-unavailable`) instead of bypassing limits.

---

## 3. Sovereign Operational Assurance & Provenance (`F-02`, `F-03`, `F-05`, `F-10`)

- **Authoritative Backup Lifecycle:** Backup verification (`REQUESTED → RUNNING → STORED → CHECKSUM_VERIFIED → RESTORE_TESTED | FAILED`) executes strictly on the server (`src/server/operationsService.ts`). Client attempts to assert `status`, `sha256Checksum`, or `verifiedAtIso` are rejected with HTTP `400`.
- **Isolated Restore Drills:** Drills extract and verify snapshot existence, byte count, SHA-256 integrity, schema validity, and tenant isolation in a disposable directory, reporting measured RPO/RTO or `FAILED` on mismatch.
- **Mandatory Provenance & Fail-Closed UI:** Operational API responses carry `provenance` (`REAL`), `source`, `environment`, and `fetchedAtIso`. Failed UI requests render `UNVERIFIED` (never fabricated `VERIFIED`/`REAL` fallbacks). Demo baselines are explicitly tagged `DEMO` and disabled in production builds.

---

## 4. Corporate Website & AI Safety Controls

- **Zero Runtime CDN Dependencies:** Fonts and scripts are bundled locally (`@fontsource/*`).
- **Hardened Contact Intake (`POST /api/contact`):** Zod schema validation (`src/shared/contactSchema.ts`), CR/LF injection protection, hidden honeypot (`companyWebsite`), CSRF header (`X-GovShield-Request: 1`), same-origin check, distributed rate limiting, and non-PII logging.
- **Governed AI Gateway (`src/server/sovereignAiGateway.ts`, `services/api/app/ai/`):** Server-side API proxy with host allowlists (`GOVSHIELD_AI_ALLOWED_HOSTS`), prompt-injection sanitization, evidence citation grounding, and human-in-the-loop enforcement (AI never autonomously executes disruptive containment actions).

---

## 5. Responsible Disclosure

Report suspected vulnerabilities to `security@govshield.ai` under coordinated disclosure. Do not run intrusive scanning against unauthorized hosts.
