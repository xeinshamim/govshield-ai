#!/usr/bin/env bash
set -euo pipefail

# GovShield AI — Track A Sovereign Release Isolation & Governance Boundary Verifier
#
# Modes:
#   --check              Verify Track A directories, human-engineering governance controls,
#                        and zero AI Studio / Track B preview contamination inside Track A.
#   --out <target_dir>   Run --check, export a clean Track A sovereign release tree free of
#                        AI Studio / Track B preview artifacts, and emit TRACK_A_MANIFEST.sha256.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MODE=""
OUT_DIR=""

usage() {
  cat <<'EOF'
Usage:
  bash infrastructure/scripts/export-track-a-release.sh --check
  bash infrastructure/scripts/export-track-a-release.sh --out <target_dir>
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --check)
      MODE="check"
      shift
      ;;
    --out)
      MODE="export"
      OUT_DIR="${2:-}"
      if [[ -z "${OUT_DIR}" ]]; then
        echo "ERROR: --out requires a target directory path." >&2
        exit 2
      fi
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ -z "${MODE}" ]]; then
  usage >&2
  exit 2
fi

FAILURES=0
pass() { echo "[PASS] $1"; }
fail() { echo "[FAIL] $1" >&2; FAILURES=$((FAILURES + 1)); }

echo "=== GovShield AI Track A Sovereign Boundary & Governance Check ==="

# 1. Required Track A sovereign directories
REQUIRED_TRACK_A_DIRS=(
  "services/api"
  "services/ingest"
  "agents/linux-endpoint"
  "agents/windows-endpoint"
  "apps/console"
  "apps/corporate-web"
  "database"
  "infrastructure"
  "packages/contracts"
  "design-tokens"
  "docs"
  "security"
)

for rel in "${REQUIRED_TRACK_A_DIRS[@]}"; do
  if [[ -d "${ROOT_DIR}/${rel}" ]]; then
    pass "Track A directory present: ${rel}"
  else
    fail "Missing required Track A directory: ${rel}"
  fi
done

# 2. Mandatory human-engineering governance & handover artifacts
REQUIRED_GOVERNANCE_FILES=(
  ".github/CODEOWNERS"
  ".github/PULL_REQUEST_TEMPLATE.md"
  ".github/ISSUE_TEMPLATE/security_audit_finding.md"
  ".github/ISSUE_TEMPLATE/architecture_rfc.md"
  "CONTRIBUTING.md"
  "SECURITY.md"
  "docs/governance/HUMAN_ENGINEERING_HANDOVER_AND_PROVENANCE_POLICY.md"
)

for rel in "${REQUIRED_GOVERNANCE_FILES[@]}"; do
  if [[ -f "${ROOT_DIR}/${rel}" ]]; then
    pass "Governance artifact present: ${rel}"
  else
    fail "Missing mandatory governance artifact: ${rel}"
  fi
done

# 3. Verify Track A source trees never depend on AI Studio / Track B preview artifacts
TRACK_A_SCAN_TARGETS=(
  "services/api/app"
  "services/ingest"
  "agents/linux-endpoint"
  "agents/windows-endpoint"
  "apps/console/src"
  "apps/corporate-web/src"
  "infrastructure/helm"
)

CONTAMINATION=0
for scan_rel in "${TRACK_A_SCAN_TARGETS[@]}"; do
  if [[ -d "${ROOT_DIR}/${scan_rel}" ]]; then
    if grep -rnE 'firebase-applet-config\.json|\.aistudio/' "${ROOT_DIR}/${scan_rel}" >/dev/null 2>&1; then
      fail "Track A boundary contamination detected in ${scan_rel} (references firebase-applet-config.json or .aistudio/)"
      CONTAMINATION=1
    fi
  fi
done
if [[ "${CONTAMINATION}" -eq 0 ]]; then
  pass "Zero Track B / AI Studio preview artifact references inside Track A source trees"
fi

if [[ "${FAILURES}" -gt 0 ]]; then
  echo "=== TRACK A CHECK FAILED (${FAILURES} issue(s)) ===" >&2
  exit 1
fi

echo "=== TRACK A CHECK PASSED (0 issues) ==="

if [[ "${MODE}" == "check" ]]; then
  exit 0
fi

# Export mode: materialize a clean Track A sovereign release tree
mkdir -p "${OUT_DIR}"
ABS_OUT="$(cd "${OUT_DIR}" && pwd)"

if [[ "${ABS_OUT}" == "${ROOT_DIR}" ]] || [[ "${ABS_OUT}" == "${ROOT_DIR}"/* ]]; then
  echo "ERROR: Refusing to export inside the source repository (${ABS_OUT}). Use a path outside ${ROOT_DIR}." >&2
  exit 2
fi

EXPORT_PATHS=()
for candidate in \
  "services" \
  "agents" \
  "apps" \
  "database" \
  "infrastructure" \
  "packages" \
  "design-tokens" \
  "config" \
  "security" \
  "docs" \
  ".github" \
  "LICENSE" \
  "SECURITY.md" \
  "CONTRIBUTING.md" \
  ".gitlab-ci.yml" \
  ".golangci.yml" \
  ".sops.yaml" \
  ".gitignore"; do
  if [[ -e "${ROOT_DIR}/${candidate}" ]]; then
    EXPORT_PATHS+=("${candidate}")
  fi
done

echo "Exporting Track A sovereign tree to: ${ABS_OUT}"

tar -C "${ROOT_DIR}" \
  --exclude='node_modules' \
  --exclude='.next' \
  --exclude='__pycache__' \
  --exclude='.pytest_cache' \
  --exclude='.ruff_cache' \
  --exclude='.mypy_cache' \
  --exclude='.git' \
  --exclude='.aistudio' \
  --exclude='.govshield-data' \
  --exclude='dist' \
  --exclude='coverage' \
  --exclude='bun.lock' \
  -cf - "${EXPORT_PATHS[@]}" | tar -C "${ABS_OUT}" -xf -

# Verify forbidden Track B / AI Studio preview files are strictly absent from export
FORBIDDEN_IN_EXPORT=(
  "metadata.json"
  "firebase-applet-config.json"
  "firestore.rules"
  "server.ts"
  "src"
  ".aistudio"
  ".govshield-data"
  "bun.lock"
)

for bad in "${FORBIDDEN_IN_EXPORT[@]}"; do
  if [[ -e "${ABS_OUT}/${bad}" ]]; then
    echo "ERROR: Forbidden Track B / AI Studio artifact leaked into Track A export: ${bad}" >&2
    exit 1
  fi
done

# Generate deterministic SHA-256 verification manifest for sovereign handover
(
  cd "${ABS_OUT}"
  rm -f TRACK_A_MANIFEST.sha256
  find . -type f ! -name 'TRACK_A_MANIFEST.sha256' | LC_ALL=C sort | while IFS= read -r f; do
    sha256sum "${f#./}"
  done > TRACK_A_MANIFEST.sha256
)

FILE_COUNT="$(wc -l < "${ABS_OUT}/TRACK_A_MANIFEST.sha256" | tr -d ' ')"
echo "[PASS] Track A sovereign release exported cleanly (${FILE_COUNT} files verified in TRACK_A_MANIFEST.sha256)"
