# GovShield AI — Module Dependency & Service Communication Map (Phase 1)

**Canonical Control Plane (`ADR-008`):** Track A Sovereign Platform  
**Secondary / Legacy Hybrid Portal:** Track B Root Express + React SPA (`server.ts`, `src/`)

---

## 1. End-to-End Telemetry & Control-Plane Data Flow

```text
+-----------------------------------+      mTLS 1.3 (:8081)      +-------------------------------+
| Endpoint Collectors               |--------------------------->| Go Ingest Gateway             |
| - Linux eBPF (agents/linux-*)     |  SPIFFE SAN + OCSF v1.1    | services/ingest (:8081/:9091) |
| - Windows ETW (agents/windows-*)  |  Disk Spool + Sig + Token  | - Admin Probes/Metrics :9091  |
+-----------------------------------+                            +---------------+---------------+
                                                                                 | NATS TLS (:4222)
                                                                                 v
+-----------------------------------+                            +-------------------------------+
| Warm/Cold Telemetry Tier          |   dual_write / batch       | NATS JetStream Cluster        |
| ClickHouse (001_telemetry_*.sql)  |<-------------+             | 3-Replica Raft / Supercluster |
| MinIO S3 Object Lock (WORM)       |              |             +---------------+---------------+
+-----------------------------------+              |                             |
                                                   |                             v
+-----------------------------------+   HTTPS /    |             +-------------------------------+
| Sovereign AI Enclave              |   Strict     |             | Decoupled Correlator Fleet    |
| Ollama / vLLM / Approved Provider |<--+ Allowlist|             | services/api/app/workers/     |
| Advisory Only (4-Eyes Enforced)   |   |          |             | correlator_main.py (:9092)    |
+-----------------------------------+   |          |             +---------------+---------------+
                                        |          |                             | PgBouncer (:6432)
+-----------------------------------+   |          |                             v
| Enterprise Console (Next.js 15)   |   |          |             +-------------------------------+
| apps/console (:3001)            |---+----------+------------>| Core Control Plane API        |
| - PKCE OIDC + AES-256-GCM BFF     |   HTTPS Bearer JWT         | services/api/app/main.py      |
| - 128-bit Nonce CSP + Merkle UI   |   (Keycloak RS256/ES256)   | (:8000) -> TimescaleDB 16 RLS |
+-----------------------------------+                            +-------------------------------+
```

---

## 2. Module Ownership & Dependency Matrix

| Module Path | Language / Runtime | Upstream Dependencies | Downstream Consumers | Environment Isolation |
|---|---|---|---|---|
| `agents/linux-endpoint` | Go 1.23 + C (`libbpf` CO-RE) | Linux kernel `>= 5.8` BTF (`tracepoint/sched_process_exec`, `connect`) | `services/ingest:8081` (mTLS) | DaemonSet / Host systemd |
| `agents/windows-endpoint` | Go 1.23 (WiX v4 MSI) | Windows Event Log / Sysmon XML (`sysmon-passive-config.xml`), local FIM | `services/ingest:8081` (mTLS) | Windows GPO / MSI `LocalService` |
| `services/ingest` | Go 1.23 | NATS JetStream (`:4222`), Client SPIFFE mTLS CA | `nats-consumer` / `govshield-correlator` | Public ingress `:8081`, internal `:9091` |
| `services/api` | Python 3.11 + FastAPI | PgBouncer/TimescaleDB (`001`–`016`), Redis (JTI/SID + RL), NATS, Keycloak JWKS, ClickHouse | `apps/console` BFF, Prometheus `:8000/metrics` | API (`NATS_CONSUMER=false`) + Correlator (`:9092`) |
| `apps/console` | Next.js 15 + React 19 | Keycloak OIDC PKCE, `services/api` (`:8000`), AES-256-GCM cookie secret | SOC Analysts, Forensic Leads, CISOs | Internal VPN / Zero-Trust Ingress |
| `apps/corporate-web` | Next.js 15 + React 19 | Optional SMTP relay (`/api/contact` fail-closed `503`) | Public internet users (`bn`/`en`) | Public DMZ isolated from SOC plane |
| `src/` + `server.ts` | TypeScript + Node 22 + Express | Firebase Auth + Firestore (`firestore.rules`), Express `/api/v1/*` | Hybrid Command Portal (`/command`, `/console`, `/docs`) | Root workspace SPA + API |
| `infrastructure/helm/govshield-platform` | Helm v3 | All Track A images (`@sha256:`), Vault ExternalSecrets, Cert-Manager | Kubernetes 3-Node HA & Multi-DC clusters | `values.yaml`, `values-production.yaml`, `values-airgapped.yaml`, `values-multidc.yaml` |

---

## 3. Security & Governance Boundaries

1. **Public vs. Privileged Network Isolation:** `apps/corporate-web` has zero network access to TimescaleDB, NATS JetStream, Redis, or ClickHouse.
2. **Database Tenant Isolation:** Every multi-tenant PostgreSQL table uses `FORCE ROW LEVEL SECURITY` with explicit `USING` and `WITH CHECK` policies (`001`–`016`, non-superuser `NOBYPASSRLS` role `govshield_app`); ClickHouse enforces `ROW POLICY govshield_tenant_isolation`.
3. **Human Accountability Gate:** AI Rule Builder & Forensic Studio outputs are strictly advisory. Rule publication, SOAR playbooks, and endpoint isolation require 4-eyes MFA-verified human approval.
4. **Canonical Companion Document:** See `docs/architecture/ARCHITECTURE_AND_DEPENDENCY_MAP.md` for full verification status taxonomy.
