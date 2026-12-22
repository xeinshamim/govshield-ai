# GovShield AI — Phase 11 Standards Alignment & Control Mapping (ISO/IEC & NIST)

> **Non-Certification Disclaimer:** This document maps implemented GovShield AI engineering controls to international cybersecurity standards for internal governance and audit preparation. Technical alignment and automated readiness tracking (`GET /api/v1/compliance/iso27001`, `readiness_tracking_only: true`) **do not constitute accredited third-party certification** (ISO/IEC 27001, 27017, or 27018 certification requires formal Stage 1/Stage 2 assessment by an accredited Certification Body).

---

## 1. ISO/IEC 27001:2022 Information Security Management System (ISMS)

| Annex A Control | Domain | Implemented Control & Codebase Evidence | Verification Method |
| --- | --- | --- | --- |
| **A.5.15 / A.5.18** Access Control & Rights | Organizational | Keycloak/OIDC JWT signature, issuer, audience verification + RBAC + ABAC tenant scoping (`services/api/app/core/oidc.py`, `src/server/authMiddleware.ts`) | Unit/integration tests (`test_oidc.py`, `securityRemediation.test.ts`) |
| **A.5.24 – A.5.28** Incident Mgmt & Evidence | Organizational | Alert lifecycle state machine, bilingual SOC triage (`services/api/app/main.py`), RFC 6962 Merkle proof + SHA-256 WORM ledger (`services/api/app/repositories/storage.py`, `services/api/app/core/merkle.py`) | API contract tests & WORM hash chain verifier |
| **A.5.36** Compliance with Policies | Organizational | Live ISO readiness export (`GET /api/v1/compliance/iso27001`) + production pre-flight verifier (`infrastructure/scripts/verify-production-release.sh`) | CI release gate |
| **A.8.5** Secure Authentication | Technological | MFA (`amr`/`acr`) enforcement on privileged audit/compliance/approval routes + HttpOnly AES-256-GCM BFF session sealing (`apps/console/src/lib/oidcSession.ts`) | Console BFF contract suite |
| **A.8.9 / A.8.24** Config & Cryptography | Technological | Strict `.env` / environment separation (`config/environments/*.env.example`), TLS in transit, Ed25519/SHA-256 signing, HMAC offline licenses | Pre-flight script & Helm chart values validation |
| **A.8.15 / A.8.16** Logging & Monitoring | Technological | Append-only PostgreSQL WORM trigger enforcement (`database/migrations/001_initial_sovereign_schema.sql`), Prometheus/Alertmanager rules, SSE real-time alert stream | `test_worm_chain.py`, `:9091` scrape isolation |

---

## 2. ISO/IEC 27017 & ISO/IEC 27018 Applicability Assessment

- **ISO/IEC 27017 (Cloud Security Controls):**
  - *Applicable* where GovShield Control Plane runs on Kubernetes or sovereign national cloud infrastructure.
  - Controls addressed: Shared tenant isolation via PostgreSQL Row-Level Security (`tenant_id` session binding), Kubernetes `NetworkPolicy` zero-trust pod segmentation (`infrastructure/helm/govshield-platform/templates/networkpolicies.yaml`), immutable container digest pinning across all 6 Dockerfiles.
- **ISO/IEC 27018 (PII Protection in Public Clouds):**
  - *Partially Applicable* when GovShield operates in hybrid-cloud mode rather than strictly air-gapped sovereign premises.
  - Controls addressed: Telemetry redaction (`services/api/app/ai/guardrails.py`), zero external LLM PII egress when deployed in `airgapped` profile, customer-controlled log retention & deletion schedules.

---

## 3. NIST Cybersecurity Framework (CSF 2.0) Alignment

| CSF Function | GovShield Capabilities & Modules |
| --- | --- |
| **GOVERN (GV)** | Multi-agency RBAC, 4-Eyes SOAR approval (`services/api/app/approvals/workflow.py`), ADR change governance (`docs/adr/`), Risk Register (`src/components/RisksView.tsx`) |
| **IDENTIFY (ID)** | National Asset Registry (`src/components/registry/`), Threat Intel & CVE tracking (`src/components/intel/`), SBOM generation in CI |
| **PROTECT (PR)** | Keycloak OIDC + MFA, PostgreSQL RLS, nonced CSP (`apps/console/src/middleware.ts`), signed Go endpoint binaries |
| **DETECT (DE)** | Go telemetry ingestor (`services/ingest/`), Linux eBPF sensor (`agents/linux-endpoint/`), Sigma rule engine (`services/api/app/detection/`) |
| **RESPOND (RS)** | Bilingual SOC Alert Triage (`apps/console`), AI Advisory Forensic Brief with strict human-in-the-loop gate, controlled endpoint isolation workflows |
| **RECOVER (RC)** | Sovereign Backup & DR (`src/components/operations/SovereignBackupPanel.tsx`), documented RPO/RTO drills (`PRODUCTION_LAUNCH_GATES_AND_DR_DRILL.md`) |

---

## 4. NIST SP 800-53 Rev 5 & NIST SP 800-61 Rev 2 Incident Response Alignment

- **NIST SP 800-53 Rev 5 Key Families:**
  - `AC` (Access Control): `AC-2`, `AC-3`, `AC-6` enforced via OIDC + RBAC + tenant ABAC + PostgreSQL RLS.
  - `AU` (Audit & Accountability): `AU-2`, `AU-9`, `AU-10` enforced via WORM SHA-256 chain & RFC 6962 Merkle proofs.
  - `IA` (Identification & Authentication): `IA-2(1)` MFA required for `soc_lead`, `auditor_readonly`, `tenant_admin`, `platform_superadmin`.
  - `SC` (System & Communications Protection): `SC-7`, `SC-8`, `SC-13` via `NetworkPolicy`, mTLS/TLS 1.3, non-root containers.
  - `SI` (System & Information Integrity): `SI-3`, `SI-4`, `SI-7` via Sigma detection, eBPF/Windows sensors, and container image digest verification.
- **NIST SP 800-61 Rev 2 Incident Handling Lifecycle:**
  1. **Preparation:** Sigma rule pack validation, 4-Eyes approval matrix, analyst playbooks (`docs/OPERATIONAL_RUNBOOKS.md`).
  2. **Detection & Analysis:** Automated correlation + deduplication -> SOC triage queue -> advisory AI forensic brief (`services/api/app/ai/`).
  3. **Containment, Eradication & Recovery:** Explicit human-approved SOAR isolation request (`POST /api/v1/approvals/requests`), never autonomous destructive AI execution.
  4. **Post-Incident Activity:** Immutable WORM audit export, Merkle chain validation, lessons-learned ADR updates.
