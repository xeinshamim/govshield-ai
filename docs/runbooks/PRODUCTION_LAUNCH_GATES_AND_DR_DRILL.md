# GovShield AI — Production Launch Gates, DR Drill & Soak Test Runbook

**Status:** Operational SOP (Required prior to Controlled Pilot → Production promotion)  
**Applies To:** Track A Canonical Sovereign Stack (`ADR-008` — Helm `infrastructure/helm/govshield-platform` with `values-production.yaml` or `values-airgapped.yaml`)

This runbook covers the external infrastructure and hardware verification gates that cannot be executed inside an isolated source-code sandbox and MUST be completed with recorded evidence before production go-live.

---

## Gate 1 — Full CI Platform Workflow Verification (GitHub Actions)

Trigger `.github/workflows/ci-platform.yml` on the release candidate commit and verify **all CI jobs pass with exit code `0`**:

1. `root-workspace` — TypeScript `tsc --noEmit`, Vite bundle build, `firestore.rules` ESLint, `49+` Node tests.
2. `postgres-migrations-and-rls` — Live PostgreSQL 16 + TimescaleDB container executing `database/migrate.sh` (`001`–`013`), verifying `0` locked-out RLS tables, `0` NULL `WITH CHECK` policies, cross-tenant `INSERT`/`UPDATE` rejection, and `verify_audit_worm_chain()`.
3. `corporate-web` — Clean `npm ci`, typecheck, unit tests (incl. fail-closed `503` SMTP), production Next.js standalone build.
4. `enterprise-console` — Clean `npm ci`, typecheck, unit tests (incl. `MED-01` redirect URI fail-closed, `MED-06` nonce CSP, RFC 6962 Merkle verifier), production Next.js standalone build.
5. `python-api` — Bytecode compileall, `66+` unit tests (OIDC JTI/SID back-channel logout, NATS concurrent batch, rate-limiter XFF, chunked WORM verifier, RFC 6962 batch Merkle anchoring, Phase 2B Windows telemetry + deploy pack, Phase 2C ClickHouse/Multi-DC), and in-process load benchmark.
6. `helm-and-airgap` — `helm lint` + `helm template` across `values.yaml`, `values-production.yaml`, `values-airgapped.yaml`, `values-south-asia.yaml`, `values-gcc.yaml`, and `values-multidc.yaml`, zero `0.0.0.0/0` egress check, `verify-production-release.sh`, and dry-run DR/air-gap scripts.
7. `go-services` — `go vet ./...`, `go test -race ./...`, reproducible CGO-free builds for `services/ingest` (`:8081` mTLS + `:9091` admin), `agents/linux-endpoint`, and `agents/windows-endpoint` (`GOOS=windows GOARCH=amd64`), plus `SHA256SUMS` provenance.
8. `ebpf-sensor-compile` — `clang -target bpf` CO-RE compilation of `govshield_sensor.bpf.c` and `gcc -lbpf` compilation of `govshield_ebpf_bridge.c`.
9. `windows-msi-package` — `windows-latest` PowerShell AST syntax parse of `install-govshield-windows-agent.ps1` and WiX v4 build of `govshield-windows-agent-amd64.msi` (sign with sovereign Authenticode certificate prior to GPO rollout).
10. `supply-chain-scan` — Trivy filesystem & IaC scan (`CRITICAL,HIGH`, `exit-code: 1`).

---

## Gate 2 — Immutable Image Digest Pinning & Cosign Verification (`LOW-01`)

Before approving `.github/workflows/cd-release-rollback.yml`:

1. Pull the verified container digests built by `.github/workflows/devsecops-pipeline.yml`:
   ```bash
   API_DIGEST=$(crane digest registry.govshield.local:5000/govshield/api:vX.Y.Z)
   INGEST_DIGEST=$(crane digest registry.govshield.local:5000/govshield/ingest:vX.Y.Z)
   CONSOLE_DIGEST=$(crane digest registry.govshield.local:5000/govshield/console:vX.Y.Z)
   ```
2. Verify Cosign signatures and CycloneDX SBOM attestations against the sovereign trust root:
   ```bash
   cosign verify --key /etc/govshield/cosign.pub "registry.govshield.local:5000/govshield/api@${API_DIGEST}"
   cosign verify --key /etc/govshield/cosign.pub "registry.govshield.local:5000/govshield/ingest@${INGEST_DIGEST}"
   cosign verify --key /etc/govshield/cosign.pub "registry.govshield.local:5000/govshield/console@${CONSOLE_DIGEST}"
   ```
3. Run the release pre-flight gate with `--require-digests`:
   ```bash
   bash infrastructure/scripts/verify-production-release.sh --require-digests \
     --api-digest "${API_DIGEST}" \
     --ingest-digest "${INGEST_DIGEST}" \
     --console-digest "${CONSOLE_DIGEST}"
   ```

---

## Gate 3 — Live 3-Node Staging DR Backup & Restore Drill (RPO/RTO Evidence)

Execute on a dedicated 3-node K3s/Kubernetes staging cluster with live TimescaleDB + PgBouncer, NATS JetStream (`replicas: 3`, TLS), Redis, MinIO WORM, Keycloak (HTTPS `:8443`), and Vault External Secrets:

1. **Seed Reference State:** Onboard a test tenant via `infrastructure/pilots/onboard-pilot-tenant.sh`, ingest ≥ 1,000 OCSF events, triage ≥ 5 alerts, and record baseline `COUNT(*)` and WORM chain head hash:
   ```bash
   psql "${DATABASE_URL}" -c "SELECT tenant_id, COUNT(*) FROM audit_logs GROUP BY tenant_id;"
   psql "${DATABASE_URL}" -c "SELECT * FROM verify_audit_worm_chain('11111111-1111-4111-8111-111111111111');"
   ```
2. **Execute Encrypted Sovereign Backup (T0):**
   ```bash
   DR_ENCRYPTION_MODE=age AGE_RECIPIENT="<sovereign-age-pubkey>" \
     bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield-drill
   ```
   Verify `SHA256SUMS`, `.age` encrypted archives, and manifest timestamp.
3. **Simulate Clean-Room Recovery (T1 → T2):** Provision an isolated target namespace/PostgreSQL instance and execute:
   ```bash
   AGE_IDENTITY_FILE="/etc/govshield/dr-age.key" \
     bash infrastructure/dr/restore-sovereign-state.sh /var/backups/govshield-drill/latest
   ```
4. **Verify Cryptographic & Operational Integrity:**
   - Re-run `database/migrate.sh` (must report `Applied: 0, Locked-out RLS tables: 0, NULL WITH CHECK policies: 0`).
   - Confirm `verify_audit_worm_chain(...)` returns `valid = true` with matching `checked_entries`, and verify batch Merkle anchors (`POST /api/v1/audit/merkle/verify`) if enabled.
   - Confirm `govshield-api` `/api/v1/readyz` returns `200`, `govshield-ingest` `:9091/metrics` returns `200`, `govshield-correlator` `:9092/readyz` returns `200`, and Console login + alert triage succeed.
   - For **Multi-DC (`values-multidc.yaml`)** deployments: apply `database/clickhouse/001_telemetry_events.sql`, verify `ROW POLICY govshield_tenant_isolation` rejects cross-tenant `SELECT`, confirm NATS Supercluster gateway/leafnode TLS (`infrastructure/nats/nats-supercluster.conf`) failover across primary/peer sites, and check `govshield_telemetry_cold_tier_errors_total == 0`.
   - Record measured **RPO** (target ≤ 6 hours per CronJob schedule) and **RTO** (target ≤ 60 minutes) in the release sign-off ticket.

---

## Gate 4 — 24-Hour Networked Load Soak & PgBouncer Saturation Check

1. Run the API/Ingest load benchmark against the live PgBouncer + TimescaleDB + Redis stack:
   ```bash
   python3 services/api/benchmarks/load_benchmark.py \
     --http-target http://127.0.0.1:8081/v0/ingest \
     --events 5000 --tenants 3 --workers 16 --duration-seconds 3600
   ```
2. Run sustained mTLS ingestion load against `govshield-ingest:8081` across at least 3 replicas and observe:
   - `pg_stat_activity` active connections stay strictly below PostgreSQL `max_connections` (PgBouncer `defaultPoolSize=40`, `maxClientConn=1000`).
   - NATS JetStream consumer lag remains bounded (`< 1,000` pending messages) with `max_concurrency` batch processing and ClickHouse `dual_write` keeping `govshield_telemetry_cold_tier_errors_total == 0`.
   - API p95 latency `< 300ms`, 5xx error rate `< 0.1%`, zero OOMKills across all pods.

---

## Gate 5 — Linux Endpoint eBPF BTF Validation & External VAPT Sign-Off

1. **Linux Kernel BTF Matrix:** Validate `govshield-agent` + `govshield-ebpf-bridge` + `govshield_sensor.bpf.o` on target sovereign Linux distributions (Ubuntu 22.04/24.04 LTS, RHEL/Rocky 9, Debian 12 — kernel `≥ 5.8` with `CONFIG_DEBUG_INFO_BTF=y`):
   - Verify `execve` and `connect` ring-buffer events flow end-to-end into `security_events`.
   - Verify clean shutdown (`SIGTERM`) flushes disk spool within the 5-second grace deadline.
   - Confirm CPU overhead `< 2%` and RSS `< 64 MiB` under steady load.
   - *Future ABI Item:* Expanding the 312-byte eBPF C/Go binary struct for multi-argument `argv` and IPv6 sockets requires coordinated updates to `govshield_sensor.bpf.c`, `govshield_ebpf_bridge.c`, and `internal/ebpf/consumer.go` validated by `clang` + `go test -race`.
2. **External VAPT:** Complete accredited third-party grey-box penetration test covering Keycloak OIDC PKCE + Back-Channel Logout 1.0, Console nonce CSP, Go Ingest mTLS cert-to-tenant binding, and PostgreSQL RLS cross-tenant isolation before promoting from Controlled Pilot to National Production.
