#!/usr/bin/env bash
set -euo pipefail

# GovShield AI — Protected Migration Integrity & Checksum Verifier (DEF-009)
# Cryptographically verifies that protected PostgreSQL migrations 001–016 exist,
# have no duplicate numbered prefixes, are non-empty, and match the immutable
# pinned SHA-256 baseline in database/migrations/CHECKSUMS.sha256.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIG_DIR="${GOVSHIELD_MIGRATIONS_DIR:-${ROOT_DIR}/database/migrations}"
CHECKSUM_FILE="${MIG_DIR}/CHECKSUMS.sha256"

echo "=== GovShield AI Protected Migration Integrity Check (001–016) ==="

if [[ ! -s "${CHECKSUM_FILE}" ]]; then
  echo "[FAIL] Missing or empty pinned checksum manifest: ${CHECKSUM_FILE}" >&2
  exit 1
fi

ERRORS=0
for i in $(seq -f "%03g" 1 16); do
  MATCHES=()
  while IFS= read -r f; do
    [[ -n "${f}" ]] && MATCHES+=("${f}")
  done < <(ls -1 "${MIG_DIR}/${i}_"*.sql 2>/dev/null || true)

  if [[ "${#MATCHES[@]}" -eq 0 ]]; then
    echo "[FAIL] Missing migration prefix ${i}_*.sql" >&2
    ERRORS=$((ERRORS + 1))
    continue
  fi
  if [[ "${#MATCHES[@]}" -gt 1 ]]; then
    echo "[FAIL] Duplicate migration prefix ${i}_*.sql detected (${#MATCHES[@]} files)" >&2
    ERRORS=$((ERRORS + 1))
    continue
  fi

  FILE_PATH="${MATCHES[0]}"
  BASE_NAME="$(basename "${FILE_PATH}")"
  if [[ ! -s "${FILE_PATH}" ]]; then
    echo "[FAIL] Empty migration file: ${BASE_NAME}" >&2
    ERRORS=$((ERRORS + 1))
    continue
  fi
  if ! grep -Eq "^[0-9a-f]{64}  ${BASE_NAME}$" "${CHECKSUM_FILE}"; then
    echo "[FAIL] Migration ${BASE_NAME} is missing from pinned ${CHECKSUM_FILE}" >&2
    ERRORS=$((ERRORS + 1))
  fi
done

PINNED_COUNT="$(grep -Ec '^[0-9a-f]{64}  [0-9]{3}_.*\.sql$' "${CHECKSUM_FILE}" || true)"
if [[ "${PINNED_COUNT}" -lt 16 ]]; then
  echo "[FAIL] Expected at least 16 pinned entries in ${CHECKSUM_FILE}, found ${PINNED_COUNT}" >&2
  ERRORS=$((ERRORS + 1))
fi

if ! (cd "${MIG_DIR}" && sha256sum -c CHECKSUMS.sha256); then
  echo "[FAIL] Cryptographic SHA-256 mismatch detected in protected migrations 001–016" >&2
  ERRORS=$((ERRORS + 1))
fi

if [[ "${ERRORS}" -gt 0 ]]; then
  echo "=== MIGRATION INTEGRITY FAILED (${ERRORS} error(s)) ===" >&2
  exit 1
fi

ADDITIVE_CHECKSUM_FILE="${MIG_DIR}/CHECKSUMS_ADDITIVE.sha256"
ADDITIVE_FILES=()
while IFS= read -r f; do
  [[ -z "${f}" ]] && continue
  base="$(basename "${f}")"
  prefix="${base%%_*}"
  if [[ "${prefix}" =~ ^[0-9]{3}$ ]] && (( 10#${prefix} >= 17 )); then
    ADDITIVE_FILES+=("${base}")
  fi
done < <(ls -1 "${MIG_DIR}/"[0-9][0-9][0-9]_*.sql 2>/dev/null || true)

if [[ "${#ADDITIVE_FILES[@]}" -gt 0 ]]; then
  echo "=== GovShield AI Additive Migration Integrity Check (017+) ==="
  if [[ ! -s "${ADDITIVE_CHECKSUM_FILE}" ]]; then
    echo "[FAIL] Found ${#ADDITIVE_FILES[@]} additive migration(s) >= 017 but ${ADDITIVE_CHECKSUM_FILE} is missing or empty" >&2
    exit 1
  fi
  ADDITIVE_ERRORS=0
  for base in "${ADDITIVE_FILES[@]}"; do
    if [[ ! -s "${MIG_DIR}/${base}" ]]; then
      echo "[FAIL] Empty additive migration file: ${base}" >&2
      ADDITIVE_ERRORS=$((ADDITIVE_ERRORS + 1))
      continue
    fi
    if ! grep -Eq "^[0-9a-f]{64}  ${base}$" "${ADDITIVE_CHECKSUM_FILE}"; then
      echo "[FAIL] Additive migration ${base} is NOT pinned in ${ADDITIVE_CHECKSUM_FILE}" >&2
      ADDITIVE_ERRORS=$((ADDITIVE_ERRORS + 1))
    fi
  done
  if [[ "${ADDITIVE_ERRORS}" -gt 0 ]]; then
    echo "=== ADDITIVE MIGRATION INTEGRITY FAILED (${ADDITIVE_ERRORS} unpinned/invalid file(s)) ===" >&2
    exit 1
  fi
  if ! (cd "${MIG_DIR}" && sha256sum -c CHECKSUMS_ADDITIVE.sha256); then
    echo "[FAIL] Cryptographic SHA-256 mismatch detected in additive migrations (${ADDITIVE_CHECKSUM_FILE})" >&2
    exit 1
  fi
fi

echo "=== ALL ${#ADDITIVE_FILES[@]} ADDITIVE MIGRATIONS (017+) CRYPTOGRAPHICALLY VERIFIED ==="
echo "=== ALL 16 PROTECTED MIGRATIONS CRYPTOGRAPHICALLY VERIFIED ==="
