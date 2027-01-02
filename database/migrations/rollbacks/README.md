# Rollback (`DOWN`) Scripts for Additive Migrations `025`–`031`

These scripts reverse **only** the additive Enterprise Governance Suite migrations (`025`–`031`, Modules `M1`–`M7`). They live in `database/migrations/rollbacks/` so `database/migrate.sh` never executes them as forward migrations.

## Safety Rules

1. Take a verified `pg_dump` snapshot and verify its SHA-256 checksum **before** running any rollback.
2. Execute rollbacks in **reverse numerical order** (`031` → `025`).
3. Every script is wrapped in `BEGIN; ... COMMIT;`, avoids `CASCADE`, deletes only its own `schema_migrations` ledger row, and **fails closed** unless `govshield.confirm_rollback = 'YES'` is set in the same `psql` session.
4. Historical migrations `001`–`024` (including `019_enterprise_assurance_evidence.sql` and `024_forensic_legal_holds.sql`) and shared trigger helpers are never modified or dropped.

## Usage Example (Single Module)

```bash
{
  echo "SET govshield.confirm_rollback = 'YES';"
  cat database/migrations/rollbacks/031_finance_hr_integration_stubs_and_ledgers.down.sql
} | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
```

Verify script integrity against `CHECKSUMS_ROLLBACKS.sha256` before execution:

```bash
(cd database/migrations/rollbacks && sha256sum -c CHECKSUMS_ROLLBACKS.sha256)
```
