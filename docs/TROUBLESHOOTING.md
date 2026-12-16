# GovShield AI — Troubleshooting Guide

Diagnostic steps and resolution recipes for common runtime, authentication, database, telemetry, and fail-closed security states across GovShield AI.

---

## 1. Production Boot / Fail-Closed Guard Errors

### 1.1 `FATAL: DATABASE_URL required in production mode` (Express) or FastAPI DB Startup Failure
- **Cause**: Both `server.ts` (`NODE_ENV=production`) and `services/api/app/main.py` (`GOVSHIELD_TESTING=0`) fail closed when PostgreSQL/TimescaleDB is unconfigured.
- **Fix**: Inject `DATABASE_URL` / `GOVSHIELD_DATABASE_URL` via Vault/Kubernetes Secrets. For isolated local Python unit tests only, run with `GOVSHIELD_TESTING=1`.

### 1.2 `Local WORM fallback is prohibited in production` (`CRIT-05`)
- **Cause**: `WormObjectStoreService` blocks local filesystem writes in `NODE_ENV=production` when `GOVSHIELD_S3_ENDPOINT` (MinIO/S3 Object Lock `COMPLIANCE`) is not configured.
- **Fix**: Configure `GOVSHIELD_S3_ENDPOINT`, `GOVSHIELD_S3_BUCKET`, `GOVSHIELD_S3_ACCESS_KEY`, and `GOVSHIELD_S3_SECRET_KEY` against an Object Lock-enabled bucket (or set explicit non-sovereign pilot waiver `GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK=true`).

### 1.3 Missing `GOVSHIELD_ATTESTATION_KEY` in Production (`HIGH-04`)
- **Cause**: `evaluateLiveAttestation()` refuses weak or missing HMAC signing keys when `NODE_ENV=production`.
- **Fix**: Provision a ≥32-character secret in `GOVSHIELD_ATTESTATION_KEY`.

---

## 2. Authentication, MFA & Metrics Access Errors (`401` / `403`)

### 2.1 `GET /metrics` or `GET /api/v1/metrics` Returns `401 Unauthorized`
- **Cause**: Metrics endpoints are authenticated across Express, Go Ingest, and FastAPI (`HIGH-01`).
- **Fix**: Pass `Authorization: Bearer <GOVSHIELD_METRICS_SCRAPE_TOKEN>` (configured automatically in `infrastructure/monitoring/servicemonitor-and-alerts.yaml`).

### 2.2 Invalid or Expired OIDC / JWT Token (`401`)
- **Diagnostic**:
  ```bash
  curl -i http://127.0.0.1:8000/api/v1/readyz
  curl -i -H "Authorization: Bearer <token>" http://127.0.0.1:8000/api/v1/rules
  ```
- **Fix**:
  1. Confirm `GOVSHIELD_OIDC_ISSUER` matches the token `iss` claim and `GOVSHIELD_OIDC_AUDIENCE` equals `govshield-api`.
  2. Confirm `GOVSHIELD_OIDC_JWKS_URL` is reachable from `govshield-api` pods (cluster-internal Keycloak URL).
  3. Verify NTP clock drift (`chronyc tracking` or `timedatectl`); drift > 60s invalidates `iat`/`exp`.
  4. Sign in fresh via Console PKCE BFF (`/api/auth/login`) with MFA enabled (`acr`/`amr`).

### 2.3 Go Ingest Returns `403 Forbidden` (`mTLS certificate tenant ... does not match`)
- **Cause**: `services/ingest` cryptographically binds the client certificate SPIFFE SAN (`spiffe://govshield.local/tenant/<id>/agent/<id>`) or `OU`/`CN` to `event.tenant_id` and `event.agent_id` (`HIGH-09`).
- **Fix**: Ensure the endpoint's `GOVSHIELD_TENANT_ID` and `GOVSHIELD_AGENT_ID` match its issued mTLS client certificate.

---

## 3. Telemetry Pipeline & Broker Errors (`503` / `413` / `404`)

### 3.1 Go Ingest Returns `503 Service Unavailable` (`telemetry broker unavailable`)
- **Cause**: Synchronous NATS JetStream `PubAck` failed or NATS is disconnected (`CRIT-02`).
- **Fix**: Check `GET /readyz`, inspect `govshield-nats` pod health/TLS/token credentials, and verify JetStream storage disk space. Linux agents retain events safely in `GOVSHIELD_AGENT_SPOOL_DIR` until recovery.

### 3.2 FastAPI Returns `413 Request Entity Too Large`
- **Cause**: Request body exceeded `GOVSHIELD_MAX_BODY_BYTES` (default 256 KiB).
- **Fix**: Use `POST /v0/ingest/batch` on Go Ingest (supports gzip up to 4 MiB / 100 events) for bulk telemetry.

### 3.3 `GET /api/v1/docs/document?docId=security` Returns `404`
- **Cause**: Internal operational/security docs (`security`, `runbooks`, `db-schema`, `migrations`, `env-vars`) are restricted (`HIGH-03`).
- **Fix**: Fetch via authenticated `GET /api/v1/docs/restricted-document?docId=<id>` with a valid operator/admin Bearer token.

---

## 4. Database Connections & Rate Limiting (`429` / `503`)

- **PostgreSQL Pool Saturation**: Inspect `SELECT count(*), state FROM pg_stat_activity GROUP BY state;`, confirm `psycopg_pool` / `GOVSHIELD_PG_POOL_MAX` sizing, and check `GET /api/v1/readyz`.
- **Rate Limiter `503` (`rate-limiter-unavailable`)**: Occurs when `GOVSHIELD_RATE_LIMIT_FAIL_POLICY=closed` and `REDIS_URL` is unreachable. Restore authenticated Redis connectivity; confirm password matches `REDIS_URL`.
- **Port 3000 Conflict**: Override listening port with `PORT=<port> node server.ts` or stop the conflicting local process.
