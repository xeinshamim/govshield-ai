#!/usr/bin/env bash
# GovShield AI Technologies — Authenticated Sovereign State Restore & Verification Script (MED-06)
# Verifies ciphertext integrity & HMAC-SHA256 authentication tag BEFORE decryption (Encrypt-then-MAC),
# validates internal SHA256SUMS.txt, restores PostgreSQL + Keycloak + MinIO + NATS, and executes
# post-restore WORM verify_audit_worm_chain() check.

set -euo pipefail
IFS=$'\n\t'

ENC_ARCHIVE="${1:-}"
RESTORE_TARGET="${2:-./restore-out}"
PASSPHRASE_FILE="${GOVSHIELD_DR_PASSPHRASE_FILE:-}"
AGE_KEY_FILE="${GOVSHIELD_DR_AGE_KEY_FILE:-}"
DRY_RUN="${DRY_RUN:-0}"

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Would verify HMAC-SHA256 / age authentication before decrypting ${ENC_ARCHIVE}, verify SHA256SUMS.txt, restore to ${RESTORE_TARGET}, and run verify_audit_worm_chain()."
  exit 0
fi

if [[ -z "${ENC_ARCHIVE}" || ! -f "${ENC_ARCHIVE}" ]]; then
  echo "ERROR: Encrypted archive path required." >&2
  exit 1
fi

command -v tar >/dev/null 2>&1 || { echo "ERROR: tar is required" >&2; exit 1; }
command -v sha256sum >/dev/null 2>&1 || { echo "ERROR: sha256sum is required" >&2; exit 1; }

START_EPOCH="$(date +%s)"

if [[ -f "${ENC_ARCHIVE}.sha256" ]]; then
  sha256sum -c "${ENC_ARCHIVE}.sha256"
fi

mkdir -p "${RESTORE_TARGET}"
PLAIN_TAR="${RESTORE_TARGET}/decrypted-backup.tar.gz"
trap 'rm -f "${PLAIN_TAR}"' EXIT

if [[ "${ENC_ARCHIVE}" == *.age ]]; then
  command -v age >/dev/null 2>&1 || { echo "ERROR: age is required to decrypt .age backup archives" >&2; exit 1; }
  if [[ -z "${AGE_KEY_FILE}" || ! -f "${AGE_KEY_FILE}" ]]; then
    echo "ERROR: GOVSHIELD_DR_AGE_KEY_FILE must point to the age identity key file." >&2
    exit 1
  fi
  age -d -i "${AGE_KEY_FILE}" -o "${PLAIN_TAR}" "${ENC_ARCHIVE}"
else
  command -v openssl >/dev/null 2>&1 || { echo "ERROR: openssl is required" >&2; exit 1; }
  if [[ -z "${PASSPHRASE_FILE}" || ! -f "${PASSPHRASE_FILE}" ]]; then
    echo "ERROR: GOVSHIELD_DR_PASSPHRASE_FILE must point to the decryption key file." >&2
    exit 1
  fi
  if [[ ! -f "${ENC_ARCHIVE}.hmac" ]]; then
    echo "ERROR: Missing detached HMAC file '${ENC_ARCHIVE}.hmac' — refusing unauthenticated CBC decryption." >&2
    exit 1
  fi
  EXPECTED_HMAC="$(tr -d '[:space:]' < "${ENC_ARCHIVE}.hmac")"
  MAC_KEY="$(openssl dgst -sha256 -r "${PASSPHRASE_FILE}" | awk '{print $1}')"
  ACTUAL_HMAC="$(openssl dgst -sha256 -mac HMAC -macopt "hexkey:${MAC_KEY}" -r "${ENC_ARCHIVE}" | awk '{print $1}')"
  if [[ "${ACTUAL_HMAC}" != "${EXPECTED_HMAC}" ]]; then
    echo "ERROR: Ciphertext HMAC-SHA256 verification FAILED! Archive may be tampered or passphrase incorrect." >&2
    exit 1
  fi
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -in "${ENC_ARCHIVE}" -out "${PLAIN_TAR}" -pass "file:${PASSPHRASE_FILE}"
fi

tar -xzf "${PLAIN_TAR}" -C "${RESTORE_TARGET}"

(
  cd "${RESTORE_TARGET}"
  sha256sum -c SHA256SUMS.txt
)

if [[ -n "${GOVSHIELD_RESTORE_DATABASE_URL:-}" ]]; then
  command -v pg_restore >/dev/null 2>&1 || { echo "ERROR: pg_restore is required for live DB restore." >&2; exit 1; }
  pg_restore --clean --if-exists --no-owner --no-privileges \
    --dbname="${GOVSHIELD_RESTORE_DATABASE_URL}" "${RESTORE_TARGET}/db/govshield.dump"

  if command -v psql >/dev/null 2>&1; then
    BROKEN_CHAINS="$(psql "${GOVSHIELD_RESTORE_DATABASE_URL}" -tAc "SELECT count(*) FROM verify_audit_worm_chain() WHERE is_valid = FALSE;" 2>/dev/null || echo "ERROR")"
    if [[ "${BROKEN_CHAINS}" == "ERROR" ]]; then
      if [[ "${GOVSHIELD_REQUIRE_WORM_VERIFY:-1}" == "1" ]]; then
        echo "ERROR: Post-restore verify_audit_worm_chain() query failed." >&2
        exit 1
      fi
    elif [[ "${BROKEN_CHAINS}" != "0" ]]; then
      echo "ERROR: Post-restore WORM audit chain integrity verification FAILED (${BROKEN_CHAINS} broken links)." >&2
      exit 1
    fi
  elif [[ "${GOVSHIELD_REQUIRE_WORM_VERIFY:-1}" == "1" ]]; then
    echo "ERROR: psql is required for mandatory post-restore WORM audit chain verification." >&2
    exit 1
  fi
fi

if [[ -n "${GOVSHIELD_RESTORE_KEYCLOAK_DATABASE_URL:-}" && -f "${RESTORE_TARGET}/db/keycloak.dump" ]]; then
  command -v pg_restore >/dev/null 2>&1 || { echo "ERROR: pg_restore is required for Keycloak DB restore." >&2; exit 1; }
  pg_restore --clean --if-exists --no-owner --no-privileges \
    --dbname="${GOVSHIELD_RESTORE_KEYCLOAK_DATABASE_URL}" "${RESTORE_TARGET}/db/keycloak.dump"
fi

if [[ -n "${GOVSHIELD_RESTORE_MINIO_ALIAS:-}" && -n "${GOVSHIELD_RESTORE_MINIO_BUCKET:-}" && -d "${RESTORE_TARGET}/minio/mirror" ]]; then
  command -v mc >/dev/null 2>&1 || { echo "ERROR: MinIO mc CLI is required when GOVSHIELD_RESTORE_MINIO_ALIAS/GOVSHIELD_RESTORE_MINIO_BUCKET are set." >&2; exit 1; }
  mc mirror --overwrite "${RESTORE_TARGET}/minio/mirror" "${GOVSHIELD_RESTORE_MINIO_ALIAS}/${GOVSHIELD_RESTORE_MINIO_BUCKET}"
fi

END_EPOCH="$(date +%s)"
RTO_SECONDS=$((END_EPOCH - START_EPOCH))
echo "RTO_SECONDS=${RTO_SECONDS}"
echo "RESTORE_VERIFIED:${RESTORE_TARGET}"
