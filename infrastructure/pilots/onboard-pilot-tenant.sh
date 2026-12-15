#!/usr/bin/env bash
# GovShield AI Technologies — Authorized Pilot Tenant Onboarding Helper
# Provisions a tenant-isolated PostgreSQL RLS record and prints an operator verification checklist
# for either the Commercial Bank Revenue Track or Government Reference Track.

set -euo pipefail
IFS=$'\n\t'

TENANT_ID=""
TENANT_NAME=""
PILOT_TRACK="bank_revenue_track"
DRY_RUN="${DRY_RUN:-0}"

usage() {
  echo "Usage: $0 --tenant-id <uuid> --tenant-name <org-name> [--track bank_revenue_track|government_reference_track]" >&2
  exit 1
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tenant-id)
      TENANT_ID="${2:-}"
      shift 2
      ;;
    --tenant-name)
      TENANT_NAME="${2:-}"
      shift 2
      ;;
    --track)
      PILOT_TRACK="${2:-}"
      shift 2
      ;;
    *)
      echo "ERROR: Unknown argument '$1'" >&2
      usage
      ;;
  esac
done

UUID_REGEX='^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
if [[ ! "${TENANT_ID}" =~ ${UUID_REGEX} ]]; then
  echo "ERROR: --tenant-id must be a valid RFC-4122 UUID." >&2
  exit 1
fi

if [[ -z "${TENANT_NAME}" || ${#TENANT_NAME} -gt 120 ]]; then
  echo "ERROR: --tenant-name must be 1-120 characters." >&2
  exit 1
fi

if [[ "${PILOT_TRACK}" != "bank_revenue_track" && "${PILOT_TRACK}" != "government_reference_track" ]]; then
  echo "ERROR: --track must be 'bank_revenue_track' or 'government_reference_track'." >&2
  exit 1
fi

PROFILE="connected"
if [[ "${PILOT_TRACK}" == "government_reference_track" ]]; then
  PROFILE="airgapped"
fi

echo "==> GovShield Pilot Onboarding (${PILOT_TRACK}, profile=${PROFILE})"
echo "    Tenant UUID : ${TENANT_ID}"
echo "    Organization: ${TENANT_NAME}"

if [[ "${DRY_RUN}" == "1" ]]; then
  echo "[DRY-RUN] Validated UUID, organization name, and track profile (${PROFILE})."
  echo "[DRY-RUN] Ready to provision PostgreSQL tenant row using parameterized psql variables."
  exit 0
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "ERROR: 'psql' client is required unless DRY_RUN=1." >&2
  exit 1
fi

: "${GOVSHIELD_DATABASE_URL:?Set GOVSHIELD_DATABASE_URL (via Vault/SOPS) before running onboarding.}"

# Strictly parameterized psql variable substitution (immune to SQL injection)
psql "${GOVSHIELD_DATABASE_URL}" \
  -v ON_ERROR_STOP=1 \
  -v tenant_id="${TENANT_ID}" \
  -v tenant_name="${TENANT_NAME}" \
  -v deployment_profile="${PROFILE}" <<'SQL'
INSERT INTO tenants (tenant_id, organization_name, deployment_profile)
VALUES (:'tenant_id'::uuid, :'tenant_name', :'deployment_profile')
ON CONFLICT (tenant_id) DO UPDATE
  SET organization_name = EXCLUDED.organization_name,
      deployment_profile = EXCLUDED.deployment_profile;
SQL

echo "==> Tenant record provisioned cleanly."
echo "    Next steps:"
echo "      1. Assign Keycloak realm roles (soc_lead, soc_analyst, auditor_readonly) with tenant_id='${TENANT_ID}' and enforce AAL2 MFA."
echo "      2. Enroll Linux endpoint agents with mTLS client certificates bound to tenant '${TENANT_ID}'."
echo "      3. Review Gate G6 readiness live in Enterprise Console -> Pilot Readiness (/api/console/pilots/report)."
