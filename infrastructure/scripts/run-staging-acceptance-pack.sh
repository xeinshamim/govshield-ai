#!/usr/bin/env bash
# GovShield AI — Phase 12 One-Command Staging & Release Acceptance Pack Runner
# Generates a tamper-evident evidence bundle (manifest.json, logs/*.log, SHA256SUMS.txt).
#
# Modes:
#   --mode local   (default) Runs all locally verifiable engineering/security/checksum/pre-flight
#                            gates and records live staging gates honestly as SKIPPED_LOCAL_MODE.
#                            NEVER fabricates live staging passes.
#   --mode staging           Fail-closed live staging gate runner. Executes all local gates PLUS
#                            live PostgreSQL 16 migration/RLS isolation, 11-overlay Helm validation,
#                            Terraform validation, and staging API health/smoke probes. Exits
#                            non-zero if any required staging dependency or check fails.
#
# Usage:
#   bash infrastructure/scripts/run-staging-acceptance-pack.sh --mode local --output-dir /tmp/gs-pack
#   DATABASE_URL=... STAGING_API_URL=https://... bash infrastructure/scripts/run-staging-acceptance-pack.sh --mode staging

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MODE="local"
OUTPUT_DIR=""
SKIP_TESTS=0
SKIP_BUILD=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode)
      MODE="${2:-}"
      shift 2
      ;;
    --output-dir)
      OUTPUT_DIR="${2:-}"
      shift 2
      ;;
    --skip-tests)
      SKIP_TESTS=1
      shift
      ;;
    --skip-build)
      SKIP_BUILD=1
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--mode local|staging] [--output-dir <dir>] [--skip-tests] [--skip-build]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      exit 2
      ;;
  esac
done

if [[ "${MODE}" != "local" && "${MODE}" != "staging" ]]; then
  echo "ERROR: Invalid --mode '${MODE}'. Must be 'local' or 'staging'." >&2
  exit 2
fi

TIMESTAMP_UTC="$(date -u +%Y%m%dT%H%M%SZ)"
STARTED_ISO="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
if [[ -z "${OUTPUT_DIR}" ]]; then
  OUTPUT_DIR="/tmp/govshield-acceptance-${MODE}-${TIMESTAMP_UTC}"
fi

mkdir -p "${OUTPUT_DIR}/logs"
RESULTS_TSV="${OUTPUT_DIR}/.gate-results.tsv"
: > "${RESULTS_TSV}"

PASS_COUNT=0
FAIL_COUNT=0
SKIP_COUNT=0
BLOCKED_COUNT=0

record_gate() {
  local gate_id="$1"
  local title="$2"
  local status="$3"
  local log_rel="$4"
  local note="$5"
  printf "%s\t%s\t%s\t%s\t%s\n" "${gate_id}" "${title}" "${status}" "${log_rel}" "${note}" >> "${RESULTS_TSV}"
  case "${status}" in
    PASS)
      PASS_COUNT=$((PASS_COUNT + 1))
      printf "[PASS]    %-24s %s\n" "${gate_id}" "${title}"
      ;;
    FAIL)
      FAIL_COUNT=$((FAIL_COUNT + 1))
      printf "[FAIL]    %-24s %s (%s)\n" "${gate_id}" "${title}" "${note}" >&2
      ;;
    SKIPPED_LOCAL_MODE|SKIPPED_BY_FLAG)
      SKIP_COUNT=$((SKIP_COUNT + 1))
      printf "[SKIP]    %-24s %s (%s)\n" "${gate_id}" "${title}" "${status}"
      ;;
    BLOCKED_MISSING_DEPENDENCY)
      BLOCKED_COUNT=$((BLOCKED_COUNT + 1))
      printf "[BLOCKED] %-24s %s (%s)\n" "${gate_id}" "${title}" "${note}" >&2
      ;;
  esac
}

run_gate_cmd() {
  local gate_id="$1"
  local title="$2"
  shift 2
  local log_rel="logs/${gate_id}.log"
  local log_abs="${OUTPUT_DIR}/${log_rel}"
  if (cd "${ROOT_DIR}" && "$@") >"${log_abs}" 2>&1; then
    record_gate "${gate_id}" "${title}" "PASS" "${log_rel}" "Executed cleanly"
  else
    local rc=$?
    record_gate "${gate_id}" "${title}" "FAIL" "${log_rel}" "Command exited with status ${rc}"
  fi
}

echo "========================================================================"
echo "GovShield AI — Phase 12 Release Acceptance Pack (mode=${MODE})"
echo "Started UTC : ${STARTED_ISO}"
echo "Output Dir  : ${OUTPUT_DIR}"
echo "========================================================================"

# ------------------------------------------------------------------------------
# Section A: Always-Runnable Local / CI Engineering & Security Gates
# ------------------------------------------------------------------------------
run_gate_cmd "g01_env_discovery" "Staging 19-dependency environment discovery probe" \
  bash infrastructure/scripts/discover-staging-environment.sh

run_gate_cmd "g03_migration_checksums" "Protected PostgreSQL migration SHA-256 checksums (001-016)" \
  bash database/verify_migration_checksums.sh

run_gate_cmd "g04_release_preflight" "Sovereign production release pre-flight invariants" \
  bash infrastructure/scripts/verify-production-release.sh

run_gate_cmd "g04_harbor_dryrun" "Harbor Buildx/Trivy/Syft/Cosign release pipeline dry-run" \
  env DRY_RUN=1 bash infrastructure/harbor/harbor-build-sign-push.sh

if [[ "${SKIP_TESTS}" -eq 0 ]]; then
  run_gate_cmd "g02_ts_lint" "TypeScript strict type-check (tsc --noEmit)" \
    npm run lint

  run_gate_cmd "g02_firestore_rules" "Firestore security rules static validation (eslint)" \
    npx eslint firestore.rules

  run_gate_cmd "g02_node_tests" "Node/TS automated test suite (npm test)" \
    npm test

  run_gate_cmd "g02_python_tests" "Python FastAPI automated test suite" \
    env PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -t services/api
else
  record_gate "g02_ts_lint" "TypeScript strict type-check (tsc --noEmit)" "SKIPPED_BY_FLAG" "" "Skipped via --skip-tests"
  record_gate "g02_firestore_rules" "Firestore security rules static validation (eslint)" "SKIPPED_BY_FLAG" "" "Skipped via --skip-tests"
  record_gate "g02_node_tests" "Node/TS automated test suite (npm test)" "SKIPPED_BY_FLAG" "" "Skipped via --skip-tests"
  record_gate "g02_python_tests" "Python FastAPI automated test suite" "SKIPPED_BY_FLAG" "" "Skipped via --skip-tests"
fi

if [[ "${SKIP_BUILD}" -eq 0 ]]; then
  run_gate_cmd "g02_frontend_build" "Production Vite bundle build (npm run build)" \
    npm run build

  run_gate_cmd "g02_live_prod_browser" "Live production ESM boot, HTTP security & Headless Chromium 5-viewport check" \
    node infrastructure/scripts/verify-live-production-browser.mjs
else
  record_gate "g02_frontend_build" "Production Vite bundle build (npm run build)" "SKIPPED_BY_FLAG" "" "Skipped via --skip-build"
  record_gate "g02_live_prod_browser" "Live production ESM boot, HTTP security & Headless Chromium 5-viewport check" "SKIPPED_BY_FLAG" "" "Skipped via --skip-build"
fi

# ------------------------------------------------------------------------------
# Section B: Live Staging Infrastructure Gates (Honest Skip in Local, Fail-Closed in Staging)
# ------------------------------------------------------------------------------
if [[ "${MODE}" == "local" ]]; then
  record_gate "g03_go_race_and_lockfile" "Go 1.25 ingest & agents -race/vet tests + services/ingest/go.sum verify" "SKIPPED_LOCAL_MODE" "" "Requires Go 1.25 toolchain and services/ingest/go.sum in --mode staging"
  record_gate "g03_live_pg16_rls" "Live PostgreSQL 16 migrations + NOBYPASSRLS isolation suite" "SKIPPED_LOCAL_MODE" "" "Requires authorized live PostgreSQL 16 + psql in --mode staging"
  record_gate "g07_helm_7env_validate" "Helm lint & template across all 11 environment & sovereign overlays" "SKIPPED_LOCAL_MODE" "" "Requires helm CLI in --mode staging"
  record_gate "g07_terraform_validate" "Sovereign Terraform IaC fmt/validate check" "SKIPPED_LOCAL_MODE" "" "Requires terraform CLI in --mode staging"
  record_gate "g09_staging_api_health" "Live staging HTTPS health & endurance smoke check" "SKIPPED_LOCAL_MODE" "" "Requires STAGING_API_URL in --mode staging"
else
  # Live Staging Gate: Go 1.25 Race Tests, Vet & Authentic go.sum Lockfile (DEF-004 / G-03)
  GO_VERSION=""
  if command -v go >/dev/null 2>&1; then
    GO_VERSION="$(go version 2>/dev/null || true)"
  fi
  if [[ "${GO_VERSION}" =~ go1\.25([[:space:].]|$) ]] && [[ -s "${ROOT_DIR}/services/ingest/go.sum" ]]; then
    run_gate_cmd "g03_go_race_and_lockfile" "Go 1.25 ingest & agents -race/vet tests + services/ingest/go.sum verify" \
      bash -c 'set -euo pipefail; (cd services/ingest && go mod verify && go vet ./... && go test -race ./...) && (cd agents/linux-endpoint && go vet ./... && go test -race ./...) && (cd agents/windows-endpoint && go vet ./... && go test -race ./...)'
  else
    record_gate "g03_go_race_and_lockfile" "Go 1.25 ingest & agents -race/vet tests + services/ingest/go.sum verify" \
      "BLOCKED_MISSING_DEPENDENCY" "" "Go 1.25 toolchain absent or services/ingest/go.sum not yet generated on Go 1.25 runner (DEF-004)"
  fi

  # Live Staging Gate: PostgreSQL 16 + TimescaleDB + NOBYPASSRLS RLS Suite
  if command -v psql >/dev/null 2>&1 && [[ -n "${DATABASE_URL:-${GOVSHIELD_DATABASE_URL:-}}" ]]; then
    run_gate_cmd "g03_live_pg16_rls" "Live PostgreSQL 16 migrations + NOBYPASSRLS isolation suite" \
      bash -c 'bash database/migrate.sh && bash database/tests/run_postgres_rls_tests.sh'
  else
    record_gate "g03_live_pg16_rls" "Live PostgreSQL 16 migrations + NOBYPASSRLS isolation suite" \
      "BLOCKED_MISSING_DEPENDENCY" "" "psql binary or DATABASE_URL/GOVSHIELD_DATABASE_URL not configured"
  fi

  # Live Staging Gate: 11-Overlay Helm Lint & Template (preserves legacy gate ID for contract compatibility)
  if command -v helm >/dev/null 2>&1; then
    run_gate_cmd "g07_helm_7env_validate" "Helm lint & template across all 11 environment & sovereign overlays" \
      bash -c 'set -euo pipefail; helm lint infrastructure/helm/govshield-platform; for e in dev integration sectest staging pilot production dr south-asia airgapped; do helm template "govshield-${e}" infrastructure/helm/govshield-platform -f infrastructure/helm/govshield-platform/values.yaml -f "infrastructure/helm/govshield-platform/values-${e}.yaml" > "/tmp/gs-helm-${e}.yaml"; done; helm template govshield-gcc infrastructure/helm/govshield-platform -f infrastructure/helm/govshield-platform/values.yaml -f infrastructure/helm/govshield-platform/values-airgapped.yaml -f infrastructure/helm/govshield-platform/values-gcc.yaml > /tmp/gs-helm-gcc.yaml; helm template govshield-multidc infrastructure/helm/govshield-platform -f infrastructure/helm/govshield-platform/values.yaml -f infrastructure/helm/govshield-platform/values-production.yaml -f infrastructure/helm/govshield-platform/values-multidc.yaml > /tmp/gs-helm-multidc.yaml; ! grep -q "0\.0\.0\.0/0" /tmp/gs-helm-airgapped.yaml; ! grep -q "0\.0\.0\.0/0" /tmp/gs-helm-gcc.yaml; ! grep -q "0\.0\.0\.0/0" /tmp/gs-helm-multidc.yaml'
  else
    record_gate "g07_helm_7env_validate" "Helm lint & template across all 11 environment & sovereign overlays" \
      "BLOCKED_MISSING_DEPENDENCY" "" "helm CLI not found in PATH"
  fi

  # Live Staging Gate: Sovereign Terraform IaC Validation
  if command -v terraform >/dev/null 2>&1; then
    run_gate_cmd "g07_terraform_validate" "Sovereign Terraform IaC fmt/validate check" \
      bash -c 'set -euo pipefail; terraform -chdir=infrastructure/terraform init -backend=false -input=false >/dev/null && terraform -chdir=infrastructure/terraform validate'
  else
    record_gate "g07_terraform_validate" "Sovereign Terraform IaC fmt/validate check" \
      "BLOCKED_MISSING_DEPENDENCY" "" "terraform CLI not found in PATH"
  fi

  # Live Staging Gate: HTTPS Staging API Health & Short Endurance Probe
  if [[ -n "${STAGING_API_URL:-}" ]] && [[ "${STAGING_API_URL}" =~ ^https:// ]]; then
    run_gate_cmd "g09_staging_api_health" "Live staging HTTPS health & endurance smoke check" \
      curl --fail --silent --show-error --max-time 15 "${STAGING_API_URL%/}/api/health"
  else
    record_gate "g09_staging_api_health" "Live staging HTTPS health & endurance smoke check" \
      "BLOCKED_MISSING_DEPENDENCY" "" "STAGING_API_URL (https://) not configured"
  fi
fi

# ------------------------------------------------------------------------------
# Section C: Emit Tamper-Evident Manifest & SHA256SUMS.txt
# ------------------------------------------------------------------------------
COMPLETED_ISO="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
VERDICT="FAILED"
EXIT_CODE=1

if [[ "${MODE}" == "local" ]]; then
  if [[ "${FAIL_COUNT}" -eq 0 && "${BLOCKED_COUNT}" -eq 0 ]]; then
    VERDICT="LOCAL_BASELINE_PASSED_STAGING_PENDING"
    EXIT_CODE=0
  else
    VERDICT="LOCAL_BASELINE_FAILED"
    EXIT_CODE=1
  fi
else
  if [[ "${FAIL_COUNT}" -eq 0 && "${BLOCKED_COUNT}" -eq 0 ]]; then
    VERDICT="STAGING_PACK_PASSED_PENDING_VAPT_AND_SIGNOFF"
    EXIT_CODE=0
  elif [[ "${BLOCKED_COUNT}" -gt 0 && "${FAIL_COUNT}" -eq 0 ]]; then
    VERDICT="STAGING_BLOCKED_MISSING_DEPENDENCIES"
    EXIT_CODE=1
  else
    VERDICT="STAGING_PACK_FAILED"
    EXIT_CODE=1
  fi
fi

python3 - "${RESULTS_TSV}" "${OUTPUT_DIR}/manifest.json" "${MODE}" "${STARTED_ISO}" "${COMPLETED_ISO}" "${VERDICT}" "${PASS_COUNT}" "${FAIL_COUNT}" "${SKIP_COUNT}" "${BLOCKED_COUNT}" <<'PYEOF'
import json
import platform
import sys

tsv_path, out_path, mode, started, completed, verdict = sys.argv[1:7]
pass_cnt, fail_cnt, skip_cnt, blocked_cnt = [int(x) for x in sys.argv[7:11]]

gates = []
with open(tsv_path, "r", encoding="utf-8") as fh:
    for raw in fh:
        raw = raw.rstrip("\n")
        if not raw:
            continue
        gate_id, title, status, log_rel, note = raw.split("\t")
        gates.append({
            "id": gate_id,
            "title": title,
            "status": status,
            "logFile": log_rel or None,
            "note": note,
        })

manifest = {
    "schemaVersion": "1.0.0",
    "platform": "GovShield AI",
    "dossierRef": "docs/release/RELEASE_ACCEPTANCE_DOSSIER.md",
    "mode": mode,
    "startedAtUtc": started,
    "completedAtUtc": completed,
    "host": {
        "system": platform.system(),
        "release": platform.release(),
        "machine": platform.machine(),
    },
    "summary": {
        "pass": pass_cnt,
        "fail": fail_cnt,
        "skipped": skip_cnt,
        "blocked": blocked_cnt,
        "total": len(gates),
    },
    "verdict": verdict,
    "gates": gates,
}

with open(out_path, "w", encoding="utf-8") as out:
    json.dump(manifest, out, indent=2)
    out.write("\n")
PYEOF

rm -f "${RESULTS_TSV}"

(
  cd "${OUTPUT_DIR}"
  find manifest.json logs -type f | LC_ALL=C sort | xargs sha256sum > SHA256SUMS.txt
)

echo "------------------------------------------------------------------------"
echo "Verdict  : ${VERDICT}"
echo "Summary  : PASS=${PASS_COUNT} | FAIL=${FAIL_COUNT} | SKIPPED=${SKIP_COUNT} | BLOCKED=${BLOCKED_COUNT}"
echo "Manifest : ${OUTPUT_DIR}/manifest.json"
echo "Checksums: ${OUTPUT_DIR}/SHA256SUMS.txt"
echo "========================================================================"

exit "${EXIT_CODE}"
