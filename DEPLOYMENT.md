# Deployment Guide — GovShield AI Platform & Corporate Website

Updated: 14 December 2026

---

## 1. Choosing the Target Deployment Unit

Refer to the canonical **Top-Level Application Matrix** in `README.md`. Production environments support three primary deployment topologies:
1. **Standalone Corporate Website (`apps/corporate-web`)** — Zone 1 public web portal.
2. **Unified Workspace Server (`server.ts` + `dist/`)** — Full-stack Express + Vite preview/control portal (`PORT=3000`).
3. **Full Sovereign Platform (`infrastructure/docker/docker-compose.platform.yml` or Helm)** — TimescaleDB, Redis, NATS JetStream, MinIO WORM, Keycloak OIDC, Vault, FastAPI Control Plane (`:8000`), Go Ingest (`:8080`), and Console (`:3001`).

---

## 2. Environment Configuration

### A. Root Express + Vite Control Server (`.env`)
Copy `.env.example` to `.env` and set production safeguards:
- `REDIS_URL="redis://..."` and `GOVSHIELD_ALLOW_LOCAL_RATE_LIMITER="false"`
- `GOVSHIELD_RATE_LIMIT_FAIL_POLICY="closed"`
- `GOVSHIELD_MFA_MODE="oidc_claim"` (or `"hmac_stepup"` with a 32+ char `GOVSHIELD_MFA_STEPUP_SECRET`)
- `GOVSHIELD_STRICT_TENANT_MEMBERSHIP="true"`
- `GOVSHIELD_INITIAL_ADMIN_UIDS="<verified-operator-uid>"` (never email addresses)
- `GOVSHIELD_DATA_DIR="/var/lib/govshield/data"` (mounted on persistent encrypted volume)

### B. Standalone Corporate Website (`apps/corporate-web/.env`)
Copy `apps/corporate-web/.env.example` to `apps/corporate-web/.env` and configure `NEXT_PUBLIC_SITE_URL` plus optional server-side `SMTP_*` relay credentials.

---

## 3. Build & Deployment Commands

### A. Standalone Corporate Web (Next.js Standalone)
```bash
cd apps/corporate-web
npm ci
npm run typecheck
npm test
npm run build
npm run start
```
Or via hardened container (`docker-compose.yml`, non-root UID `1001`, `read_only: true`, `cap_drop: [ALL]`):
```bash
docker compose up --build -d
```

### B. Full Sovereign Platform Stack
```bash
docker compose -f infrastructure/docker/docker-compose.platform.yml up --build -d
```

### C. Root Workspace Production Build
```bash
npm install
npm run lint
npx eslint firestore.rules
npm test
npm run build
npm start
```

---

## 4. Air-Gapped On-Premises Transfer & Verification

Use the verified air-gap scripts under `infrastructure/airgap/`:
```bash
# 1. On connected staging host: build reproducible bundle + SHA256SUMS + SBOM
bash infrastructure/airgap/build-airgap-bundle.sh /var/tmp/govshield-airgap-bundle

# 2. Transfer via approved offline medium under two-person custody

# 3. Inside air-gapped enclave: verify signatures/checksums prior to loading
bash infrastructure/airgap/verify-airgap-bundle.sh /mnt/usb/govshield-airgap-bundle
```

---

## 5. Post-Deployment Verification Checklist

- Confirm `GET /api/health` returns HTTP `200` with `rateLimiter.readyForMultiReplica: true` (when `REDIS_URL` is configured).
- Confirm `GET /` redirects to `/bn` and `/en/docs` / `/bn/docs` render cleanly with zero external CDN requests.
- Confirm `POST /api/contact` enforces Zod validation, CSRF header (`X-GovShield-Request: 1`), and distributed rate limiting.
- Verify `PROJECT_STATUS.md` Gate 3 host checks (live K8s/Redis/DB connectivity, eBPF kernel attach on Linux 5.8+, Lighthouse ≥ 90, VAPT) before marking environments `LIVE_VERIFIED` or `ACCEPTED`.
