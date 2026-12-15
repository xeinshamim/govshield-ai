#!/usr/bin/env bash
# GovShield AI Technologies — Offline Air-Gap Verification & Zero-Egress Proof Script
# Runs inside strictly air-gapped environments (zero internet / zero Rekor calls).

set -euo pipefail
IFS=$'\n\t'

BUNDLE_DIR="${1:-}"
COSIGN_PUB_PATH="${COSIGN_PUB_PATH:-}"
K8S_NAMESPACE="${K8S_NAMESPACE:-}"

usage() {
  echo "Usage: COSIGN_PUB_PATH=/path/to/cosign.pub $0 <bundle-dir> [--verify-k8s-namespace <ns>]" >&2
  exit 1
}

if [[ -z "${BUNDLE_DIR}" || ! -d "${BUNDLE_DIR}" ]]; then
  usage
fi

shift || true
while [[ $# -gt 0 ]]; do
  case "$1" in
    --verify-k8s-namespace)
      K8S_NAMESPACE="${2:-}"
      shift 2
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      usage
      ;;
  esac
done

require_cmd() {
  local cmd="$1"
  if ! command -v "${cmd}" >/dev/null 2>&1; then
    echo "ERROR: Required verification tool '${cmd}' not found in PATH." >&2
    exit 1
  fi
}

require_cmd sha256sum
require_cmd cosign

if [[ -z "${COSIGN_PUB_PATH}" || ! -f "${COSIGN_PUB_PATH}" ]]; then
  echo "ERROR: Set COSIGN_PUB_PATH to the institutional cosign public key file (cosign.pub)." >&2
  exit 1
fi

echo "==> 1/4 Verifying offline Cosign signature on SHA256SUMS.txt..."
cosign verify-blob \
  --key "${COSIGN_PUB_PATH}" \
  --signature "${BUNDLE_DIR}/signatures/SHA256SUMS.txt.sig" \
  --insecure-ignore-tlog=true \
  "${BUNDLE_DIR}/SHA256SUMS.txt"

echo "==> 2/4 Verifying SHA-256 digests for all OCI tarballs, SBOMs, and Helm chart..."
(
  cd "${BUNDLE_DIR}"
  sha256sum -c SHA256SUMS.txt
)

echo "==> 3/4 Verifying SBOM completeness for every image in image-manifest.txt..."
while IFS= read -r img; do
  [[ -z "${img}" ]] && continue
  safe_name="$(printf '%s' "${img}" | tr '/:' '__')"
  for ext in "cdx.json" "spdx.json"; do
    sbom_file="${BUNDLE_DIR}/sbom/${safe_name}.${ext}"
    if [[ ! -s "${sbom_file}" ]]; then
      echo "ERROR: Missing or empty SBOM file: ${sbom_file}" >&2
      exit 1
    fi
  done
done < "${BUNDLE_DIR}/image-manifest.txt"
echo "    All CycloneDX and SPDX SBOM artifacts verified."

echo "==> 4/4 Zero-Egress Cluster Policy Proof..."
if [[ -n "${K8S_NAMESPACE}" ]]; then
  require_cmd kubectl
  kubectl get networkpolicy govshield-default-deny-all -n "${K8S_NAMESPACE}" >/dev/null
  if kubectl get networkpolicy -n "${K8S_NAMESPACE}" -o yaml | grep -q '0\.0\.0\.0/0'; then
    echo "ERROR: Prohibited 0.0.0.0/0 CIDR detected in namespace '${K8S_NAMESPACE}' NetworkPolicies!" >&2
    exit 1
  fi
  enforce_level="$(kubectl get namespace "${K8S_NAMESPACE}" -o jsonpath='{.metadata.labels.pod-security\.kubernetes\.io/enforce}')"
  if [[ "${enforce_level}" != "restricted" ]]; then
    echo "ERROR: Namespace '${K8S_NAMESPACE}' PodSecurity enforce label is '${enforce_level}', expected 'restricted'." >&2
    exit 1
  fi
  echo "    PASS: Namespace '${K8S_NAMESPACE}' enforces PodSecurity restricted + Default-Deny Zero-Egress."
else
  echo "    SKIPPED cluster check (pass --verify-k8s-namespace <ns> on target K8s cluster to run live policy proof)."
fi

echo "==> Offline air-gap verification PASSED."
