# GovShield AI — Operational Runbooks

Verified Standard Operating Procedures (SOPs) for SOC operators, incident responders, and SRE engineers operating GovShield AI. Every command below references actual scripts, APIs, and manifests present in this repository.

---

## Runbook 1: High-Severity Alert Triage & Four-Eyes Response Approval

### Trigger
- High/Critical alert detected in Enterprise Security Console (`apps/console`) or Prometheus alert `GovShieldMtlsIdentitySpoofingSpike`.

### Procedure
1. **Authenticate via Sovereign SSO (Keycloak MFA)**:
   - Sign in through the Console PKCE BFF (`/api/auth/login`) with hardware token or TOTP MFA (`amr: otp`/`hwk`).
2. **Inspect Correlated Telemetry & Trace ID**:
   - Review alert details (`GET /api/v1/alerts`) and copy the event `payload.traceparent` / `X-Request-Id` to trace end-to-end across Go Ingest (`govshield-ingest`) and Core API (`govshield-api`) logs.
   - Generate a grounded sovereign AI brief via `POST /api/v1/alerts/{alert_id}/ai-brief` (distinguishes verified facts from recommendations; AI never executes privileged actions).
3. **Execute Dual-Control (4-Eyes) Approval Workflow**:
   - Analyst submits request: `POST /api/v1/approvals/requests` (records SHA-256 action payload and TTL).
   - Independent SOC Lead / CISO approves: `POST /api/v1/approvals/{approval_id}/decide` (self-approval is blocked server-side).
   - Execute only after approval: `POST /api/v1/approvals/{approval_id}/execute` (writes immutable entry to WORM audit ledger).
4. **OT / SCADA Safety Interlock**:
   - OT monitoring defaults to passive-only (`403` on active probe/command attempts). Never bypass passive interlocks without formal CII engineering change approval.

---

## Runbook 2: NATS JetStream / Telemetry Pipeline Degradation

### Trigger
- Prometheus alerts `GovShieldNatsConsumerDisconnected`, `GovShieldIngestNatsDisconnected`, `GovShieldIngestBrokerErrors`, or `GovShieldNatsConsumerRetryBacklog`.

### Procedure
1. **Verify Pod Readiness Probes**:
   ```bash
   kubectl get pods -n govshield-system -o wide
   kubectl exec -n govshield-system deploy/govshield-api -- \
     curl -sS http://127.0.0.1:8000/api/v1/readyz
   kubectl exec -n govshield-system deploy/govshield-ingest -- \
     curl -sS http://127.0.0.1:8081/readyz
   ```
2. **Confirm Durable Agent Buffering**:
   - While Go Ingest returns HTTP `503`, Linux endpoints automatically spool validated `EventV0` batches to `GOVSHIELD_AGENT_SPOOL_DIR` (`/var/lib/govshield/spool`) with bounded retention and exponential backoff; no telemetry is silently dropped.
3. **Check TimescaleDB & NATS Health**:
   - Inspect `govshield-api` logs for `Transient failure ingesting telemetry event ... scheduling nak` (indicates DB saturation or connectivity issue; messages remain safely queued in JetStream `GOVSHIELD_TELEMETRY`).
4. **Recover & Verify Drain**:
   - Restore PostgreSQL/NATS connectivity and monitor `govshield_nats_consumer_processed_total` vs `govshield_ingest_events_accepted_total` in Grafana (`infrastructure/monitoring/grafana-soc-slo-dashboard.json`).

---

## Runbook 3: Encrypted Sovereign DR Backup, Restore & WORM Integrity Verification

### Trigger
- Pre-upgrade snapshot, scheduled DR drill, or disaster recovery event.

### Procedure
1. **Take Encrypted Backup Snapshot (`age` or Encrypt-then-MAC)**:
   ```bash
   GOVSHIELD_BACKUP_ENCRYPTION_MODE="age" \
   GOVSHIELD_BACKUP_AGE_RECIPIENT="<age-public-recipient>" \
   ./infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield
   ```
2. **Execute Verified Restore & Automatic WORM Chain Check**:
   ```bash
   GOVSHIELD_BACKUP_ENCRYPTION_MODE="age" \
   GOVSHIELD_BACKUP_AGE_IDENTITY="/secure/keys/dr-age.key" \
   ./infrastructure/dr/restore-sovereign-state.sh /var/backups/govshield/<archive>.tar.gz.age
   ```
   The restore script verifies archive cryptographic integrity (MAC/AEAD + SHA-256 manifest) before unpacking and executes `SELECT * FROM verify_audit_worm_chain();` post-restore.
3. **Verify Zero-Orphan RLS Policies**:
   ```bash
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
     -c "SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;"
   ```

---

## Runbook 4: Emergency Secret / Key Rotation & Release Rollback

### Trigger
- Suspected credential exposure or failed production release.

### Procedure
1. **Rotate Secrets in Sovereign Vault**:
   - Rotate compromised properties under `secret/govshield/platform/core` (`database-url`, `redis-url`, `nats-token`, `metrics-scrape-token`, `ingest-shared-token`, `console-session-secret`, `dr-backup-passphrase`).
   - Wait for `ExternalSecret` sync (`refreshInterval: 15m`) or trigger immediate sync, then perform a rolling restart:
     ```bash
     kubectl rollout restart deployment/govshield-api deployment/govshield-ingest deployment/govshield-console -n govshield-system
     kubectl rollout status deployment -n govshield-system --timeout=3m
     ```
2. **Revoke Compromised User Sessions / Tokens**:
   - Revoke user sessions in Keycloak Admin Console (triggers `jti` / session invalidation) and clear Console encrypted cookies via `POST /api/auth/logout`.
   - For Track B root portal break-glass grants, revoke immediately via `POST /api/v1/admin/break-glass/{id}/revoke` (MFA required).
3. **Production Helm Rollback (Dual-Control)**:
   - Trigger `.github/workflows/cd-release-rollback.yml` with `operation: rollback` and target `rollback_revision` (requires `production-approval` environment sign-off), or run directly during emergency incident response:
     ```bash
     helm history govshield -n govshield-system
     helm rollback govshield <revision> -n govshield-system --wait --timeout 5m
     kubectl rollout status deployment -n govshield-system --timeout=3m
     ```
