# Deployment Guide — GovShield AI Platform & Corporate Website

Updated: 15 December 2026

---

## 1. Choosing the Target Deployment Unit (`ADR-008`)

Refer to `docs/adr/ADR-008-canonical-sovereign-production-control-plane.md` and the **Top-Level Application Matrix** in `README.md`. Production environments follow strict trust-zone separation:
1. **Canonical Sovereign Production Stack — Track A (`infrastructure/helm/govshield-platform`)**: Deployed with `values.yaml` + `values-production.yaml` (or `values-airgapped.yaml` for air-gapped enclaves) — TimescaleDB + PgBouncer (`:6432`), Redis, NATS JetStream (TLS), MinIO WORM, Keycloak OIDC (HTTPS `:8443`), Vault External Secrets, FastAPI Control Plane (`:8000`), Go Ingest Gateway (`:8081` mTLS intake, `:9091` internal admin/metrics), and Enterprise Console (`:3001`).
2. **Standalone Corporate Website (`apps/corporate-web`)** — Zone 1 public web portal (fail-closed `POST /api/contact` requires SMTP relay in production).
3. **Development & Reference Preview Portal — Track B (`server.ts` + `dist/`)** — Integrated Express + Vite workspace (`PORT=3000`) for rapid UI preview and local development. Do not deploy Track B or legacy `infrastructure/k8s/production-stack.yaml` as the sovereign SOC control plane.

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

### B. Standalone Corporate Website (`apps/corporate-web/`)
Copy `apps/corporate-web/.env.example` to `.env` inside `apps/corporate-web/` and configure `NEXT_PUBLIC_SITE_URL` plus optional server-side `SMTP_*` relay credentials.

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

### B. Canonical Sovereign Production Stack (Helm + Migrations 001–017)
```bash
# 1. Run pre-flight repository & digest checks
bash infrastructure/scripts/verify-production-release.sh --require-digests \
  --api-digest sha256:<verified-api-digest> \
  --ingest-digest sha256:<verified-ingest-digest> \
  --console-digest sha256:<verified-console-digest>

# 2. Apply idempotent PostgreSQL/TimescaleDB migrations with pre-migration snapshot
GOVSHIELD_PRE_MIGRATION_BACKUP=1 DATABASE_URL="postgresql://..." ./database/migrate.sh

# 3. Deploy hardened Helm release (enables ExternalSecrets, PgBouncer, NATS TLS, DR CronJob)
helm upgrade --install govshield infrastructure/helm/govshield-platform \
  -n govshield-system --create-namespace \
  -f infrastructure/helm/govshield-platform/values.yaml \
  -f infrastructure/helm/govshield-platform/values-production.yaml \
  --set api.image.digest=sha256:<verified-api-digest> \
  --set ingest.image.digest=sha256:<verified-ingest-digest> \
  --set console.image.digest=sha256:<verified-console-digest> \
  --atomic --wait --timeout 10m
```
For single-host local evaluation / pilot staging via Docker Compose:
```bash
docker compose -f infrastructure/docker/docker-compose.platform.yml up --build -d
```

### C. Root Workspace Development / Reference Build (Track B)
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
- Confirm `GET /` redirects to `/bn` (standalone `apps/corporate-web`) or opens `/en` (Track B preview), and `/en/docs` / `/bn/docs` render cleanly with zero external CDN requests.
- Confirm `POST /api/contact` enforces Zod validation, CSRF header (`X-GovShield-Request: 1`), and distributed rate limiting.
- Verify `docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md` and `PROJECT_STATUS.md` Gate 3 host checks (9/9 CI jobs green, live K8s/Redis/DB/PgBouncer connectivity, timed DR backup/restore drill, 24h load soak, eBPF kernel attach on Linux 5.8+, external VAPT) before promoting to sovereign production.
