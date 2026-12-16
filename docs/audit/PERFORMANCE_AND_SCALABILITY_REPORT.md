# GovShield AI — Performance & Scalability Report

- **Audit Date:** 2026-12-16
- **Local Verification Status:** Repeatable Endurance Harness Created + 3s Local Dev-Server Smoke **`PASS`** | 60-Minute Staging Endurance & Burst Test **`BLOCKED` (No Live Staging Cluster)**

## 1. Repeatable Staging Load, Burst & Endurance Harness (Phase 7)
Created `infrastructure/benchmarks/staging_endurance_test.py` (Python 3 stdlib only, zero external dependencies):
- Configurable `--base-url`, `--duration-seconds` (`3600` for 60-minute staging endurance), `--concurrency`, `--burst-multiplier`, `--mode` (`health` | `fastapi_health` | `api_mixed`), `--bearer-token`, and `--output-json`.
- Emits steady-state RPS, p50/p95/p99/max latency, status code distribution, 429 rate-limit count, 5xx/transport error rate, burst phase metrics, and post-burst recovery health check.
- Automatically labels runs against `localhost`/`127.0.0.1` or `<3600s` as `LOCAL_OR_SHORT_SMOKE_NOT_STAGING_ENDURANCE` so local tests can never be misconstrued as staging capacity proof.

## 2. Observed Local 3-Second Dev-Server Smoke Results (NOT Staging/Production Capacity)
Command: `python3 infrastructure/benchmarks/staging_endurance_test.py --base-url http://127.0.0.1:3000 --duration-seconds 3 --concurrency 10 --burst-multiplier 2`

| Phase | Duration | Concurrency | Total Requests | RPS | p50 (ms) | p95 (ms) | p99 (ms) | 5xx Error Rate | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Steady State (`/api/health`) | 3.020s | 10 | 2,861 | 947.27 | 8.669 | 22.271 | 31.314 | 0.0% | `2861 x 200 OK` |
| 2x Burst (`/api/health`) | 1.025s | 20 | 833 | 812.39 | 21.163 | 38.146 | 51.094 | 0.0% | `833 x 200 OK` |
| Post-Burst Recovery | — | 1 | 1 | — | 1.750 | — | — | 0.0% | `200 OK` |

**Honest Capacity Boundary:** These numbers reflect single-container local Node.js Express `/api/health` handling only and MUST NOT be extrapolated to staging, production, or national-scale telemetry EPS. Controlled Pilot approval requires executing a full **60-minute staging endurance + burst test** against a live 3-node Kubernetes staging cluster with PostgreSQL 16, PgBouncer, NATS JetStream, and Correlator workers.
