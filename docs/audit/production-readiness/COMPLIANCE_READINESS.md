# GovShield AI — Security Governance, Sovereignty & Compliance Readiness

- **Audit Date:** 2026-12-15
- **Frameworks Evaluated:** ISO/IEC 27001:2022, Bangladesh Cyber Security Act (CSA) 2023, Bangladesh Bank ICT Security Guidelines, BGD e-GOV CIRT / Critical Information Infrastructure (CII) Operations, Data Sovereignty & Sovereign AI Governance.

---

## 1. Honest Certification & Compliance Posture (`INFO-01`)

### Finding `INFO-01` — Compliance Artifacts Represent Engineering Scaffolding Only (Non-Certified)
- **Unique ID:** `INFO-01`
- **Title:** Platform Has Zero External ISO/IEC 27001, SOC 2, VAPT, or National Regulatory Certifications
- **Severity:** `INFORMATIONAL`
- **Confidence:** `HIGH`
- **Status:** `CONFIRMED`
- **Affected files:** `/PROJECT_STATUS.md`, `/services/api/app/main.py` (`/api/v1/compliance/iso27001`), `/docs/compliance/**`
- **Exact code references:** `PROJECT_STATUS.md:45` explicitly and accurately states: *"Accredited external ISO/IEC 27001 audit & VAPT (non-certified until audited)"*.
- **Technical evidence:** While `GET /api/v1/compliance/iso27001` generates structured technical evidence packs (WORM chain verification, tenant isolation posture, deployment profile) and governance docs map controls, no external accredited auditor report, penetration test attestation, or regulator approval exists.
- **Impact:** None (governance posture is transparently represented in `PROJECT_STATUS.md`). Must be preserved honestly in all customer proposals and government RFP responses.
- **Recommended remediation:** Complete P0/P1 technical remediation, conduct an independent third-party grey-box/white-box VAPT against a live staging deployment, and engage an accredited certification body for ISO/IEC 27001:2022 before claiming compliance certification.
- **Required regression tests:** N/A (external assurance gate).
- **Verification criteria:** Signed independent VAPT report (0 open Critical/High) and accredited audit certificate archived prior to Enterprise/National production claims.

---

## 2. Control Mapping Matrix (Actual Code vs. Regulatory Expectations)

| Control Domain | Requirement (ISO 27001 / BB ICT / CII) | Current Codebase Reality | Gap / Blocking Findings |
|---|---|---|---|
| **Data Sovereignty & Zero Cloud Egress** | Sovereign in-country hosting; no external cloud telemetry/AI exfiltration | Track A (`services/api` + `ingest` + `console` + `ollama`/`vllm`) supports 100% air-gapped sovereign operation with zero external AI calls and `0.0.0.0/0` NetworkPolicy ban. Root Express portal still optionally uses Firebase/Gemini. | Formalize Track A as sole sovereign prod runtime (`HIGH-08`); enforce NATS/Vault/Keycloak east-west TLS (`HIGH-07`). |
| **Multi-Tenant Data Isolation** | Strict segregation between ministries, banks, and CII agencies | PostgreSQL RLS implemented across Track A (`001`–`009`, `011`, `012`) + mTLS SPIFFE tenant binding on Go Ingest. | Fix Migration `010` missing `WITH CHECK` & GUC drift (`HIGH-03`), disable unbound shared ingest token (`HIGH-05`), verify live PG RLS in CI (`HIGH-06`). |
| **Access Control & Least Privilege** | Default-deny RBAC, MFA for privileged actions, dual-control approvals | Strong in Track A FastAPI (`approvals:decide` enforces MFA + dual-control anti-self-approval). | Fix 6 missing-RBAC Express mutation endpoints (`HIGH-01`); implement Redis-backed JTI revocation (`MED-01`). |
| **Tamper-Evident Audit Logging (WORM)** | Immutable cryptographic audit trail for forensic admissibility | SHA-256 hash-chained `audit_logs` with PostgreSQL immutability triggers (`004`) and `verify_audit_worm_chain()`. | Paginate `/api/v1/audit/logs` and stream verification (`HIGH-04`); eliminate audit advisory-lock bottleneck at scale (`MED-03`). |
| **Human-in-the-Loop AI Safety** | AI must remain strictly advisory; zero autonomous privileged actions | **Verified Compliant** in Track A: `ai_advisory_only: true`, prompt-injection sanitization, evidence citation grounding, mandatory human dual-control approval workflow. | Preserve invariant in all future SOAR automation work. |
| **OT/SCADA Passive Default** | Passive-only monitoring for industrial/CII networks | Enforced via DB constraint `chk_ot_tap_passive_required` in Migration `010:41`. | Retain passive-only enforcement when migrating capabilities to Track A. |
| **Supply-Chain & SBOM Governance** | CycloneDX/SPDX SBOMs, vulnerability gating, artifact provenance | CI generates Syft SBOMs, gates on Trivy `CRITICAL,HIGH`, and signs with Cosign (`devsecops-pipeline.yml`). | Pin container image SHA-256 digests (`MED-07`, `LOW-01`) and resolve `npm ci` peer-dep conflict (`MED-04`). |
