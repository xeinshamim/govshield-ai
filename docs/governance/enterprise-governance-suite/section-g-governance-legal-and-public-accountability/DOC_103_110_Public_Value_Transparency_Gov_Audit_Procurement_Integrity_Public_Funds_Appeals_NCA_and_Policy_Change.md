# GovShield AI Enterprise Governance Suite — Section G — Governance, Legal & Public Accountability
## Documents 103–110 (`GOVSHIELD-DOC-103` through `GOVSHIELD-DOC-110`)

| Document Control | Value |
| :--- | :--- |
| **Suite Section** | Section G — Governance, Legal & Public Accountability (`DOC-103`–`DOC-110`) |
| **Format Alignment** | Aligned verbatim to `GOVSHIELD-DOC-01`–`DOC-88` (Executive Summary, Capability Matrix, Mermaid Diagram, `SOURCE-ADDENDUM` `D-ADD.1`–`D-ADD.5`) |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; zero code edits) |
| **Evidence Baseline** | `UNVERIFIED — non-git workspace snapshot (inspection date 2027-01-01)` |
| **Cross-References** | `GOVSHIELD-GOV-00..01C`, `00_MASTER_88_DOCUMENT_INDEX`, `02_MASTER_D001_D275_INDEX`, `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER` |

### Section Governance & Traceability Architecture

```mermaid
flowchart LR
    %% Section G (103-110)
    UP["Upstream Baseline<br/>DOC-001 / 051 / 066 + Section Refs"]
    D103["DOC-103<br/>Government Service Accountability ..."]
    D104["DOC-104<br/>Public Sector Transparency and Insti..."]
    D105["DOC-105<br/>Government Audit Cooperation and Pub..."]
    D106["DOC-106<br/>Government Procurement Integrity and..."]
    D107["DOC-107<br/>Public Funds Utilization and Governm..."]
    D108["DOC-108<br/>Government Service Complaint, Appe..."]
    D109["DOC-109<br/>National Cybersecurity Authority D..."]
    D110["DOC-110<br/>Government Policy Change Impact As..."]
    REG["Registers & Evidence Vault<br/>(D-ADD.1..D-ADD.4 | PROPOSE/TBC)"]
    GATE["Human Approval Gate<br/>(GATE-01..10 | AUTH-01..21)"]
    UP --> D103
    D103 --> D104
    D104 --> D105
    D105 --> D106
    D106 --> D107
    D107 --> D108
    D108 --> D109
    D109 --> D110
    D110 --> REG --> GATE
```

---

<!-- DOC-BLOCK-START: DOC_103 -->
## Document 103 — Government Service Accountability & Public Value Measurement (`GOVSHIELD-DOC-103`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-103` (`DOC-103`, Deliverables: `D103-A`–`D103-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,484`–`96,524` |
| **Upstream Cross-References** | Documents 36, 65 |
| **Subject Scope** | Public-value KPIs; outcome measurement; value-for-money |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | G-01 / G-02 (Sovereign Lead) / G-01 / Parliament-Mandated Oversight (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Service Accountability & Public Value Measurement** covering: *Public-value KPIs; outcome measurement; value-for-money*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Government retains exclusive authority over sovereign policy, public accountability, procurement integrity, and statutory appeals. Vendor (`V-*`) provides documentary evidence only and holds zero public decision rights.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | G-03 / Legal Counsel (`TBC`) |
| **Independent Assurance** | I-01 / I-02 (Independent Assurance) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-103-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-103-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-103-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_103 -->
## Source Specification Reconciliation Addendum — Document 103 (`DOC-103`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,484`–`96,524`). Internal specification title: *DOCUMENT 103 — Government Service Accountability & Public Value Measurement*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D103-ADD.1 Complete Sub-Deliverable Register (10 Items: `D103-A`–`D103-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D103-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Service Accountability & Public Value Measurement** (Public-value KPIs; outcome measurement; value-for-money); separates law, contract, voluntary standard & policy. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 36, 65) & downstream interfaces, service boundaries & authority limits. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-C`** | Master Register | Authoritative inventory schema for Public Value KPI Register, Outcome Baseline Register, Benefits Evidence Register with stable IDs, owner, dates & legal-hold flags. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `103.1`–`103.6`. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-F`** | Controls & Evidence | Preventive/detective/corrective controls for Public-value KPIs; outcome measurement; value-for-money; test method, frequency, evidence location, custodian & remediation route. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |
| **`D103-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (G-01 / Parliament-Mandated Oversight (`TBC`)) & review record. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-103` baseline |

### D103-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-103-01` — **Public Value KPI Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-103-02` — **Outcome Baseline Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-103-03` — **Benefits Evidence Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-103-04` — **Value-for-Money Assumption Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-103-05` — **Public Reporting Approval Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D103-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Service Accountability & Public Value Measurement** (Public-value KPIs; outcome measurement; value-for-money).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `103.1` operating procedure: Public-value theory of change, beneficiaries, service outcomes and attribution limits.
- [ ] Chapter `103.2` operating procedure: Baseline definition, data sources, measurement cadence and independent validation.
- [ ] Chapter `103.3` operating procedure: Service availability, detection/response outcomes, resilience, capability transfer and user outcomes.
- [ ] Chapter `103.4` operating procedure: Cost-benefit and value-for-money methodology with transparent assumptions.
- [ ] Chapter `103.5` operating procedure: Equity, accessibility, privacy, data quality and unintended consequence indicators.
- [ ] Chapter `103.6` operating procedure: Government ownership of outcome decisions; vendor claims substantiated by evidence.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D103-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-103-01` — Subject Charter & Policy Approval Template (`D103-A`).
- `TPL-103-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-103-03` — Control Testing & Audit Evidence Sampling Checklist (`D103-F`).
- `TPL-103-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D103-J`).
- `TPL-103-05` — Data Entry & Review Record Form for *Public Value KPI Register*.
- `TPL-103-06` — Data Entry & Review Record Form for *Outcome Baseline Register*.
- `TPL-103-07` — Data Entry & Review Record Form for *Benefits Evidence Register*.
- `TPL-103-08` — Data Entry & Review Record Form for *Value-for-Money Assumption Register*.
- `TPL-103-09` — Data Entry & Review Record Form for *Public Reporting Approval Register*.

### D103-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 36, 65) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D103-C`) and maker-checker dry-run test verified (`D103-F`).
- [ ] Independent read-only assurance review (`I-01 / I-02 (Independent Assurance)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **G-01 / Parliament-Mandated Oversight (`TBC`)** (`D103-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-103`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_103 -->
<!-- DOC-BLOCK-END: DOC_103 -->

---

<!-- DOC-BLOCK-START: DOC_104 -->
## Document 104 — Public Sector Transparency & Institutional Disclosure (`GOVSHIELD-DOC-104`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-104` (`DOC-104`, Deliverables: `D104-A`–`D104-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,525`–`96,565` |
| **Upstream Cross-References** | Documents 61 |
| **Subject Scope** | Disclosure policy; transparency portal; public vs restricted information |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | G-01 / G-02 (Sovereign Lead) / G-01 / Parliament-Mandated Oversight (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Public Sector Transparency & Institutional Disclosure** covering: *Disclosure policy; transparency portal; public vs restricted information*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Government retains exclusive authority over sovereign policy, public accountability, procurement integrity, and statutory appeals. Vendor (`V-*`) provides documentary evidence only and holds zero public decision rights.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | G-03 / Legal Counsel (`TBC`) |
| **Independent Assurance** | I-01 / I-02 (Independent Assurance) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-104-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-104-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-104-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_104 -->
## Source Specification Reconciliation Addendum — Document 104 (`DOC-104`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,525`–`96,565`). Internal specification title: *DOCUMENT 104 — Public Sector Transparency & Institutional Disclosure*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D104-ADD.1 Complete Sub-Deliverable Register (10 Items: `D104-A`–`D104-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D104-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Public Sector Transparency & Institutional Disclosure** (Disclosure policy; transparency portal; public vs restricted information); separates law, contract, voluntary standard & policy. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 61) & downstream interfaces, service boundaries & authority limits. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-C`** | Master Register | Authoritative inventory schema for Disclosure Classification Register, Publication and Approval Register, Disclosure Request Register with stable IDs, owner, dates & legal-hold flags. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `104.1`–`104.6`. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-F`** | Controls & Evidence | Preventive/detective/corrective controls for Disclosure policy; transparency portal; public vs restricted information; test method, frequency, evidence location, custodian & remediation route. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |
| **`D104-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (G-01 / Parliament-Mandated Oversight (`TBC`)) & review record. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-104` baseline |

### D104-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-104-01` — **Disclosure Classification Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-104-02` — **Publication and Approval Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-104-03` — **Disclosure Request Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-104-04` — **Redaction Decision Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-104-05` — **Public Content Review Calendar** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D104-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Public Sector Transparency & Institutional Disclosure** (Disclosure policy; transparency portal; public vs restricted information).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `104.1` operating procedure: Disclosure principles, legal basis, classification and disclosure authority.
- [ ] Chapter `104.2` operating procedure: Public, restricted, confidential, personal and security-sensitive information handling.
- [ ] Chapter `104.3` operating procedure: Transparency portal content governance, accessibility, update and correction workflow.
- [ ] Chapter `104.4` operating procedure: Proactive disclosure, request handling, exemptions, redaction and appeal.
- [ ] Chapter `104.5` operating procedure: Security review and data minimization; no publication of exploitable details or protected information.
- [ ] Chapter `104.6` operating procedure: Disclosure log, approvals, retention and periodic review.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D104-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-104-01` — Subject Charter & Policy Approval Template (`D104-A`).
- `TPL-104-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-104-03` — Control Testing & Audit Evidence Sampling Checklist (`D104-F`).
- `TPL-104-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D104-J`).
- `TPL-104-05` — Data Entry & Review Record Form for *Disclosure Classification Register*.
- `TPL-104-06` — Data Entry & Review Record Form for *Publication and Approval Register*.
- `TPL-104-07` — Data Entry & Review Record Form for *Disclosure Request Register*.
- `TPL-104-08` — Data Entry & Review Record Form for *Redaction Decision Register*.
- `TPL-104-09` — Data Entry & Review Record Form for *Public Content Review Calendar*.

### D104-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 61) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D104-C`) and maker-checker dry-run test verified (`D104-F`).
- [ ] Independent read-only assurance review (`I-01 / I-02 (Independent Assurance)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **G-01 / Parliament-Mandated Oversight (`TBC`)** (`D104-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-104`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_104 -->
<!-- DOC-BLOCK-END: DOC_104 -->

---

<!-- DOC-BLOCK-START: DOC_105 -->
## Document 105 — Government Audit Cooperation & Public Accountability (`GOVSHIELD-DOC-105`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-105` (`DOC-105`, Deliverables: `D105-A`–`D105-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,566`–`96,606` |
| **Upstream Cross-References** | Documents 40 |
| **Subject Scope** | Audit cooperation protocol; response SLA; official correspondence tracking |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | G-01 / G-02 (Sovereign Lead) / G-01 / Parliament-Mandated Oversight (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Audit Cooperation & Public Accountability** covering: *Audit cooperation protocol; response SLA; official correspondence tracking*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Government retains exclusive authority over sovereign policy, public accountability, procurement integrity, and statutory appeals. Vendor (`V-*`) provides documentary evidence only and holds zero public decision rights.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | G-03 / Legal Counsel (`TBC`) |
| **Independent Assurance** | I-01 / I-02 (Independent Assurance) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-105-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-105-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-105-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_105 -->
## Source Specification Reconciliation Addendum — Document 105 (`DOC-105`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,566`–`96,606`). Internal specification title: *DOCUMENT 105 — Government Audit Cooperation & Public Accountability*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D105-ADD.1 Complete Sub-Deliverable Register (10 Items: `D105-A`–`D105-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D105-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Audit Cooperation & Public Accountability** (Audit cooperation protocol; response SLA; official correspondence tracking); separates law, contract, voluntary standard & policy. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 40) & downstream interfaces, service boundaries & authority limits. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-C`** | Master Register | Authoritative inventory schema for Audit Request Register, Audit Evidence Request/Delivery Register, Auditor Access Register with stable IDs, owner, dates & legal-hold flags. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `105.1`–`105.6`. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-F`** | Controls & Evidence | Preventive/detective/corrective controls for Audit cooperation protocol; response SLA; official correspondence tracking; test method, frequency, evidence location, custodian & remediation route. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |
| **`D105-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (G-01 / Parliament-Mandated Oversight (`TBC`)) & review record. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-105` baseline |

### D105-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-105-01` — **Audit Request Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-105-02` — **Audit Evidence Request/Delivery Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-105-03` — **Auditor Access Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-105-04` — **Finding and CAPA Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-105-05` — **Official Correspondence Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D105-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Audit Cooperation & Public Accountability** (Audit cooperation protocol; response SLA; official correspondence tracking).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `105.1` operating procedure: Audit rights and scope from law, contract and approved mandate.
- [ ] Chapter `105.2` operating procedure: Request intake, identity/authority validation, scope control and response SLA.
- [ ] Chapter `105.3` operating procedure: Evidence owner mapping, secure transfer, version integrity and response tracking.
- [ ] Chapter `105.4` operating procedure: Interview/site-access coordination, confidentiality and operational safety.
- [ ] Chapter `105.5` operating procedure: Finding validation, management response, corrective action and dispute escalation.
- [ ] Chapter `105.6` operating procedure: Official correspondence, audit trail and closure confirmation.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D105-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-105-01` — Subject Charter & Policy Approval Template (`D105-A`).
- `TPL-105-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-105-03` — Control Testing & Audit Evidence Sampling Checklist (`D105-F`).
- `TPL-105-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D105-J`).
- `TPL-105-05` — Data Entry & Review Record Form for *Audit Request Register*.
- `TPL-105-06` — Data Entry & Review Record Form for *Audit Evidence Request/Delivery Register*.
- `TPL-105-07` — Data Entry & Review Record Form for *Auditor Access Register*.
- `TPL-105-08` — Data Entry & Review Record Form for *Finding and CAPA Register*.
- `TPL-105-09` — Data Entry & Review Record Form for *Official Correspondence Register*.

### D105-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 40) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D105-C`) and maker-checker dry-run test verified (`D105-F`).
- [ ] Independent read-only assurance review (`I-01 / I-02 (Independent Assurance)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **G-01 / Parliament-Mandated Oversight (`TBC`)** (`D105-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-105`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_105 -->
<!-- DOC-BLOCK-END: DOC_105 -->

---

<!-- DOC-BLOCK-START: DOC_106 -->
## Document 106 — Government Procurement Integrity & Conflict-of-Interest Prevention (`GOVSHIELD-DOC-106`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-106` (`DOC-106`, Deliverables: `D106-A`–`D106-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,607`–`96,647` |
| **Upstream Cross-References** | Documents 11, 72 |
| **Subject Scope** | COI declarations; integrity pact; bid conflict controls |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Procurement Integrity & Conflict-of-Interest Prevention** covering: *COI declarations; integrity pact; bid conflict controls*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Corporate legal entity governance, DoA, litigation, and export controls remain with the Vendor entity Board/Counsel (`TBC`); any matter touching sovereign CII data, judicial holds, or national directives escalates to `G-01`/`G-02`.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Compliance Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (Independent) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-106-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-106-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-106-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_106 -->
## Source Specification Reconciliation Addendum — Document 106 (`DOC-106`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,607`–`96,647`). Internal specification title: *DOCUMENT 106 — Government Procurement Integrity & Conflict-of-Interest Prevention*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D106-ADD.1 Complete Sub-Deliverable Register (10 Items: `D106-A`–`D106-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D106-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Procurement Integrity & Conflict-of-Interest Prevention** (COI declarations; integrity pact; bid conflict controls); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 11, 72) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-C`** | Master Register | Authoritative inventory schema for COI Declaration Register, Procurement Integrity Register, Evaluator Recusal Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `106.1`–`106.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-F`** | Controls & Evidence | Preventive/detective/corrective controls for COI declarations; integrity pact; bid conflict controls; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |
| **`D106-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-106` baseline |

### D106-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-106-01` — **COI Declaration Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-106-02` — **Procurement Integrity Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-106-03` — **Evaluator Recusal Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-106-04` — **Gift and Hospitality Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-106-05` — **Procurement Allegation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D106-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Procurement Integrity & Conflict-of-Interest Prevention** (COI declarations; integrity pact; bid conflict controls).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `106.1` operating procedure: Conflict definitions, disclosure obligations, beneficial interest and related-party screening.
- [ ] Chapter `106.2` operating procedure: Employee, evaluator, adviser, bidder, partner and subcontractor declarations.
- [ ] Chapter `106.3` operating procedure: Bid confidentiality, information barriers, gifts/hospitality and contact controls.
- [ ] Chapter `106.4` operating procedure: Evaluation independence, scoring integrity, recusal and replacement evaluator process.
- [ ] Chapter `106.5` operating procedure: Integrity pact, supplier due diligence, red flags and allegation handling.
- [ ] Chapter `106.6` operating procedure: Award approval, audit trail, contract change and post-award monitoring.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D106-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-106-01` — Subject Charter & Policy Approval Template (`D106-A`).
- `TPL-106-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-106-03` — Control Testing & Audit Evidence Sampling Checklist (`D106-F`).
- `TPL-106-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D106-J`).
- `TPL-106-05` — Data Entry & Review Record Form for *COI Declaration Register*.
- `TPL-106-06` — Data Entry & Review Record Form for *Procurement Integrity Register*.
- `TPL-106-07` — Data Entry & Review Record Form for *Evaluator Recusal Register*.
- `TPL-106-08` — Data Entry & Review Record Form for *Gift and Hospitality Register*.
- `TPL-106-09` — Data Entry & Review Record Form for *Procurement Allegation Register*.

### D106-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 11, 72) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D106-C`) and maker-checker dry-run test verified (`D106-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D106-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-106`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_106 -->
<!-- DOC-BLOCK-END: DOC_106 -->

---

<!-- DOC-BLOCK-START: DOC_107 -->
## Document 107 — Public Funds Utilization & Government Project Financial Accountability (`GOVSHIELD-DOC-107`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-107` (`DOC-107`, Deliverables: `D107-A`–`D107-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,648`–`96,688` |
| **Upstream Cross-References** | Documents 33 |
| **Subject Scope** | Fund-utilisation statements; procurement trail; audit evidence |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | G-01 / G-02 (Sovereign Lead) / G-01 / Parliament-Mandated Oversight (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Public Funds Utilization & Government Project Financial Accountability** covering: *Fund-utilisation statements; procurement trail; audit evidence*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Government retains exclusive authority over sovereign policy, public accountability, procurement integrity, and statutory appeals. Vendor (`V-*`) provides documentary evidence only and holds zero public decision rights.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | G-03 / Legal Counsel (`TBC`) |
| **Independent Assurance** | I-01 / I-02 (Independent Assurance) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-107-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-107-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-107-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_107 -->
## Source Specification Reconciliation Addendum — Document 107 (`DOC-107`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,648`–`96,688`). Internal specification title: *DOCUMENT 107 — Public Funds Utilization & Government Project Financial Accountability*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D107-ADD.1 Complete Sub-Deliverable Register (10 Items: `D107-A`–`D107-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D107-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Public Funds Utilization & Government Project Financial Accountability** (Fund-utilisation statements; procurement trail; audit evidence); separates law, contract, voluntary standard & policy. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 33) & downstream interfaces, service boundaries & authority limits. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-C`** | Master Register | Authoritative inventory schema for Public Fund Allocation Register, Commitment and Expenditure Register, Payment and Reconciliation Register with stable IDs, owner, dates & legal-hold flags. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `107.1`–`107.6`. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-F`** | Controls & Evidence | Preventive/detective/corrective controls for Fund-utilisation statements; procurement trail; audit evidence; test method, frequency, evidence location, custodian & remediation route. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |
| **`D107-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (G-01 / Parliament-Mandated Oversight (`TBC`)) & review record. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-107` baseline |

### D107-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-107-01` — **Public Fund Allocation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-107-02` — **Commitment and Expenditure Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-107-03` — **Payment and Reconciliation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-107-04` — **Utilization Statement Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-107-05` — **Audit Evidence Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D107-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Public Funds Utilization & Government Project Financial Accountability** (Fund-utilisation statements; procurement trail; audit evidence).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `107.1` operating procedure: Funding source, appropriation/grant/contract conditions and authorized purpose.
- [ ] Chapter `107.2` operating procedure: Budget allocation, commitment control, procurement linkage and change approval.
- [ ] Chapter `107.3` operating procedure: Invoice, milestone, acceptance, payment and reconciliation evidence.
- [ ] Chapter `107.4` operating procedure: Asset/output verification, utilization statements and variance explanations.
- [ ] Chapter `107.5` operating procedure: Fraud/waste/irregularity escalation and recovery.
- [ ] Chapter `107.6` operating procedure: Government financial rules and accounting treatment to be verified by competent authority.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D107-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-107-01` — Subject Charter & Policy Approval Template (`D107-A`).
- `TPL-107-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-107-03` — Control Testing & Audit Evidence Sampling Checklist (`D107-F`).
- `TPL-107-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D107-J`).
- `TPL-107-05` — Data Entry & Review Record Form for *Public Fund Allocation Register*.
- `TPL-107-06` — Data Entry & Review Record Form for *Commitment and Expenditure Register*.
- `TPL-107-07` — Data Entry & Review Record Form for *Payment and Reconciliation Register*.
- `TPL-107-08` — Data Entry & Review Record Form for *Utilization Statement Register*.
- `TPL-107-09` — Data Entry & Review Record Form for *Audit Evidence Register*.

### D107-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 33) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D107-C`) and maker-checker dry-run test verified (`D107-F`).
- [ ] Independent read-only assurance review (`I-01 / I-02 (Independent Assurance)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **G-01 / Parliament-Mandated Oversight (`TBC`)** (`D107-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-107`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_107 -->
<!-- DOC-BLOCK-END: DOC_107 -->

---

<!-- DOC-BLOCK-START: DOC_108 -->
## Document 108 — Government Service Complaint, Appeal & Escalation Governance (`GOVSHIELD-DOC-108`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-108` (`DOC-108`, Deliverables: `D108-A`–`D108-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,689`–`96,729` |
| **Upstream Cross-References** | Documents 58 |
| **Subject Scope** | Appeal rights; independent review; complaint SLA |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Service Complaint, Appeal & Escalation Governance** covering: *Appeal rights; independent review; complaint SLA*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Corporate legal entity governance, DoA, litigation, and export controls remain with the Vendor entity Board/Counsel (`TBC`); any matter touching sovereign CII data, judicial holds, or national directives escalates to `G-01`/`G-02`.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Compliance Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (Independent) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-108-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-108-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-108-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_108 -->
## Source Specification Reconciliation Addendum — Document 108 (`DOC-108`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,689`–`96,729`). Internal specification title: *DOCUMENT 108 — Government Service Complaint, Appeal & Escalation Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D108-ADD.1 Complete Sub-Deliverable Register (10 Items: `D108-A`–`D108-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D108-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Service Complaint, Appeal & Escalation Governance** (Appeal rights; independent review; complaint SLA); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 58) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-C`** | Master Register | Authoritative inventory schema for Complaint Case Register, Appeal and Independent Review Register, SLA and Escalation Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `108.1`–`108.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-F`** | Controls & Evidence | Preventive/detective/corrective controls for Appeal rights; independent review; complaint SLA; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |
| **`D108-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-108` baseline |

### D108-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-108-01` — **Complaint Case Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-108-02` — **Appeal and Independent Review Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-108-03` — **SLA and Escalation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-108-04` — **Remedy and Corrective Action Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-108-05` — **Complainant Communication Log** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D108-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Service Complaint, Appeal & Escalation Governance** (Appeal rights; independent review; complaint SLA).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `108.1` operating procedure: Complaint channels, accessibility, language, acknowledgement and identity handling.
- [ ] Chapter `108.2` operating procedure: Case categorization, severity, SLA, ownership and escalation.
- [ ] Chapter `108.3` operating procedure: Independence, conflict screening, appeal and review rights.
- [ ] Chapter `108.4` operating procedure: Evidence capture, privacy, confidentiality and anti-retaliation.
- [ ] Chapter `108.5` operating procedure: Service remedy, corrective action, systemic trend analysis and closure confirmation.
- [ ] Chapter `108.6` operating procedure: Government authority versus vendor support boundary; no vendor adjudication of sovereign decisions.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D108-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-108-01` — Subject Charter & Policy Approval Template (`D108-A`).
- `TPL-108-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-108-03` — Control Testing & Audit Evidence Sampling Checklist (`D108-F`).
- `TPL-108-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D108-J`).
- `TPL-108-05` — Data Entry & Review Record Form for *Complaint Case Register*.
- `TPL-108-06` — Data Entry & Review Record Form for *Appeal and Independent Review Register*.
- `TPL-108-07` — Data Entry & Review Record Form for *SLA and Escalation Register*.
- `TPL-108-08` — Data Entry & Review Record Form for *Remedy and Corrective Action Register*.
- `TPL-108-09` — Data Entry & Review Record Form for *Complainant Communication Log*.

### D108-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 58) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D108-C`) and maker-checker dry-run test verified (`D108-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D108-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-108`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_108 -->
<!-- DOC-BLOCK-END: DOC_108 -->

---

<!-- DOC-BLOCK-START: DOC_109 -->
## Document 109 — National Cybersecurity Authority Decision Rights & Accountability (`GOVSHIELD-DOC-109`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-109` (`DOC-109`, Deliverables: `D109-A`–`D109-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,730`–`96,770` |
| **Upstream Cross-References** | Documents 1, 14 |
| **Subject Scope** | Authority boundaries; decision register; accountability map |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | G-01 / G-02 (Sovereign Lead) / G-01 / Parliament-Mandated Oversight (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`SOVEREIGN_CORE`):** Direct interface to `GOVSHIELD-GOV-01` (`AUTH-01`–`AUTH-21`) and `DOC 14` (National Cyber Incident Command). Vendor has zero authority over sovereign directives.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **National Cybersecurity Authority Decision Rights & Accountability** covering: *Authority boundaries; decision register; accountability map*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Government retains exclusive authority over sovereign policy, public accountability, procurement integrity, and statutory appeals. Vendor (`V-*`) provides documentary evidence only and holds zero public decision rights.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | G-03 / Legal Counsel (`TBC`) |
| **Independent Assurance** | I-01 / I-02 (Independent Assurance) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-109-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-109-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-109-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_109 -->
## Source Specification Reconciliation Addendum — Document 109 (`DOC-109`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,730`–`96,770`). Internal specification title: *DOCUMENT 109 — National Cybersecurity Authority Decision Rights & Accountability*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D109-ADD.1 Complete Sub-Deliverable Register (10 Items: `D109-A`–`D109-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D109-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **National Cybersecurity Authority Decision Rights & Accountability** (Authority boundaries; decision register; accountability map); separates law, contract, voluntary standard & policy. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 1, 14) & downstream interfaces, service boundaries & authority limits. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-C`** | Master Register | Authoritative inventory schema for Authority and Mandate Register, National Decision Register, Government–Vendor Boundary Matrix with stable IDs, owner, dates & legal-hold flags. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `109.1`–`109.6`. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-F`** | Controls & Evidence | Preventive/detective/corrective controls for Authority boundaries; decision register; accountability map; test method, frequency, evidence location, custodian & remediation route. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |
| **`D109-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (G-01 / Parliament-Mandated Oversight (`TBC`)) & review record. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-109` baseline |

### D109-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-109-01` — **Authority and Mandate Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-109-02` — **National Decision Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-109-03` — **Government–Vendor Boundary Matrix** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-109-04` — **Escalation and Incident Authority Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-109-05` — **Accountability and Review Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D109-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **National Cybersecurity Authority Decision Rights & Accountability** (Authority boundaries; decision register; accountability map).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `109.1` operating procedure: Identify the competent Government authority and legal mandate; do not invent agency names or powers.
- [ ] Chapter `109.2` operating procedure: Separate policy, command, operational direction, incident declaration, data access and enforcement decisions.
- [ ] Chapter `109.3` operating procedure: Government, agency, vendor, operator and independent assessor authority boundaries.
- [ ] Chapter `109.4` operating procedure: National incident escalation, emergency powers and inter-agency coordination.
- [ ] Chapter `109.5` operating procedure: Decision traceability, reasons, approvals, dissent and post-event review.
- [ ] Chapter `109.6` operating procedure: Vendor platform functions must not imply sovereign command, intelligence authority or enforcement power.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D109-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-109-01` — Subject Charter & Policy Approval Template (`D109-A`).
- `TPL-109-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-109-03` — Control Testing & Audit Evidence Sampling Checklist (`D109-F`).
- `TPL-109-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D109-J`).
- `TPL-109-05` — Data Entry & Review Record Form for *Authority and Mandate Register*.
- `TPL-109-06` — Data Entry & Review Record Form for *National Decision Register*.
- `TPL-109-07` — Data Entry & Review Record Form for *Government–Vendor Boundary Matrix*.
- `TPL-109-08` — Data Entry & Review Record Form for *Escalation and Incident Authority Register*.
- `TPL-109-09` — Data Entry & Review Record Form for *Accountability and Review Register*.

### D109-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 1, 14) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D109-C`) and maker-checker dry-run test verified (`D109-F`).
- [ ] Independent read-only assurance review (`I-01 / I-02 (Independent Assurance)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **G-01 / Parliament-Mandated Oversight (`TBC`)** (`D109-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-109`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_109 -->
<!-- DOC-BLOCK-END: DOC_109 -->

---

<!-- DOC-BLOCK-START: DOC_110 -->
## Document 110 — Government Policy Change Impact Assessment (`GOVSHIELD-DOC-110`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-110` (`DOC-110`, Deliverables: `D110-A`–`D110-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,771`–`96,815` |
| **Upstream Cross-References** | Documents 46, 47 |
| **Subject Scope** | Policy-change impact; adaptation plan; version control |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | G-01 / G-02 (Sovereign Lead) / G-01 / Parliament-Mandated Oversight (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Policy Change Impact Assessment** covering: *Policy-change impact; adaptation plan; version control*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** `docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md` (`GOVSHIELD-GOV-01`, `AUTH-01`–`21`, **VERIFIED** doc exists); `database/migrations/024_forensic_legal_holds.sql` (**VERIFIED** migration file); `services/api/app/handlers/` (10 files, 60 routes / 53 unique paths per `npm run contracts:check`, **VERIFIED**). No Board minutes, corporate secretary office, DoA registry, or litigation tracking module exists in repository (**NOT IMPLEMENTED**).
- **Government–Vendor Boundary:** Government retains exclusive authority over sovereign policy, public accountability, procurement integrity, and statutory appeals. Vendor (`V-*`) provides documentary evidence only and holds zero public decision rights.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **National Governance Charter & Authority (`AUTH-01`–`21`)** | `VERIFIED` (docs) | `docs/governance/national-operating-model/01_*.md` | Formal statutory ratification (`LEG-01`, `GATE-01`) |
| **Forensic Legal Holds Table** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Integrate legal-hold check into automated disposal workflows (`M2`) |
| **Board Charter, Minutes, DoA & Litigation Registry** | `NOT IMPLEMENTED` | No corporate secretariat module in repo | Additive migration `025_board_doa_and_decision_registry.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | G-03 / Legal Counsel (`TBC`) |
| **Independent Assurance** | I-01 / I-02 (Independent Assurance) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-110-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-110-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-110-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_110 -->
## Source Specification Reconciliation Addendum — Document 110 (`DOC-110`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,771`–`96,815`). Internal specification title: *DOCUMENT 110 — Government Policy Change Impact Assessment*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D110-ADD.1 Complete Sub-Deliverable Register (10 Items: `D110-A`–`D110-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D110-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Policy Change Impact Assessment** (Policy-change impact; adaptation plan; version control); separates law, contract, voluntary standard & policy. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 46, 47) & downstream interfaces, service boundaries & authority limits. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-C`** | Master Register | Authoritative inventory schema for Government Policy Change Register, Policy Impact Assessment Register, Decision and Approval Register with stable IDs, owner, dates & legal-hold flags. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `110.1`–`110.6`. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-F`** | Controls & Evidence | Preventive/detective/corrective controls for Policy-change impact; adaptation plan; version control; test method, frequency, evidence location, custodian & remediation route. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |
| **`D110-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (G-01 / Parliament-Mandated Oversight (`TBC`)) & review record. | G-01 / G-02 (Sovereign Lead) / I-01 / I-02 (Independent Assurance) | `PROPOSED` | Mapped to `DOC-110` baseline |

### D110-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-110-01` — **Government Policy Change Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-110-02` — **Policy Impact Assessment Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-110-03` — **Decision and Approval Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-110-04` — **Implementation Dependency Tracker** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-110-05` — **Policy Version and Supersession Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D110-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Policy Change Impact Assessment** (Policy-change impact; adaptation plan; version control).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `110.1` operating procedure: Policy source validation, authority, publication and effective date.
- [ ] Chapter `110.2` operating procedure: Change classification, applicability and affected stakeholder mapping.
- [ ] Chapter `110.3` operating procedure: Impact on legal obligations, security controls, architecture, data, procurement, service, budget and contracts.
- [ ] Chapter `110.4` operating procedure: Options analysis, dependencies, risk, cost and transition periods.
- [ ] Chapter `110.5` operating procedure: Government decision and vendor change proposal boundaries.
- [ ] Chapter `110.6` operating procedure: Version control, communication, implementation verification and post-change review.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D110-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-110-01` — Subject Charter & Policy Approval Template (`D110-A`).
- `TPL-110-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-110-03` — Control Testing & Audit Evidence Sampling Checklist (`D110-F`).
- `TPL-110-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D110-J`).
- `TPL-110-05` — Data Entry & Review Record Form for *Government Policy Change Register*.
- `TPL-110-06` — Data Entry & Review Record Form for *Policy Impact Assessment Register*.
- `TPL-110-07` — Data Entry & Review Record Form for *Decision and Approval Register*.
- `TPL-110-08` — Data Entry & Review Record Form for *Implementation Dependency Tracker*.
- `TPL-110-09` — Data Entry & Review Record Form for *Policy Version and Supersession Register*.

### D110-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 46, 47) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D110-C`) and maker-checker dry-run test verified (`D110-F`).
- [ ] Independent read-only assurance review (`I-01 / I-02 (Independent Assurance)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **G-01 / Parliament-Mandated Oversight (`TBC`)** (`D110-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-110`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_110 -->
<!-- DOC-BLOCK-END: DOC_110 -->

---
