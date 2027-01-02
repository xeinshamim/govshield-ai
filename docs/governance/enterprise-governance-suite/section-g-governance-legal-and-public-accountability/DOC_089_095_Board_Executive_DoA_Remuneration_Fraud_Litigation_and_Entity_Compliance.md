# GovShield AI Enterprise Governance Suite — Section G — Governance, Legal & Public Accountability
## Documents 089–095 (`GOVSHIELD-DOC-089` through `GOVSHIELD-DOC-095`)

| Document Control | Value |
| :--- | :--- |
| **Suite Section** | Section G — Governance, Legal & Public Accountability (`DOC-089`–`DOC-095`) |
| **Format Alignment** | Aligned verbatim to `GOVSHIELD-DOC-01`–`DOC-88` (Executive Summary, Capability Matrix, Mermaid Diagram, `SOURCE-ADDENDUM` `D-ADD.1`–`D-ADD.5`) |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; zero code edits) |
| **Evidence Baseline** | `UNVERIFIED — non-git workspace snapshot (inspection date 2027-01-01)` |
| **Cross-References** | `GOVSHIELD-GOV-00..01C`, `00_MASTER_88_DOCUMENT_INDEX`, `02_MASTER_D001_D275_INDEX`, `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER` |

### Section Governance & Traceability Architecture

```mermaid
flowchart LR
    %% Section G (089-095)
    UP["Upstream Baseline<br/>DOC-001 / 051 / 066 + Section Refs"]
    D89["DOC-089<br/>Board Charter, Board Committees and ..."]
    D90["DOC-090<br/>CEO, CTO, CISO and Executive Decisio..."]
    D91["DOC-091<br/>Delegation of Authority and Approval..."]
    D92["DOC-092<br/>Executive Compensation, Incentive ..."]
    D93["DOC-093<br/>Corporate Fraud Prevention and Inves..."]
    D94["DOC-094<br/>Corporate Litigation and Dispute Res..."]
    D95["DOC-095<br/>Corporate Legal Entity Compliance ..."]
    REG["Registers & Evidence Vault<br/>(D-ADD.1..D-ADD.4 | PROPOSE/TBC)"]
    GATE["Human Approval Gate<br/>(GATE-01..10 | AUTH-01..21)"]
    UP --> D89
    D89 --> D90
    D90 --> D91
    D91 --> D92
    D92 --> D93
    D93 --> D94
    D94 --> D95
    D95 --> REG --> GATE
```

---

<!-- DOC-BLOCK-START: DOC_089 -->
## Document 089 — Board Charter, Board Committees & Governance Oversight (`GOVSHIELD-DOC-089`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-089` (`DOC-089`, Deliverables: `D089-A`–`D089-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `95,909`–`95,950` |
| **Upstream Cross-References** | Documents 51, 66 |
| **Subject Scope** | Board composition; Audit/Risk/Nomination/Remuneration committees; quorum; independence; minutes |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_LINK`):** Related corporate governance baseline in `DOC 51` (Corporate Charter) and `DOC 66` (Board & Governance). Retain distinct committee-charter & resolution controls; cross-reference rather than duplicate board mandate.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Board Charter, Board Committees & Governance Oversight** covering: *Board composition; Audit/Risk/Nomination/Remuneration committees; quorum; independence; minutes*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-089-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-089-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-089-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_089 -->
## Source Specification Reconciliation Addendum — Document 089 (`DOC-089`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `95,909`–`95,950`). Internal specification title: *DOCUMENT 089 — Board Charter, Board Committees & Governance Oversight*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D089-ADD.1 Complete Sub-Deliverable Register (10 Items: `D089-A`–`D089-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D089-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Board Charter, Board Committees & Governance Oversight** (Board composition; Audit/Risk/Nomination/Remuneration committees; quorum; independence; minutes); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 51, 66) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-C`** | Master Register | Authoritative inventory schema for Board Member Register, Board Committee Register, Board Meeting and Resolution Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `089.1`–`089.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-F`** | Controls & Evidence | Preventive/detective/corrective controls for Board composition; Audit/Risk/Nomination/Remuneration committees; quorum; independence; minutes; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |
| **`D089-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-089` baseline |

### D089-ADD.2 Mandatory Governance Registers, Inventories & Matrices (6 Captured)

- `REG-089-01` — **Board Member Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-089-02` — **Board Committee Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-089-03` — **Board Meeting and Resolution Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-089-04` — **Reserved Matters Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-089-05` — **Conflict-of-Interest and Recusal Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-089-06` — **Board Action Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D089-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Board Charter, Board Committees & Governance Oversight** (Board composition; Audit/Risk/Nomination/Remuneration committees; quorum; independence; minutes).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `089.1` operating procedure: Legal entity and ownership facts; Board composition and appointment basis; reserved matters; Board mandate and fiduciary duties subject to local legal review.
- [ ] Chapter `089.2` operating procedure: Committee design: Audit; Risk & Compliance; Technology & Cybersecurity; Remuneration & Nomination; Ethics & Governance, with proportional consolidation where lawful.
- [ ] Chapter `089.3` operating procedure: Committee terms of reference: membership, chair, independence, competence, quorum, voting, cadence, reporting, escalation and authority limits.
- [ ] Chapter `089.4` operating procedure: Board calendar, agenda planning, papers, minutes, resolutions, conflicts, recusals and action tracking.
- [ ] Chapter `089.5` operating procedure: Executive oversight, assurance lines, cybersecurity/AI oversight, risk appetite and government-contract oversight.
- [ ] Chapter `089.6` operating procedure: Board effectiveness, evaluation, succession, induction, confidentiality and records retention.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D089-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-089-01` — Subject Charter & Policy Approval Template (`D089-A`).
- `TPL-089-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-089-03` — Control Testing & Audit Evidence Sampling Checklist (`D089-F`).
- `TPL-089-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D089-J`).
- `TPL-089-05` — Data Entry & Review Record Form for *Board Member Register*.
- `TPL-089-06` — Data Entry & Review Record Form for *Board Committee Register*.
- `TPL-089-07` — Data Entry & Review Record Form for *Board Meeting and Resolution Register*.
- `TPL-089-08` — Data Entry & Review Record Form for *Reserved Matters Register*.
- `TPL-089-09` — Data Entry & Review Record Form for *Conflict-of-Interest and Recusal Register*.
- `TPL-089-10` — Data Entry & Review Record Form for *Board Action Register*.

### D089-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 51, 66) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D089-C`) and maker-checker dry-run test verified (`D089-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D089-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-089`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_089 -->
<!-- DOC-BLOCK-END: DOC_089 -->

---

<!-- DOC-BLOCK-START: DOC_090 -->
## Document 090 — CEO, CTO, CISO & Executive Decision Rights (`GOVSHIELD-DOC-090`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-090` (`DOC-090`, Deliverables: `D090-A`–`D090-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `95,951`–`95,991` |
| **Upstream Cross-References** | Documents 1, 51 |
| **Subject Scope** | Executive authority matrix; decision limits; escalation; incompatible dual-hatting |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_LINK`):** Reconcile executive authority matrix with `DOC 1` (National Mandate) and `DOC 51` (Corporate Governance). Government authority (`G-01`–`G-10`) remains non-delegable to vendor executives.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **CEO, CTO, CISO & Executive Decision Rights** covering: *Executive authority matrix; decision limits; escalation; incompatible dual-hatting*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-090-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-090-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-090-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_090 -->
## Source Specification Reconciliation Addendum — Document 090 (`DOC-090`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `95,951`–`95,991`). Internal specification title: *DOCUMENT 090 — CEO, CTO, CISO & Executive Decision Rights*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D090-ADD.1 Complete Sub-Deliverable Register (10 Items: `D090-A`–`D090-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D090-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **CEO, CTO, CISO & Executive Decision Rights** (Executive authority matrix; decision limits; escalation; incompatible dual-hatting); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 1, 51) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-C`** | Master Register | Authoritative inventory schema for Executive Role and Appointment Register, Executive Decision Register, Reserved/Delegated Decision Matrix with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `090.1`–`090.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-F`** | Controls & Evidence | Preventive/detective/corrective controls for Executive authority matrix; decision limits; escalation; incompatible dual-hatting; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |
| **`D090-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-090` baseline |

### D090-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-090-01` — **Executive Role and Appointment Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-090-02` — **Executive Decision Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-090-03` — **Reserved/Delegated Decision Matrix** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-090-04` — **Dual-Hatting and Segregation-of-Duties Exception Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-090-05` — **Escalation and Emergency Authority Log** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D090-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **CEO, CTO, CISO & Executive Decision Rights** (Executive authority matrix; decision limits; escalation; incompatible dual-hatting).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `090.1` operating procedure: Role mandates and appointment evidence; distinguish proposed roles from appointed officeholders.
- [ ] Chapter `090.2` operating procedure: Executive authority domains, reserved Board matters and escalation triggers.
- [ ] Chapter `090.3` operating procedure: Decision thresholds for strategy, finance, procurement, product, security, data, AI, incidents and Government commitments.
- [ ] Chapter `090.4` operating procedure: Segregation of duties and incompatible dual-hatting; compensating controls only with documented approval.
- [ ] Chapter `090.5` operating procedure: CTO/CISO independence for security-risk escalation; CISO access to Board or designated committee.
- [ ] Chapter `090.6` operating procedure: Emergency decisions, acting appointments, deadlock resolution and post-event ratification.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D090-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-090-01` — Subject Charter & Policy Approval Template (`D090-A`).
- `TPL-090-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-090-03` — Control Testing & Audit Evidence Sampling Checklist (`D090-F`).
- `TPL-090-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D090-J`).
- `TPL-090-05` — Data Entry & Review Record Form for *Executive Role and Appointment Register*.
- `TPL-090-06` — Data Entry & Review Record Form for *Executive Decision Register*.
- `TPL-090-07` — Data Entry & Review Record Form for *Reserved/Delegated Decision Matrix*.
- `TPL-090-08` — Data Entry & Review Record Form for *Dual-Hatting and Segregation-of-Duties Exception Register*.
- `TPL-090-09` — Data Entry & Review Record Form for *Escalation and Emergency Authority Log*.

### D090-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 1, 51) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D090-C`) and maker-checker dry-run test verified (`D090-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D090-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-090`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_090 -->
<!-- DOC-BLOCK-END: DOC_090 -->

---

<!-- DOC-BLOCK-START: DOC_091 -->
## Document 091 — Delegation of Authority & Approval Limits (`GOVSHIELD-DOC-091`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-091` (`DOC-091`, Deliverables: `D091-A`–`D091-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `95,992`–`96,032` |
| **Upstream Cross-References** | Documents 64, 72 |
| **Subject Scope** | Financial, technology and procurement thresholds; sub-delegation; DoA register |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_LINK`):** Cross-reconcile DoA financial/procurement thresholds with `DOC 64` (Financial Control) and `DOC 72` (Delegation & Authority). Single authoritative threshold table must be ratified before implementation (`TBC`).

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Delegation of Authority & Approval Limits** covering: *Financial, technology and procurement thresholds; sub-delegation; DoA register*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-091-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-091-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-091-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_091 -->
## Source Specification Reconciliation Addendum — Document 091 (`DOC-091`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `95,992`–`96,032`). Internal specification title: *DOCUMENT 091 — Delegation of Authority & Approval Limits*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D091-ADD.1 Complete Sub-Deliverable Register (10 Items: `D091-A`–`D091-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D091-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Delegation of Authority & Approval Limits** (Financial, technology and procurement thresholds; sub-delegation; DoA register); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 64, 72) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-C`** | Master Register | Authoritative inventory schema for Delegation of Authority Register, Approval Threshold Register, Sub-delegation Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `091.1`–`091.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-F`** | Controls & Evidence | Preventive/detective/corrective controls for Financial, technology and procurement thresholds; sub-delegation; DoA register; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |
| **`D091-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-091` baseline |

### D091-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-091-01` — **Delegation of Authority Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-091-02` — **Approval Threshold Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-091-03` — **Sub-delegation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-091-04` — **Exception and Emergency Approval Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-091-05` — **Authority Breach Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D091-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Delegation of Authority & Approval Limits** (Financial, technology and procurement thresholds; sub-delegation; DoA register).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `091.1` operating procedure: Authority hierarchy: law/articles, shareholder/Board reserved matters, committee powers, executive delegations and operational approvals.
- [ ] Chapter `091.2` operating procedure: Financial thresholds and cumulative/related-transaction aggregation; currency and tax treatment TBC where not approved.
- [ ] Chapter `091.3` operating procedure: Technology, security, data access, procurement, contract, hiring and incident approval limits.
- [ ] Chapter `091.4` operating procedure: Sub-delegation conditions, expiry, revocation, acting authority and prohibited onward delegation.
- [ ] Chapter `091.5` operating procedure: Dual approval, maker-checker, segregation of duties and emergency exceptions.
- [ ] Chapter `091.6` operating procedure: Periodic recertification, transaction sampling, breach handling and audit trail.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D091-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-091-01` — Subject Charter & Policy Approval Template (`D091-A`).
- `TPL-091-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-091-03` — Control Testing & Audit Evidence Sampling Checklist (`D091-F`).
- `TPL-091-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D091-J`).
- `TPL-091-05` — Data Entry & Review Record Form for *Delegation of Authority Register*.
- `TPL-091-06` — Data Entry & Review Record Form for *Approval Threshold Register*.
- `TPL-091-07` — Data Entry & Review Record Form for *Sub-delegation Register*.
- `TPL-091-08` — Data Entry & Review Record Form for *Exception and Emergency Approval Register*.
- `TPL-091-09` — Data Entry & Review Record Form for *Authority Breach Register*.

### D091-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 64, 72) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D091-C`) and maker-checker dry-run test verified (`D091-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D091-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-091`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_091 -->
<!-- DOC-BLOCK-END: DOC_091 -->

---

<!-- DOC-BLOCK-START: DOC_092 -->
## Document 092 — Executive Compensation, Incentive & Remuneration Governance (`GOVSHIELD-DOC-092`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-092` (`DOC-092`, Deliverables: `D092-A`–`D092-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,033`–`96,073` |
| **Upstream Cross-References** | Documents 51, 44 |
| **Subject Scope** | CTC; bonus; clawback; shareholder approval; remuneration controls |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Executive Compensation, Incentive & Remuneration Governance** covering: *CTC; bonus; clawback; shareholder approval; remuneration controls*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-092-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-092-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-092-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_092 -->
## Source Specification Reconciliation Addendum — Document 092 (`DOC-092`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,033`–`96,073`). Internal specification title: *DOCUMENT 092 — Executive Compensation, Incentive & Remuneration Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D092-ADD.1 Complete Sub-Deliverable Register (10 Items: `D092-A`–`D092-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D092-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Executive Compensation, Incentive & Remuneration Governance** (CTC; bonus; clawback; shareholder approval; remuneration controls); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 51, 44) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-C`** | Master Register | Authoritative inventory schema for Executive Compensation Register, Incentive Plan Register, Performance Scorecard Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `092.1`–`092.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-F`** | Controls & Evidence | Preventive/detective/corrective controls for CTC; bonus; clawback; shareholder approval; remuneration controls; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |
| **`D092-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-092` baseline |

### D092-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-092-01` — **Executive Compensation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-092-02` — **Incentive Plan Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-092-03` — **Performance Scorecard Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-092-04` — **Clawback/Malus Case Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-092-05` — **Remuneration Approval Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D092-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Executive Compensation, Incentive & Remuneration Governance** (CTC; bonus; clawback; shareholder approval; remuneration controls).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `092.1` operating procedure: Remuneration philosophy and peer/market evidence; avoid unsupported market claims.
- [ ] Chapter `092.2` operating procedure: Fixed pay, variable pay, benefits, equity/incentive instruments and total compensation cost.
- [ ] Chapter `092.3` operating procedure: Performance scorecards balancing financial, security, service quality, compliance and public-interest commitments.
- [ ] Chapter `092.4` operating procedure: Malus, clawback, deferral, risk adjustment and treatment of misconduct or control failure.
- [ ] Chapter `092.5` operating procedure: Conflict management, independent review, approval and shareholder consent where required.
- [ ] Chapter `092.6` operating procedure: Pay equity, tax/payroll treatment, disclosure and record retention subject to legal review.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D092-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-092-01` — Subject Charter & Policy Approval Template (`D092-A`).
- `TPL-092-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-092-03` — Control Testing & Audit Evidence Sampling Checklist (`D092-F`).
- `TPL-092-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D092-J`).
- `TPL-092-05` — Data Entry & Review Record Form for *Executive Compensation Register*.
- `TPL-092-06` — Data Entry & Review Record Form for *Incentive Plan Register*.
- `TPL-092-07` — Data Entry & Review Record Form for *Performance Scorecard Register*.
- `TPL-092-08` — Data Entry & Review Record Form for *Clawback/Malus Case Register*.
- `TPL-092-09` — Data Entry & Review Record Form for *Remuneration Approval Register*.

### D092-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 51, 44) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D092-C`) and maker-checker dry-run test verified (`D092-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D092-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-092`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_092 -->
<!-- DOC-BLOCK-END: DOC_092 -->

---

<!-- DOC-BLOCK-START: DOC_093 -->
## Document 093 — Corporate Fraud Prevention & Investigation Governance (`GOVSHIELD-DOC-093`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-093` (`DOC-093`, Deliverables: `D093-A`–`D093-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,074`–`96,114` |
| **Upstream Cross-References** | Documents 62, 64 |
| **Subject Scope** | Fraud risk assessment; whistleblowing; investigation protocol; disciplinary process |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Corporate Fraud Prevention & Investigation Governance** covering: *Fraud risk assessment; whistleblowing; investigation protocol; disciplinary process*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-093-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-093-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-093-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_093 -->
## Source Specification Reconciliation Addendum — Document 093 (`DOC-093`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,074`–`96,114`). Internal specification title: *DOCUMENT 093 — Corporate Fraud Prevention & Investigation Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D093-ADD.1 Complete Sub-Deliverable Register (10 Items: `D093-A`–`D093-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D093-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Corporate Fraud Prevention & Investigation Governance** (Fraud risk assessment; whistleblowing; investigation protocol; disciplinary process); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 62, 64) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-C`** | Master Register | Authoritative inventory schema for Fraud Risk Register, Whistleblower Case Register, Investigation Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `093.1`–`093.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-F`** | Controls & Evidence | Preventive/detective/corrective controls for Fraud risk assessment; whistleblowing; investigation protocol; disciplinary process; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |
| **`D093-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-093` baseline |

### D093-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-093-01` — **Fraud Risk Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-093-02` — **Whistleblower Case Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-093-03` — **Investigation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-093-04` — **Evidence Chain-of-Custody Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-093-05` — **Remediation and Recovery Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D093-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Corporate Fraud Prevention & Investigation Governance** (Fraud risk assessment; whistleblowing; investigation protocol; disciplinary process).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `093.1` operating procedure: Fraud taxonomy and enterprise fraud risk assessment across finance, procurement, payroll, contracts, cyber operations and third parties.
- [ ] Chapter `093.2` operating procedure: Preventive/detective controls, red flags, analytics and escalation thresholds.
- [ ] Chapter `093.3` operating procedure: Confidential whistleblowing intake, anonymity options, anti-retaliation and restricted access.
- [ ] Chapter `093.4` operating procedure: Triage, conflicts screening, investigator independence, scope approval and investigation plans.
- [ ] Chapter `093.5` operating procedure: Evidence preservation, chain of custody, interviews, findings and legal privilege review.
- [ ] Chapter `093.6` operating procedure: Disciplinary/referral decisions, remediation, recovery and lessons learned.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D093-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-093-01` — Subject Charter & Policy Approval Template (`D093-A`).
- `TPL-093-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-093-03` — Control Testing & Audit Evidence Sampling Checklist (`D093-F`).
- `TPL-093-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D093-J`).
- `TPL-093-05` — Data Entry & Review Record Form for *Fraud Risk Register*.
- `TPL-093-06` — Data Entry & Review Record Form for *Whistleblower Case Register*.
- `TPL-093-07` — Data Entry & Review Record Form for *Investigation Register*.
- `TPL-093-08` — Data Entry & Review Record Form for *Evidence Chain-of-Custody Register*.
- `TPL-093-09` — Data Entry & Review Record Form for *Remediation and Recovery Register*.

### D093-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 62, 64) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D093-C`) and maker-checker dry-run test verified (`D093-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D093-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-093`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_093 -->
<!-- DOC-BLOCK-END: DOC_093 -->

---

<!-- DOC-BLOCK-START: DOC_094 -->
## Document 094 — Corporate Litigation & Dispute Resolution Governance (`GOVSHIELD-DOC-094`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-094` (`DOC-094`, Deliverables: `D094-A`–`D094-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,115`–`96,155` |
| **Upstream Cross-References** | Documents 73, 46 |
| **Subject Scope** | Case register; counsel engagement; settlement authority; provisions |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Corporate Litigation & Dispute Resolution Governance** covering: *Case register; counsel engagement; settlement authority; provisions*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-094-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-094-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-094-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_094 -->
## Source Specification Reconciliation Addendum — Document 094 (`DOC-094`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,115`–`96,155`). Internal specification title: *DOCUMENT 094 — Corporate Litigation & Dispute Resolution Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D094-ADD.1 Complete Sub-Deliverable Register (10 Items: `D094-A`–`D094-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D094-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Corporate Litigation & Dispute Resolution Governance** (Case register; counsel engagement; settlement authority; provisions); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 73, 46) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-C`** | Master Register | Authoritative inventory schema for Litigation Matter Register, External Counsel Register, Legal Spend and Budget Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `094.1`–`094.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-F`** | Controls & Evidence | Preventive/detective/corrective controls for Case register; counsel engagement; settlement authority; provisions; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |
| **`D094-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-094` baseline |

### D094-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-094-01` — **Litigation Matter Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-094-02` — **External Counsel Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-094-03` — **Legal Spend and Budget Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-094-04` — **Settlement Approval Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-094-05` — **Dispute Deadline and Provision Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D094-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Corporate Litigation & Dispute Resolution Governance** (Case register; counsel engagement; settlement authority; provisions).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `094.1` operating procedure: Matter intake, classification, materiality and escalation.
- [ ] Chapter `094.2` operating procedure: Legal counsel selection, engagement letters, conflicts and privilege boundaries.
- [ ] Chapter `094.3` operating procedure: Litigation strategy, budgets, milestones, court/tribunal deadlines and status reporting.
- [ ] Chapter `094.4` operating procedure: Settlement authority, negotiation limits, approvals and no-admission safeguards.
- [ ] Chapter `094.5` operating procedure: Financial exposure, provisions/contingencies with finance and auditor coordination.
- [ ] Chapter `094.6` operating procedure: Matter closure, lessons learned, record retention and legal-hold linkage.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D094-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-094-01` — Subject Charter & Policy Approval Template (`D094-A`).
- `TPL-094-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-094-03` — Control Testing & Audit Evidence Sampling Checklist (`D094-F`).
- `TPL-094-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D094-J`).
- `TPL-094-05` — Data Entry & Review Record Form for *Litigation Matter Register*.
- `TPL-094-06` — Data Entry & Review Record Form for *External Counsel Register*.
- `TPL-094-07` — Data Entry & Review Record Form for *Legal Spend and Budget Register*.
- `TPL-094-08` — Data Entry & Review Record Form for *Settlement Approval Register*.
- `TPL-094-09` — Data Entry & Review Record Form for *Dispute Deadline and Provision Register*.

### D094-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 73, 46) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D094-C`) and maker-checker dry-run test verified (`D094-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D094-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-094`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_094 -->
<!-- DOC-BLOCK-END: DOC_094 -->

---

<!-- DOC-BLOCK-START: DOC_095 -->
## Document 095 — Corporate Legal Entity Compliance & Annual Statutory Obligations (`GOVSHIELD-DOC-095`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-095` (`DOC-095`, Deliverables: `D095-A`–`D095-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`), lines `96,156`–`96,196` |
| **Upstream Cross-References** | Documents 52 |
| **Subject Scope** | Annual filings; statutory registers; licence renewals; Board resolutions |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — GOVERNANCE / LEGAL` |
| **Accountable Owner / Approver** | Board / Corporate Secretary (`TBC`) / Board of Directors / Authorised Officer (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Corporate Legal Entity Compliance & Annual Statutory Obligations** covering: *Annual filings; statutory registers; licence renewals; Board resolutions*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-095-01` | Policy/Resolution Review Currency | `(Active charters/resolutions reviewed within cadence / Total active) × 100` | Governance Register | Annual / Quarterly | `TBC` | Escalate overdue items to Chair / `G-01` |
| `KPI-095-02` | Overdue Action / Compliance Closure Rate | `(Closed on-time actions / Total due actions) × 100` | Action & Obligation Register | Monthly | `TBC` | CAPA escalation if below approved threshold |
| `KPI-095-03` | Exception / Deviation Expiry Adherence | `(Exceptions closed or re-approved before expiry / Active exceptions) × 100` | Exception Register | Monthly | `TBC` | Auto-freeze expired waivers pending review |

<!-- SOURCE-ADDENDUM-START: DOC_095 -->
## Source Specification Reconciliation Addendum — Document 095 (`DOC-095`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part II (`089–110`) (lines `96,156`–`96,196`). Internal specification title: *DOCUMENT 095 — Corporate Legal Entity Compliance & Annual Statutory Obligations*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D095-ADD.1 Complete Sub-Deliverable Register (10 Items: `D095-A`–`D095-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D095-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Corporate Legal Entity Compliance & Annual Statutory Obligations** (Annual filings; statutory registers; licence renewals; Board resolutions); separates law, contract, voluntary standard & policy. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 52) & downstream interfaces, service boundaries & authority limits. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-C`** | Master Register | Authoritative inventory schema for Entity Compliance Obligation Register, Statutory Filing Calendar, Licence and Renewal Register with stable IDs, owner, dates & legal-hold flags. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `095.1`–`095.6`. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-F`** | Controls & Evidence | Preventive/detective/corrective controls for Annual filings; statutory registers; licence renewals; Board resolutions; test method, frequency, evidence location, custodian & remediation route. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |
| **`D095-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board of Directors / Authorised Officer (`TBC`)) & review record. | Board / Corporate Secretary (`TBC`) / Internal Audit / `I-01` (Independent) | `PROPOSED` | Mapped to `DOC-095` baseline |

### D095-ADD.2 Mandatory Governance Registers, Inventories & Matrices (5 Captured)

- `REG-095-01` — **Entity Compliance Obligation Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-095-02` — **Statutory Filing Calendar** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-095-03` — **Licence and Renewal Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-095-04` — **Corporate Books Index** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-095-05` — **Filing Evidence Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D095-ADD.3 SOP, Playbook & Procedure Coverage Checklist (11 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Corporate Legal Entity Compliance & Annual Statutory Obligations** (Annual filings; statutory registers; licence renewals; Board resolutions).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `095.1` operating procedure: Confirm entity form, incorporation status, jurisdiction, tax registrations and actual licences; mark unknowns TBC.
- [ ] Chapter `095.2` operating procedure: Map annual, periodic, event-driven and renewal obligations to authoritative sources and qualified legal review.
- [ ] Chapter `095.3` operating procedure: Statutory books/registers, filings, returns, beneficial ownership and corporate record requirements.
- [ ] Chapter `095.4` operating procedure: Board/shareholder resolutions and supporting records.
- [ ] Chapter `095.5` operating procedure: Responsible officer, preparer, reviewer, approver and submission evidence.
- [ ] Chapter `095.6` operating procedure: Late filing, missed renewal, remediation and regulator correspondence escalation.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D095-ADD.4 Operational Templates, Forms & Checklists (9 Captured)

- `TPL-095-01` — Subject Charter & Policy Approval Template (`D095-A`).
- `TPL-095-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-095-03` — Control Testing & Audit Evidence Sampling Checklist (`D095-F`).
- `TPL-095-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D095-J`).
- `TPL-095-05` — Data Entry & Review Record Form for *Entity Compliance Obligation Register*.
- `TPL-095-06` — Data Entry & Review Record Form for *Statutory Filing Calendar*.
- `TPL-095-07` — Data Entry & Review Record Form for *Licence and Renewal Register*.
- `TPL-095-08` — Data Entry & Review Record Form for *Corporate Books Index*.
- `TPL-095-09` — Data Entry & Review Record Form for *Filing Evidence Register*.

### D095-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 52) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D095-C`) and maker-checker dry-run test verified (`D095-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (Independent)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board of Directors / Authorised Officer (`TBC`)** (`D095-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-095`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_095 -->
<!-- DOC-BLOCK-END: DOC_095 -->

---
