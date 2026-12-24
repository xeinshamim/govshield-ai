# GovShield AI — Environment Variable Reference

This document catalogs the authoritative runtime environment variables across all GovShield AI services, aligned with `ADR-014`, `ADR-021`, and `ADR-022` (Track A canonical on-premises production stack + Track B hybrid Express portal).

---

## 1. Security & Configuration Principles

1. **No Secrets in Client Code:** Client-side environment variables must strictly start with `NEXT_PUBLIC_` (Next.js) or `VITE_` (Vite SPA) and never contain API keys, session secrets, or credentials.
2. **Fail-Closed Production Defaults:** Production authentication, MFA step-up verification, tenant isolation, PostgreSQL boot, S3 WORM Object Lock, attestation signing, `/metrics` scraping, and distributed rate limiting fail closed when required secrets or backends are absent.
3. **Sovereign Data Residency:** All external AI egress and SSRF metadata targets (`169.254.169.254`, `metadata.google.internal`, `fd00:ec2::254`, RFC-1918/link-local) are blocked unless explicitly allowlisted for local sovereign inference.

---

## 2. Root Express API & Hybrid Portal (`server.ts`, `.env.example`)

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | Number | `3000` | Express server listening port. |
| `NODE_ENV` | String | `development` | Enables strict CSP, HSTS, production DB/WORM/attestation fail-closed guards when `production`. |
| `GEMINI_API_KEY` | Secret | *(required for Gemini)* | Server-side Gemini API credential (never exposed to browser). |
| `DATABASE_URL` | Secret | *(required in prod)* | PostgreSQL / TimescaleDB connection URI. |
| `GOVSHIELD_PG_POOL_MAX` | Number | `12` | Max PostgreSQL pool size. |
| `GOVSHIELD_PG_SSL` | Boolean | `false` | Enforce TLS on PostgreSQL connections. |
| `REDIS_URL` | Secret | *(required in prod)* | Authenticated Redis URI (`redis://:pass@host:6379/0`) for distributed rate limiting (`gs:rl:*`). |
| `GOVSHIELD_ALLOW_LOCAL_RATE_LIMITER` | Boolean | `true` (dev) | Local memory fallback when `REDIS_URL` is unset (set `false` in production). |
| `GOVSHIELD_RATE_LIMIT_FAIL_POLICY` | String | `closed` | `closed` returns HTTP `503` on Redis outage; `open` degrades with telemetry. |
| `GOVSHIELD_S3_ENDPOINT` | String | *(required in prod)* | MinIO / S3-compatible endpoint URL for Object Lock `COMPLIANCE` WORM storage. |
| `GOVSHIELD_S3_BUCKET` | String | `govshield-sovereign-worm` | Object Lock-enabled WORM bucket name. |
| `GOVSHIELD_S3_REGION` | String | `bd-dhaka-1` | Sovereign S3 region identifier. |
| `GOVSHIELD_S3_ACCESS_KEY` / `SECRET_KEY` | Secret | *(required for S3)* | MinIO / S3 credentials injected via Vault/K8s Secrets. |
| `GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK` | Boolean | `false` | Explicit waiver permitting local filesystem WORM vault in non-prod/pilot without MinIO Object Lock. |
| `GOVSHIELD_ATTESTATION_KEY` | Secret | *(32+ chars in prod)* | HMAC-SHA256 signing key for executive governance attestations; fails closed in production if missing/weak. |
| `GOVSHIELD_METRICS_SCRAPE_TOKEN` | Secret | *(32+ chars in prod)* | Bearer token required to scrape `/metrics` and `/api/v1/metrics`. |
| `GOVSHIELD_INITIAL_ADMIN_UIDS` | String | *(empty)* | Comma-separated Firebase UIDs for initial platform bootstrap (no email literals). |
| `GOVSHIELD_MFA_MODE` | String | `oidc_claim` | Privileged MFA mode: `oidc_claim`, `hmac_stepup`, or `dev_relaxed` (dev only). |
| `GOVSHIELD_MFA_STEPUP_SECRET` | Secret | *(32+ chars)* | HMAC secret for `X-GovShield-MFA-Assertion` step-up headers. |
| `GOVSHIELD_AI_PROVIDER` | String | `gemini` | Sovereign AI gateway provider (`gemini` \| `ollama` \| `vllm`). |
| `GOVSHIELD_AI_BASE_URL` / `MODEL` / `ALLOWED_HOSTS` | String | *(optional)* | Enclave AI base URL, model ID, and strict SSRF host allowlist. |

---

## 3. Track A — Sovereign FastAPI Control Plane (`services/api`)

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `GOVSHIELD_DATABASE_URL` | Secret | *(required)* | Primary PostgreSQL + TimescaleDB URI for `psycopg_pool.ConnectionPool`. Fails closed at boot unless `GOVSHIELD_TESTING=1`. |
| `GOVSHIELD_TESTING` | String | `0` | Must be `0` in production. Setting `1` enables in-memory repository for isolated unit tests only. |
| `REDIS_URL` | Secret | *(recommended)* | Authenticated Redis URI for atomic Lua sliding-window rate limiting and distributed correlation windows. |
| `GOVSHIELD_NATS_URL` | String | `nats://govshield-nats:4222` | NATS JetStream URL for the durable `govshield-api-correlator` pull consumer. |
| `GOVSHIELD_NATS_TOKEN` / `CREDS_FILE` | Secret | *(required in prod)* | NATS authentication token or NKey `.creds` file path. |
| `GOVSHIELD_NATS_TLS_CA` / `CERT` / `KEY` | String | *(optional)* | TLS / mTLS certificate paths for NATS JetStream transport. |
| `GOVSHIELD_OIDC_ISSUER` | String | `https://auth.govshield.local/realms/govshield` | Expected OIDC `iss` claim (must use `https://` outside tests unless `GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC=true`). |
| `GOVSHIELD_OIDC_JWKS_URL` | String | `<issuer>/protocol/openid-connect/certs` | Internal cluster JWKS endpoint cached by `PyJWKClient` (300s TTL; requires `https://` outside tests unless `GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC=true`). |
| `GOVSHIELD_OIDC_AUDIENCE` | String | `govshield-api` | Expected OIDC `aud` claim for API access tokens. |
| `GOVSHIELD_OIDC_BACKCHANNEL_AUDIENCES` | String | `govshield-api,govshield-console` | Comma-separated accepted `aud` values for OIDC Back-Channel Logout tokens. |
| `GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION` | Boolean | `false` (`true` in Helm/Compose) | Fails closed (`503`) if shared Redis JTI/SID/sub revocation storage is unavailable outside tests. |
| `GOVSHIELD_ALLOW_INSECURE_INTERNAL_OIDC` | Boolean | `false` | Local Docker dev waiver allowing `http://` internal OIDC/JWKS transport; keep `false` in production. |
| `GOVSHIELD_METRICS_SCRAPE_TOKEN` | Secret | *(required for scrape)* | Bearer token for `GET /api/v1/metrics` (alternative: MFA-verified `platform_superadmin` JWT). |
| `GOVSHIELD_CORS_ORIGINS` | String | *(empty)* | Comma-separated allowed CORS origins for browser clients (wildcard `*` stripped outside tests). |
| `GOVSHIELD_MAX_BODY_BYTES` | Number | `262144` | Hard request body size limit (`413` above limit). |
| `GOVSHIELD_LICENSE_VERIFICATION_KEY` | Secret | *(optional)* | Public/HMAC key for offline commercial license verification. |
| `GOVSHIELD_ALLOW_LEGACY_GS1_LICENSE` | Boolean | `false` | Must remain `false` in production; only permits legacy `GS1.` HMAC tokens in isolated dev/migration contexts. |
| `GOVSHIELD_REVOKED_LICENSE_IDS` / `KEY_IDS` | String | *(empty)* | Comma-separated revoked `license_id` or `kid` values enforced offline on license verification. |
| `GOVSHIELD_CLOCK_STATE_PATH` | String | *(optional)* | Persistent monotonic high-water clock file path blocking clock-rollback license extension attacks. |
| `GOVSHIELD_EXPORT_WATERMARK_KEY` / `KID` | Secret | *(required for signed export)* | Dedicated HMAC signing key and key ID (`wm-local-v1`) for forensic export watermarking. |

---

## 4. Track A — Go mTLS Telemetry Ingest Gateway (`services/ingest`)

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `GOVSHIELD_LISTEN_ADDR` | String | `:8081` | TCP listen address for HTTP/HTTPS ingest server. |
| `GOVSHIELD_NATS_URL` | String | *(required)* | NATS JetStream broker URL; publishes synchronously with `PubAck` (`503` on failure). |
| `GOVSHIELD_NATS_TOKEN` / `CREDS_FILE` / `NKEY_SEED_FILE` | Secret | *(required in prod)* | NATS JetStream authentication credentials. |
| `GOVSHIELD_TLS_CA_FILE` / `CERT_FILE` / `KEY_FILE` | String | `/etc/govshield/mtls/*` | TLS 1.3 mTLS server cert, private key, and client CA bundle for SPIFFE/OU/CN tenant binding. |
| `GOVSHIELD_INGEST_SHARED_TOKEN` | Secret | *(optional)* | Secondary Bearer token fallback when mTLS is terminated upstream. |
| `GOVSHIELD_METRICS_SCRAPE_TOKEN` | Secret | *(required for scrape)* | Bearer token for `GET /metrics`. |

---

## 5. Track A — Linux Endpoint Agent (`agents/linux-endpoint`)

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `GOVSHIELD_INGEST_URL` | String | `https://ingest.govshield.local:8081` | Target Go Ingest Gateway URL (`/v0/ingest/batch` gzipped). |
| `GOVSHIELD_TENANT_ID` / `GOVSHIELD_AGENT_ID` | String | *(required)* | Tenant UUID and unique agent ID (must match client mTLS certificate SPIFFE/OU/CN). |
| `GOVSHIELD_TLS_CA_FILE` / `CERT_FILE` / `KEY_FILE` | String | *(required in prod)* | Hot-reloaded client mTLS credentials (`GetClientCertificate`). |
| `GOVSHIELD_AGENT_SPOOL_DIR` | String | `/var/lib/govshield/spool` | Bounded on-disk NDJSON spool directory for offline/broker-outage durability. |
| `GOVSHIELD_AGENT_SPOOL_MAX_BYTES` | Number | `67108864` | Disk spool ceiling in bytes (default 64 MiB). |

---

## 6. Track A — Enterprise Security Console (`apps/console`)

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `GOVSHIELD_API_URL` | String | `http://govshield-api:8000` | Internal upstream URL for FastAPI control plane. |
| `GOVSHIELD_ALLOWED_UPSTREAM_HOSTS` | String | `govshield-api,127.0.0.1,localhost` | Strict SSRF allowlist for BFF proxy targets. |
| `NEXT_PUBLIC_KEYCLOAK_ISSUER` | String | `https://auth.govshield.local/realms/govshield` | Browser-reachable Keycloak realm issuer URL (`https://` required in production) for PKCE login redirect. |
| `GOVSHIELD_OIDC_INTERNAL_ISSUER` | String | `http://govshield-keycloak:8080/realms/govshield` | Cluster-internal Keycloak issuer URL used by BFF token exchange/refresh routes (`https://` in production). |
| `NEXT_PUBLIC_KEYCLOAK_CLIENT_ID` | String | `govshield-console` | Confidential PKCE OIDC client ID registered in Keycloak. |
| `GOVSHIELD_OIDC_CLIENT_SECRET` | Secret | *(required in prod)* | Confidential OIDC client secret for `govshield-console` token exchange, refresh, and logout. |
| `GOVSHIELD_OIDC_REDIRECT_URI` | String | *(required in prod)* | Explicit OIDC callback URI (`https://.../api/auth/callback`) enforced in production. |
| `GOVSHIELD_SESSION_SECRET` | Secret | *(32+ chars required)* | Key derivation secret for purpose-separated AES-256-GCM encrypted `__Host-` `HttpOnly` BFF session cookies. |
| `REDIS_URL` | Secret | *(required in HA)* | Authenticated Redis URI (`rediss://...`) for shared session/JTI/PKCE state revocation (`gs:*`). |
| `GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION` | Boolean | `false` (`true` in Helm/Compose) | Fails closed (`503`) if shared Redis session/PKCE revocation store is unavailable. |

---

## 7. Corporate Website (`apps/corporate-web`) & Disaster Recovery (`infrastructure/dr`)

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` / `NEXT_PUBLIC_DEFAULT_LOCALE` | String | `https://govshield.ai` / `bn` | Public canonical URL and default bilingual locale (`bn` \| `en`). |
| `GOVSHIELD_BACKUP_ENCRYPTION_MODE` | String | `age` | DR archive encryption mode (`age` asymmetric or `openssl-etm` AES-256-CBC + HMAC-SHA256). |
| `GOVSHIELD_BACKUP_AGE_RECIPIENT` / `AGE_IDENTITY` | Secret | *(for `age` mode)* | Public recipient key for backup / private identity file for restore. |
| `GOVSHIELD_BACKUP_PASSPHRASE` | Secret | *(for `openssl-etm`)* | High-entropy passphrase for Encrypt-then-MAC archive encryption & verification. |
