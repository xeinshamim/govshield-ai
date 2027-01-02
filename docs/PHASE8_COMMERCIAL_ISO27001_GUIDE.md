# GovShield AI Technologies — Phase 8 Commercialization, ISO/IEC 27001 Readiness & Regional Expansion Guide

- **Date:** 12 December 2026
- **Scope:** Gate G7 Enablement (`services/api/app/commercial/`, `apps/console/`, `infrastructure/helm/govshield-platform/`)
- **Classification:** L3 Confidential — Enterprise Commercial Operations, Compliance & Sovereign Deployment Leads
- **Companion References:** `docs/security/CRYPTOGRAPHIC_LICENSE_OPERATIONS.md`, `docs/governance/AI_AND_SECURITY_GOVERNANCE.md`, `docs/guides/AIRGAPPED_SOVEREIGN_DEPLOYMENT_GUIDE.md`

---

## 1. Honest Readiness & Regulatory Claims Policy

GovShield AI enforces strict factual integrity across all technical, commercial, and executive artifacts:

- GovShield's ISO/IEC 27001:2022 Annex A endpoint (`GET /api/v1/compliance/iso27001`) exports **operational control evidence and readiness tracking only** (`readiness_tracking_only: true`).
- Every generated readiness bundle carries explicit bilingual (English and Bengali) non-certification disclaimers and **never** claims accredited third-party ISO/IEC 27001 certification, SOC 2 Type II certification, or statutory certification unless and until an accredited registrar issues an independently verifiable certificate.
- Operational evidence bundles are designed to accelerate an agency's or integrator's Stage 1 / Stage 2 external ISMS audit by supplying live, cryptographically hashed proof of control operation rather than static spreadsheets.

---

## 2. Offline & Connected Commercial License Entitlement (`services/api/app/commercial/licensing.py`)

Government ministries, central banks, and defense-adjacent critical infrastructure operators frequently run GovShield AI inside air-gapped sovereign networks with zero outbound internet access. License verification therefore operates **100% offline** with deterministic cryptographic verification:

- **Canonical Envelope Format:** `GS1.<base64url_payload>.<base64url_hmac_sha256>`
- **Verification Primitive:** Constant-time `hmac.compare_digest` against a secret injected exclusively from `GOVSHIELD_LICENSE_VERIFICATION_KEY` (Kubernetes Secret `license-verification-key` managed via Vault or SOPS — never committed to Git or baked into container images).
- **Mandatory Server-Side Enforcement Checks:**
  1. **Cryptographic Signature Check:** Valid HMAC-SHA256 signature with zero external phone-home network calls.
  2. **Strict Tenant Binding:** Payload `tenant_id` must match the caller's server-resolved ABAC tenant scope.
  3. **Deployment Profile & Regional Binding:** Exact match against configured deployment profile (`connected` or `airgapped`) and sovereign region (`bd_primary`, `south_asia`, `gcc`).
  4. **Temporal & Quota Bounds:** Non-expired entitlement (`expires_at > issued_at`, checked against monotonic/NTP-verified UTC clock) and bounded `max_endpoints` quota (`1` to `1,000,000`).
  5. **Immutable Audit Trail:** Every license verification (pass or fail) appends a `license.entitlement.verified` WORM audit ledger entry with payload digest and outcome code.

### Sample Verification Workflow
```bash
# Verify entitlement against Control Plane API (requires MFA-authenticated admin token)
curl -sS -X POST "https://console.soc.agency.gov.bd/api/v1/commercial/license/verify" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "tenant_id": "ministry-finance-bd",
    "entitlement_token": "GS1.<payload>.<hmac>"
  }'
```

---

## 3. ISO/IEC 27001:2022 Annex A Operational Control Mapping

Calling `GET /api/v1/compliance/iso27001?tenant_id=...&region=bd_primary|south_asia|gcc` evaluates live Control Plane evidence across seven core Annex A technical and organizational controls, verifies MFA-authenticated RBAC (`audit_logs:read`), runs live WORM SHA-256 chain validation, calculates triage SLA compliance, and commits a `compliance.iso27001.exported` WORM audit record.

| Annex A Control | Control Title | Automated Control Plane Evidence Evaluated |
| :--- | :--- | :--- |
| **A.5.15** | Access Control | Portal RBAC default-deny enforcement, tenant ABAC isolation, `v_rls_policy_audit` zero-gap status |
| **A.5.24** | Information Security Incident Management Planning & Preparation | Active case workflow metrics, triage SLA adherence, dual-control containment approval trail |
| **A.5.36** | Compliance with Policies, Rules & Standards | Migration checksum lock (`CHECKSUMS.sha256`), signed container policy, honest readiness disclaimer flag |
| **A.8.5** | Secure Authentication | Keycloak OIDC PKCE `S256`, AAL2 MFA claim enforcement, Redis fail-closed session revocation |
| **A.8.15** | Logging | Tamper-evident `audit_logs` SHA-256 hash chain (`verify_audit_worm_chain() == 0`) |
| **A.8.16** | Monitoring Activities | Endpoint collector heartbeats, NATS JetStream ingestion continuity, Sigma detection rule version tracking |
| **A.8.24** | Use of Cryptography | mTLS agent ingest, MinIO S3 Object Lock SHA-256 evidence hashes, encrypted DR archive verification |

---

## 4. Regional Sovereign Expansion Helm Overlays

GovShield AI ships immutable, region-tailored Helm overlays under `infrastructure/helm/govshield-platform/` so sovereign deployments meet local data residency, zero-egress, and regulatory boundary requirements out of the box:

| Region Code | Primary Helm Overlay | Residency & Network Posture | Typical Deployment Profile |
| :--- | :--- | :--- | :--- |
| **`bd_primary`** | `values.yaml` + `values-production.yaml` | National sovereign custody (`Dhaka / Chattogram` datacenter topology); bilingual `bn`/`en` UI & reports | Ministries, Bangladesh Bank / scheduled banks, BGD e-GOV CIRT aligned agencies |
| **`south_asia`** | `values-south-asia.yaml` | Regional in-country hosting with sovereign local AI inference defaults and localized compliance mapping | Regional government agencies & financial sector SOCs |
| **`gcc`** | `values-gcc.yaml` + `values-airgapped.yaml` | Strict zero-egress `NetworkPolicy` (zero `0.0.0.0/0` egress), private Harbor registry, offline Cosign/Syft bundles | National CII, energy/utilities, sovereign enterprise enclaves |

### Air-Gapped Regional Validation Command
```bash
helm template govshield infrastructure/helm/govshield-platform \
  -f infrastructure/helm/govshield-platform/values-gcc.yaml \
  -f infrastructure/helm/govshield-platform/values-airgapped.yaml \
  | grep -E "0\.0\.0\.0/0" || echo "PASS: Zero wildcard egress detected"
```

---

## 5. Commercial Pilot-to-Production Readiness Checklist

1. Issue tenant-bound `GS1.*` license entitlement signed with offline sovereign licensing key (never share verification keys across tenants).
2. Deploy target regional Helm overlay with `values-airgapped.yaml` where external internet egress is prohibited.
3. Run initial ISO/IEC 27001 Annex A operational readiness export (`GET /api/v1/compliance/iso27001`) and archive baseline JSON + SHA-256 digest in agency governance vault.
4. Schedule accredited third-party VAPT and external ISMS registrar audit prior to declaring production compliance certification.
