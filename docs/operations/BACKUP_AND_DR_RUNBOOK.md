# GovShield AI — Backup & Disaster Recovery Runbook

**Last Reconciled:** 2026-12-20  
**Authoritative Scripts:** `infrastructure/dr/backup-sovereign-state.sh`, `infrastructure/dr/restore-sovereign-state.sh`  
**Companion References:** `docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md`, `docs/compliance/BCP_DRP_AND_BANGLADESH_LEGAL_ALIGNMENT.md`, `docs/audit/DISASTER_RECOVERY_AUDIT.md`

---

## 1. Scope of Sovereign State Backed Up

1. **PostgreSQL 16 + TimescaleDB** (`pg_dump` custom/SQL archive covering `001`–`016` schema, `schema_migrations`, alerts, cases, approvals, and WORM `audit_logs`).
2. **Keycloak 26 Realm & Identity Configuration** (`infrastructure/keycloak/govshield-realm.json` and realm state).
3. **NATS JetStream Stream Metadata & Configuration**.
4. **MinIO WORM Forensic Evidence Buckets** (remote `mc mirror` support with integrity manifests).
5. **Encryption & Integrity:** Encrypted archive packaging with MAC/SHA-256 checksum verification prior to restore.

---

## 2. Execution Procedures

### Backup Capture
```bash
# Dry-run validation
DRY_RUN=1 bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield

# Production encrypted backup
bash infrastructure/dr/backup-sovereign-state.sh /var/backups/govshield
```

### Restore & Mandatory WORM Integrity Verification
```bash
# Dry-run validation
DRY_RUN=1 bash infrastructure/dr/restore-sovereign-state.sh /var/backups/govshield/<archive>

# Live restore (fails closed if checksum/MAC fails or verify_audit_worm_chain() != 0)
bash infrastructure/dr/restore-sovereign-state.sh /var/backups/govshield/<archive>
```
The restore script records measured `RTO_SECONDS` and executes `SELECT * FROM verify_audit_worm_chain();` in strict fail-closed mode.

---

## 3. Verification Status (Honest Reporting)

| Verification Layer | Status | Evidence |
| :--- | :--- | :--- |
| Bash syntax (`bash -n`), `DRY_RUN=1`, and encrypted fixture round-trip test | `UNIT_TESTED` (**PASS**) | `services/api/tests/test_production_readiness_fixes.py::test_encrypted_dr_backup_and_restore_round_trip` |
| Live PostgreSQL 16 + MinIO `mc mirror` + NATS restore drill with measured `RTO_SECONDS` / `RPO` | `BLOCKED` | `pg_dump`, `pg_restore`, `psql`, `mc`, and live cluster absent in sandbox |
