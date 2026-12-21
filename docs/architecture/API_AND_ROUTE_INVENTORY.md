# GovShield AI — API & Route Inventory

**Last Verified From Source:** 2026-12-20  
**Total Verified HTTP Routes Across Repository:** **199** (`24` Track A FastAPI + `5` Track A Go Ingest + `18` Track A Console BFF + `2` Track A Corporate Web + `150` Track B Express)  
**Companion Specifications:** `docs/api/openapi.yaml`, `docs/API_DOCUMENTATION.md`

---

## 1. Track A — Control Plane API (`services/api/app/main.py` — 24 Routes)

| Method | Path | Domain | Auth / Security Control |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Health | Public minimal probe |
| `GET` | `/api/v1/livez` | Liveness | K8s liveness probe |
| `GET` | `/api/v1/readyz` | Readiness | DB / dependency readiness probe |
| `GET` | `/api/v1/metrics` | Observability | Token-gated / fail-closed Prometheus scrape |
| `GET` | `/api/v1/rules` | Detection | OIDC JWT + RBAC (`viewer`+) |
| `POST` | `/api/v1/events/ingest` | Telemetry | OIDC JWT / Ingest token + schema validation |
| `GET` | `/api/v1/alerts` | SOC Alerts | OIDC JWT + Tenant ABAC + RLS |
| `PATCH` | `/api/v1/alerts/{alert_id}/triage` | SOC Alerts | OIDC JWT + Analyst RBAC + WORM audit |
| `GET` | `/api/v1/events/stream` | Streaming | OIDC JWT + Tenant-scoped SSE |
| `POST` | `/api/v1/alerts/{alert_id}/analyze` | Local AI | OIDC JWT + Prompt Sanitizer + Kill-Switch + Advisory Grounding |
| `GET` | `/api/v1/audit/logs` | WORM Audit | OIDC JWT + Auditor/Admin RBAC + Tenant RLS |
| `GET` | `/api/v1/audit/verify-chain` | WORM Audit | OIDC JWT + Hash-chain verifier |
| `POST` | `/api/v1/audit/merkle/verify` | WORM Audit | OIDC JWT + Merkle inclusion proof verification |
| `GET` | `/api/v1/pilots/report` | Pilot Ops | OIDC JWT + Tenant KPI & Gate G6 report |
| `GET` | `/api/v1/compliance/iso27001` | Governance | OIDC JWT + ISO 27001 evidence readiness |
| `POST` | `/api/v1/licensing/verify` | Licensing | OIDC JWT + HMAC-SHA256 offline license verification |
| `POST` | `/api/v1/approvals/requests` | 4-Eyes Approval | OIDC JWT + MFA + Persistent DB backing |
| `POST` | `/api/v1/approvals/{approval_id}/decide` | 4-Eyes Approval | OIDC JWT + MFA + Separation-of-Duties (non-requester) |
| `POST` | `/api/v1/approvals/{approval_id}/execute` | 4-Eyes Approval | OIDC JWT + MFA + Approved/Unexpired check |
| `POST` | `/api/v1/auth/revoke` | Identity | OIDC JWT + Admin/Self JTI/SID revocation |
| `POST` | `/api/v1/auth/backchannel-logout` | Identity | Signed OIDC logout token (Keycloak) |
| `GET` | `/api/v1/ai/kill-switch/status` | AI Governance | OIDC JWT + Kill-switch hierarchy status |
| `POST` | `/api/v1/ai/kill-switch/global` | AI Governance | OIDC JWT + Platform Admin + MFA + WORM audit |
| `POST` | `/api/v1/ai/kill-switch/scoped` | AI Governance | OIDC JWT + Admin + MFA + Scoped kill-switch |

---

## 2. Track A — Go Telemetry Ingest Gateway (`services/ingest/cmd/ingest/main.go` — 5 Routes)

| Listener Port | Method | Path | Security Control |
| :--- | :--- | :--- | :--- |
| `:8081` (Public Ingest) | `POST` | `/v0/ingest` | Fail-closed mTLS 1.3 SPIFFE SAN cert-to-tenant binding (or `GOVSHIELD_INGEST_SHARED_TOKEN`), EventV0 schema validation |
| `:8081` (Public Ingest) | `POST` | `/v0/ingest/batch` | Same as above + gzip decompression bounds + dedup |
| `:9091` (Internal Admin) | `GET` | `/healthz` | Internal network-policy isolated probe |
| `:9091` (Internal Admin) | `GET` | `/readyz` | NATS JetStream connectivity readiness |
| `:9091` (Internal Admin) | `GET` | `/metrics` | Internal Prometheus telemetry metrics |

---

## 3. Track A — Enterprise SOC Console BFF (`apps/console/src/app/api/` — 18 Routes)

- **OIDC Auth & Session (`6` routes):** `GET /api/auth/login`, `GET /api/auth/callback`, `GET /api/auth/session`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/backchannel-logout` (PKCE `S256`, AES-256-GCM encrypted `HttpOnly` cookie, immediate SID/SUB revocation).
- **Console BFF Proxy (`11` routes):** `GET /api/console/status`, `GET /api/console/alerts`, `PATCH /api/console/alerts/[alertId]/triage`, `POST /api/console/alerts/[alertId]/analyze`, `GET /api/console/rules`, `GET /api/console/audit`, `POST /api/console/audit/merkle/verify`, `GET /api/console/pilots/report`, `GET /api/console/compliance/iso27001`, `POST /api/console/licensing/verify`, `GET,POST /api/console/ai-kill-switch` (strict SSRF upstream allowlist + `verifyConsoleMutationOrigin` anti-CSRF).
- **Health (`1` route):** `GET /api/health`.

---

## 4. Track A — Corporate Website (`apps/corporate-web/src/app/api/` — 2 Routes)

- `POST /api/contact` — Zod schema validation, CR/LF header injection rejection, sliding-window rate limiter, fail-closed `503` in production when SMTP is unconfigured.
- `GET /api/health` — Minimal health response.
- **Public Localized Pages (26 static routes):** `/en/*` and `/bn/*` marketing, architecture, security, legal, and whitepaper routes.

---

## 5. Track B — Hybrid Express Hub (`server.ts` + `src/server/v1Router.ts` — 150 Routes)

- **Root Express Routes (`server.ts` — 10 routes):** `GET /api/health/live`, `GET /api/health`, `GET /api/health/ready`, `GET /api/health/details`, `GET /robots.txt`, `GET /.well-known/security.txt`, `GET /sitemap.xml`, `POST /api/contact`, `POST /api/ai/analyze`, `GET *` (SPA fallback with real `404` on unknown API/static paths and explicit block on `/assets/aistudio`).
- **Versioned API Surface (`src/server/v1Router.ts` — 140 routes under `/api/v1`):**
  - Identity, Session & Readiness (`6`): `/openapi.json`, `/me`, `/session`, `/platform/readiness`, `/auth/step-up/verify`, `/auth/logout`, `/auth/logout-all`
  - Audit & AI Governance (`10`): `/audit/hash-entry`, `/audit/verify-jobs`, `/ai/analysis-requests`, `/ai/governance/audit-inference`, `/ai/governance/list-logs`, `/ai/kill-switch/*` (`status`, `global`, `external-egress`, `model`, `feature`, `agency`, `break-glass/review`)
  - National Asset Registry & Authorization (`3`): `/registry/taxonomy`, `/registry/stage-import`, `/authorizations/evaluate`
  - SOC Core SIEM (`15`): `/siem/pipeline-spec`, `/siem/connectors*`, `/siem/events`, `/siem/ingest`, `/siem/alerts*`, `/siem/correlate`, `/siem/incidents*`, `/siem/mitre-coverage`, `/siem/audit-logs`, `/events/stream`
  - Detection Rule Lifecycle (`13`): `/detections/rules*`, `/detections/test-runs`, `/detections/validate`, `/detections/test-run`, `/detections/ai-draft`, `/detections/sign-release`
  - Digital Forensics & Custody (`20`): `/forensics/cases*`, `/forensics/syntheses/:id/review`, `/forensics/dossiers/:id/verify`, `/forensics/seal-manifest`, `/forensics/custody-hash`, `/forensics/verify-custody`, `/forensics/ai-synthesize`, `/forensics/export-package`
  - Threat Intel, Vulns & SOAR (`8`): `/intel/*`, `/vulnerabilities/score-risk`, `/soar/*`
  - Governance, Sector, OT & PQC (`21`): `/governance/*` (`executive-summary`, `attestations*`, `policies`, `data-classification`, `risks*`), `/sector/*` (`profiles*`, `ot-observations`, `pqc-assets`, `evaluate-compliance`, `ot-passive-evaluate`, `assess-pqc`)
  - Live Inspection Tools (`7`): `/live/*` (`inspect-surface`, `inspect-asn`, `scan-sbom`, `check-hibp-pwned`, `analyze-media`, `compliance-attestation`, `runtime-stack`)
  - Roles, Break-Glass, Operations, Docs, Cases, ASM, Critical Actions & Devices (`37`): `/roles/requests`, `/admin/roles*`, `/admin/break-glass*`, `/admin/sessions/revoke`, `/operations/backups*`, `/operations/bulletins*`, `/docs/*`, `/cases/*`, `/asm/*`, `/critical-actions/*`, `/devices*`
- **Security Posture on Track B `/api/v1/*`:** Fail-closed `401` RFC 9457 Problem Details when unauthenticated, role-level RBAC + MFA step-up on privileged mutations, Redis-backed multi-replica session revocation (`503` fail-closed), idempotency key conflict detection (`409`), and tenant-scoped SSE streaming.
