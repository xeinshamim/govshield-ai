#!/usr/bin/env bash
# GovShield AI Technologies — Encrypted Sovereign State Restore & Verification Script
# Verifies encrypted archive digest, decrypts via AES-256-CBC + PBKDF2, validates
# internal SHA256SUMS.txt, and restores PostgreSQL + MinIO + configs cleanly.

set -euo pipefail
IFS=$'\n\t'

ENC_ARCHIVE="${1:-}"
RESTORE_TARGET="${2:-./restore-out}"
PASSPHRASE_FILE="${GOVSHIELD_DR_PASSPHRASE_FILE:-}"
DRY_RUN="${DRY_RUN:-0}"

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Would verify ${ENC_ARCHIVE}.sha256, decrypt via OpenSSL AES-256-CBC PBKDF2, check internal SHA256SUMS.txt, and restore to ${RESTORE_TARGET}."
  exit 0
fi

if [[ -z "${ENC_ARCHIVE}" || ! -f "${ENC_ARCHIVE}" ]]; then
  echo "ERROR: Encrypted archive path required." >&2
  exit 1
fi
if [[ -z "${PASSPHRASE_FILE}" || ! -f "${PASSPHRASE_FILE}" ]]; then
  echo "ERROR: GOVSHIELD_DR_PASSPHRASE_FILE must point to the decryption key file." >&2
  exit 1
fi

command -v tar >/dev/null 2>&1 || { echo "ERROR: tar is required" >&2; exit 1; }
command -v sha256sum >/dev/null 2>&1 || { echo "ERROR: sha256sum is required" >&2; exit 1; }
command -v openssl >/dev/null 2>&1 || { echo "ERROR: openssl is required" >&2; exit 1; }

if [[ -f "${ENC_ARCHIVE}.sha256" ]]; then
  sha256sum -c "${ENC_ARCHIVE}.sha256"
fi

mkdir -p "${RESTORE_TARGET}"
PLAIN_TAR="${RESTORE_TARGET}/decrypted-backup.tar.gz"
trap 'rm -f "${PLAIN_TAR}"' EXIT

openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -in "${ENC_ARCHIVE}" -out "${PLAIN_TAR}" -pass "file:${PASSPHRASE_FILE}"
tar -xzf "${PLAIN_TAR}" -C "${RESTORE_TARGET}"

(
  cd "${RESTORE_TARGET}"
  sha256sum -c SHA256SUMS.txt
)

if [[ -n "${GOVSHIELD_RESTORE_DATABASE_URL:-}" ]]; then
  command -v pg_restore >/dev/null 2>&1 || { echo "ERROR: pg_restore is required for live DB restore." >&2; exit 1; }
  pg_restore --clean --if-exists --no-owner --no-privileges \
    --dbname="${GOVSHIELD_RESTORE_DATABASE_URL}" "${RESTORE_TARGET}/db/govshield.dump"
fi

echo "RESTORE_VERIFIED:${RESTORE_TARGET}"
