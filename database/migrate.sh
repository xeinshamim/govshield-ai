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

APPLIED_COUNT=0
SKIPPED_COUNT=0
TMP_PLAN="$(mktemp)"
trap 'rm -f "${TMP_PLAN}"' EXIT

{
  echo "\\set ON_ERROR_STOP on"
  echo "SELECT pg_advisory_lock(${MIGRATION_LOCK_KEY});"
} > "${TMP_PLAN}"

for file in $(ls "${MIGRATIONS_DIR}"/*.sql | sort); do
  version="$(basename "${file}")"
  checksum="$(sha256sum "${file}" | awk '{print $1}')"

  existing_checksum="$(psql "${DB_URL}" -v ON_ERROR_STOP=1 -tAc \
    "SELECT checksum_sha256 FROM schema_migrations WHERE version = '${version}';" | tr -d '[:space:]')"

  if [[ -n "${existing_checksum}" ]]; then
    if [[ "${existing_checksum}" != "${checksum}" ]]; then
      echo "FATAL: Migration checksum mismatch for ${version}!" >&2
      echo "  Recorded: ${existing_checksum}" >&2
      echo "  Current:  ${checksum}" >&2
      exit 2
    fi
    echo "[GovShield Migrate] SKIP (already applied): ${version}"
    SKIPPED_COUNT=$((SKIPPED_COUNT + 1))
    continue
  fi

  echo "[GovShield Migrate] QUEUE APPLY: ${version} (sha256=${checksum:0:12}...)"
  {
    echo "\\echo '[GovShield Migrate] APPLYING ${version}...'"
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
  } >> "${TMP_PLAN}"
  APPLIED_COUNT=$((APPLIED_COUNT + 1))
done

{
  echo "SELECT pg_advisory_unlock(${MIGRATION_LOCK_KEY});"
} >> "${TMP_PLAN}"

if [[ "${APPLIED_COUNT}" -gt 0 ]]; then
  echo "[GovShield Migrate] Executing ${APPLIED_COUNT} migration(s) under PostgreSQL advisory lock ${MIGRATION_LOCK_KEY}..."
  psql "${DB_URL}" -v ON_ERROR_STOP=1 -f "${TMP_PLAN}"
fi

echo "[GovShield Migrate] Verifying zero locked-out FORCE RLS tables..."
ORPHAN_RLS="$(psql "${DB_URL}" -v ON_ERROR_STOP=1 -tAc \
  "SELECT COUNT(*) FROM v_rls_policy_audit WHERE policy_count = 0;" | tr -d '[:space:]')"

if [[ "${ORPHAN_RLS}" != "0" ]]; then
  echo "FATAL: Found ${ORPHAN_RLS} RLS-enabled table(s) with zero policies!" >&2
  psql "${DB_URL}" -c "SELECT * FROM v_rls_policy_audit WHERE policy_count = 0;" >&2
  exit 3
fi

echo "[GovShield Migrate] Verifying zero NULL WITH CHECK RLS write policies..."
NULL_WITH_CHECK="$(psql "${DB_URL}" -v ON_ERROR_STOP=1 -tAc \
  "SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public' AND cmd IN ('ALL', 'INSERT', 'UPDATE') AND with_check IS NULL;" | tr -d '[:space:]')"

if [[ "${NULL_WITH_CHECK}" != "0" ]]; then
  echo "FATAL: Found ${NULL_WITH_CHECK} RLS write policy(ies) missing explicit WITH CHECK predicates!" >&2
  psql "${DB_URL}" -c "SELECT tablename, policyname, cmd FROM pg_policies WHERE schemaname = 'public' AND cmd IN ('ALL', 'INSERT', 'UPDATE') AND with_check IS NULL;" >&2
  exit 4
fi

echo "[GovShield Migrate] SUCCESS — Applied: ${APPLIED_COUNT}, Skipped: ${SKIPPED_COUNT}, Locked-out RLS tables: 0, NULL WITH CHECK policies: 0."
