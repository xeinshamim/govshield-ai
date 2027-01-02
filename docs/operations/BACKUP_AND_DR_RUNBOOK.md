# GovShield AI — Backup & Disaster Recovery Runbook

- **Last Reconciled:** 2026-12-20
- **Classification:** L4 Restricted — Sovereign SRE, Database Administration & Continuity Lead
- **Authoritative Scripts:** `infrastructure/dr/backup-sovereign-state.sh`, `infrastructure/dr/restore-sovereign-state.sh`
- **Companion References:** `docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md`, `docs/compliance/BCP_DRP_AND_BANGLADESH_LEGAL_ALIGNMENT.md`, `docs/audit/DISASTER_RECOVERY_AUDIT.md`

---

## 1. Recovery Objectives & Sovereign Custody Policy

GovShield AI is engineered to protect national security operations against datacenter outages, storage corruption, and ransomware targeting administrative planes:

- **Target RPO (Recovery Point Objective):** `<= 6 hours` (scheduled encrypted backups via `dr-backup-cronjob`, plus continuous PostgreSQL WAL archiving where enabled in Tier-3/Tier-4 sovereign datacenters).
- **Target RTO (Recovery Time Objective):** `<= 30 minutes` for Control Plane + PostgreSQL + Keycloak state restoration on pre-warmed standby Kubernetes capacity.
- **Data Sovereignty Guarantee:** All encrypted backup archives remain strictly within national sovereign custody (primary datacenter + geographically separated secondary sovereign datacenter, e.g., Dhaka primary + Chattogram/Jessore DR facility). Zero backup artifacts are ever shipped to unauthorized foreign commercial cloud buckets.

---

## 2. Scope of Sovereign State Backed Up

| Component | Backup Mechanism | Critical Data Preserved | Integrity Verification |
| :--- | :--- | :--- | :--- |
| **PostgreSQL 16 + TimescaleDB** | `pg_dump --format=custom` + schema verification | Migrations `001`–`017`, `schema_migrations`, alerts, cases, approvals, tenant RLS configs, and WORM `audit_logs` | Post-restore `verify_audit_worm_chain() == 0` + `v_rls_policy_audit` |
| **Keycloak 26 Realm & IAM** | Realm export (`infrastructure/keycloak/govshield-realm.json`) + IAM DB dump | Roles, MFA policies, OIDC clients, PKCE enforcement, agency groups | Realm JSON schema & client secret binding check |
| **NATS JetStream** | Stream & consumer config snapshot | `EVENTS_V0` retention limits, replica counts, consumer durable state | Stream config checksum |
| **MinIO WORM Forensic Buckets** | Remote `mc mirror` + object manifest digest | Sealed forensic evidence artifacts under S3 Object Lock (`COMPLIANCE`/`GOVERNANCE`) | Per-object SHA-256 manifest match |
| **Cryptographic Packaging** | Encrypt-then-MAC (`age` / OpenSSL authenticated encryption) | All backup tarballs encrypted at rest before leaving the host | Mandatory SHA-256 + MAC verification before extraction |

---

## 3. Pre-Flight Requirements

Before executing live backup or restore commands, verify:
1. Encryption recipient key (`AGE_RECIPIENT` / backup key secret) is mounted read-only from Vault/Kubernetes Secret; private decryption keys are stored **offline** in dual-custody escrow and mounted only during authorized DR execution.
2. Destination backup directory has `0700` permissions and sufficient free disk capacity (`>= 2.5x` current PostgreSQL + MinIO delta size).
3. `DATABASE_URL` points to the authorized database superuser/backup role for backup, and exclusively to the **isolated target recovery instance** for restore (never run restore against a live primary database without formal disaster declaration).

---

## 4. Execution Procedures

### 4.1 Backup Capture
```bash
# 1. Dry-run validation (verifies env, dependencies, paths, and permissions without mutating data)
DRY_RUN=1 bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield

# 2. Production encrypted backup (writes encrypted archive + .sha256 + .mac manifest)
bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield

# 3. Verify generated archive manifests
ls -lh /var/backups/govshield/
sha256sum -c /var/backups/govshield/*.sha256
```

### 4.2 Restore & Mandatory WORM Integrity Verification
```bash
# 1. Dry-run validation of target archive
DRY_RUN=1 bash infrastructure/dr/restore-sovereign-state.sh /var/backups/govshield/<archive>

# 2. Live restore (fails closed if checksum/MAC fails or verify_audit_worm_chain() != 0)
bash infrastructure/dr/restore-sovereign-state.sh /var/backups/govshield/<archive>
```

### 4.3 Mandatory Post-Restore Validation Gates
Do **NOT** route analyst or endpoint agent traffic to the restored cluster until every check below passes:
1. **Measured RTO Recorded:** Capture `RTO_SECONDS` emitted by `restore-sovereign-state.sh`.
2. **WORM Audit Chain Integrity:** Confirm `SELECT * FROM verify_audit_worm_chain();` returns `0` broken links (script fails closed if non-zero).
3. **RLS Policy Audit:** Confirm `SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;` returns `0` rows and `govshield_runtime` remains `NOBYPASSRLS`.
4. **Keycloak & Revocation Check:** Verify OIDC login with MFA succeeds and a newly revoked test session returns HTTP `401` across all API replicas.
5. **AI Kill Switch Default Check:** Confirm `soc.ai_kill_switch_controls` restored its exact pre-incident state (if an active halt existed before the outage, it MUST remain halted after restore).
6. **MinIO Evidence Spot Check:** Re-hash at least 3 forensic objects from the restored bucket and confirm exact SHA-256 match against `evidence_vault_records`.

---

## 5. Failure & Rollback Handling During Restore

| Failure Mode | Script Behavior | Operator Action |
| :--- | :--- | :--- |
| MAC or SHA-256 checksum mismatch | Immediate non-zero abort before decryption/extraction | Quarantine corrupted archive, select previous verified archive (`N-1`), open SEV-2 storage integrity ticket |
| `verify_audit_worm_chain()` returns broken rows | Hard fail-closed exit; flags potential pre-backup tamper | Escalate immediately via Playbook `IR-04`; do not promote cluster to production |
| Keycloak realm mismatch | Post-restore OIDC health probe fails | Restore Keycloak DB + verify `ISSUER_URL` and `BACKCHANNEL_LOGOUT_URI` match DR ingress DNS |

---

## 6. Verification Status (Honest Reporting)

| Verification Layer | Status | Evidence |
| :--- | :--- | :--- |
| Bash syntax (`bash -n`), `DRY_RUN=1`, and encrypted fixture round-trip test | `UNIT_TESTED` (**PASS**) | `services/api/tests/test_production_readiness_fixes.py::test_encrypted_dr_backup_and_restore_round_trip` |
| Live PostgreSQL 16 + MinIO `mc mirror` + NATS restore drill with measured `RTO_SECONDS` / `RPO` | `BLOCKED` | `pg_dump`, `pg_restore`, `psql`, `mc`, and live cluster absent in sandbox |
