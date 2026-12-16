# GovShield AI — API Documentation & Contract Reference

This document specifies the authoritative HTTP REST API endpoints, authentication/MFA contracts, distributed tracing (`traceparent`), rate limiting, and health/observability endpoints across Track A (canonical sovereign production) and Track B (dev/reference portal) as defined in `ADR-008`.

---

## 1. Cross-Service Headers, Tracing & Auth Contracts

All authenticated requests across Track A (`services/api`, `apps/console`) and Track B (`server.ts`) enforce:

```http
Authorization: Bearer <verified_oidc_or_firebase_jwt>
X-Request-Id: <uuid-v4>
traceparent: 00-<32-hex-trace-id>-<16-hex-span-id>-01
```

- **Distributed Tracing (`MED-07`)**: Go Ingest (`services/ingest`) and FastAPI (`services/api`) validate or generate W3C `traceparent` headers, echo `traceparent` + `X-Request-Id` on responses, and propagate `traceparent` over NATS JetStream message headers into stored telemetry payloads.
- **Metrics Authentication (`HIGH-01`)**: Prometheus `/metrics` (Express, Go Ingest) and `/api/v1/metrics` (Express, FastAPI) fail closed with `401` unless presented with `Authorization: Bearer <GOVSHIELD_METRICS_SCRAPE_TOKEN>` (or MFA-verified `platform_superadmin` JWT on FastAPI).
- **Error Format**: Express v1 APIs emit RFC 9457 / 7807 `application/problem+json` responses; FastAPI emits structured JSON errors (`400`, `401`, `403`, `413`, `422`, `429`, `503`).

---

## 2. Track A — Go mTLS Telemetry Ingest Gateway (`services/ingest`, `:8081` mTLS / `:9091` Internal Admin)

| Method & Path | Port & Auth | Purpose |
| :--- | :--- | :--- |
| `POST /v0/ingest` | `:8081` — TLS 1.3 mTLS (SPIFFE/OU/CN tenant+agent binding; Bearer disabled when mTLS active) | Validates strict `EventV0` (`0.1.0`), enforces cert-to-tenant/agent match (`403` on spoof) and per-client rate limiting (`429`), publishes synchronously to NATS JetStream `GOVSHIELD_TELEMETRY` (`202` on `PubAck`, `503` on broker error), and records bounded O(1) LRU dedup strictly **after** `PubAck`. |
| `POST /v0/ingest/batch` | `:8081` — Same as above (`Content-Encoding: gzip` supported, max 100 events / 4 MiB) | Validates full batch + mTLS bindings before publishing every event durably to JetStream with post-ack deduplication. |
| `GET /healthz` | `:9091` (internal admin) | Process liveness probe (isolated from `:8081` mTLS intake). |
| `GET /readyz` | `:9091` (internal admin) | Readiness probe (`200` when NATS JetStream connected, `503` otherwise). |
| `GET /metrics` | `:9091` — Bearer `GOVSHIELD_METRICS_SCRAPE_TOKEN` (fail-closed `401` if unset) | Prometheus metrics (`govshield_ingest_events_accepted_total`, `govshield_ingest_broker_errors_total`, `govshield_ingest_rejected_auth_total`, `govshield_ingest_nats_ready`, etc.). |

---

## 3. Track A — Sovereign FastAPI Control Plane (`services/api`, `:8000`)

Strict Pydantic v2 (`extra="forbid"`) schemas, 256 KiB body cap (`413`), Redis Lua sliding-window rate limiting, cached Keycloak JWKS + JTI revocation, and durable NATS pull consumer (`govshield-api-correlator`).

| Method & Path | Auth / Permission | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/health`, `GET /api/v1/livez` | Public (internal) | Liveness probe with loaded Sigma rule count, AI provider mode, and `telemetry_tier_mode` (`postgres_only`, `dual_write`, `clickhouse_cold`). |
| `GET /api/v1/readyz` | Public (internal) | Readiness probe verifying PostgreSQL `ConnectionPool.ping()`, Redis ping, optional ClickHouse `cold_tier` ping, and NATS consumer connection (`503` if degraded). |
| `GET /api/v1/metrics` | Scrape Bearer token or MFA `platform_superadmin` | Prometheus metrics (`govshield_api_requests_total`, `govshield_api_errors_5xx_total`, `govshield_nats_consumer_*`, `govshield_telemetry_cold_tier_written_total`, `govshield_telemetry_cold_tier_errors_total` — also exposed on `govshield-correlator` internal `:9092/metrics`). |
| `GET /api/v1/rules` | `alerts:read` | List loaded Sigma detection rules. |
| `POST /api/v1/events/ingest` | `events:ingest` | Direct authenticated telemetry ingestion + correlation. |
| `GET /api/v1/alerts`, `PATCH /api/v1/alerts/{id}/triage` | `alerts:read` / `alerts:triage` | Tenant-isolated paginated alert listing (`limit <= 500`, `offset`) and triage workflow. |
| `GET /api/v1/audit/logs`, `GET /api/v1/audit/verify-chain` | `audit_logs:read` | Bounded cursor-paginated WORM audit logs (`limit <= 500`, `after_id`) and chunked hash-chain verifier (`batch_size=500`). |
| `POST /api/v1/audit/merkle/verify` | `audit_logs:read` + MFA | Verifies RFC 6962 domain-separated SHA-256 Merkle inclusion proofs against tenant-scoped WORM batch anchors (`ADR-009` Phase 2C Part 1). |
| `POST /api/v1/alerts/{id}/ai-brief` | `ai:analyze` | Sovereign local AI brief with prompt-injection sanitization & deterministic fallback. |
| `POST /api/v1/approvals/requests`, `/{id}/decide`, `/{id}/execute` | Four-eyes RBAC + MFA | Dual-control human approval lifecycle for high-impact actions. |
| `POST /api/v1/auth/revoke` | MFA `platform_superadmin` or self-matching JTI | Distributed Redis-backed JWT `jti` revocation across all API replicas (`MED-01`). |
| `POST /api/v1/auth/backchannel-logout` | Signed Keycloak OIDC `logout_token` (`application/x-www-form-urlencoded`) | OpenID Connect Back-Channel Logout 1.0 receiver revoking `sid` and `jti` across all replicas while rejecting `nonce` replay (`MED-01`). |
| `POST /api/v1/licensing/verify` | `licensing:verify` (`tenant_admin` / `platform_superadmin`) | Offline cryptographic license verification. |

---

## 4. Track A — Enterprise Console OIDC PKCE BFF (`apps/console`, `:3001`)

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/auth/login` | Initiates OIDC Authorization Code + PKCE (`S256`) flow with encrypted state/verifier `HttpOnly` cookie and redirects to Keycloak. |
| `GET /api/auth/callback` | Exchanges authorization code + PKCE verifier at Keycloak, seals tokens in AES-256-GCM `HttpOnly; SameSite=Lax` cookie, redirects to Console. |
| `GET /api/auth/session` | Returns non-sensitive authenticated session profile derived from encrypted cookie (never exposes raw refresh token to JS). |
| `POST /api/auth/refresh` | Refreshes access token server-side via Keycloak token endpoint and re-seals cookie. |
| `POST /api/auth/logout` | Clears encrypted session cookie and returns Keycloak RP-initiated end-session URL. |
| `POST /api/console/audit/merkle/verify` | Anti-CSRF (`X-GovShield-Console: 1` + same-origin), Zod-validated (`VerifyMerkleProofRequestSchema`), `HttpOnly`/Bearer BFF proxy forwarding RFC 6962 Merkle inclusion proof verification requests to FastAPI `POST /api/v1/audit/merkle/verify` (`Cache-Control: no-store`). |
| `GET /api/health` | Console liveness/readiness endpoint. |

---

## 5. Track B — Root Express Hybrid API (`server.ts`, `:3000`)

All `/api/v1/*` operational routes run behind global `distributedRateLimiter`, revocation-checked `requireVerifiedAuth`, explicit `requireAnyRole(...)`, tenant isolation (`authorizeTenantAccess`), and `requirePrivilegedMfa` on admin/backup/SOAR/approval mutations.

- **Public / Operational Health**: `GET /api/health` (truthfully reports DB, rate limiter, and WORM Object Lock readiness), `POST /api/contact` (rate-limited).
- **Documentation Gate (`HIGH-03`)**: `GET /api/v1/docs/document?docId=<public-id>` serves public allowlisted docs only (`404` for restricted internal docs); `GET /api/v1/docs/restricted-document?docId=<id>` requires authenticated operator/admin role for `security`, `runbooks`, `db-schema`, `migrations`, and `env-vars`.
- **Identity & Break-Glass (`/api/v1/admin/*`)**: Role bindings grant/revoke and time-bounded break-glass elevation + independent post-incident review (MFA + `PLATFORM_SUPER_ADMIN`).
- **Domain Portals**: `/api/v1/siem/*`, `/api/v1/forensics/*`, `/api/v1/detections/*`, `/api/v1/governance/*`, `/api/v1/sector/*`, `/api/v1/soar/*`, `/api/v1/intel/*`, `/api/v1/vulnerabilities/*`, `/api/v1/cases/*`, `/api/v1/asm/*`, `/api/v1/operations/*`, `/api/v1/audit/*` (tenant-authorized).
