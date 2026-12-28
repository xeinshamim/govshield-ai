# GovShield AI — Reconciled System & Deployment Architecture Map

**Audit Date:** 2026-12-28  
**Authoritative ADR Baseline:** `ADR-008` (Canonical Sovereign Production Control Plane), `ADR-009` (National-Scale Multi-DC, Correlator & Windows Telemetry), `ADR-014` (Supply-Chain & DR Hardening).

---

## 1. Trust Zones & Dual-Track Separation

GovShield AI enforces strict separation between public web surfaces, the sovereign production control plane (**Track A**), and the integrated preview/development hub (**Track B**):

| Trust Zone | Components | Boundary Rules |
|---|---|---|
| **Z1 — Public Edge** | `apps/corporate-web` (Next.js 15, port `3000`) | Zero database/SOC/Keycloak internal access; strict nonce CSP, HSTS, Zod + CSRF + rate-limited `/api/contact`. |
| **Z2 — Sovereign SOC & Operator Plane (Track A)** | `apps/console` (`:3001`, 4 portals), `services/api` (`:8000`, FastAPI), `govshield-correlator` (`:9092`) | Keycloak OIDC PKCE S256 confidential BFF, distributed Redis token revocation, strict RBAC/ABAC, 4-Eyes SOAR human approvals, passive-only OT/SCADA interlock. |
| **Z3 — Telemetry Ingestion Plane** | `agents/linux-endpoint`, `agents/windows-endpoint`, `services/ingest` (`:8081` mTLS, `:9091` internal admin) | Mutual TLS cert-to-tenant binding on `:8081`; metrics/probes isolated on internal `:9091`; bounded O(1) dedup; synchronous NATS JetStream publish. |
| **Z4 — Sovereign Data, Secrets & DR Plane** | PgBouncer (`:6432`) → PostgreSQL 16 / TimescaleDB (`001–022` + `FORCE RLS`), Redis 7, NATS JetStream (TLS `:4222`), MinIO WORM Object Lock, HashiCorp Vault / ExternalSecrets, `govshield/dr-tools` CronJob | Non-superuser `NOBYPASSRLS` runtime DB role, tenant context via `SET LOCAL app.current_tenant_id`, WORM append-only triggers + SHA-256 chain verification, encrypted `age` / Encrypt-then-MAC DR backups. |
| **Track B — Isolated Preview & Dev Hub** | Root Express + Vite (`server.ts`, `src/`, port `3000`, Firestore `ai-studio-d6647d10-2d63-4182-a126-0dd510f15f22`) | Isolated lab/preview portal; supports `/console`, `/command`, `/docs`, `/api/v1/*`, fail-closed `pysigma_worker` boundary. Never exposed as national production SOC plane. |

---

## 2. End-to-End Dependency & Data Flow Graph

```text
[Endpoints: Linux eBPF/FIM & Windows Passive Collector]
        │  TLS 1.3 mTLS (cert-to-tenant binding)
        ▼
[services/ingest (:8081 intake | :9091 admin/metrics)]
        │  TLS NATS JetStream (:4222)
        ▼
[NATS JetStream Cluster (3-node HA / Supercluster)]
        │
        ├──► [govshield-correlator (services/api image, :9092 admin)]
        │          │  PgBouncer (:6432) + Optional ClickHouse cold tier
        │          ▼
        └──► [services/api (FastAPI :8000)] ──► [PgBouncer (:6432)] ──► [PostgreSQL 16 / TimescaleDB (001–022, FORCE RLS, WORM)]
                   │  ├──► [Redis 7 (:6379) — Distributed Revocation & Rate Limits]
                   │  ├──► [MinIO (:9000) — WORM Forensic Object Lock]
                   │  └──► [Keycloak (:8443) — OIDC JWKS / MFA / Refresh Rotation]
                   ▲
        [apps/console (Next.js 15 :3001 — BFF Encrypted HttpOnly Session)]

[Scheduled DR Plane]
[CronJob: govshield-sovereign-dr-backup (govshield/dr-tools:1.0.0)]
        └──► /opt/govshield/dr/backup-sovereign-state.sh + psql verify_audit_worm_chain()
```

---

## 3. Four-Portal Authorization Boundaries (Preserved)
All four operational portals remain strictly segmented by role and tenant scope across both Track A and Track B:
1. **SOC Operations Portal** — SIEM triage, OCSF alerts, incident response, live telemetry.
2. **Forensics & Investigation Portal** — WORM evidence acquisition, custody chains, case sealing.
3. **Detection & SOAR Workbench** — Sigma rule lifecycle, multi-SIEM transpilation, dual-control 4-Eyes approvals.
4. **Executive & National Command Portal (`/command`)** — CISO posture, ISO 27001 attestation, passive OT interlock, PQC readiness, backup vault & restore drills, platform RBAC governance.

---

## 4. Database Architecture (`001–022`)
- **Protected Historical Baseline (`001–016`):** Checksum-locked in `database/migrations/CHECKSUMS.sha256` (immutable; zero retroactive modifications).
- **Additive Extensions (`017–022`):** Independently checksum-locked in `database/migrations/CHECKSUMS_ADDITIVE.sha256` covering enterprise IP/AI FinOps (`017`), portal/module assignments (`018`), assurance evidence (`019`), federated risk benchmarking (`020`), multi-SIEM transpilation (`021`), and SOC RLS hardening (`022`).
- **Verification:** `bash database/verify_migration_checksums.sh` verifies all `22/22` files locally; live replay and zero-orphan `v_rls_policy_audit` checks execute in CI (`postgres-migrations-and-rls`).
