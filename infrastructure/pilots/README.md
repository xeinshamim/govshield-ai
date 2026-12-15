# GovShield AI Technologies — Authorized Pilot Enablement & Gate G6 Acceptance Kit

Date: 12 December 2026 · Scope: Phase 7 (30–60 Day Bank Revenue & Government Reference Pilots)

## 1. Dual Pilot Tracks

### Track A — Commercial Bank Revenue Pilot (`bank_revenue_track`)
- **Deployment Profile**: Profile A (`connected`, on-premises bank DC / SOC enclave).
- **Duration**: 30–60 calendar days under mutual NDA and scoped Pilot SOW.
- **Target Scope**: Core banking Linux bastions, internet banking web tiers, payment/API gateways, and SOC L1/L2 triage team (`soc_analyst`, `soc_lead`, `auditor_readonly`).
- **Readiness Alignment**: Operational logging, webroot FIM, bruteforce correlation, and tamper-evident WORM audit readiness mapped to Bangladesh Bank ICT Security Guideline and PCI-DSS v4.0 logging controls (note: readiness mapping only, not a formal audit certificate).

### Track B — Government & Critical National Infrastructure Reference Pilot (`government_reference_track`)
- **Deployment Profile**: Profile B (`airgapped`, strictly isolated ministerial / CIRT / CNI enclave).
- **Duration**: 30–60 calendar days using signed offline bundle (`infrastructure/airgap/`) and `values-airgapped.yaml`.
- **Target Scope**: Public service web portals (`/var/www`, `/opt/portal/public`), identity infrastructure, and CIRT incident responders.
- **Zero-Egress Guarantee**: Verified via `infrastructure/airgap/verify-airgap-bundle.sh --verify-k8s-namespace govshield-system` with `govshield-default-deny-all` NetworkPolicy active.

## 2. Gate G6 Pilot Acceptance Criteria (Measured via `GET /api/v1/pilots/report`)

| Check ID | Criterion | Automated Gate Source |
| :--- | :--- | :--- |
| `worm_integrity` | 100% SHA-256 WORM audit hash chain verified from `GENESIS` | `verify_audit_chain()` in Control Plane |
| `sovereign_rules_active` | All >= 4 bundled bilingual Sigma rules loaded & active | `DetectionEngine` rule registry |
| `zero_unaddressed_critical` | Zero `critical` alerts left in `open` state at sign-off | Tenant alert queue status audit |
| `local_ai_guardrails_active` | On-premises `ollama`/`vllm` or deterministic fallback operational | `SovereignAiAdvisor` runtime config |

## 3. Pilot Onboarding Workflow

1. **Pre-Flight Hardening Check**:
   - Connected PoC: `docker compose -f infrastructure/docker/docker-compose.platform.yml up --build -d` (add `--profile local-ai` if GPU/CPU Ollama is enabled).
   - Air-Gapped HA PoC: verify offline bundle (`verify-airgap-bundle.sh`) and deploy `infrastructure/helm/govshield-platform` with `values-airgapped.yaml`.
2. **Tenant Provisioning**:
   ```bash
   GOVSHIELD_DATABASE_URL="postgresql://..." \
   bash infrastructure/pilots/onboard-pilot-tenant.sh \
     --tenant-id "11111111-1111-4111-8111-111111111111" \
     --tenant-name "Pilot Institution Name" \
     --track bank_revenue_track
   ```
3. **Bilingual Executive Sign-Off**:
   - Sign into the Enterprise Security Console (`apps/console`, port `3001`) as `soc_lead` or `auditor_readonly` with MFA verified.
   - Open **Pilot Readiness** (`পাইলট রিপোর্ট ও প্রস্তুতি`), select the pilot track, verify Gate G6 status, and export the WORM-audited JSON evidence package.
