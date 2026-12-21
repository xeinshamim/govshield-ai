#!/usr/bin/env bash
# GovShield AI Technologies — Sovereign HashiCorp Vault & mTLS PKI Bootstrap
# Supports connected and air-gapped on-premises Vault clusters.
# Never hardcodes secret values; prompts or reads runtime environment securely.

set -euo pipefail
IFS=$'\n\t'

DRY_RUN="${DRY_RUN:-0}"
VAULT_ADDR="${VAULT_ADDR:-http://127.0.0.1:8200}"
POLICY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/policies" && pwd)"

echo "==> GovShield Vault Sovereign Secrets & mTLS PKI Bootstrap"
echo "    VAULT_ADDR: ${VAULT_ADDR}"

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Would enable kv-v2 (secret/), transit/, pki (pki_govshield/), kubernetes auth, and apply HCL policies from ${POLICY_DIR}."
  exit 0
fi

if [[ "${VAULT_ADDR}" =~ ^http:// ]] && ! [[ "${VAULT_ADDR}" =~ ^http://(127\.0\.0\.1|localhost)(:[0-9]+)?(/|$) ]]; then
  echo "ERROR: Refusing plaintext HTTP to non-loopback VAULT_ADDR '${VAULT_ADDR}'. Use https:// for Staging/Pilot/Production." >&2
  exit 1
fi

if ! command -v vault >/dev/null 2>&1; then
  echo "ERROR: 'vault' CLI binary not found in PATH." >&2
  exit 1
fi

export VAULT_ADDR

vault secrets enable -path=secret kv-v2 2>/dev/null || true
vault secrets enable -path=transit transit 2>/dev/null || true
vault secrets enable -path=pki_govshield pki 2>/dev/null || true

vault secrets tune -max-lease-ttl=87600h pki_govshield

vault write -f transit/keys/govshield-worm-attestation type=ecdsa-p256 2>/dev/null || true

vault policy write govshield-api "${POLICY_DIR}/govshield-api.hcl"
vault policy write govshield-pki "${POLICY_DIR}/govshield-pki.hcl"

vault write pki_govshield/roles/endpoint-agent \
  allowed_domains="govshield.local,agent.internal" \
  allow_subdomains=true \
  max_ttl="720h" \
  key_type="ec" \
  key_bits=256

echo "    Vault engines and policies configured successfully."
echo "    Store runtime secrets with: vault kv put secret/govshield/platform/core database-url=... ingest-shared-token=..."
