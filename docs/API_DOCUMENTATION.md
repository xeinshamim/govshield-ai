# GovShield AI — API Documentation & Contract Reference

This document specifies the HTTP REST API endpoints, authentication/MFA step-up contracts, distributed rate limiting behavior, provenance guarantees, and OCSF 1.1 event models across GovShield AI.

---

## 1. Authentication, MFA Step-Up & Security Headers

All requests to privileged endpoints (`/api/v1/*`, `/api/console/*`) must present a verified Bearer token:

```http
Authorization: Bearer <verified_oidc_or_firebase_jwt>
X-Correlation-Id: <uuid-v4>
X-Tenant-Id: <target-tenant-id>
```

Privileged governance and backup endpoints (`/api/v1/admin/*`, `POST /api/v1/operations/backups*`) additionally invoke `requirePrivilegedMfa`:
- **`oidc_claim` mode:** Requires `amr` (`mfa`/`otp`/`hwk`/`webauthn`) or verified `mfa_verified` claim inside the Bearer token.
- **`hmac_stepup` mode:** Requires valid `X-GovShield-MFA-Assertion` and `X-GovShield-MFA-Timestamp` signed with `GOVSHIELD_MFA_STEPUP_SECRET`.

When distributed Redis rate limiting operates in `closed` fail policy and Redis is unreachable, protected AI/SIEM/Ops endpoints return **HTTP `503`** (`rate-limiter-unavailable`) with `Retry-After` rather than failing open.

---

## 2. Public Endpoints (`server.ts` / `apps/corporate-web`)

### 2.1 Health Check
- **Endpoint:** `GET /api/health`
- **Response (`200 OK`):** Includes service status plus live `rateLimiter` telemetry (`mode`: `redis` | `local-memory`, `redisConnected`, `failPolicy`, `readyForMultiReplica`).

### 2.2 Enterprise Contact Inquiry
- **Endpoint:** `POST /api/contact`
- **Rate Limit:** Distributed (`public-contact`, 5 req / IP / hour). Returns `429` when exceeded or `503` under strict Redis outage.

---

## 3. Identity Governance & Emergency Break-Glass (`/api/v1/admin/*`)

Requires `requireVerifiedAuth`, `requirePlatformAdmin`, and `requirePrivilegedMfa` (except `GET /admin/roles` read-only view requires `requirePlatformAdmin`):

| Method & Path | Purpose | Security & Governance Invariants |
| :--- | :--- | :--- |
| `GET /api/v1/admin/roles` | Retrieve active role bindings, break-glass grants, and SHA-256 governance audit log | `PLATFORM_SUPER_ADMIN` only |
| `POST /api/v1/admin/roles/grant` | Grant tenant-scoped role(s) (`targetUid`, `tenantId`, `roles`, `reason`) | Emits hash-chained audit entry; rejects unknown roles |
| `POST /api/v1/admin/roles/revoke` | Revoke an existing binding (`bindingId`, `reason`) | Immediate server-side revocation |
| `POST /api/v1/admin/break-glass` | Issue temporary emergency elevation (`ttlMinutes`: `15–240`, `incidentTicketRef`) | Time-bounded auto-expiration + mandatory independent review |
| `POST /api/v1/admin/break-glass/:id/revoke` | Manually revoke active break-glass grant | Immediately drops elevated roles |
| `POST /api/v1/admin/break-glass/:id/review` | Record post-incident review (`reviewNotes`) | Separation of duties: issuer UID cannot self-review |

---

## 4. Authoritative Operations Vault & Tactical Bulletins (`/api/v1/operations/*`)

All responses include mandatory provenance metadata (`provenance: 'REAL'`, `source`, `environment`, `fetchedAtIso`). Client-supplied `status`, `sha256Checksum`, or `verifiedAtIso` fields are **strictly rejected (`400 Validation Failed`)**.

| Method & Path | Purpose | Tenant & Lifecycle Controls |
| :--- | :--- | :--- |
| `GET /api/v1/operations/backups?tenantId=...` | List server backup artifacts & restore drill evidence | `authorizeTenantAccess(req, res, tenantId)` |
| `POST /api/v1/operations/backups` | Create encrypted snapshot & verify SHA-256 read-back | Requires MFA + `PLATFORM_SUPER_ADMIN`/`ORG_ADMIN`/`SOC_MANAGER`; transitions `REQUESTED → RUNNING → STORED → CHECKSUM_VERIFIED \| FAILED` |
| `POST /api/v1/operations/backups/:id/drill` | Execute isolated disposable restore drill on snapshot | Verifies archive presence, byte count, SHA-256 checksum, schema & tenant isolation; updates artifact to `RESTORE_TESTED` or `FAILED` with measured RPO/RTO |
| `GET /api/v1/operations/bulletins?tenantId=...` | List tenant-scoped tactical command bulletins | Server-persisted per tenant |
| `POST /api/v1/operations/bulletins` | Publish tenant-scoped bulletin (`priority`, `title`, `message`, `department`) | Author UID derived from verified token |
| `POST /api/v1/operations/bulletins/:id/ack` | Acknowledge bulletin receipt | Idempotent per verified UID |

---

## 5. Telemetry & Ingestion Endpoints (OCSF 1.1)

- `POST /api/v1/telemetry/ingest` (or Go Ingestion Gateway `:8080`): mTLS 1.3 + Agent Key, OCSF 1.1 Event Schema v0, tenant-scoped TTL deduplication, NATS JetStream persistence.
- `GET /api/v1/platform/readiness`: Live readiness status + `rateLimiterHealth` + honest phase status taxonomy (`IMPLEMENTED` / `UNIT_TESTED`).

---

## 6. Error Responses (RFC 7807 Problem Details)

```json
{
  "type": "https://govshield.ai/errors/rate-limiter-unavailable",
  "title": "Rate Limiter Unavailable",
  "status": 503,
  "detail": "Distributed rate-limit store is unavailable in strict mode.",
  "correlation_id": "4b5ef912-..."
}
```
