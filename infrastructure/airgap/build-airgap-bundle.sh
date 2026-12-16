#!/usr/bin/env bash
# GovShield AI Technologies — Sovereign Air-Gap Offline Bundle Builder
# Exports pinned OCI container images, generates CycloneDX & SPDX SBOMs via Syft,
# creates SHA256SUMS.txt, and signs artifacts offline via Cosign (zero Rekor egress).

set -euo pipefail
IFS=$'\n\t'

BUNDLE_VERSION="${GOVSHIELD_BUNDLE_VERSION:-0.6.0}"
OUT_DIR="${1:-./dist/airgap-bundle-${BUNDLE_VERSION}}"
COSIGN_KEY_PATH="${COSIGN_KEY_PATH:-}"
DRY_RUN="${DRY_RUN:-0}"

IMAGES=(
  "govshield/api:0.2.0"
  "govshield/ingest:0.1.0"
  "govshield/console:0.1.0"
  "govshield/corporate-web:0.1.0"
  "timescale/timescaledb:2.17.2-pg16"
  "redis:7.4-alpine"
  "nats:2.10.24-alpine"
  "minio/minio:RELEASE.2024-11-07T00-52-20Z"
  "quay.io/keycloak/keycloak:26.0.7"
  "ollama/ollama:0.5.7"
)

require_cmd() {
  local cmd="$1"
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required supply-chain tool '${cmd}' not found in PATH." >&2
    exit 1
  fi
}

echo "==> GovShield Sovereign Air-Gap Bundle Builder (v${BUNDLE_VERSION})"
echo "    Output directory: ${OUT_DIR}"

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Would export ${#IMAGES[@]} pinned images, generate Syft SBOMs, compute SHA256SUMS.txt, and sign with Cosign."
  exit 0
fi

require_cmd docker
require_cmd syft
require_cmd cosign
require_cmd sha256sum
require_cmd tar

if [[ -z "${COSIGN_KEY_PATH}" || ! -f "${COSIGN_KEY_PATH}" ]]; then
  echo "ERROR: Set COSIGN_KEY_PATH to an existing institutional cosign private key file (e.g., cosign.key)." >&2
  echo "       Generate offline keys once via: cosign generate-key-pair" >&2
  exit 1
fi

mkdir -p "${OUT_DIR}/images" "${OUT_DIR}/sbom" "${OUT_DIR}/helm" "${OUT_DIR}/signatures"

echo "==> 1/5 Packaging Helm chart (3-Node HA + Air-Gap Values)..."
tar -czf "${OUT_DIR}/helm/govshield-platform-${BUNDLE_VERSION}.tgz" \
  -C "infrastructure/helm" "govshield-platform"

echo "==> 2/5 Exporting pinned OCI images & generating Syft SBOMs (CycloneDX + SPDX)..."
MANIFEST_FILE="${OUT_DIR}/image-manifest.txt"
: > "${MANIFEST_FILE}"

for img in "${IMAGES[@]}"; do
  safe_name="$(printf '%s' "${img}" | tr '/:' '__')"
  tar_path="${OUT_DIR}/images/${safe_name}.tar"

  echo "    - Exporting ${img} -> ${tar_path}"
  docker save -o "${tar_path}" "${img}"

  echo "    - Generating CycloneDX & SPDX SBOMs for ${img}"
  syft "docker-archive:${tar_path}" -o "cyclonedx-json=${OUT_DIR}/sbom/${safe_name}.cdx.json"
  syft "docker-archive:${tar_path}" -o "spdx-json=${OUT_DIR}/sbom/${safe_name}.spdx.json"

  printf '%s\n' "${img}" >> "${MANIFEST_FILE}"
done

echo "==> 3/5 Generating repository source SBOM..."
syft "dir:." -o "cyclonedx-json=${OUT_DIR}/sbom/govshield-repo-source.cdx.json"

echo "==> 4/5 Computing deterministic SHA-256 checksums..."
(
  cd "${OUT_DIR}"
  find images sbom helm image-manifest.txt -type f | LC_ALL=C sort | xargs sha256sum > SHA256SUMS.txt
)

echo "==> 5/5 Signing SHA256SUMS.txt & Helm archive offline with Cosign (no Rekor upload)..."
cosign sign-blob \
  --yes \
  --tlog-upload=false \
  --key "${COSIGN_KEY_PATH}" \
  --output-signature "${OUT_DIR}/signatures/SHA256SUMS.txt.sig" \
  "${OUT_DIR}/SHA256SUMS.txt"

cosign sign-blob \
  --yes \
  --tlog-upload=false \
  --key "${COSIGN_KEY_PATH}" \
  --output-signature "${OUT_DIR}/signatures/govshield-platform-${BUNDLE_VERSION}.tgz.sig" \
  "${OUT_DIR}/helm/govshield-platform-${BUNDLE_VERSION}.tgz"

echo "==> Air-gap bundle complete and signed at: ${OUT_DIR}"
