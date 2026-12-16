#!/usr/bin/env bash
# GovShield AI Technologies — Real PostgreSQL 16 + TimescaleDB RLS Isolation Test Runner (Phase 4)
# Executes database/tests/verify_postgres_rls_isolation.sql against a live PostgreSQL instance
# after migrations 001..013 have been applied. Fails loudly if psql or DATABASE_URL is absent;
# never substitutes SQLite or in-memory mocks.

set -euo pipefail
IFS=$'\n\t'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SQL_FILE="${SCRIPT_DIR}/verify_postgres_rls_isolation.sql"
DB_URL="${DATABASE_URL:-${GOVSHIELD_DATABASE_URL:-}}"

if [[ ! -f "${SQL_FILE}" ]]; then
  echo "ERROR: Missing SQL RLS verification suite: ${SQL_FILE}" >&2
  exit 1
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "ERROR: psql CLI is not installed. Real PostgreSQL 16 + TimescaleDB RLS verification cannot run without psql (mocks/SQLite are prohibited)." >&2
  exit 1
fi

if [[ -z "${DB_URL}" ]]; then
  echo "ERROR: DATABASE_URL (or GOVSHIELD_DATABASE_URL) must be set to a live PostgreSQL 16 + TimescaleDB database." >&2
  exit 1
fi

echo "=== Running Real PostgreSQL NOBYPASSRLS Multi-Tenant Isolation Suite ==="
psql "${DB_URL}" -v ON_ERROR_STOP=1 -f "${SQL_FILE}"
echo "=== Real PostgreSQL RLS Isolation Suite PASSED ==="
