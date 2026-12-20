#!/usr/bin/env bash
set -euo pipefail

# GovShield AI — Protected Migration Integrity & Checksum Verifier (Phase 0 & Phase 6)
# Verifies that protected PostgreSQL migrations 001–016 exist, are non-empty,
# and prints their deterministic SHA-256 checksums for release evidence bundles.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIG_DIR="${ROOT_DIR}/database/migrations"

echo "=== GovShield AI Protected Migration Integrity Check (001–016) ==="

MISSING=0
for i in $(seq -f "%03g" 1 16); do
  MATCH="$(ls -1 "${MIG_DIR}/${i}_"*.sql 2>/dev/null | head -n 1 || true)"
  if [[ -z "${MATCH}" || ! -s "${MATCH}" ]]; then
    echo "[FAIL] Missing or empty migration prefix ${i}_*.sql" >&2
    MISSING=$((MISSING + 1))
  else
    HASH="$(sha256sum "${MATCH}" | awk '{print $1}')"
    printf "[PASS] %s  %s\n" "${HASH:0:16}..." "$(basename "${MATCH}")"
  fi
done

if [[ "${MISSING}" -gt 0 ]]; then
  echo "=== MIGRATION INTEGRITY FAILED (${MISSING} missing) ===" >&2
  exit 1
fi

echo "=== ALL 16 PROTECTED MIGRATIONS VERIFIED ==="
