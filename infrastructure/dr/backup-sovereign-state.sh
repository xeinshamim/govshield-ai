#!/usr/bin/env bash
# GovShield AI Technologies — Authenticated Encrypted Sovereign State Backup Script (MED-06)
# Captures PostgreSQL/TimescaleDB (pg_dump), optional Keycloak DB, NATS JetStream state,
# MinIO forensic objects, and platform manifests, hashes every artifact (SHA256SUMS.txt),
# and protects ciphertext using Encrypt-then-MAC (AES-256-CBC + PBKDF2 + detached HMAC-SHA256)
# or `age` authenticated encryption when GOVSHIELD_DR_AGE_RECIPIENT is configured.

set -euo pipefail
IFS=$'\n\t'

OUT_DIR="${1:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
WORK_DIR="${OUT_DIR}/work-${TIMESTAMP}"
PASSPHRASE_FILE="${GOVSHIELD_DR_PASSPHRASE_FILE:-}"
AGE_RECIPIENT="${GOVSHIELD_DR_AGE_RECIPIENT:-}"
DRY_RUN="${DRY_RUN:-0}"
SYNTHETIC_FIXTURE_DIR="${GOVSHIELD_DR_FIXTURE_DIR:-}"

mkdir -p "${OUT_DIR}"

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Would capture pg_dump -Fc, Keycloak DB, NATS JetStream snapshot, MinIO snapshot, configuration bundle, SHA256SUMS.txt, and Encrypt-then-MAC / age authenticated archive in ${OUT_DIR}."
  exit 0
fi

command -v tar >/dev/null 2>&1 || { echo "ERROR: tar is required" >&2; exit 1; }
command -v sha256sum >/dev/null 2>&1 || { echo "ERROR: sha256sum is required" >&2; exit 1; }

if [[ -n "${AGE_RECIPIENT}" ]]; then
  command -v age >/dev/null 2>&1 || { echo "ERROR: age is required when GOVSHIELD_DR_AGE_RECIPIENT is set" >&2; exit 1; }
else
  if [[ -z "${PASSPHRASE_FILE}" || ! -f "${PASSPHRASE_FILE}" ]]; then
    echo "ERROR: Set GOVSHIELD_DR_PASSPHRASE_FILE (or GOVSHIELD_DR_AGE_RECIPIENT) for authenticated backup encryption." >&2
    exit 1
  fi
  command -v openssl >/dev/null 2>&1 || { echo "ERROR: openssl is required" >&2; exit 1; }
fi

mkdir -p "${WORK_DIR}/db" "${WORK_DIR}/minio" "${WORK_DIR}/nats" "${WORK_DIR}/config"
trap 'rm -rf "${WORK_DIR}"' EXIT

if [[ -n "${SYNTHETIC_FIXTURE_DIR}" ]]; then
  cp -a "${SYNTHETIC_FIXTURE_DIR}/db/." "${WORK_DIR}/db/"
  cp -a "${SYNTHETIC_FIXTURE_DIR}/minio/." "${WORK_DIR}/minio/"
  cp -a "${SYNTHETIC_FIXTURE_DIR}/config/." "${WORK_DIR}/config/"
  if [[ -d "${SYNTHETIC_FIXTURE_DIR}/nats" ]]; then
    cp -a "${SYNTHETIC_FIXTURE_DIR}/nats/." "${WORK_DIR}/nats/"
  fi
else
  command -v pg_dump >/dev/null 2>&1 || { echo "ERROR: pg_dump is required for live DB backup." >&2; exit 1; }
  : "${GOVSHIELD_DATABASE_URL:?GOVSHIELD_DATABASE_URL must be set for live DB backup}"
  pg_dump --format=custom --no-owner --no-privileges --dbname="${GOVSHIELD_DATABASE_URL}" \
    --file="${WORK_DIR}/db/govshield.dump"
  if [[ -n "${GOVSHIELD_KEYCLOAK_DATABASE_URL:-}" ]]; then
    pg_dump --format=custom --no-owner --no-privileges --dbname="${GOVSHIELD_KEYCLOAK_DATABASE_URL}" \
      --file="${WORK_DIR}/db/keycloak.dump"
  fi
  if [[ -n "${GOVSHIELD_MINIO_ALIAS:-}" && -n "${GOVSHIELD_MINIO_BUCKET:-}" ]]; then
    command -v mc >/dev/null 2>&1 || { echo "ERROR: MinIO mc CLI is required when GOVSHIELD_MINIO_ALIAS/GOVSHIELD_MINIO_BUCKET are set." >&2; exit 1; }
    mkdir -p "${WORK_DIR}/minio/mirror"
    mc mirror --overwrite "${GOVSHIELD_MINIO_ALIAS}/${GOVSHIELD_MINIO_BUCKET}" "${WORK_DIR}/minio/mirror"
  elif [[ -d "${GOVSHIELD_MINIO_DATA_DIR:-/var/lib/govshield/minio}" ]]; then
    tar -cf "${WORK_DIR}/minio/minio-data.tar" -C "${GOVSHIELD_MINIO_DATA_DIR:-/var/lib/govshield/minio}" .
  fi
  if [[ -d "${GOVSHIELD_NATS_DATA_DIR:-/var/lib/govshield/jetstream}" ]]; then
    tar -cf "${WORK_DIR}/nats/jetstream-data.tar" -C "${GOVSHIELD_NATS_DATA_DIR:-/var/lib/govshield/jetstream}" .
  fi
  cp -a infrastructure/helm/govshield-platform/values*.yaml "${WORK_DIR}/config/" 2>/dev/null || true
  cp -a infrastructure/keycloak/govshield-realm.json "${WORK_DIR}/config/" 2>/dev/null || true
fi

(
  cd "${WORK_DIR}"
  find db minio nats config -type f | LC_ALL=C sort | xargs sha256sum > SHA256SUMS.txt
)

PLAIN_TAR="${OUT_DIR}/govshield-backup-${TIMESTAMP}.tar.gz"
tar -czf "${PLAIN_TAR}" -C "${WORK_DIR}" .

if [[ -n "${AGE_RECIPIENT}" ]]; then
  ENC_ARCHIVE="${PLAIN_TAR}.age"
  age -r "${AGE_RECIPIENT}" -o "${ENC_ARCHIVE}" "${PLAIN_TAR}"
  rm -f "${PLAIN_TAR}"
  sha256sum "${ENC_ARCHIVE}" > "${ENC_ARCHIVE}.sha256"
  echo "${ENC_ARCHIVE}"
else
  ENC_ARCHIVE="${PLAIN_TAR}.enc"
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
    -in "${PLAIN_TAR}" -out "${ENC_ARCHIVE}" -pass "file:${PASSPHRASE_FILE}"
  rm -f "${PLAIN_TAR}"

  # Encrypt-then-MAC: compute detached HMAC-SHA256 over the ciphertext using a derived MAC key
  MAC_KEY="$(openssl dgst -sha256 -r "${PASSPHRASE_FILE}" | awk '{print $1}')"
  openssl dgst -sha256 -mac HMAC -macopt "hexkey:${MAC_KEY}" -r "${ENC_ARCHIVE}" \
    | awk '{print $1}' > "${ENC_ARCHIVE}.hmac"
  sha256sum "${ENC_ARCHIVE}" > "${ENC_ARCHIVE}.sha256"
  echo "${ENC_ARCHIVE}"
fi
