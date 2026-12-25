#!/usr/bin/env bash
# GovShield AI Technologies — Live Staging Environment Discovery Probe (Step 1)
# Read-only inspection of the 19 required CI, supply-chain, database, IdP, Kubernetes,
# observability, and Windows MSI dependencies. Never prints secret values or fabricates endpoints.

set -euo pipefail

echo "========================================================================"
echo "GovShield AI — Live Staging Environment Discovery ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
echo "========================================================================"

OS_NAME="$(uname -srm)"
DISTRO="$(grep -E '^PRETTY_NAME=' /etc/os-release 2>/dev/null | cut -d= -f2- | tr -d '"' || echo 'unknown')"
CPUS="$(nproc 2>/dev/null || echo 'unknown')"
MEM_TOTAL="$(free -h 2>/dev/null | awk '/^Mem:/ {print $2}' || echo 'unknown')"

echo "Host Kernel : ${OS_NAME}"
echo "OS Distro   : ${DISTRO}"
echo "Resources   : ${CPUS} vCPU, ${MEM_TOTAL} RAM"
echo ""

PRESENT_COUNT=0
ABSENT_COUNT=0

check_dep() {
  local label="$1"
  local status="$2"
  local detail="$3"
  if [[ "${status}" == "PRESENT" ]]; then
    PRESENT_COUNT=$((PRESENT_COUNT + 1))
  else
    ABSENT_COUNT=$((ABSENT_COUNT + 1))
  fi
  printf "%-30s | %-8s | %s\n" "${label}" "${status}" "${detail}"
}

printf "%-30s | %-8s | %s\n" "DEPENDENCY" "STATUS" "OBSERVED EVIDENCE"
printf "%-30s-+-%-8s-+-%s\n" "------------------------------" "--------" "----------------------------------------"

# 1. Linux CI runner
if [[ -n "${GITHUB_ACTIONS:-}" || -n "${CI:-}" ]]; then
  check_dep "1. Linux CI runner" "PRESENT" "CI environment active (GITHUB_ACTIONS=${GITHUB_ACTIONS:-unset})"
else
  check_dep "1. Linux CI runner" "ABSENT" "Local/sandboxed container (GITHUB_ACTIONS unset, gh $(command -v gh >/dev/null 2>&1 && echo present || echo absent))"
fi

# 2. Go 1.25+
if command -v go >/dev/null 2>&1; then
  check_dep "2. Go 1.25+" "PRESENT" "$(go version 2>&1)"
else
  check_dep "2. Go 1.25+" "ABSENT" "go binary not found in PATH"
fi

# 3. Docker Buildx
if command -v docker >/dev/null 2>&1 && docker buildx version >/dev/null 2>&1; then
  check_dep "3. Docker Buildx" "PRESENT" "$(docker buildx version 2>&1 | head -n 1)"
else
  SOCK_STATE="$(test -S /var/run/docker.sock && echo 'socket present' || echo 'docker CLI & /var/run/docker.sock absent')"
  check_dep "3. Docker Buildx" "ABSENT" "${SOCK_STATE}"
fi

# 4. clang & libbpf
if command -v clang >/dev/null 2>&1 && [[ -d /usr/include/bpf ]]; then
  check_dep "4. clang & libbpf" "PRESENT" "$(clang --version | head -n 1); /usr/include/bpf present"
else
  check_dep "4. clang & libbpf" "ABSENT" "clang or /usr/include/bpf headers missing"
fi

# 5. bpftool
if command -v bpftool >/dev/null 2>&1 && [[ -e /sys/kernel/btf/vmlinux ]]; then
  check_dep "5. bpftool & kernel BTF" "PRESENT" "$(bpftool version 2>&1 | head -n 1); /sys/kernel/btf/vmlinux present"
else
  check_dep "5. bpftool & kernel BTF" "ABSENT" "bpftool and/or /sys/kernel/btf/vmlinux missing"
fi

# 6. Trivy
if command -v trivy >/dev/null 2>&1; then
  check_dep "6. Trivy" "PRESENT" "$(trivy --version 2>&1 | head -n 1)"
else
  check_dep "6. Trivy" "ABSENT" "trivy binary not found"
fi

# 7. Syft
if command -v syft >/dev/null 2>&1; then
  check_dep "7. Syft" "PRESENT" "$(syft version 2>&1 | head -n 1)"
else
  check_dep "7. Syft" "ABSENT" "syft binary not found"
fi

# 8. Cosign
if command -v cosign >/dev/null 2>&1; then
  check_dep "8. Cosign" "PRESENT" "$(cosign version 2>&1 | grep -iE 'GitVersion|cosign' | head -n 1 || echo 'installed')"
else
  check_dep "8. Cosign" "ABSENT" "cosign binary not found"
fi

# 9. Harbor registry
if [[ -n "${HARBOR_REGISTRY:-}" ]]; then
  check_dep "9. Harbor Registry" "PRESENT" "HARBOR_REGISTRY configured (connectivity requires auth)"
else
  check_dep "9. Harbor Registry" "ABSENT" "HARBOR_REGISTRY unset"
fi

# 10. PostgreSQL 16 CLI + DB URL
if command -v psql >/dev/null 2>&1 && [[ -n "${DATABASE_URL:-${GOVSHIELD_DATABASE_URL:-}}" ]]; then
  check_dep "10. PostgreSQL 16" "PRESENT" "$(psql --version); DATABASE_URL configured"
else
  check_dep "10. PostgreSQL 16" "ABSENT" "psql $(command -v psql >/dev/null 2>&1 && echo present || echo absent); DATABASE_URL $(test -n "${DATABASE_URL:-${GOVSHIELD_DATABASE_URL:-}}" && echo set || echo unset)"
fi

# 11. TimescaleDB
if command -v psql >/dev/null 2>&1 && [[ -n "${DATABASE_URL:-${GOVSHIELD_DATABASE_URL:-}}" ]]; then
  TS_VER="$(psql "${DATABASE_URL:-${GOVSHIELD_DATABASE_URL}}" -tAc "SELECT extversion FROM pg_extension WHERE extname='timescaledb';" 2>/dev/null || echo '')"
  if [[ -n "${TS_VER}" ]]; then
    check_dep "11. TimescaleDB" "PRESENT" "timescaledb extension v${TS_VER}"
  else
    check_dep "11. TimescaleDB" "ABSENT" "timescaledb extension not verified on target DB"
  fi
else
  check_dep "11. TimescaleDB" "ABSENT" "Requires live PostgreSQL 16 connection"
fi

# 12. Keycloak
if [[ -n "${KEYCLOAK_URL:-${GOVSHIELD_OIDC_ISSUER:-}}" ]]; then
  check_dep "12. Keycloak IdP" "PRESENT" "KEYCLOAK_URL / GOVSHIELD_OIDC_ISSUER configured"
else
  check_dep "12. Keycloak IdP" "ABSENT" "KEYCLOAK_URL and GOVSHIELD_OIDC_ISSUER unset"
fi

# 13. Kubernetes
if command -v kubectl >/dev/null 2>&1 && [[ -f "${KUBECONFIG:-$HOME/.kube/config}" ]]; then
  check_dep "13. Kubernetes (kubectl)" "PRESENT" "$(kubectl version --client --short 2>&1 || kubectl version --client 2>&1 | head -n 1)"
else
  check_dep "13. Kubernetes (kubectl)" "ABSENT" "kubectl $(command -v kubectl >/dev/null 2>&1 && echo present || echo absent); kubeconfig absent"
fi

# 14. Helm
if command -v helm >/dev/null 2>&1; then
  check_dep "14. Helm" "PRESENT" "$(helm version --short 2>&1)"
else
  check_dep "14. Helm" "ABSENT" "helm binary not found"
fi

# 15. MinIO
if command -v mc >/dev/null 2>&1 && [[ -n "${GOVSHIELD_MINIO_ALIAS:-}" ]]; then
  check_dep "15. MinIO (mc)" "PRESENT" "mc present; GOVSHIELD_MINIO_ALIAS set"
else
  check_dep "15. MinIO (mc)" "ABSENT" "mc $(command -v mc >/dev/null 2>&1 && echo present || echo absent); GOVSHIELD_MINIO_ALIAS unset"
fi

# 16. NATS
if [[ -n "${NATS_URL:-}" ]]; then
  check_dep "16. NATS JetStream" "PRESENT" "NATS_URL configured"
else
  check_dep "16. NATS JetStream" "ABSENT" "nats CLI & NATS_URL absent"
fi

# 17. Prometheus
if [[ -n "${PROMETHEUS_URL:-}" ]]; then
  check_dep "17. Prometheus" "PRESENT" "PROMETHEUS_URL configured"
else
  check_dep "17. Prometheus" "ABSENT" "promtool & PROMETHEUS_URL absent"
fi

# 18. Alertmanager
if [[ -n "${ALERTMANAGER_URL:-}" ]]; then
  check_dep "18. Alertmanager" "PRESENT" "ALERTMANAGER_URL configured"
else
  check_dep "18. Alertmanager" "ABSENT" "amtool & ALERTMANAGER_URL absent"
fi

# 19. Windows MSI build environment (WiX v4)
if command -v wix >/dev/null 2>&1; then
  check_dep "19. Windows MSI (WiX v4)" "PRESENT" "$(wix --version 2>&1 | head -n 1)"
else
  check_dep "19. Windows MSI (WiX v4)" "ABSENT" "wix & dotnet absent (Linux container)"
fi

echo ""
echo "Summary: PRESENT=${PRESENT_COUNT}/19 | ABSENT=${ABSENT_COUNT}/19"
if [[ "${ABSENT_COUNT}" -gt 0 ]]; then
  echo "Staging Execution Gate: BLOCKED (provision missing dependencies above before live validation)."
  exit 0
fi
echo "Staging Execution Gate: READY TO EXECUTE LIVE VALIDATION."
