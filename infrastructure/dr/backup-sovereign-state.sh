#!/usr/bin/env bash
# GovShield AI Technologies — Encrypted Sovereign State Backup Script
# Captures PostgreSQL/TimescaleDB (pg_dump), MinIO forensic objects, and platform manifests,
# hashes every artifact (SHA256SUMS.txt), and encrypts offline via AES-256-CBC + PBKDF2.

set -euo pipefail
IFS=$'\n\t'

OUT_DIR="${1:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
WORK_DIR="${OUT_DIR}/work-${TIMESTAMP}"
PASSPHRASE_FILE="${GOVSHIELD_DR_PASSPHRASE_FILE:-}"
DRY_RUN="${DRY_RUN:-0}"
SYNTHETIC_FIXTURE_DIR="${GOVSHIELD_DR_FIXTURE_DIR:-}"

mkdir -p "${OUT_DIR}"

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Would capture pg_dump -Fc, MinIO snapshot, configuration bundle, SHA256SUMS.txt, and AES-256 encrypted archive in ${OUT_DIR}."
  exit 0
fi

if [[ -z "${PASSPHRASE_FILE}" || ! -f "${PASSPHRASE_FILE}" ]]; then
  echo "ERROR: Set GOVSHIELD_DR_PASSPHRASE_FILE to an existing high-entropy passphrase file." >&2
  exit 1
fi

command -v tar >/dev/null 2>&1 || { echo "ERROR: tar is required" >&2; exit 1; }
command -v sha256sum >/dev/null 2>&1 || { echo "ERROR: sha256sum is required" >&2; exit 1; }
command -v openssl >/dev/null 2>&1 || { echo "ERROR: openssl is required" >&2; exit 1; }

mkdir -p "${WORK_DIR}/db" "${WORK_DIR}/minio" "${WORK_DIR}/config"
trap 'rm -rf "${WORK_DIR}"' EXIT

if [[ -n "${SYNTHETIC_FIXTURE_DIR}" ]]; then
  cp -a "${SYNTHETIC_FIXTURE_DIR}/db/." "${WORK_DIR}/db/"
  cp -a "${SYNTHETIC_FIXTURE_DIR}/minio/." "${WORK_DIR}/minio/"
  cp -a "${SYNTHETIC_FIXTURE_DIR}/config/." "${WORK_DIR}/config/"
else
  command -v pg_dump >/dev/null 2>&1 || { echo "ERROR: pg_dump is required for live DB backup." >&2; exit 1; }
  : "${GOVSHIELD_DATABASE_URL:?GOVSHIELD_DATABASE_URL must be set for live DB backup}"
  pg_dump --format=custom --no-owner --no-privileges --dbname="${GOVSHIELD_DATABASE_URL}" \
    --file="${WORK_DIR}/db/govshield.dump"
  if [[ -d "${GOVSHIELD_MINIO_DATA_DIR:-/var/lib/govshield/minio}" ]]; then
    tar -cf "${WORK_DIR}/minio/minio-data.tar" -C "${GOVSHIELD_MINIO_DATA_DIR:-/var/lib/govshield/minio}" .
  fi
  cp -a infrastructure/helm/govshield-platform/values*.yaml "${WORK_DIR}/config/" 2>/dev/null || true
fi

(
  cd "${WORK_DIR}"
  find db minio config -type f | LC_ALL=C sort | xargs sha256sum > SHA256SUMS.txt
)

PLAIN_TAR="${OUT_DIR}/govshield-backup-${TIMESTAMP}.tar.gz"
ENC_ARCHIVE="${PLAIN_TAR}.enc"

tar -czf "${PLAIN_TAR}" -C "${WORK_DIR}" .
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
  -in "${PLAIN_TAR}" -out "${ENC_ARCHIVE}" -pass "file:${PASSPHRASE_FILE}"
rm -f "${PLAIN_TAR}"
sha256sum "${ENC_ARCHIVE}" > "${ENC_ARCHIVE}.sha256"

echo "${ENC_ARCHIVE}"
