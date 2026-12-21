# GovShield AI — Architecture & Dependency Map

**Last Reconciled:** 2026-12-21  
**Canonical Sovereign Control Plane (`ADR-008`):** Track A (`services/ingest`, `services/api`, `agents/*`, `apps/console`, `apps/corporate-web`, `database/migrations/001`–`016`)  
**Hybrid Development & Command Hub:** Track B (`server.ts`, `src/`, Firebase Auth + Firestore)  
**Companion Reference:** `docs/architecture/MODULE_DEPENDENCY_MAP.md`, `docs/SOVEREIGN_ENTERPRISE_SRS_ARCHITECTURE.md`, `docs/adr/`

---

## 1. Sovereign System Topology & Trust Boundaries

```text
[PUBLIC DMZ — ZERO ACCESS TO SOC DATA PLANE]
  apps/corporate-web (Next.js 15, :3000, BN/EN, /api/contact fail-closed 503)

[MANAGED ENDPOINTS — PASSIVE BY DEFAULT]
  agents/linux-endpoint  (Go 1.23 + C libbpf CO-RE 312B ringbuf + SHA-256 FIM)
  agents/windows-endpoint (Go 1.23 + passive wevtutil/Sysmon XML + SHA-256 FIM)
          |
          |  mTLS 1.3 (SPIFFE SAN cert-to-tenant binding) + gzip EventV0 (0.1.0)
          v
[INGESTION EDGE]
  services/ingest (Go 1.23, public ingest :8081, internal health/metrics :9091)
          |
          |  NATS TLS (:4222)
          v
[EVENT BACKBONE & TIERED STORAGE]
  NATS JetStream Cluster ──► services/api Correlator Worker (:9092)
                                  ├──► PgBouncer (:6432) ──► PostgreSQL 16 + TimescaleDB (001–016 RLS + WORM)
                                  ├──► ClickHouse Warm/Cold Tier (tenant ROW POLICY)
                                  └──► MinIO S3 Object Lock (WORM forensic artifacts)

[PRIVILEGED SOC CONTROL PLANE — ZERO-TRUST / VPN ONLY]
  apps/console (Next.js 15 BFF, :3001, PKCE S256, AES-256-GCM HttpOnly cookies, nonce CSP)
          |
          |  HTTPS Bearer JWT (Keycloak 26 RS256/ES256 + MFA AAL2 + Redis JTI/SID revocation)
          v
  services/api (Python 3.11 FastAPI, :8000, 24 routes)
          ├──► Redis (distributed rate limit + session/JTI revocation + kill-switch sync)
          └──► Local Sovereign AI Enclave (Ollama / vLLM, strict egress allowlist, advisory only)

[TRACK B — HYBRID WORKSPACE / COMMAND HUB]
  server.ts + src/ (Express 150 routes + React 19 Vite SPA + Firebase Auth/Firestore)
  *Marked with SANDBOX / DEV HUB header guardrail to prevent confusion with live Track A telemetry.*
```

---

## 2. Verified Module Dependency Matrix

| Module | Runtime / Language | Direct Dependencies | Downstream Consumers | Verification Status |
| :--- | :--- | :--- | :--- | :--- |
| `packages/contracts` | JSON Schema / TS | None (zero runtime deps) | `services/ingest`, `services/api`, `agents/*`, `apps/*`, `src/` | `UNIT_TESTED` |
| `agents/linux-endpoint` | Go 1.23 + C (`libbpf`) | Linux 5.8+ BTF (or `/proc` + FIM fallback), local disk spool | `services/ingest:8081` | `IMPLEMENTED` (`go` CI `BLOCKED`) |
| `agents/windows-endpoint` | Go 1.23 (WiX v4 MSI) | `wevtutil.exe` (passive read-only), local FIM, disk spool | `services/ingest:8081` | `IMPLEMENTED` (`go` CI `BLOCKED`) |
| `services/ingest` | Go 1.23 | `github.com/nats-io/nats.go v1.37.0`, mTLS CA | NATS JetStream, Prometheus (`:9091`) | `IMPLEMENTED` (`go.sum` `BLOCKED`) |
| `services/api` | Python 3.11 + FastAPI | TimescaleDB (`001`–`016`), Redis, NATS, Keycloak JWKS, ClickHouse, Local AI | `apps/console`, Prometheus (`:8000/metrics`) | `UNIT_TESTED` (`78/78` stdlib `unittest`) |
| `apps/console` | Next.js 15 + React 19 | Keycloak OIDC PKCE, `services/api`, AES-256-GCM cookie secret | SOC Analysts, Forensic Leads, Platform Admins | `UNIT_TESTED` (`13/13`, `tsc`, `next build`) |
| `apps/corporate-web` | Next.js 15 + React 19 | Optional SMTP relay (`/api/contact`) | Public visitors (`bn`/`en`) | `UNIT_TESTED` (`9/9`, `tsc`, `next build`) |
| `server.ts` + `src/` | Node 22 + Express + React 19 | Firebase Admin/Client SDK, Firestore (`firestore.rules`), optional Redis | Track B Hub, Command Portal, Docs Portal | `UNIT_TESTED` (`87/87` Track B / `109/109` root `npm test`, `tsc`, `vite build`) |
| `database/migrations` | PostgreSQL 16 + TimescaleDB | `database/migrate.sh` (`psql`), `database/tests/run_postgres_rls_tests.sh` | `services/api` | `IMPLEMENTED` (`psql` `BLOCKED`) |
| `infrastructure/helm/govshield-platform` | Helm v3 | All Track A `@sha256:` images, Vault ExternalSecrets, Cert-Manager | Kubernetes 3-node HA / Multi-DC | `IMPLEMENTED` (`helm`/`kubectl` `BLOCKED`) |

---

## 3. Non-Negotiable Architectural Invariants

1. **Strict Public/SOC Isolation:** `apps/corporate-web` never connects to TimescaleDB, NATS, Redis, ClickHouse, or internal SOC APIs.
2. **Historical Migration Immutability:** `database/migrations/001`–`016` are immutable; all future schema changes must be additive forward-only migrations (`017+`).
3. **Tenant Isolation at Every Layer:** PostgreSQL `FORCE ROW LEVEL SECURITY` with non-superuser `NOBYPASSRLS` role (`govshield_app`), ClickHouse tenant `ROW POLICY`, and server-derived tenant claims (never trusting client-supplied tenant headers/bodies).
4. **Advisory-Only AI & Four-Eyes Human Control:** AI components never execute autonomous containment, host isolation, OT actions, or rule deployment; all high-impact operations require MFA-verified four-eyes approval (`human_approval_requests` / `critical-actions`).
5. **Passive OT/SCADA Default:** Endpoint and OT monitoring default to passive observation only.
