# GovShield AI — Environment Variable Reference

This document catalogs all environment variables used across the GovShield AI platform, including root Express/Vite preview controls, Next.js frontend portals, distributed Redis rate limiting, identity governance, and FastAPI backend services.

---

## 1. Security & Configuration Principles

1. **No Secrets in Client Code:** Client-side environment variables must strictly start with `NEXT_PUBLIC_` (for Next.js) or `VITE_` (for Vite SPA). They must never contain API secrets, signing keys, or database credentials.
2. **Fail-Closed Privileged Controls:** Production authentication, MFA step-up verification, tenant boundary checks, and distributed rate limiting default to fail-closed unless explicitly overridden in non-production environments.
3. **Sovereign Residency:** AI inference defaults to sovereign enclave endpoints when configured; external telemetry egress is blocked without explicit approval.

---

## 2. Root Express API & Preview Environment (`.env.example`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | String | *(secret)* | Server-side Gemini API credential (injected via platform runtime secret). |
| `APP_URL` | String | `https://govshield.ai` | Canonical public URL used for `sitemap.xml`, `robots.txt`, and SEO metadata. |
| `REDIS_URL` | String | *(empty)* | Shared Redis connection URI for atomic multi-replica rate limiting (`gs:rl:*`). Required in production. |
| `GOVSHIELD_ALLOW_LOCAL_RATE_LIMITER` | Boolean | `true` (dev) | Permits fallback to process-local limiter in single-node preview when `REDIS_URL` is unset. Set `false` in production. |
| `GOVSHIELD_RATE_LIMIT_FAIL_POLICY` | String | `closed` | `closed` rejects rate-limited AI/SIEM/Ops routes with HTTP `503` if Redis errors; `open` degrades cleanly with telemetry. |
| `GOVSHIELD_INITIAL_ADMIN_UIDS` | String | *(empty)* | Comma-separated Firebase UIDs authorized for bootstrap admin seeding (no email literals allowed). |
| `GOVSHIELD_MFA_MODE` | String | `oidc_claim` | Privileged MFA verification mode: `oidc_claim` (verified `amr`/`mfa` JWT claims), `hmac_stepup`, or `dev_relaxed` (non-prod only). |
| `GOVSHIELD_MFA_STEPUP_SECRET` | String | *(secret)* | 32+ char HMAC secret used to sign/verify `X-GovShield-MFA-Assertion` step-up headers. |
| `GOVSHIELD_STRICT_TENANT_MEMBERSHIP` | Boolean | `true` | Enforces explicit server-side tenant membership records for non-super-admin access. |
| `GOVSHIELD_DATA_DIR` | String | `.govshield-data` | Server filesystem directory storing hash-chained identity governance records, sovereign backup snapshots, and tenant bulletins. |
| `GOVSHIELD_BACKUP_KEY_VERSION` | String | `kv-sovereign-v1` | Sovereign encryption key identifier recorded on generated backup artifacts. |
| `GOVSHIELD_AI_PROVIDER` | String | `gemini` | Sovereign AI gateway provider (`gemini` \| `ollama` \| `vllm`). |
| `GOVSHIELD_AI_BASE_URL` | String | *(optional)* | Enclave endpoint URL for self-hosted `ollama` or `vllm`. |
| `GOVSHIELD_AI_MODEL` | String | *(optional)* | Model identifier for sovereign enclave inference. |
| `GOVSHIELD_AI_ALLOWED_HOSTS` | String | `127.0.0.1,localhost,...` | SSRF allowlist for local AI inference hosts. |
| `GOVSHIELD_ATTESTATION_KEY` | String | *(optional)* | 16+ char HMAC key for signing live compliance attestation reports. |
| `SMTP_HOST` / `PORT` / `USER` / `PASS` | String | *(optional)* | Sovereign SMTP relay settings for `POST /api/contact`. |

---

## 3. Corporate Website (`apps/corporate-web/.env.example`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `PORT` | Number | `3000` | Port for the standalone Next.js corporate application. |
| `NODE_ENV` | String | `development` | Node runtime environment (`development`, `production`, `test`). |
| `NEXT_PUBLIC_APP_URL` | String | `http://localhost:3000` | Canonical public URL used for absolute canonical links and OG tags. |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | String | `bn` | Default site locale (`bn` for Bengali, `en` for English). |
| `CONTACT_RATE_LIMIT_MAX` | Number | `5` | Maximum contact form submissions permitted per IP in window. |
| `CONTACT_RATE_LIMIT_WINDOW_MS` | Number | `3600000` | Sliding window duration in milliseconds (1 hour). |
| `SECURITY_CONTACT_EMAIL` | String | `security@govshield.ai` | Target email for responsible disclosure and security alerts. |

---

## 4. Enterprise Security Console (`apps/console`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `CONSOLE_PORT` | Number | `3001` | Dedicated listening port for the Enterprise Security Console. |
| `NEXT_PUBLIC_API_BASE_URL` | String | `http://localhost:8000/v1` | Base URL for the Sovereign FastAPI Control Plane. |
| `OIDC_ISSUER` | String | `https://auth.govshield.bd/realms/govshield-sovereign` | Enterprise Keycloak / Sovereign OIDC issuer URL. |
| `OIDC_CLIENT_ID` | String | `govshield-console` | Registered OIDC Client ID. |
| `OIDC_REDIRECT_URI` | String | `http://localhost:3001/auth/callback` | OAuth 2.0 / OIDC callback endpoint. |
| `OIDC_SCOPES` | String | `openid profile email roles` | Requested OIDC scopes. |
| `SESSION_SECRET` | String | *(required in prod)* | Cryptographic seed for server-side CSRF cookie signing. |

---

## 5. Sovereign Backend Control Plane (`services/api`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `API_PORT` | Number | `8000` | FastAPI service listening port. |
| `DATABASE_URL` | String | `postgresql://govshield:secret@localhost:5432/govshield_core` | Primary PostgreSQL + TimescaleDB connection URI. |
| `REDIS_URL` | String | `redis://localhost:6379/0` | High-speed cache and distributed rate-limit/queue store. |
| `NATS_URL` | String | `nats://localhost:4222` | NATS JetStream cluster connection URI for event distribution. |
| `WORM_STORAGE_PATH` | String | `/var/log/govshield/worm` | File-system mount path for immutable WORM SHA-256 audit logs. |
| `SIGMA_RULES_DIR` | String | `./rules/sigma` | Local directory containing verified Sigma detection rule definitions. |
| `PQC_BACKEND_ENABLED` | Boolean | `true` | Enables post-quantum signature verification algorithms (ML-DSA / ML-KEM). |
