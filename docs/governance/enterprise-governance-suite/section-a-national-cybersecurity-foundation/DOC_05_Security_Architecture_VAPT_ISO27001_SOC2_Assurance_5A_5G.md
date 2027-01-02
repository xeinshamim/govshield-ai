# Document 5 — National Cybersecurity Security Architecture, VAPT, ISO 27001, SOC 2 & Independent Compliance Assurance
## Sub-Deliverables 5A through 5G

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-05` (Sub-docs: `5A`–`5G`) |
| **Specification Reference** | `Stranex Core.pdf` pp. 150–169 |
| **Status** | `PARTIALLY VERIFIED` (Readiness artifacts & controls exist in code; **NO ISO 27001 certification, SOC 2 Type II attestation, or completed third-party VAPT is claimed**) |
| **Cross-References** | `security/STRIDE_THREAT_MODEL.md`, `docs/compliance/NIST_ISO_CONTROL_MAPPING.md`, `docs/audit/VAPT_READINESS_PACKAGE.md`, `DOC_19`, `DOC_28` |

---

## Deliverable 5A — Security Architecture Assessment

| Security Domain | Implemented Defense-in-Depth Control | Repository Evidence | Status |
| :--- | :--- | :--- | :--- |
| **Authentication & MFA** | OIDC RS256/PKCE S256, mandatory MFA (`amr`/`acr`), refresh token rotation, backchannel logout, Redis distributed revocation | `services/api/app/core/oidc.py`, `infrastructure/keycloak/govshield-realm.json` | `VERIFIED` (code); live IdP `UNVERIFIED` |
| **RBAC + ABAC + SoD** | 41 governance roles + 6 canonical Track A roles, `org_type`, `clearance_tier`, `sovereign_enclave`, vendor superadmin block, independent read-only lock, 4-eyes approval | `governance_rbac.py`, `security.py`, `test_phase4_national_governance_ccr.py` | `VERIFIED` (tests) |
| **Tenant & Data Isolation** | PostgreSQL `FORCE ROW LEVEL SECURITY`, `NOBYPASSRLS` runtime role, explicit `WITH CHECK`, warrant-gated cross-agency reads (`023`) | `database/migrations/001`–`024` | `VERIFIED` (SQL); live `psql` `UNVERIFIED` |
| **Immutability & Forensics** | WORM SHA-256 hash chain, Merkle proof verification, `prevent_immutable_record_mutation()`, `legal_hold_active` purge block (`024`) | `merkle.py`, `014`, `024`, `audit_and_merkle.py` | `VERIFIED` (code); live MinIO `UNVERIFIED` |
| **Input Validation & SSRF** | Pydantic v2 `extra="forbid"`, HTTPS-only + IP-literal/DNS SSRF blocking + HMAC-SHA256 on ITSM webhook (`itsm.py`), parameterized SQL | `schemas/requests.py`, `core/itsm.py`, `ai/` | `VERIFIED` |
| **Supply Chain & Containers** | `@sha256:` pinned Dockerfiles, 40-char SHA pinned core GitHub Actions, SBOM/Cosign/Trivy scripts | `Dockerfile*`, `.github/workflows/`, `infrastructure/harbor/` | `PARTIALLY VERIFIED` |
| **AI & OT Safety** | Local-first AI (egress OFF), prompt injection sanitizer, hallucination citation filter, 5-level kill switch, hard `403` OT passive interlock | `services/api/app/ai/`, `src/server/sovereignAiGateway.ts` | `VERIFIED` (code) |

---

## Deliverable 5B — Independent VAPT Programme (`I-01`)
- **Independence Rule:** Vendor (`V-01`–`V-13`) MUST NOT conduct or self-certify final VAPT. Assessor (`RL-I01`, `org_type=independent`) receives time-bound, strictly read-only `assurance_assessor_grants` (`migration 019`, `CCR-07`).
- **Scope:** Track A FastAPI (60 routes), Console BFF (25 routes), Public Corporate Web & Docs (Zone Z1 isolation), Keycloak realm & MFA bypass attempts, PostgreSQL RLS cross-tenant escape, MinIO WORM negative-delete, Linux eBPF & Windows agent binaries, Kubernetes/Helm PSS posture, and AI prompt-injection/egress bypass tests.
- **Closure Rule (Code-Enforced):** Closing a VAPT finding as `VERIFIED_CLOSED` via `/api/v1/assurance/vapt-findings/{id}` **fails closed (HTTP 400)** unless `remediation_evidence_id` is provided (`ATEST-13`).

---

## Deliverable 5C — ISO/IEC 27001:2022 Readiness Pack
> **Explicit Disclaimer:** Creating readiness documentation does **not** certify GovShield AI to ISO/IEC 27001:2022. Formal certification requires Stage 1 & Stage 2 audits by an accredited external certification body (`I-02`).

| Annex A Theme | Key Controls Mapped | Repository Baseline Evidence | Readiness Status |
| :--- | :--- | :--- | :--- |
| **A.5 Organizational Controls** | Policies, roles, SoD, threat intel, supplier security, incident response, legal/IP | `DOC_01`–`04`, `DOC_06`, `DOC_11`–`14`, `DOC_22` | `PARTIALLY VERIFIED` |
| **A.6 People Controls** | Screening, training, discipline, offboarding, remote working | `DOC_10`, `DOC_44`, `DOC_79` | `PROPOSED` |
| **A.7 Physical Controls** | Sovereign DC perimeter, CCTV, visitor access, environmental safety | `DOC_77`, `DOC_78` (NDC-dependent) | `UNVERIFIED` |
| **A.8 Technological Controls** | IAM/PAM, encryption, logging, vuln mgmt, network segmentation, SSDLC, AI guardrails | `services/api/`, `database/`, `infrastructure/`, `DOC_23`–`28` | `PARTIALLY VERIFIED` |

*Detailed control-by-control matrix:* `docs/compliance/NIST_ISO_CONTROL_MAPPING.md` and `docs/PHASE8_COMMERCIAL_ISO27001_GUIDE.md`.

---

## Deliverable 5D — SOC 2 Type II Readiness Pack
> **Explicit Disclaimer:** No SOC 2 Type II attestation has been completed. An accredited CPA/auditor must evaluate operating effectiveness over a defined observation period (typically 6–12 months).

| Trust Services Criterion | Core Control Objective | Readiness Evidence | Gap to Type II |
| :--- | :--- | :--- | :--- |
| **Security (CC1–CC9)** | Logical access, change mgmt, risk, monitoring | `security.py`, `ci-platform.yml`, `DOC_21`–`28` | Live observation logs |
| **Availability (A1)** | HA K8s, monitoring, backup/DR | Helm HA, `SLO_ALERTING`, `dr/` scripts | Timed live DR report |
| **Processing Integrity (PI1)** | Schema validation, dedup, WORM hash chain | `validator.go`, `requests.py`, `merkle.py` | Prod telemetry proofs |
| **Confidentiality (C1)** | RLS isolation, KMS/HSM, PII redaction | `001`–`024`, `ai/` sanitizer | Live HSM + RLS audit |
| **Privacy (P1–P8)** | Purpose limitation, retention, legal holds | `DOC_06`, `024_forensic_legal_holds.sql` | Legal privacy counsel review |

---

## Deliverable 5E — Continuous Security Assurance Plan
- Every PR/merge: `npm run lint:security`, `npm run contracts:check`, `verify_migration_checksums.sh`, `npm test`, Python `unittest` (`ATEST-01`–`14`), Go unit/fuzz tests, Trivy/SBOM scans.
- Quarterly: Access recertification, firewall/NetworkPolicy drift check, tabletop IR drill.
- Annually: Independent VAPT (`I-01`), witnessed DR failover (`I-04`), ISO/SOC 2 surveillance (`I-02`).

---

## Deliverable 5F — Government–Vendor Security Responsibility Matrix
Aligned 1:1 with `GOVSHIELD-GOV-01C` (`RS-029`–`RS-060`). Government (`G-05`, `G-06`, `G-09`) retains policy, key custodianship, independent VAPT procurement, and residual risk acceptance (`AUTH-21`).

---

## Deliverable 5G — Security Assurance Master Register

| Assurance ID | Domain | Evidence Path / Requirement | Current Status |
| :--- | :--- | :--- | :--- |
| `ASR-01` | STRIDE Threat Model | `security/STRIDE_THREAT_MODEL.md` | `VERIFIED` (documented) |
| `ASR-02` | Automated Auth Matrix (`ATEST-01`–`14`) | `services/api/tests/test_phase4_national_governance_ccr.py` | `VERIFIED` (local) |
| `ASR-03` | Static TS Security Hygiene (312 files) | `scripts/lint-ts-security.mjs` | `VERIFIED` |
| `ASR-04` | Migration SHA-256 Chain (`001`–`024`) | `database/verify_migration_checksums.sh` | `VERIFIED` |
| `ASR-05` | Live `psql` `NOBYPASSRLS` Negative Run | Sovereign staging cluster | `UNVERIFIED` |
| `ASR-06` | Accredited Third-Party VAPT (`I-01`) | External VAPT contract (`TBC-18`) | `UNVERIFIED` |
| `ASR-07` | ISO/IEC 27001:2022 Certification (`I-02`) | Accredited CB audit | `UNVERIFIED` |
| `ASR-08` | SOC 2 Type II Observation Audit (`I-02`) | External CPA firm | `UNVERIFIED` |

---

<!-- SOURCE-ADDENDUM-START: DOC_05 -->
## Source Specification Reconciliation Addendum — Document 5 (`DOC-05`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT FIVE` (lines `4,367`–`4,909`, `543` source lines). Internal specification title: *National Cybersecurity Security Architecture, Vulnerability Assessment & Penetration Testing (VAPT), ISO 27001, SOC 2 and Independent Compliance Assurance Plan*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D05-ADD.1 Complete Sub-Deliverable Register (7 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `5A` | Security Architecture Assessment | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-05` baseline |
| `5B` | Independent VAPT Programme | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-05` baseline |
| `5C` | ISO/IEC 27001:2022 Readiness Pack | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-05` baseline |
| `5D` | SOC 2 Type II Readiness Pack | `G-05 / RL-N05 / V-02` | `UNVERIFIED / TBC` | Mapped to `DOC-05` baseline |
| `5E` | Security Operations & Continuous Assurance Plan | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-05` baseline |
| `5F` | Government–Vendor Security Responsibility Matrix | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-05` baseline |
| `5G` | Security Assurance Master Register | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-05` baseline |

### D05-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- Logging and Monitoring Policy
- Management Review Records
- 7.3 ISO control mapping
- 7.4 Certification roadmap
- Test methodology
- Annex A control mapping
- Certification roadmap
- Trust Services Criteria mapping
- Control matrix
- Document 5F — Government–Vendor Security Responsibility Matrix

### D05-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] Session revocation and account deactivation
- [ ] The backend must remain the authoritative enforcement point.
- [ ] 4.4 Multi-agency and tenant isolation
- [ ] Identity layer
- [ ] Application layer
- [ ] API layer
- [ ] Database layer
- [ ] Storage layer
- [ ] Evidence repository
- [ ] Audit logging
- [ ] Search and analytics
- [ ] AI context and retrieval
- [ ] Backup and restoration
- [ ] Administrative access
- [ ] Test for cross-agency access risks and unauthorized data exposure.
- [ ] Document tenant isolation verification methods and required independent test evidence.

### D05-ADD.4 Operational Templates, Forms & Checklists (7 Captured)

- 4. Whether sensitive telemetry, evidence and government information are protected.
- Audit and Activity Logging
- Centralized security logging
- Gap assessment
- Evidence collection plan
- Document 5E — Security Operations & Continuous Assurance Plan
- Deliver in editable DOCX, XLSX and PDF formats where appropriate, with diagrams in editable formats where possible.

> **Non-Claim Safeguard (`DOC-05`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_05 -->
