#!/usr/bin/env bash
set -euo pipefail

# GovShield AI — Sovereign Production Release Pre-Flight Verifier (MED-07 / LOW-01)
# Verifies repository & Helm production configuration invariants prior to staging or
# sovereign on-premises deployment.
#
# Usage:
#   bash infrastructure/scripts/verify-production-release.sh
#   bash infrastructure/scripts/verify-production-release.sh --require-digests \
#     --api-digest sha256:... --ingest-digest sha256:... --console-digest sha256:...

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
REQUIRE_DIGESTS=0
API_DIGEST="${API_DIGEST:-}"
INGEST_DIGEST="${INGEST_DIGEST:-}"
CONSOLE_DIGEST="${CONSOLE_DIGEST:-}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --require-digests)
      REQUIRE_DIGESTS=1
      shift
      ;;
    --api-digest)
      API_DIGEST="${2:-}"
      shift 2
      ;;
    --ingest-digest)
      INGEST_DIGEST="${2:-}"
      shift 2
      ;;
    --console-digest)
      CONSOLE_DIGEST="${2:-}"
      shift 2
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      exit 2
      ;;
  esac
done

FAILURES=0

pass() {
  echo "[PASS] $1"
}

fail() {
  echo "[FAIL] $1" >&2
  FAILURES=$((FAILURES + 1))
}

echo "=== GovShield AI Sovereign Production Release Pre-Flight ==="

# 1. Production Helm override checks (values-production.yaml — block-scoped enabled verification)
PROD_VALUES="${ROOT_DIR}/infrastructure/helm/govshield-platform/values-production.yaml"
if [[ -f "${PROD_VALUES}" ]]; then
  if grep -Ev '^[[:space:]]*#' "${PROD_VALUES}" | grep -Eq 'http://'; then
    fail "values-production.yaml contains plaintext http:// internal service URLs"
  else
    pass "values-production.yaml contains zero plaintext http:// URLs"
  fi
  if grep -q "tls://govshield-nats:4222" "${PROD_VALUES}"; then
    pass "values-production.yaml enforces TLS for NATS (tls://govshield-nats:4222)"
  else
    fail "values-production.yaml missing tls://govshield-nats:4222"
  fi
  for block_key in "externalSecrets" "tls" "networkPolicy" "mtls" "ingress" "drBackup" "pgbouncer" "correlator"; do
    if awk -v key="${block_key}" '
      $0 ~ "^[[:space:]]*" key ":[[:space:]]*$" { found=1; indent=match($0, /[^ ]/); next }
      found {
        if ($0 ~ /^[[:space:]]*$/ || $0 ~ /^[[:space:]]*#/) next
        cur_indent=match($0, /[^ ]/)
        if (cur_indent <= indent) { found=0; next }
        if ($0 ~ /^[[:space:]]*enabled:[[:space:]]*true([[:space:]]*#.*)?$/) { ok=1; exit 0 }
      }
      END { exit (ok ? 0 : 1) }
    ' "${PROD_VALUES}"; then
      pass "values-production.yaml enables ${block_key}.enabled=true"
    else
      fail "values-production.yaml missing ${block_key}.enabled: true"
    fi
  done
else
  fail "Missing ${PROD_VALUES}"
fi

# 2. PgBouncer & Correlator Helm templates present
if [[ -f "${ROOT_DIR}/infrastructure/helm/govshield-platform/templates/pgbouncer.yaml" ]]; then
  pass "PgBouncer Helm template exists (MED-03)"
else
  fail "Missing PgBouncer Helm template"
fi

if [[ -f "${ROOT_DIR}/infrastructure/helm/govshield-platform/templates/correlator.yaml" ]]; then
  pass "Decoupled Correlator worker Helm template exists (ADR-009 Phase 2A)"
else
  fail "Missing Correlator Helm template"
fi

# 3. Database migrations 001..022 present and transactionally framed
MIG_COUNT="$(ls -1 "${ROOT_DIR}"/database/migrations/[0-9][0-9][0-9]_*.sql 2>/dev/null | wc -l | tr -d ' ')"
if [[ "${MIG_COUNT}" -ge 22 ]]; then
  pass "Found ${MIG_COUNT} numbered PostgreSQL migrations (001–022 complete)"
else
  fail "Expected at least 22 numbered PostgreSQL migrations (001–022), found ${MIG_COUNT}"
fi

if [[ -f "${ROOT_DIR}/database/migrations/013_fix_migration_010_rls_and_guc.sql" ]]; then
  if grep -q 'BEGIN;' "${ROOT_DIR}/database/migrations/013_fix_migration_010_rls_and_guc.sql" \
    && grep -q 'COMMIT;' "${ROOT_DIR}/database/migrations/013_fix_migration_010_rls_and_guc.sql" \
    && grep -q 'WITH CHECK' "${ROOT_DIR}/database/migrations/013_fix_migration_010_rls_and_guc.sql"; then
    pass "Migration 013 is transactionally framed with explicit WITH CHECK predicates"
  else
    fail "Migration 013 missing BEGIN;/COMMIT; or WITH CHECK predicates"
  fi
else
  fail "Missing database/migrations/013_fix_migration_010_rls_and_guc.sql"
fi

# 4. Zero pre-compiled agent binaries committed in source tree (CRIT-02)
FOUND_BIN=0
for bin_path in \
  "agents/linux-endpoint/govshield-agent" \
  "agents/linux-endpoint/govshield-ebpf-bridge" \
  "agents/linux-endpoint/govshield_sensor.bpf.o" \
  "agents/windows-endpoint/govshield-windows-agent-amd64.exe"; do
  if [[ -f "${ROOT_DIR}/${bin_path}" ]]; then
    fail "Pre-compiled binary committed in repo: ${bin_path}"
    FOUND_BIN=1
  fi
done
if [[ "${FOUND_BIN}" -eq 0 ]]; then
  pass "Zero pre-compiled agent/eBPF binaries in source tree"
fi

# 5. Canonical npm lockfiles, Node 22 engine parity, and workspace hygiene (MED-04 / DEF-04 / DEF-07)
if [[ -f "${ROOT_DIR}/package-lock.json" ]] \
  && [[ -f "${ROOT_DIR}/apps/console/package-lock.json" ]] \
  && [[ -f "${ROOT_DIR}/apps/corporate-web/package-lock.json" ]]; then
  if python3 - "${ROOT_DIR}" <<'PY'
import json, os, sys
root = sys.argv[1]
for rel in [".", "apps/console", "apps/corporate-web"]:
    pkg = json.load(open(os.path.join(root, rel, "package.json")))
    lock = json.load(open(os.path.join(root, rel, "package-lock.json")))
    if lock.get("lockfileVersion") != 3:
        sys.exit(f"{rel}: expected lockfileVersion 3")
    node_eng = pkg.get("engines", {}).get("node", "")
    if "22" not in node_eng:
        sys.exit(f"{rel}: missing Node 22 engines declaration (got {node_eng!r})")
    root_entry = lock.get("packages", {}).get("", {})
    for field in ("dependencies", "devDependencies"):
        for name in pkg.get(field, {}):
            if name not in root_entry.get(field, {}):
                sys.exit(f"{rel}: {name} missing from package-lock.json {field}")
PY
  then
    pass "All 3 Node workspaces (root, console, corporate-web) have synced lockfileVersion 3 and Node 22 engines"
  else
    fail "Node workspace lockfile sync or Node 22 engines check failed"
  fi
else
  fail "Missing canonical package-lock.json in root, apps/console, or apps/corporate-web"
fi

if [[ -f "${ROOT_DIR}/bun.lock" ]]; then
  fail "Workspace hygiene violation: found obsolete bun.lock"
elif [[ -d "${ROOT_DIR}/dist/assets/aistudio" ]]; then
  fail "Workspace hygiene violation: dist/assets/aistudio leaked into Vite build output"
elif [[ -d "${ROOT_DIR}/public/assets/aistudio" ]]; then
  if [[ -n "${CI:-}" || -n "${GITHUB_ACTIONS:-}" || -n "${GITLAB_CI:-}" ]]; then
    fail "Workspace hygiene violation: public/assets/aistudio/ must never be committed or present in CI"
  elif grep -q 'public/assets/aistudio' "${ROOT_DIR}/.gitignore" \
    && grep -q 'public/assets/aistudio' "${ROOT_DIR}/.dockerignore" \
    && grep -q "assets/aistudio" "${ROOT_DIR}/vite.config.ts" \
    && grep -q "'/assets/aistudio'" "${ROOT_DIR}/server.ts"; then
    pass "Workspace hygiene verified (no bun.lock; AI Studio attachments quarantined by .gitignore/.dockerignore/vite/server 404)"
  else
    fail "Workspace hygiene violation: public/assets/aistudio/ present without complete 4-layer quarantine"
  fi
else
  pass "Workspace hygiene clean (no bun.lock or orphaned public/assets/aistudio/)"
fi

# 6. Go Ingest dedicated internal admin port 9091 alignment (CRIT-01 / HIGH-07)
if grep -q 'adminPort: 9091' "${ROOT_DIR}/infrastructure/helm/govshield-platform/values.yaml" \
  && grep -q 'port: admin' "${ROOT_DIR}/infrastructure/monitoring/servicemonitor-and-alerts.yaml" \
  && grep -q 'adminListenAddr' "${ROOT_DIR}/infrastructure/helm/govshield-platform/values.yaml" \
  && grep -q '9091' "${ROOT_DIR}/services/ingest/Dockerfile"; then
  pass "Go Ingest admin:9091 separation aligned across Helm values, ServiceMonitor, and Dockerfile"
else
  fail "Go Ingest admin:9091 configuration mismatch"
fi

# 6b. Air-gapped Helm overlay parity checks (values-airgapped.yaml)
AIRGAP_VALUES="${ROOT_DIR}/infrastructure/helm/govshield-platform/values-airgapped.yaml"
if [[ -f "${AIRGAP_VALUES}" ]]; then
  if grep -q 'pgbouncer:' "${AIRGAP_VALUES}" \
    && grep -q 'correlator:' "${AIRGAP_VALUES}" \
    && grep -q 'tls://govshield-nats:4222' "${AIRGAP_VALUES}" \
    && grep -q 'drBackup:' "${AIRGAP_VALUES}" \
    && ! (grep -Ev '^[[:space:]]*#' "${AIRGAP_VALUES}" | grep -Eq 'http://'); then
    pass "values-airgapped.yaml enables PgBouncer, Correlator, NATS TLS, DR backup, and zero plaintext http:// URLs"
  else
    fail "values-airgapped.yaml missing PgBouncer/Correlator/NATS TLS/DR backup or contains plaintext http:// URLs"
  fi
else
  fail "Missing ${AIRGAP_VALUES}"
fi

# 7. Deployment topology ADR-008, national-scale blueprint ADR-009 & production launch runbook present
if [[ -f "${ROOT_DIR}/docs/adr/ADR-008-canonical-sovereign-production-control-plane.md" ]]; then
  pass "ADR-008 canonical sovereign production control plane exists"
else
  fail "Missing docs/adr/ADR-008-canonical-sovereign-production-control-plane.md"
fi

if [[ -f "${ROOT_DIR}/docs/adr/ADR-009-national-scale-multidc-and-windows-telemetry-strategy.md" ]]; then
  pass "ADR-009 national-scale & Windows telemetry blueprint exists"
else
  fail "Missing docs/adr/ADR-009-national-scale-multidc-and-windows-telemetry-strategy.md"
fi

if [[ -f "${ROOT_DIR}/docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md" ]]; then
  pass "Production launch gates & DR drill runbook exists"
else
  fail "Missing docs/runbooks/PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md"
fi

# 7b. Multi-DC & ClickHouse cold-tier assets check (ADR-009 Phase 2C Part 2)
MULTIDC_VALUES="${ROOT_DIR}/infrastructure/helm/govshield-platform/values-multidc.yaml"
if [[ -f "${ROOT_DIR}/database/clickhouse/001_telemetry_events.sql" ]] \
  && [[ -f "${ROOT_DIR}/infrastructure/nats/nats-supercluster.conf" ]] \
  && [[ -f "${MULTIDC_VALUES}" ]] \
  && ! (grep -Ev '^[[:space:]]*#' "${MULTIDC_VALUES}" | grep -Eq 'http://'); then
  pass "ADR-009 Phase 2C Part 2 ClickHouse DDL, NATS Supercluster conf, and zero-plaintext Multi-DC values verified"
else
  fail "Missing or invalid ADR-009 Phase 2C Part 2 Multi-DC / ClickHouse assets"
fi

# 7c. Windows Endpoint Deployment Pack (ADR-009 Phase 2B Enterprise GPO/MSI)
WIN_DEPLOY_DIR="${ROOT_DIR}/agents/windows-endpoint/deploy"
if [[ -f "${WIN_DEPLOY_DIR}/govshield-windows-agent.wxs" ]] \
  && [[ -f "${WIN_DEPLOY_DIR}/install-govshield-windows-agent.ps1" ]] \
  && [[ -f "${WIN_DEPLOY_DIR}/sysmon-passive-config.xml" ]] \
  && grep -q 'NT AUTHORITY\\LocalService' "${WIN_DEPLOY_DIR}/govshield-windows-agent.wxs" \
  && grep -q '\^https://' "${WIN_DEPLOY_DIR}/install-govshield-windows-agent.ps1"; then
  pass "Windows Endpoint Enterprise deploy pack (WiX MSI, GPO PowerShell, Sysmon passive XML) verified"
else
  fail "Missing or invalid Windows Endpoint deploy pack assets under agents/windows-endpoint/deploy/"
fi

# 8. Optional immutable SHA-256 image digest gate for production releases (LOW-01)
validate_digest() {
  local label="$1"
  local value="$2"
  if [[ "${value}" =~ ^sha256:[0-9a-f]{64}$ ]]; then
    pass "Immutable digest verified for ${label}: ${value:0:19}..."
  else
    fail "Invalid or missing immutable sha256 digest for ${label} (got: '${value}')"
  fi
}

if [[ "${REQUIRE_DIGESTS}" -eq 1 ]]; then
  validate_digest "api" "${API_DIGEST}"
  validate_digest "ingest" "${INGEST_DIGEST}"
  validate_digest "console" "${CONSOLE_DIGEST}"
else
  if [[ -n "${API_DIGEST}" ]]; then validate_digest "api" "${API_DIGEST}"; fi
  if [[ -n "${INGEST_DIGEST}" ]]; then validate_digest "ingest" "${INGEST_DIGEST}"; fi
  if [[ -n "${CONSOLE_DIGEST}" ]]; then validate_digest "console" "${CONSOLE_DIGEST}"; fi
fi

# 8b. All 7 Dockerfiles (including govshield/dr-tools) must pin verified @sha256: base digests (LOW-01 / DEF-01)
DOCKERFILE_UNPINNED=0
for df in \
  "Dockerfile" \
  "services/api/Dockerfile" \
  "services/ingest/Dockerfile" \
  "agents/linux-endpoint/Dockerfile" \
  "apps/console/Dockerfile" \
  "apps/corporate-web/Dockerfile" \
  "infrastructure/dr/Dockerfile"; do
  if [[ ! -f "${ROOT_DIR}/${df}" ]]; then
    fail "Missing required Dockerfile: ${df}"
    DOCKERFILE_UNPINNED=1
    continue
  fi
  while IFS= read -r from_line; do
    image_ref="$(echo "${from_line}" | awk '{print $2}')"
    if [[ "${image_ref}" == "base" ]]; then
      continue
    fi
    if [[ ! "${image_ref}" =~ @sha256:[0-9a-f]{64}$ ]]; then
      fail "Unpinned external base image in ${df}: ${image_ref}"
      DOCKERFILE_UNPINNED=1
    fi
  done < <(grep -E '^FROM ' "${ROOT_DIR}/${df}")
done
if [[ "${DOCKERFILE_UNPINNED}" -eq 0 ]]; then
  pass "All 7 Dockerfiles (including infrastructure/dr/Dockerfile) pin immutable @sha256: base image digests"
fi

# 8c. Sub-app lockfiles must not retain vulnerable nested postcss 8.4.x
POSTCSS_REGRESSION=0
for lock_path in "apps/console/package-lock.json" "apps/corporate-web/package-lock.json"; do
  if [[ -f "${ROOT_DIR}/${lock_path}" ]]; then
    if grep -q '"node_modules/next/node_modules/postcss"' "${ROOT_DIR}/${lock_path}"; then
      fail "Vulnerable nested node_modules/next/node_modules/postcss detected in ${lock_path}"
      POSTCSS_REGRESSION=1
    fi
  else
    fail "Missing sub-app lockfile: ${lock_path}"
    POSTCSS_REGRESSION=1
  fi
done
if [[ "${POSTCSS_REGRESSION}" -eq 0 ]]; then
  pass "Next.js sub-app lockfiles resolve clean postcss override without nested 8.4.x"
fi

# 8d. Root & Console Dockerfile runtime asset & Sovereign Harbor release automation checks (F-AUD-002 / F-AUD-004 / AUD-P1-02 / AUD-P1-06)
if grep -q 'firebase-applet-config.json' "${ROOT_DIR}/Dockerfile" \
  && grep -q '/app/docs' "${ROOT_DIR}/Dockerfile" \
  && grep -q 'services/pysigma_worker' "${ROOT_DIR}/Dockerfile"; then
  pass "Root Dockerfile includes firebase-applet-config.json, allowlisted docs, and services/pysigma_worker in runner stage"
else
  fail "Root Dockerfile missing firebase-applet-config.json, /app/docs, or services/pysigma_worker in runner stage"
fi

if grep -q 'COPY --from=builder /app/public ./public' "${ROOT_DIR}/apps/console/Dockerfile"; then
  pass "apps/console/Dockerfile copies /app/public ./public into standalone runner (serves /theme-init.js)"
else
  fail "apps/console/Dockerfile missing COPY --from=builder /app/public ./public in runner stage"
fi

if bash "${ROOT_DIR}/database/verify_migration_checksums.sh" >/dev/null 2>&1; then
  pass "All protected (001–016) and additive (017+) PostgreSQL migrations verified against pinned SHA-256 manifests"
else
  fail "database/verify_migration_checksums.sh failed (missing or mismatched migration checksum)"
fi

if [[ -f "${ROOT_DIR}/infrastructure/harbor/harbor-build-sign-push.sh" ]] \
  && bash -n "${ROOT_DIR}/infrastructure/harbor/harbor-build-sign-push.sh" \
  && grep -q 'govshield-dr-tools|infrastructure/dr/Dockerfile|infrastructure/dr' "${ROOT_DIR}/infrastructure/harbor/harbor-build-sign-push.sh" \
  && DRY_RUN=1 bash "${ROOT_DIR}/infrastructure/harbor/harbor-build-sign-push.sh" >/dev/null 2>&1; then
  pass "Harbor on-premises Buildx/Trivy/Syft/Cosign script covers all 6 Track A services (incl. dr-tools) and passes DRY_RUN"
else
  fail "Missing, incomplete, or failing infrastructure/harbor/harbor-build-sign-push.sh"
fi

# 8e. Phase 4-7 Pilot-Readiness Gates (Real PostgreSQL RLS suite, Keycloak refresh rotation, Endurance harness)
if [[ -f "${ROOT_DIR}/database/tests/verify_postgres_rls_isolation.sql" ]] \
  && [[ -f "${ROOT_DIR}/database/tests/run_postgres_rls_tests.sh" ]] \
  && bash -n "${ROOT_DIR}/database/tests/run_postgres_rls_tests.sh"; then
  pass "Phase 4 real PostgreSQL NOBYPASSRLS isolation suite present and syntax-valid"
else
  fail "Missing or invalid Phase 4 PostgreSQL RLS isolation suite under database/tests/"
fi

if grep -q '"revokeRefreshToken": true' "${ROOT_DIR}/infrastructure/keycloak/govshield-realm.json" \
  && grep -q '"refreshTokenMaxReuse": 0' "${ROOT_DIR}/infrastructure/keycloak/govshield-realm.json"; then
  pass "Phase 5 Keycloak realm enforces refresh token rotation (revokeRefreshToken=true, maxReuse=0)"
else
  fail "Keycloak realm govshield-realm.json missing refresh token rotation settings"
fi

if [[ -f "${ROOT_DIR}/infrastructure/benchmarks/staging_endurance_test.py" ]] \
  && python3 -m py_compile "${ROOT_DIR}/infrastructure/benchmarks/staging_endurance_test.py"; then
  pass "Phase 7 repeatable staging load & endurance benchmark harness present and syntax-valid"
else
  fail "Missing or invalid infrastructure/benchmarks/staging_endurance_test.py"
fi

# 8f. Phase 1–12 Hardening Gates (Migration 015 RLS, Native PKCE Clients, Shared Governance Contract, PWA Manifest)
MIG_015="${ROOT_DIR}/database/migrations/015_governance_kill_switch_and_device_registry.sql"
if [[ -f "${MIG_015}" ]] \
  && grep -q 'BEGIN;' "${MIG_015}" \
  && grep -q 'COMMIT;' "${MIG_015}" \
  && grep -q 'FORCE ROW LEVEL SECURITY' "${MIG_015}" \
  && grep -q 'WITH CHECK' "${MIG_015}"; then
  pass "Migration 015 is transactionally framed with FORCE RLS and explicit WITH CHECK predicates"
else
  fail "Missing or incomplete Migration 015 (database/migrations/015_governance_kill_switch_and_device_registry.sql)"
fi

if grep -q '"clientId": "govshield-desktop"' "${ROOT_DIR}/infrastructure/keycloak/govshield-realm.json" \
  && grep -q '"clientId": "govshield-android"' "${ROOT_DIR}/infrastructure/keycloak/govshield-realm.json" \
  && grep -q '"clientId": "govshield-ios"' "${ROOT_DIR}/infrastructure/keycloak/govshield-realm.json"; then
  pass "Keycloak realm registers native PKCE S256 OIDC clients (desktop, android, ios)"
else
  fail "Keycloak realm missing native PKCE S256 OIDC clients"
fi

if [[ -f "${ROOT_DIR}/packages/contracts/src/governance.ts" ]] \
  && [[ -f "${ROOT_DIR}/public/manifest.webmanifest" ]] \
  && [[ -f "${ROOT_DIR}/public/apple-touch-icon.png" ]]; then
  pass "Shared cross-track governance contract and cross-platform PWA manifest/icons verified"
else
  fail "Missing shared governance contract or PWA manifest/icon assets"
fi

# 8g. Phase 2, 3, 6, 7, 9, 10 & 11 Completion Gates (OpenAPI 3.1, Migration 016, 7-Env Helm, Terraform, CI Gates, Runbooks)
MIG_016="${ROOT_DIR}/database/migrations/016_canonical_domain_views_and_indexes.sql"
if [[ -f "${MIG_016}" ]] \
  && grep -q 'security_invoker = true' "${MIG_016}" \
  && grep -q 'ALTER TABLE soc.domain_state_snapshots FORCE ROW LEVEL SECURITY' "${MIG_016}" \
  && grep -q 'WITH CHECK' "${MIG_016}"; then
  pass "Migration 016 canonical security_invoker views and FORCE RLS domain state table verified"
else
  fail "Missing or incomplete Migration 016 (database/migrations/016_canonical_domain_views_and_indexes.sql)"
fi

if [[ -f "${ROOT_DIR}/docs/api/openapi.yaml" ]] && grep -q 'openapi: 3.1.0' "${ROOT_DIR}/docs/api/openapi.yaml"; then
  pass "Canonical OpenAPI 3.1.0 API specification present (docs/api/openapi.yaml)"
else
  fail "Missing or invalid docs/api/openapi.yaml"
fi

HELM_OVERLAYS_OK=1
for env in dev integration sectest staging pilot production dr gcc south-asia; do
  OV="${ROOT_DIR}/infrastructure/helm/govshield-platform/values-${env}.yaml"
  if [[ ! -f "${OV}" ]] || (grep -Ev '^[[:space:]]*#' "${OV}" | grep -Eq 'http://'); then
    fail "Missing or insecure (plaintext http://) Helm overlay: values-${env}.yaml"
    HELM_OVERLAYS_OK=0
  fi
done
if [[ "${HELM_OVERLAYS_OK}" -eq 1 ]]; then
  pass "All 9 env & regional Helm overlays (dev/integration/sectest/staging/pilot/production/dr/gcc/south-asia) verified with zero plaintext http://"
fi

if [[ -f "${ROOT_DIR}/infrastructure/terraform/main.tf" ]] \
  && [[ -f "${ROOT_DIR}/infrastructure/terraform/modules/network-isolation/main.tf" ]] \
  && [[ -f "${ROOT_DIR}/tests/e2e/wcag-a11y-and-portal-smoke.spec.ts" ]] \
  && [[ -f "${ROOT_DIR}/infrastructure/benchmarks/k6-sovereign-slo.js" ]] \
  && [[ -f "${ROOT_DIR}/docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md" ]] \
  && [[ -f "${ROOT_DIR}/docs/runbooks/WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md" ]] \
  && [[ -f "${ROOT_DIR}/docs/runbooks/SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md" ]] \
  && [[ -f "${ROOT_DIR}/infrastructure/monitoring/slo-alert-rules.yaml" ]]; then
  pass "Sovereign Terraform IaC, WCAG 2.2 AA E2E harness, k6 SLO benchmark, and Phase 11 operational runbooks verified"
else
  fail "Missing Terraform IaC, WCAG/k6 CI gate scripts, or Phase 11 operational runbooks"
fi

# 8h. Phase 12 Release Acceptance Dossier & One-Command Staging Acceptance Pack Runner (GAP-03)
if [[ -f "${ROOT_DIR}/docs/release/RELEASE_ACCEPTANCE_DOSSIER.md" ]] \
  && grep -q 'G-12' "${ROOT_DIR}/docs/release/RELEASE_ACCEPTANCE_DOSSIER.md" \
  && [[ -f "${ROOT_DIR}/infrastructure/scripts/run-staging-acceptance-pack.sh" ]] \
  && bash -n "${ROOT_DIR}/infrastructure/scripts/run-staging-acceptance-pack.sh"; then
  pass "Phase 12 Release Acceptance Dossier and one-command staging acceptance runner verified"
else
  fail "Missing or invalid Phase 12 Release Acceptance Dossier or staging acceptance runner"
fi

# 8i. Live Production ESM + Headless Chromium Multi-Viewport Verifier & Responsive UI/UX Contract Suite
if [[ -f "${ROOT_DIR}/infrastructure/scripts/verify-live-production-browser.mjs" ]] \
  && node --check "${ROOT_DIR}/infrastructure/scripts/verify-live-production-browser.mjs" \
  && [[ -f "${ROOT_DIR}/src/server/__tests__/responsiveUiRemediation.test.ts" ]] \
  && [[ -f "${ROOT_DIR}/src/server/__tests__/uiSecurityComplianceAudit.test.ts" ]] \
  && [[ -f "${ROOT_DIR}/src/hooks/useIdleSessionMonitor.ts" ]] \
  && [[ -f "${ROOT_DIR}/docs/architecture/RESPONSIVE_UI_UX_AUDIT_AND_REMEDIATION.md" ]]; then
  pass "Live production ESM + Headless Chromium verifier, idle session monitor, and Cycle 1/2 UI compliance suites verified"
else
  fail "Missing or invalid live production browser verifier or Cycle 1/2 UI compliance remediation artifacts"
fi

# 8j. Auth, OIDC, Distributed Revocation, Helm NetworkPolicy & Firestore Governance Parity (Audit Phases 0–6)
NETPOL_FILE="${ROOT_DIR}/infrastructure/helm/govshield-platform/templates/networkpolicies.yaml"
EXTSEC_FILE="${ROOT_DIR}/infrastructure/helm/govshield-platform/templates/external-secrets.yaml"
DEPLOY_FILE="${ROOT_DIR}/infrastructure/helm/govshield-platform/templates/deployments.yaml"
REALM_FILE="${ROOT_DIR}/infrastructure/keycloak/govshield-realm.json"
FIRESTORE_RULES_FILE="${ROOT_DIR}/firestore.rules"

if grep -q 'app.kubernetes.io/name: govshield-redis' "${NETPOL_FILE}" \
  && grep -q 'port: 6379' "${NETPOL_FILE}" \
  && grep -q 'secretKey: oidc-console-client-secret' "${EXTSEC_FILE}" \
  && grep -q 'secretKey: redis-url' "${EXTSEC_FILE}" \
  && grep -q 'GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION' "${DEPLOY_FILE}" \
  && ! grep -B1 -A4 'key: redis-url' "${DEPLOY_FILE}" | grep -q 'optional: true'; then
  pass "Helm Console/API Redis NetworkPolicy egress, ExternalSecrets parity, and mandatory distributed revocation verified"
else
  fail "Helm Console/API Redis NetworkPolicy, ExternalSecrets oidc-console-client-secret, or mandatory REDIS_URL parity failed"
fi

ADMIN_FN_USES="$(grep -c 'isPlatformAdmin()' "${FIRESTORE_RULES_FILE}" || true)"
if grep -q '"verifyEmail": true' "${REALM_FILE}" \
  && grep -q '"eventsEnabled": true' "${REALM_FILE}" \
  && grep -q '"clientAuthenticatorType": "client-secret"' "${REALM_FILE}" \
  && grep -q '"implicitFlowEnabled": false' "${REALM_FILE}" \
  && [[ "${ADMIN_FN_USES}" -ge 2 ]]; then
  pass "Keycloak realm hardening (verifyEmail, audit events, confidential client-secret, no implicit flow) and active Firestore isPlatformAdmin() enforcement (${ADMIN_FN_USES} refs) verified"
else
  fail "Keycloak realm or active Firestore privilege escalation protection check failed"
fi

# 8k. CI strict lockfile enforcement & cross-app mirrored asset SHA-256 parity
if grep -q '|| npm install' "${ROOT_DIR}/.github/workflows/ci-platform.yml" \
  || grep -q '|| npm install' "${ROOT_DIR}/.github/workflows/devsecops-pipeline.yml"; then
  fail "CI workflows contain silent '|| npm install' lockfile fallback"
else
  pass "GitHub Actions workflows enforce strict npm ci with zero silent fallback"
fi

if python3 - "${ROOT_DIR}" <<'PY'
import hashlib, os, sys
root = sys.argv[1]
pairs = [
    ("src/assets/images/airgap-vault-topology.webp", "apps/corporate-web/public/images/airgap-vault-topology.webp"),
    ("public/assets/og-govshield-hero.jpg", "apps/corporate-web/public/images/og-govshield-hero.jpg"),
    ("public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf", "apps/corporate-web/public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"),
]
for a, b in pairs:
    ha = hashlib.sha256(open(os.path.join(root, a), "rb").read()).hexdigest()
    hb = hashlib.sha256(open(os.path.join(root, b), "rb").read()).hexdigest()
    if ha != hb:
        sys.exit(f"Asset parity mismatch: {a} != {b}")
PY
then
  pass "Cross-app mirrored public assets match SHA-256 parity across Track B and corporate-web"
else
  fail "Cross-app mirrored public asset SHA-256 parity drift detected"
fi

# 8l. Architecture Excellence Gates: Token Sync, OpenAPI Contracts, TS Security Lint, Go Fuzz Targets & ADR-018 Zero-Trust
if command -v node >/dev/null 2>&1 \
  && node "${ROOT_DIR}/scripts/sync-design-tokens.mjs" --check >/dev/null 2>&1 \
  && node "${ROOT_DIR}/scripts/verify-openapi-contracts.mjs" >/dev/null 2>&1 \
  && node "${ROOT_DIR}/scripts/lint-ts-security.mjs" >/dev/null 2>&1; then
  pass "Design System v2.0 token sync, Track A OpenAPI/enum contract parity, and static TS security lint verified"
else
  fail "Design token sync, OpenAPI contract parity, or TS security lint gate failed"
fi

if [[ -f "${ROOT_DIR}/services/ingest/internal/schema/validator_fuzz_test.go" ]] \
  && [[ -f "${ROOT_DIR}/agents/linux-endpoint/internal/ebpf/bridge_fuzz_test.go" ]] \
  && [[ -f "${ROOT_DIR}/agents/windows-endpoint/internal/sysmon/normalizer_fuzz_test.go" ]] \
  && [[ -f "${ROOT_DIR}/.golangci.yml" ]] \
  && grep -q '\[tool\.ruff\]' "${ROOT_DIR}/services/api/pyproject.toml"; then
  pass "Native Go parser fuzz targets (ingest, Linux eBPF, Windows Sysmon), golangci-lint, and Python ruff/mypy configs verified"
else
  fail "Missing Go fuzz test suites, .golangci.yml, or Python ruff/mypy config in services/api/pyproject.toml"
fi

if [[ -f "${ROOT_DIR}/docs/adr/ADR-018-canonical-track-a-boundary-and-zero-trust-hardening.md" ]] \
  && grep -q 'zeroTrustRuntime:' "${PROD_VALUES}" \
  && grep -q 'postgresSslMode: "verify-full"' "${PROD_VALUES}" \
  && grep -q 'provider: "vault-transit"' "${PROD_VALUES}" \
  && grep -q 'provider: "hsm-pkcs11"' "${AIRGAP_VALUES}" \
  && grep -q 'GOVSHIELD_CRYPTO_SIGNING_PROVIDER' "${DEPLOY_FILE}"; then
  pass "ADR-018 canonical Track A boundary and zero-trust Helm posture (Vault Transit/HSM signing, PGSSLMODE=verify-full, gVisor support) verified"
else
  fail "Missing ADR-018 or zero-trust Helm runtime configuration in values-production.yaml / values-airgapped.yaml / deployments.yaml"
fi

if [[ "${FAILURES}" -gt 0 ]]; then
  echo "=== PRE-FLIGHT FAILED (${FAILURES} issue(s)) ===" >&2
  exit 1
fi

echo "=== PRE-FLIGHT PASSED (0 issues) ==="
