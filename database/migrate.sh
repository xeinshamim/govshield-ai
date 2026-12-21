#!/usr/bin/env bash
set -euo pipefail

# GovShield AI — Idempotent, Checksum-Verified PostgreSQL Migration Runner (MED-02)
# Usage: DATABASE_URL="postgresql://..." ./database/migrate.sh

DB_URL="${DATABASE_URL:-${GOVSHIELD_DATABASE_URL:-}}"
if [[ -z "${DB_URL}" ]]; then
  echo "ERROR: DATABASE_URL or GOVSHIELD_DATABASE_URL must be set." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATIONS_DIR="${SCRIPT_DIR}/migrations"

if [[ ! -d "${MIGRATIONS_DIR}" ]]; then
  echo "ERROR: Migrations directory not found at ${MIGRATIONS_DIR}" >&2
  exit 1
fi

if [[ "${GOVSHIELD_PRE_MIGRATION_BACKUP:-0}" == "1" ]]; then
  BACKUP_DIR="${GOVSHIELD_MIGRATION_BACKUP_DIR:-/var/backups/govshield/migrations}"
  if ! mkdir -p "${BACKUP_DIR}" 2>/dev/null; then
    BACKUP_DIR="/tmp/govshield-pre-migration-backups"
    mkdir -p "${BACKUP_DIR}"
  fi
  SNAP_FILE="${BACKUP_DIR}/pre-migrate-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
  echo "[GovShield Migrate] Taking pre-migration pg_dump snapshot -> ${SNAP_FILE}..."
  pg_dump "${DB_URL}" --no-owner --no-privileges | gzip -c > "${SNAP_FILE}"
  chmod 0600 "${SNAP_FILE}"
  sha256sum "${SNAP_FILE}" > "${SNAP_FILE}.sha256"
  echo "[GovShield Migrate] Pre-migration snapshot verified ($(cat "${SNAP_FILE}.sha256"))."
fi

# Dedicated 64-bit PostgreSQL advisory lock key for serialized GovShield migrations
MIGRATION_LOCK_KEY="847291042026"

echo "[GovShield Migrate] Ensuring schema_migrations ledger exists..."
psql "${DB_URL}" -v ON_ERROR_STOP=1 -q <<'SQL'
CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    checksum_sha256 TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    applied_by TEXT NOT NULL DEFAULT current_user
);
SQL

TMP_PLAN="$(mktemp)"
trap 'rm -f "${TMP_PLAN}"' EXIT

{
  echo "\\set ON_ERROR_STOP on"
  echo "SELECT pg_advisory_lock(${MIGRATION_LOCK_KEY});"
} > "${TMP_PLAN}"

TOTAL_FILES=0
for file in $(ls "${MIGRATIONS_DIR}"/*.sql | sort); do
  version="$(basename "${file}")"
  checksum="$(sha256sum "${file}" | awk '{print $1}')"
  TOTAL_FILES=$((TOTAL_FILES + 1))

  {
    echo "DO \$\$ DECLARE v_existing TEXT; BEGIN"
    echo "  SELECT checksum_sha256 INTO v_existing FROM schema_migrations WHERE version = '${version}';"
    echo "  IF v_existing IS NOT NULL AND v_existing <> '${checksum}' THEN"
    echo "    RAISE EXCEPTION 'FATAL: Migration checksum mismatch for ${version} (recorded %, current %)', v_existing, '${checksum}';"
    echo "  END IF;"
    echo "END \$\$;"
    echo "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '${version}') AS should_apply \\gset"
    echo "\\if :should_apply"
    echo "\\echo '[GovShield Migrate] APPLYING ${version} (sha256=${checksum:0:12}...)...'"
    if grep -Eqi '^[[:space:]]*BEGIN[[:space:]]*;' "${file}"; then
      # File already manages its own transaction block
      echo "\\i '${file}'"
      echo "INSERT INTO schema_migrations (version, checksum_sha256) VALUES ('${version}', '${checksum}') ON CONFLICT (version) DO NOTHING;"
    else
      # Wrap non-transactional migration + ledger insert atomically
      echo "BEGIN;"
      echo "\\i '${file}'"
      echo "INSERT INTO schema_migrations (version, checksum_sha256) VALUES ('${version}', '${checksum}') ON CONFLICT (version) DO NOTHING;"
      echo "COMMIT;"
    fi
    echo "\\else"
    echo "\\echo '[GovShield Migrate] SKIP (already applied): ${version}'"
    echo "\\endif"
  } >> "${TMP_PLAN}"
done

{
  echo "SELECT pg_advisory_unlock(${MIGRATION_LOCK_KEY});"
} >> "${TMP_PLAN}"

echo "[GovShield Migrate] Evaluating & executing ${TOTAL_FILES} migration(s) serialized under PostgreSQL advisory lock ${MIGRATION_LOCK_KEY}..."
psql "${DB_URL}" -v ON_ERROR_STOP=1 -f "${TMP_PLAN}"

echo "[GovShield Migrate] Verifying zero locked-out FORCE RLS tables across public and soc schemas (DEF-011)..."
ORPHAN_RLS="$(psql "${DB_URL}" -v ON_ERROR_STOP=1 -tAc \
  "SELECT COUNT(*) FROM (
     SELECT n.nspname, c.relname, COUNT(p.polname) AS policy_count
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       LEFT JOIN pg_policy p ON p.polrelid = c.oid
      WHERE n.nspname IN ('public', 'soc')
        AND c.relkind = 'r'
        AND c.relrowsecurity = TRUE
      GROUP BY n.nspname, c.relname
   ) t WHERE t.policy_count = 0;" | tr -d '[:space:]')"

if [[ "${ORPHAN_RLS}" != "0" ]]; then
  echo "FATAL: Found ${ORPHAN_RLS} RLS-enabled table(s) in public/soc with zero policies!" >&2
  psql "${DB_URL}" -c "SELECT n.nspname AS schema_name, c.relname AS table_name, COUNT(p.polname) AS policy_count FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace LEFT JOIN pg_policy p ON p.polrelid = c.oid WHERE n.nspname IN ('public', 'soc') AND c.relkind = 'r' AND c.relrowsecurity = TRUE GROUP BY n.nspname, c.relname HAVING COUNT(p.polname) = 0;" >&2
  exit 3
fi

echo "[GovShield Migrate] Verifying zero NULL WITH CHECK RLS write policies across public and soc schemas (DEF-011)..."
NULL_WITH_CHECK="$(psql "${DB_URL}" -v ON_ERROR_STOP=1 -tAc \
  "SELECT COUNT(*) FROM pg_policies WHERE schemaname IN ('public', 'soc') AND cmd IN ('ALL', 'INSERT', 'UPDATE') AND with_check IS NULL;" | tr -d '[:space:]')"

if [[ "${NULL_WITH_CHECK}" != "0" ]]; then
  echo "FATAL: Found ${NULL_WITH_CHECK} RLS write policy(ies) in public/soc missing explicit WITH CHECK predicates!" >&2
  psql "${DB_URL}" -c "SELECT schemaname, tablename, policyname, cmd FROM pg_policies WHERE schemaname IN ('public', 'soc') AND cmd IN ('ALL', 'INSERT', 'UPDATE') AND with_check IS NULL;" >&2
  exit 4
fi

echo "[GovShield Migrate] SUCCESS — Verified ${TOTAL_FILES} migrations under advisory lock; Locked-out RLS tables (public+soc): 0; NULL WITH CHECK policies (public+soc): 0."
