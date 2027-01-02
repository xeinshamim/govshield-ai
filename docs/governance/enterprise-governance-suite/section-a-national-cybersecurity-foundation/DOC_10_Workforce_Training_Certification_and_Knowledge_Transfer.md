# Document 10 — National Cybersecurity Workforce, Training, Certification, Knowledge Transfer & Human Capital Development

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-10` |
| **Specification Reference** | `Stranex Core.pdf` pp. 240–267 |
| **Status** | `PROPOSED` (5-year workforce budget & cohort sizes marked `TBC`) |
| **Core Objective** | Eliminate long-term single-vendor dependency by building sovereign Bangladesh Government cybersecurity operational and engineering capability. |

## 1. Role Catalogue & Competency Framework (Aligned to 41 Roles `RL-N01`–`RL-I03`)

| Track | Target Roles | Core Technical & Governance Competencies | Target Certifications (`PROPOSED`) |
| :--- | :--- | :--- | :--- |
| **Executive & Governance** | `RL-N01`–`N06`, `RL-A01`–`A02` | National cyber policy, risk appetite, crisis law, AI governance, PPR | CISM, CGEIT, Executive Crisis Sim |
| **SOC L1 / L2 / L3** | `RL-S01`–`S05`, `RL-A05`–`A07` | OCSF triage, threat hunting, PCAP/EDR analysis, MITRE ATT&CK | BTL1/BTL2, GCIA, GCIH, CySA+ |
| **Detection Engineering** | `RL-S09`, `RL-A05` | Sigma/PySigma, Linux eBPF, Windows Sysmon, false-positive tuning | GCDA, Detection-as-Code Lab |
| **Forensics & Custody** | `RL-A09`–`A10` | WORM acquisition, SHA-256/Merkle proofs, legal holds, court dossiers | GCFA, GCFE, Evidence Law SOP |
| **Threat Intelligence** | `RL-S06` | STIX 2.1/TAXII, IOC lifecycle, actor attribution, BGD CIRT fusion | GCTI, Strategic CTI Workshop |
| **Platform SRE & DevSecOps** | `RL-N08`, `RL-S10` | Kubernetes PSS, PostgreSQL RLS, Keycloak OIDC, Vault/HSM, DR | CKA, CKS, HashiCorp Vault |
| **AI Safety & Governance** | `RL-N05`, `RL-S01` | Prompt-injection defense, eval harnesses, kill-switch drills | NIST AI RMF, Internal AI Lab |

## 2. Cyber Range & Practical Exercise Programme
- Quarterly tabletop & live-fire purple-team scenarios mapped to **Bangladesh CII sectors** (Power, Banking/Payment, Telecom, e-Government).
- Dedicated non-production **Cyber Range** tenant strictly isolated from production Zone Z2/Z3 (`values-sectest.yaml`).

## 3. Structured Vendor Knowledge Transfer (KT) & Localization Schedule
- **Year 1 (Shadowing & Enablement):** Vendor leads operational setup while Government engineers co-execute 100% of runbooks; all architecture recorded in ADRs & SOPs.
- **Year 2 (Reverse Shadowing):** Government leads daily L1/L2, rule authoring, and tenant onboarding; Vendor reviews & supports L3 escalations.
- **Year 3+ (Sovereign Operation):** Government operates National SOC & Tier-1/Tier-2 platform ops independently; Vendor retains optional Tier-3 engineering & patch support contract (`TBC-13`).

## 4. University Partnerships & Five-Year Workforce Budget (`TBC`)
- Proposed curriculum collaborations with leading Bangladesh engineering & CS universities for internships, cyber-range labs, and applied eBPF/AI-security research (`DOC_82`).
- **5-Year Budget Structure:** Recruitment & Compensation (`TBC`), Training & Lab Delivery (`TBC`), External Certification Vouchers (`TBC`), Cyber Range Infra (`TBC`), Retention Incentives (`TBC`).

---

<!-- SOURCE-ADDENDUM-START: DOC_10 -->
## Source Specification Reconciliation Addendum — Document 10 (`DOC-10`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT TEN` (lines `6,972`–`7,738`, `767` source lines). Internal specification title: *GOVSHIELD AI — NATIONAL CYBERSECURITY WORKFORCE, TRAINING, CERTIFICATION, KNOWLEDGE TRANSFER & HUMAN CAPITAL DEVELOPMENT MASTER PROMPT*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D10-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `10A` | National Cybersecurity Workforce Strategy | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10B` | Role and Competency Matrix | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10C` | National SOC Staffing and Shift Plan | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10D` | Government–Vendor Workforce RACI | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10E` | National Training Curriculum | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10F` | Professional Certification Framework | `G-09 / V-06 / RL-N09` | `UNVERIFIED / TBC` | Mapped to `DOC-10` baseline |
| `10G` | Cyber Range and Exercise Programme | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10H` | Government–Vendor Knowledge Transfer Plan | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10I` | National Talent Pipeline and Retention Strategy | `G-09 / V-06 / RL-N09` | `PROPOSED` | Mapped to `DOC-10` baseline |
| `10J` | Five-Year Workforce Budget and KPI Framework | `G-09 / V-06 / RL-N09` | `TBC` | Mapped to `DOC-10` baseline |

### D10-ADD.2 Mandatory Governance Registers, Inventories & Matrices (1 Captured)

- Workforce Governance and Risk Register

### D10-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] Open incident transfer.
- [ ] Alert backlog transfer.
- [ ] Evidence custody handover.
- [ ] Escalation responsibilities.
- [ ] On-call availability.
- [ ] Fatigue management.
- [ ] Emergency staffing.
- [ ] Workforce continuity.
- [ ] Government must retain national incident-command authority unless a lawful, explicitly approved arrangement states otherwise.
- [ ] Backup and restoration guides.
- [ ] Monitoring and alerting guides.
- [ ] IAM administration guides.
- [ ] Security configuration documentation.
- [ ] API and integration documentation.
- [ ] Troubleshooting guides.
- [ ] Release management documentation.

### D10-ADD.4 Operational Templates, Forms & Checklists (12 Captured)

- Reporting relationship.
- Performance indicators.
- 1. Written knowledge assessment.
- 2. Practical laboratory assessment.
- 4. Operational workflow assessment.
- 5. Communication and reporting assessment.
- 6. Decision-making assessment.
- Show calculation methodology and assumptions.
- Alert backlog transfer.
- Training delivery Oversight Delivery/support Independent assessment where applicable
- Informed.
- A vendor must not independently approve its own security assessment or certify its own remediation as independently verified.

### D10-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (12 Captured)

- [ ] Be suitable for Government review and procurement discussions.
- [ ] 29. Final Assessment
- [ ] 1. Current verified workforce capabilities.
- [ ] 2. Critical workforce gaps.
- [ ] 3. Immediate recruitment priorities.
- [ ] 4. Initial pilot training priorities.
- [ ] 5. National SOC staffing readiness.
- [ ] 6. Government capability development readiness.
- [ ] 7. Vendor dependency assessment.
- [ ] 8. Five-year workforce development roadmap.
- [ ] 9. Budget assumptions and unresolved cost items.
- [ ] 10. Final workforce readiness status.

> **Non-Claim Safeguard (`DOC-10`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_10 -->
