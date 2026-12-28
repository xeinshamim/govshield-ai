#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# GovShield AI — Sovereign On-Premises Harbor Buildx, Scan, SBOM & Cosign Release
# ==============================================================================
# Builds production images with Docker Buildx, pushes to private on-premises
# Harbor projects via least-privilege robot accounts, captures immutable SHA-256
# digests, runs Trivy CRITICAL/HIGH vulnerability gates, generates CycloneDX SBOMs
# with Syft, and signs + attests every image digest with Cosign.
#
# Never invents or fabricates image digests. Use DRY_RUN=1 to validate command
# structure offline when Docker/Harbor/Trivy/Syft/Cosign are unavailable.
#
# Required environment variables (non-dry-run):
#   HARBOR_REGISTRY      e.g. harbor.govshield.local
#   HARBOR_PROJECT       e.g. govshield-prod
#   RELEASE_TAG          e.g. v1.8.0 (strict semver vX.Y.Z)
#   HARBOR_ROBOT_USER    e.g. robot$govshield-prod+ci-publisher (push-only robot)
#   HARBOR_ROBOT_SECRET  Injected via Vault/CI secret (never hardcoded)
#   COSIGN_KEY_REF       e.g. pkcs11:token=govshield-hsm... or /run/secrets/cosign.key
#
# Optional:
#   PLATFORMS            Default: linux/amd64
#   DRY_RUN              Default: 0 (set 1 to print validated execution plan only)
#   OUTPUT_DIR           Default: ./artifacts/harbor-release
# ==============================================================================

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
HARBOR_REGISTRY="${HARBOR_REGISTRY:-harbor.govshield.local}"
HARBOR_PROJECT="${HARBOR_PROJECT:-govshield-prod}"
RELEASE_TAG="${RELEASE_TAG:-v0.0.0-dev}"
PLATFORMS="${PLATFORMS:-linux/amd64}"
DRY_RUN="${DRY_RUN:-0}"
OUTPUT_DIR="${OUTPUT_DIR:-${ROOT_DIR}/artifacts/harbor-release}"

if [[ "${DRY_RUN}" != "1" ]]; then
  if ! [[ "${RELEASE_TAG}" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "ERROR: RELEASE_TAG must follow strict semver vX.Y.Z for production Harbor releases (got '${RELEASE_TAG}')." >&2
    exit 1
  fi
  if [[ -z "${HARBOR_ROBOT_USER:-}" || -z "${HARBOR_ROBOT_SECRET:-}" ]]; then
    echo "ERROR: HARBOR_ROBOT_USER and HARBOR_ROBOT_SECRET must be set via Vault/CI secrets." >&2
    exit 1
  fi
  for tool in docker trivy syft cosign jq; do
    if ! command -v "${tool}" >/dev/null 2>&1; then
      echo "ERROR: Required sovereign supply-chain tool missing from PATH: ${tool}" >&2
      exit 1
    fi
  done
fi

# Canonical Track A Sovereign Control Plane + Corporate Web services
# Format: "service_name|dockerfile|context"
SERVICES=(
  "govshield-api|services/api/Dockerfile|services/api"
  "govshield-ingest|services/ingest/Dockerfile|services/ingest"
  "govshield-console|apps/console/Dockerfile|apps/console"
  "govshield-corporate-web|apps/corporate-web/Dockerfile|apps/corporate-web"
  "govshield-linux-agent|agents/linux-endpoint/Dockerfile|agents/linux-endpoint"
  "govshield-dr-tools|infrastructure/dr/Dockerfile|infrastructure/dr"
)

echo "=== GovShield AI Harbor On-Premises Release Pipeline ==="
echo "Registry  : ${HARBOR_REGISTRY}/${HARBOR_PROJECT}"
echo "Tag       : ${RELEASE_TAG}"
echo "Platforms : ${PLATFORMS}"
echo "Dry Run   : ${DRY_RUN}"

for entry in "${SERVICES[@]}"; do
  IFS='|' read -r svc dockerfile ctx <<<"${entry}"
  if [[ ! -f "${ROOT_DIR}/${dockerfile}" ]]; then
    echo "ERROR: Missing Dockerfile ${dockerfile} for service ${svc}" >&2
    exit 1
  fi
done

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Verified all ${#SERVICES[@]} service Dockerfiles exist."
  echo "[DRY-RUN] Would run: printf '%s' \"\$HARBOR_ROBOT_SECRET\" | docker login \"${HARBOR_REGISTRY}\" -u \"\$HARBOR_ROBOT_USER\" --password-stdin"
  for entry in "${SERVICES[@]}"; do
    IFS='|' read -r svc dockerfile ctx <<<"${entry}"
    ref="${HARBOR_REGISTRY}/${HARBOR_PROJECT}/${svc}:${RELEASE_TAG}"
    echo "[DRY-RUN] Would buildx push -> ${ref} (${dockerfile}, context=${ctx}, platform=${PLATFORMS})"
    echo "[DRY-RUN] Would capture immutable @sha256 digest via --metadata-file"
    echo "[DRY-RUN] Would scan with trivy image --severity CRITICAL,HIGH --exit-code 1"
    echo "[DRY-RUN] Would generate CycloneDX SBOM via syft packages"
    echo "[DRY-RUN] Would sign and attest SBOM via cosign sign & cosign attest --type cyclonedx"
  done
  echo "[DRY-RUN] No registry mutations performed and zero digests fabricated."
  exit 0
fi

mkdir -p "${OUTPUT_DIR}/sbom" "${OUTPUT_DIR}/metadata" "${OUTPUT_DIR}/trivy"

# Least-privilege Harbor robot-account authentication (secret via stdin, never argv)
printf '%s' "${HARBOR_ROBOT_SECRET}" | docker login "${HARBOR_REGISTRY}" -u "${HARBOR_ROBOT_USER}" --password-stdin
trap 'docker logout "${HARBOR_REGISTRY}" >/dev/null 2>&1 || true' EXIT

MANIFEST_TMP="${OUTPUT_DIR}/digests-${RELEASE_TAG}.jsonl"
: > "${MANIFEST_TMP}"

for entry in "${SERVICES[@]}"; do
  IFS='|' read -r svc dockerfile ctx <<<"${entry}"
  image_repo="${HARBOR_REGISTRY}/${HARBOR_PROJECT}/${svc}"
  tagged_ref="${image_repo}:${RELEASE_TAG}"
  meta_file="${OUTPUT_DIR}/metadata/${svc}.json"

  echo "--- Building & pushing ${tagged_ref} ---"
  docker buildx build \
    --platform "${PLATFORMS}" \
    --file "${ROOT_DIR}/${dockerfile}" \
    --tag "${tagged_ref}" \
    --provenance=true \
    --sbom=true \
    --metadata-file "${meta_file}" \
    --push \
    "${ROOT_DIR}/${ctx}"

  digest="$(jq -r '."containerimage.digest" // empty' "${meta_file}")"
  if ! [[ "${digest}" =~ ^sha256:[0-9a-f]{64}$ ]]; then
    echo "ERROR: Failed to extract immutable sha256 digest for ${svc} from ${meta_file}" >&2
    exit 1
  fi
  immutable_ref="${image_repo}@${digest}"
  echo "Captured immutable digest: ${immutable_ref}"

  echo "--- Trivy CRITICAL/HIGH gate: ${immutable_ref} ---"
  trivy image \
    --severity CRITICAL,HIGH \
    --ignore-unfixed \
    --exit-code 1 \
    --format json \
    --output "${OUTPUT_DIR}/trivy/${svc}-${RELEASE_TAG}.json" \
    "${immutable_ref}"

  echo "--- Syft CycloneDX SBOM: ${immutable_ref} ---"
  sbom_file="${OUTPUT_DIR}/sbom/${svc}-${RELEASE_TAG}.cdx.json"
  syft "${immutable_ref}" -o "cyclonedx-json=${sbom_file}"

  echo "--- Cosign sign & attest: ${immutable_ref} ---"
  if [[ -n "${COSIGN_KEY_REF:-}" ]]; then
    cosign sign --yes --key "${COSIGN_KEY_REF}" "${immutable_ref}"
    cosign attest --yes --key "${COSIGN_KEY_REF}" --predicate "${sbom_file}" --type cyclonedx "${immutable_ref}"
    cosign verify --key "${COSIGN_KEY_REF}.pub" "${immutable_ref}" >/dev/null
  else
    cosign sign --yes "${immutable_ref}"
    cosign attest --yes --predicate "${sbom_file}" --type cyclonedx "${immutable_ref}"
  fi

  jq -nc \
    --arg service "${svc}" \
    --arg repository "${image_repo}" \
    --arg tag "${RELEASE_TAG}" \
    --arg digest "${digest}" \
    --arg immutableRef "${immutable_ref}" \
    '{service: $service, repository: $repository, tag: $tag, digest: $digest, immutableRef: $immutableRef}' \
    >> "${MANIFEST_TMP}"
done

jq -s '{releaseTag: $tag, registry: $reg, project: $proj, images: .}' \
  --arg tag "${RELEASE_TAG}" \
  --arg reg "${HARBOR_REGISTRY}" \
  --arg proj "${HARBOR_PROJECT}" \
  "${MANIFEST_TMP}" > "${OUTPUT_DIR}/release-digests-${RELEASE_TAG}.json"
rm -f "${MANIFEST_TMP}"

sha256sum "${OUTPUT_DIR}/release-digests-${RELEASE_TAG}.json" > "${OUTPUT_DIR}/release-digests-${RELEASE_TAG}.json.sha256"
echo "=== Harbor Release Complete: ${OUTPUT_DIR}/release-digests-${RELEASE_TAG}.json ==="
