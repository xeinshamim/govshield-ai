# Document 11 — National Cybersecurity Procurement, Contracting, Licensing, Intellectual Property, SLA & Commercial Governance

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-11` |
| **Specification Reference** | `Stranex Core.pdf` pp. 267–296 (note: cover heading typo *Document Twelve* in source PDF normalized to internal `DOCUMENT 11`) |
| **Status** | `PROPOSED` (Subject to Bangladesh Public Procurement Rules [PPR] legal review `TBC-16` and Legal Counsel `I-05`) |
| **Cross-References** | `GOVSHIELD-GOV-01C` (`RS-001`–`080`, `CLAUSE-01`–`27`), `DOC_02`, `DOC_43`, `DOC_72`, `DOC_73`, `DOC_81` |

## 1. Government Procurement & Contracting Principles
- Aligned with competitive, transparent sovereign procurement governance (`G-07` Procurement Authority; `I-05` Independent Legal Counsel).
- Mandatory separation of **platform delivery contract** from **independent VAPT (`I-01`)**, **ISO/SOC 2 audit (`I-02`)**, and **DR witness (`I-04`)** contracts (`TBC-18`).
- **Source Code Escrow (`CLAUSE-09`, `TBC-17`):** Third-party sovereign escrow custodian holds encrypted builds, reproducible build scripts, and Track A source code with defined continuity triggers (vendor insolvency, abandonment, material breach).

## 2. Licensing & Payment Milestone Governance
- **Verified Offline Licensing Code:** `services/api/app/commercial/license_manager.py` and `services/ingest/internal/license/verifier.go` enforce Ed25519 hardware-bound offline license verification (`ADR-018`) without phoning home to external servers.
- **Outcome-Based Milestone Gates (All % Splits `TBC`):**
  1. Contract Signing & Phase 1 Governance Ratification (`TBC%`)
  2. Sovereign Infrastructure & Track A Staging Deployment (`TBC%`)
  3. Pilot Agency Onboarding & Integration Complete (`TBC%`)
  4. Independent VAPT Closure (`0` open Critical/High) & Load Soak (`TBC%`)
  5. Witnessed DR Failover & Gate G6 Government Acceptance (`TBC%`)
  6. Annual AMC / SLA-Linked Operational Support (quarterly in arrears, tied to `SLA-01`–`14`)

## 3. Contractual Protection Registers (`CLAUSE-01`–`27`)
- **Data Ownership & Sovereignty (`CLAUSE-01`, `02`):** Government retains 100% ownership of all operational, forensic, rule, and audit data; zero lock-in fees on export.
- **Subcontractor Control (`CLAUSE-06`):** Prior written Government approval required before subcontracting any component touching sovereign data.
- **Termination, Vendor Exit & Data Portability (`CLAUSE-20`–`23`):** Standardized open export formats (JSON/CSV/OCSF/PCAP/SQL/SHA-256 manifests), minimum transition assistance period (`TBC` months), certified sanitization of temporary vendor environments.
- **Dispute Resolution (`CLAUSE-25`):** Tiered executive escalation → mediation → statutory Bangladesh arbitration/jurisdiction (`TBC-16`).

---

<!-- SOURCE-ADDENDUM-START: DOC_11 -->
## Source Specification Reconciliation Addendum — Document 11 (`DOC-11`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT THIRTEEN` (lines `7,859`–`8,584`, `726` source lines). Internal specification title: *GOVSHIELD AI — NATIONAL CYBERSECURITY PROCUREMENT, CONTRACTING, LICENSING, INTELLECTUAL PROPERTY, SLA & COMMERCIAL GOVERNANCE MASTER PROMPT*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.
> **Overlap / Deduplication Merge Note:** Reconciles **both** duplicate source wrappers: `DOCUMENT TWELVE` (lines 7,739–7,858, truncated 120-line copy — 0 unique substantive clauses beyond `• Infrastructure`) and `DOCUMENT THIRTEEN` (lines 7,859–8,584, full 726-line `DOCUMENT 11` specification). No duplicate standalone document was created.

### D11-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `11A` | National Cybersecurity Procurement Strategy | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-11` baseline |
| `11B` | Procurement Scope and Requirement Register | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-11` baseline |
| `11C` | Government–Vendor Contractual Responsibility Schedule | `G-07 / G-06 / V-01` | `UNVERIFIED / TBC` | Mapped to `DOC-11` baseline |
| `11D` | Software Licensing and IP Framework | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-11` baseline |
| `11E` | Commercial and Five-Year Financial Model | `G-07 / G-06 / V-01` | `TBC` | Mapped to `DOC-11` baseline |
| `11F` | SLA and Service Credit Framework | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-11` baseline |
| `11G` | Vendor Performance Management Framework | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-11` baseline |
| `11H` | Security and Compliance Contract Schedule | `G-07 / G-06 / V-01` | `UNVERIFIED / TBC` | Mapped to `DOC-11` baseline |
| `11I` | Contract Change and Dispute Management | `G-07 / G-06 / V-01` | `UNVERIFIED / TBC` | Mapped to `DOC-11` baseline |
| `11J` | Vendor Exit and Transition Plan | `G-07 / G-06 / V-01` | `PROPOSED` | Mapped to `DOC-11` baseline |

### D11-ADD.2 Mandatory Governance Registers, Inventories & Matrices (2 Captured)

- Document 11C — Government–Vendor Contractual Responsibility Schedule
- Document 11H — Security and Compliance Contract Schedule

### D11-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] 13. Exit and Transition Schedule.
- [ ] 14. Confidentiality and Non-Disclosure Agreement.
- [ ] Explain which documents may be combined and which should remain separate.
- [ ] 9. Government–Vendor Responsibility Schedule
- [ ] Create a contract-ready responsibility matrix.
- [ ] Area Government responsibility Vendor responsibility
- [ ] Infrastructure ownership Define and retain ownership Operate only as contracted
- [ ] Government data Retain authority and ownership as legally agreed Process only within authorization
- [ ] Platform licensing Approve procurement and usage rights Grant agreed license rights
- [ ] Platform maintenance Oversight and acceptance Contracted maintenance
- [ ] Security policy Government approval Technical implementation support
- [ ] Access approval Government authorization Follow approved access controls
- [ ] Backup and DR Define requirements and oversight Perform contracted activities
- [ ] VAPT Approve scope and risk decisions Remediate assigned findings
- [ ] Independent assurance Appoint or approve assessor Cooperate and provide evidence
- [ ] Incident command Retain Government authority Provide technical support

### D11-ADD.4 Operational Templates, Forms & Checklists (14 Captured)

- 3. Software Maintenance Agreement.
- 4. Infrastructure and Hosting Agreement.
- 5. Managed Services Agreement.
- 8. Information Security Schedule.
- 11. Independent Security Assessment Schedule.
- 14. Confidentiality and Non-Disclosure Agreement.
- Service reporting.
- Prepare a Software Bill of Materials and license compliance assessment only where the required evidence and tooling are available.
- Reports and dashboards.
- Security assessments.
- Mark unavailable values as TBC and provide the calculation formula.
- Reporting.
- Reporting frequency.
- Avoid penalties that could undermine security incident reporting or encourage concealment.

### D11-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (3 Captured)

- [ ] Responsible authority.
- [ ] Contract reference.
- [ ] Dependencies.

> **Non-Claim Safeguard (`DOC-11`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_11 -->
