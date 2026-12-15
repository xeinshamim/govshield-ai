#!/usr/bin/env bash
# GovShield AI Technologies — Sovereign Linux Kernel Hardening & Verification Tool
# Supports --verify (read-only posture check) and --apply (requires root on bare-metal/VM Linux).

set -euo pipefail
IFS=$'\n\t'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SYSCTL_SRC="${SCRIPT_DIR}/99-govshield-sovereign.conf"
AUDIT_SRC="${SCRIPT_DIR}/govshield-audit.rules"
DRY_RUN="${DRY_RUN:-0}"
MODE="${1:---verify}"

check_sysctl_key() {
  local key="$1"
  local expected="$2"
  local proc_path="/proc/sys/${key//./\/}"
  if [[ -r "${proc_path}" ]]; then
    local actual
    actual="$(tr -d '[:space:]' < "${proc_path}" || true)"
    if [[ "${actual}" == "${expected}" ]]; then
      printf '  [PASS] %-40s = %s\n' "${key}" "${actual}"
      return 0
    else
      printf '  [WARN] %-40s = %s (expected %s)\n' "${key}" "${actual}" "${expected}"
      return 1
    fi
  else
    printf '  [SKIP] %-40s (procfs node unavailable in sandbox)\n' "${key}"
    return 0
  fi
}

run_verify() {
  echo "==> GovShield Linux Kernel Hardening Posture Audit"
  echo "    Kernel: $(uname -r) ($(uname -m))"
  if [[ -e /sys/kernel/btf/vmlinux ]]; then
    echo "    BTF /sys/kernel/btf/vmlinux: PRESENT (CO-RE eBPF supported)"
  else
    echo "    BTF /sys/kernel/btf/vmlinux: ABSENT (eBPF bridge will fall back to /proc + FIM)"
  fi
  if [[ -r /sys/kernel/security/lsm ]]; then
    echo "    Active LSMs: $(cat /sys/kernel/security/lsm)"
  fi

  local warns=0
  check_sysctl_key "kernel.randomize_va_space" "2" || warns=$((warns + 1))
  check_sysctl_key "kernel.kptr_restrict" "2" || warns=$((warns + 1))
  check_sysctl_key "kernel.dmesg_restrict" "1" || warns=$((warns + 1))
  check_sysctl_key "kernel.unprivileged_bpf_disabled" "1" || warns=$((warns + 1))
  check_sysctl_key "kernel.yama.ptrace_scope" "2" || warns=$((warns + 1))
  check_sysctl_key "fs.protected_symlinks" "1" || warns=$((warns + 1))
  check_sysctl_key "fs.protected_hardlinks" "1" || warns=$((warns + 1))
  check_sysctl_key "fs.suid_dumpable" "0" || warns=$((warns + 1))
  check_sysctl_key "net.ipv4.tcp_syncookies" "1" || warns=$((warns + 1))
  echo "    Posture check completed (${warns} drift warning(s))."
}

run_apply() {
  if [[ ! -f "${SYSCTL_SRC}" || ! -f "${AUDIT_SRC}" ]]; then
    echo "ERROR: Missing hardening configuration files in ${SCRIPT_DIR}" >&2
    exit 1
  fi

  if [[ "${DRY_RUN}" == "1" ]]; then
    echo "[DRY-RUN] Would install ${SYSCTL_SRC} -> /etc/sysctl.d/99-govshield-sovereign.conf"
    echo "[DRY-RUN] Would install ${AUDIT_SRC} -> /etc/audit/rules.d/99-govshield-audit.rules"
    echo "[DRY-RUN] Would reload sysctl --system and augenrules --load"
    exit 0
  fi

  if [[ "$(id -u)" -ne 0 ]]; then
    echo "ERROR: --apply requires root privileges on target Linux host." >&2
    exit 1
  fi

  install -m 0644 -D "${SYSCTL_SRC}" /etc/sysctl.d/99-govshield-sovereign.conf
  sysctl --system >/dev/null
  install -m 0640 -D "${AUDIT_SRC}" /etc/audit/rules.d/99-govshield-audit.rules
  if command -v augenrules >/dev/null 2>&1; then
    augenrules --load
  fi
  echo "    GovShield Linux kernel hardening applied cleanly."
}

case "${MODE}" in
  --verify)
    run_verify
    ;;
  --apply)
    run_apply
    ;;
  *)
    echo "Usage: $0 [--verify | --apply]" >&2
    exit 1
    ;;
esac
