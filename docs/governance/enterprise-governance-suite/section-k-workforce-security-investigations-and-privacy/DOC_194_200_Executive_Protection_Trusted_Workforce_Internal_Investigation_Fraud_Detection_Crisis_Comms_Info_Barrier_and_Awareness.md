# GovShield AI Enterprise Governance Suite — Section K — Workforce, Security, Investigations & Privacy
## Documents 194–200 (`GOVSHIELD-DOC-194` through `GOVSHIELD-DOC-200`)

| Document Control | Value |
| :--- | :--- |
| **Suite Section** | Section K — Workforce, Security, Investigations & Privacy (`DOC-194`–`DOC-200`) |
| **Format Alignment** | Aligned verbatim to `GOVSHIELD-DOC-01`–`DOC-88` (Executive Summary, Capability Matrix, Mermaid Diagram, `SOURCE-ADDENDUM` `D-ADD.1`–`D-ADD.5`) |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; zero code edits) |
| **Evidence Baseline** | `UNVERIFIED — non-git workspace snapshot (inspection date 2027-01-01)` |
| **Cross-References** | `GOVSHIELD-GOV-00..01C`, `00_MASTER_88_DOCUMENT_INDEX`, `02_MASTER_D001_D275_INDEX`, `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER` |

> **Deduplication Notice (`DOC-193`):** *Document 193 — Corporate Physical Security & Facility Protection* overlaps `DOC-077` and is merged directly into [`../section-e-corporate-administration-and-protection/DOC_76_80_Corporate_Crisis_Physical_Security_EHS_Conduct_and_Records.md`](../section-e-corporate-administration-and-protection/DOC_76_80_Corporate_Crisis_Physical_Security_EHS_Conduct_and_Records.md) under Document 77 (`<!-- SOURCE-ADDENDUM-START: DOC_193 -->`).

### Section Governance & Traceability Architecture

```mermaid
flowchart LR
    %% Section K (194-200)
    UP["Upstream Baseline<br/>DOC-001 / 051 / 066 + Section Refs"]
    D194["DOC-194<br/>Executive Protection and High-Risk P..."]
    D195["DOC-195<br/>Corporate Insider Risk and Trusted W..."]
    D196["DOC-196<br/>Corporate Security Incident and Inte..."]
    D197["DOC-197<br/>Enterprise Fraud Detection and Finan..."]
    D198["DOC-198<br/>Corporate Crisis Communication and R..."]
    D199["DOC-199<br/>Corporate Confidentiality, Classif..."]
    D200["DOC-200<br/>Enterprise Security Awareness and Be..."]
    REG["Registers & Evidence Vault<br/>(D-ADD.1..D-ADD.4 | PROPOSE/TBC)"]
    GATE["Human Approval Gate<br/>(GATE-01..10 | AUTH-01..21)"]
    UP --> D194
    D194 --> D195
    D195 --> D196
    D196 --> D197
    D197 --> D198
    D198 --> D199
    D199 --> D200
    D200 --> REG --> GATE
```

---

<!-- DOC-BLOCK-START: DOC_194 -->
## Document 194 — Executive Protection & High-Risk Personnel Security (`GOVSHIELD-DOC-194`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-194` (`DOC-194`, Deliverables: `D194-A`–`D194-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `103,731`–`103,809` |
| **Upstream Cross-References** | Documents 77 |
| **Subject Scope** | Threat Assessment, Travel Security, Residence Security |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `HIGHLY CONFIDENTIAL — PERSONNEL / PRIVACY / SECURITY` |
| **Accountable Owner / Approver** | HR / CISO / DPO (`TBC` — role separation mandatory) / Board / `G-02` / Data Protection Authority (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Executive Protection & High-Risk Personnel Security** covering: *Threat Assessment, Travel Security, Residence Security*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Authentication/RBAC (`services/api/app/` & `src/server/routers/`, 21 Express routers), forensic legal-hold table migration (`database/migrations/024_forensic_legal_holds.sql`), security static lint (`npm run lint:security`) (**VERIFIED** code baseline). HRIS, compensation, insider-threat behavioral analytics, DSAR portal, KMS/HSM ceremony logs, and formal DPO registry are **NOT IMPLEMENTED** / **PROPOSED**.
- **Government–Vendor Boundary:** HR/workforce, executive succession, internal fraud probes, and DPO governance run inside defined confidentiality barriers (`DOC 199`). Statutory breach notice, legal holds (`024_forensic_legal_holds.sql`), and cross-border sovereign data transfers require qualified counsel / Government approval.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **RBAC / Role Separation (`41` + `6` + `agent_ingestor`)** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `govshield-realm.json` | Hardware MFA & personnel vetting integration (`TBC-GOV-22`) |
| **Forensic Legal Holds Enforcement** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Link retention purge gate to DPO/DSAR (`027_*.sql`) |
| **HRIS, Insider Analytics & DPO/DSAR Portal** | `NOT IMPLEMENTED` | No HR/privacy portal module in repo | Additive privacy migration `027_*.sql` + HR integration (`031_*.sql`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Security Operations Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (read-only) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-194-01` | Critical Role Backup / Clearance Coverage | `(Critical roles with verified backup & current vetting / Total critical roles) × 100` | Workforce & Clearance Register (`TBC`) | Quarterly | `TBC` | Escalate single-person gap to Executive/Board |
| `KPI-194-02` | Privacy / DSAR & Breach Workflow Timeliness | `(Requests/notices completed within approved statutory clock / Total received) × 100` | Privacy & Breach Register (`TBC`) | Monthly | `TBC` | Legal Counsel & DPO immediate escalation |
| `KPI-194-03` | Confidentiality / Legal-Hold Compliance Rate | `(Verified legal-hold preservation checks passed / Total checks) × 100` | Legal Hold & Disposal Log | Quarterly | `TBC` | Immediate freeze on destruction jobs |

<!-- SOURCE-ADDENDUM-START: DOC_194 -->
## Source Specification Reconciliation Addendum — Document 194 (`DOC-194`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `103,731`–`103,809`). Internal specification title: *DOCUMENT 194 — Executive Protection & High-Risk Personnel Security*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D194-ADD.1 Complete Sub-Deliverable Register (10 Items: `D194-A`–`D194-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D194-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Executive Protection & High-Risk Personnel Security** (Threat Assessment, Travel Security, Residence Security); separates law, contract, voluntary standard & policy. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 77) & downstream interfaces, service boundaries & authority limits. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-C`** | Master Register | Authoritative inventory schema for Executive Protection & High-Risk Personnel Security Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `194.1`–`194.4`. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-F`** | Controls & Evidence | Preventive/detective/corrective controls for Threat Assessment, Travel Security, Residence Security; test method, frequency, evidence location, custodian & remediation route. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |
| **`D194-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board / `G-02` / Data Protection Authority (`TBC`)) & review record. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-194` baseline |

### D194-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-194-01` — **Executive Protection & High-Risk Personnel Security Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-194-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D194-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Executive Protection & High-Risk Personnel Security** (Threat Assessment, Travel Security, Residence Security).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `194.1` operating procedure: Role design, competence, appointment, training and accountability.
- [ ] Chapter `194.2` operating procedure: Least privilege, screening, confidentiality and access lifecycle.
- [ ] Chapter `194.3` operating procedure: Fairness, privacy, due process, grievance and anti-retaliation safeguards.
- [ ] Chapter `194.4` operating procedure: Succession, continuity, key-person dependency and measurable effectiveness.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D194-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-194-01` — Subject Charter & Policy Approval Template (`D194-A`).
- `TPL-194-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-194-03` — Control Testing & Audit Evidence Sampling Checklist (`D194-F`).
- `TPL-194-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D194-J`).
- `TPL-194-05` — Data Entry & Review Record Form for *Executive Protection & High-Risk Personnel Security Master Register*.
- `TPL-194-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-194-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-194-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-194-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-194-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D194-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 77) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D194-C`) and maker-checker dry-run test verified (`D194-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (read-only)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board / `G-02` / Data Protection Authority (`TBC`)** (`D194-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-194`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_194 -->
<!-- DOC-BLOCK-END: DOC_194 -->

---

<!-- DOC-BLOCK-START: DOC_195 -->
## Document 195 — Corporate Insider Risk & Trusted Workforce Assurance (`GOVSHIELD-DOC-195`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-195` (`DOC-195`, Deliverables: `D195-A`–`D195-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `103,810`–`103,888` |
| **Upstream Cross-References** | Documents 192, 25 |
| **Subject Scope** | Continuous Vetting, Trust Score, Privilege Review |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `HIGHLY CONFIDENTIAL — PERSONNEL / PRIVACY / SECURITY` |
| **Accountable Owner / Approver** | HR / CISO / DPO (`TBC` — role separation mandatory) / Board / `G-02` / Data Protection Authority (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_CLUSTER`):** See `DOC 192` (Insider Threat & Personnel Security Governance).

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Corporate Insider Risk & Trusted Workforce Assurance** covering: *Continuous Vetting, Trust Score, Privilege Review*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Authentication/RBAC (`services/api/app/` & `src/server/routers/`, 21 Express routers), forensic legal-hold table migration (`database/migrations/024_forensic_legal_holds.sql`), security static lint (`npm run lint:security`) (**VERIFIED** code baseline). HRIS, compensation, insider-threat behavioral analytics, DSAR portal, KMS/HSM ceremony logs, and formal DPO registry are **NOT IMPLEMENTED** / **PROPOSED**.
- **Government–Vendor Boundary:** HR/workforce, executive succession, internal fraud probes, and DPO governance run inside defined confidentiality barriers (`DOC 199`). Statutory breach notice, legal holds (`024_forensic_legal_holds.sql`), and cross-border sovereign data transfers require qualified counsel / Government approval.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **RBAC / Role Separation (`41` + `6` + `agent_ingestor`)** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `govshield-realm.json` | Hardware MFA & personnel vetting integration (`TBC-GOV-22`) |
| **Forensic Legal Holds Enforcement** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Link retention purge gate to DPO/DSAR (`027_*.sql`) |
| **HRIS, Insider Analytics & DPO/DSAR Portal** | `NOT IMPLEMENTED` | No HR/privacy portal module in repo | Additive privacy migration `027_*.sql` + HR integration (`031_*.sql`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Security Operations Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (read-only) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-195-01` | Critical Role Backup / Clearance Coverage | `(Critical roles with verified backup & current vetting / Total critical roles) × 100` | Workforce & Clearance Register (`TBC`) | Quarterly | `TBC` | Escalate single-person gap to Executive/Board |
| `KPI-195-02` | Privacy / DSAR & Breach Workflow Timeliness | `(Requests/notices completed within approved statutory clock / Total received) × 100` | Privacy & Breach Register (`TBC`) | Monthly | `TBC` | Legal Counsel & DPO immediate escalation |
| `KPI-195-03` | Confidentiality / Legal-Hold Compliance Rate | `(Verified legal-hold preservation checks passed / Total checks) × 100` | Legal Hold & Disposal Log | Quarterly | `TBC` | Immediate freeze on destruction jobs |

<!-- SOURCE-ADDENDUM-START: DOC_195 -->
## Source Specification Reconciliation Addendum — Document 195 (`DOC-195`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `103,810`–`103,888`). Internal specification title: *DOCUMENT 195 — Corporate Insider Risk & Trusted Workforce Assurance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D195-ADD.1 Complete Sub-Deliverable Register (10 Items: `D195-A`–`D195-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D195-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Corporate Insider Risk & Trusted Workforce Assurance** (Continuous Vetting, Trust Score, Privilege Review); separates law, contract, voluntary standard & policy. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 192, 25) & downstream interfaces, service boundaries & authority limits. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-C`** | Master Register | Authoritative inventory schema for Corporate Insider Risk & Trusted Workforce Assurance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `195.1`–`195.4`. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-F`** | Controls & Evidence | Preventive/detective/corrective controls for Continuous Vetting, Trust Score, Privilege Review; test method, frequency, evidence location, custodian & remediation route. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |
| **`D195-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board / `G-02` / Data Protection Authority (`TBC`)) & review record. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-195` baseline |

### D195-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-195-01` — **Corporate Insider Risk & Trusted Workforce Assurance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-195-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D195-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Corporate Insider Risk & Trusted Workforce Assurance** (Continuous Vetting, Trust Score, Privilege Review).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `195.1` operating procedure: Role design, competence, appointment, training and accountability.
- [ ] Chapter `195.2` operating procedure: Least privilege, screening, confidentiality and access lifecycle.
- [ ] Chapter `195.3` operating procedure: Fairness, privacy, due process, grievance and anti-retaliation safeguards.
- [ ] Chapter `195.4` operating procedure: Succession, continuity, key-person dependency and measurable effectiveness.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D195-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-195-01` — Subject Charter & Policy Approval Template (`D195-A`).
- `TPL-195-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-195-03` — Control Testing & Audit Evidence Sampling Checklist (`D195-F`).
- `TPL-195-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D195-J`).
- `TPL-195-05` — Data Entry & Review Record Form for *Corporate Insider Risk & Trusted Workforce Assurance Master Register*.
- `TPL-195-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-195-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-195-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-195-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-195-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D195-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 192, 25) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D195-C`) and maker-checker dry-run test verified (`D195-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (read-only)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board / `G-02` / Data Protection Authority (`TBC`)** (`D195-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-195`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_195 -->
<!-- DOC-BLOCK-END: DOC_195 -->

---

<!-- DOC-BLOCK-START: DOC_196 -->
## Document 196 — Corporate Security Incident & Internal Investigation Governance (`GOVSHIELD-DOC-196`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-196` (`DOC-196`, Deliverables: `D196-A`–`D196-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `103,889`–`103,967` |
| **Upstream Cross-References** | Documents 14, 93 |
| **Subject Scope** | Investigation Protocol, Chain of Custody, Report |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `HIGHLY CONFIDENTIAL — PERSONNEL / PRIVACY / SECURITY` |
| **Accountable Owner / Approver** | HR / CISO / DPO (`TBC` — role separation mandatory) / Board / `G-02` / Data Protection Authority (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Corporate Security Incident & Internal Investigation Governance** covering: *Investigation Protocol, Chain of Custody, Report*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Authentication/RBAC (`services/api/app/` & `src/server/routers/`, 21 Express routers), forensic legal-hold table migration (`database/migrations/024_forensic_legal_holds.sql`), security static lint (`npm run lint:security`) (**VERIFIED** code baseline). HRIS, compensation, insider-threat behavioral analytics, DSAR portal, KMS/HSM ceremony logs, and formal DPO registry are **NOT IMPLEMENTED** / **PROPOSED**.
- **Government–Vendor Boundary:** HR/workforce, executive succession, internal fraud probes, and DPO governance run inside defined confidentiality barriers (`DOC 199`). Statutory breach notice, legal holds (`024_forensic_legal_holds.sql`), and cross-border sovereign data transfers require qualified counsel / Government approval.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **RBAC / Role Separation (`41` + `6` + `agent_ingestor`)** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `govshield-realm.json` | Hardware MFA & personnel vetting integration (`TBC-GOV-22`) |
| **Forensic Legal Holds Enforcement** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Link retention purge gate to DPO/DSAR (`027_*.sql`) |
| **HRIS, Insider Analytics & DPO/DSAR Portal** | `NOT IMPLEMENTED` | No HR/privacy portal module in repo | Additive privacy migration `027_*.sql` + HR integration (`031_*.sql`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Security Operations Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (read-only) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-196-01` | Critical Role Backup / Clearance Coverage | `(Critical roles with verified backup & current vetting / Total critical roles) × 100` | Workforce & Clearance Register (`TBC`) | Quarterly | `TBC` | Escalate single-person gap to Executive/Board |
| `KPI-196-02` | Privacy / DSAR & Breach Workflow Timeliness | `(Requests/notices completed within approved statutory clock / Total received) × 100` | Privacy & Breach Register (`TBC`) | Monthly | `TBC` | Legal Counsel & DPO immediate escalation |
| `KPI-196-03` | Confidentiality / Legal-Hold Compliance Rate | `(Verified legal-hold preservation checks passed / Total checks) × 100` | Legal Hold & Disposal Log | Quarterly | `TBC` | Immediate freeze on destruction jobs |

<!-- SOURCE-ADDENDUM-START: DOC_196 -->
## Source Specification Reconciliation Addendum — Document 196 (`DOC-196`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `103,889`–`103,967`). Internal specification title: *DOCUMENT 196 — Corporate Security Incident & Internal Investigation Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D196-ADD.1 Complete Sub-Deliverable Register (10 Items: `D196-A`–`D196-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D196-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Corporate Security Incident & Internal Investigation Governance** (Investigation Protocol, Chain of Custody, Report); separates law, contract, voluntary standard & policy. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 14, 93) & downstream interfaces, service boundaries & authority limits. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-C`** | Master Register | Authoritative inventory schema for Corporate Security Incident & Internal Investigation Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `196.1`–`196.4`. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-F`** | Controls & Evidence | Preventive/detective/corrective controls for Investigation Protocol, Chain of Custody, Report; test method, frequency, evidence location, custodian & remediation route. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |
| **`D196-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board / `G-02` / Data Protection Authority (`TBC`)) & review record. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-196` baseline |

### D196-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-196-01` — **Corporate Security Incident & Internal Investigation Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-196-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D196-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Corporate Security Incident & Internal Investigation Governance** (Investigation Protocol, Chain of Custody, Report).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `196.1` operating procedure: Lawful basis, data/model ownership, provenance, purpose limitation and minimization.
- [ ] Chapter `196.2` operating procedure: Security classification, access, retention, transfer, deletion and evidence integrity.
- [ ] Chapter `196.3` operating procedure: Human oversight, explainability, fairness, contestability and safety where ai is in scope.
- [ ] Chapter `196.4` operating procedure: Assurance mapping, independent assessment, exceptions and certification-scope discipline.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D196-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-196-01` — Subject Charter & Policy Approval Template (`D196-A`).
- `TPL-196-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-196-03` — Control Testing & Audit Evidence Sampling Checklist (`D196-F`).
- `TPL-196-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D196-J`).
- `TPL-196-05` — Data Entry & Review Record Form for *Corporate Security Incident & Internal Investigation Governance Master Register*.
- `TPL-196-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-196-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-196-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-196-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-196-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D196-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 14, 93) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D196-C`) and maker-checker dry-run test verified (`D196-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (read-only)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board / `G-02` / Data Protection Authority (`TBC`)** (`D196-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-196`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_196 -->
<!-- DOC-BLOCK-END: DOC_196 -->

---

<!-- DOC-BLOCK-START: DOC_197 -->
## Document 197 — Enterprise Fraud Detection & Financial Crime Investigation (`GOVSHIELD-DOC-197`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-197` (`DOC-197`, Deliverables: `D197-A`–`D197-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `103,968`–`104,046` |
| **Upstream Cross-References** | Documents 64, 116 |
| **Subject Scope** | Fraud Analytics, Red Flag, Referral ও Case Handling |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `HIGHLY CONFIDENTIAL — PERSONNEL / PRIVACY / SECURITY` |
| **Accountable Owner / Approver** | HR / CISO / DPO (`TBC` — role separation mandatory) / Board / `G-02` / Data Protection Authority (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Enterprise Fraud Detection & Financial Crime Investigation** covering: *Fraud Analytics, Red Flag, Referral ও Case Handling*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Authentication/RBAC (`services/api/app/` & `src/server/routers/`, 21 Express routers), forensic legal-hold table migration (`database/migrations/024_forensic_legal_holds.sql`), security static lint (`npm run lint:security`) (**VERIFIED** code baseline). HRIS, compensation, insider-threat behavioral analytics, DSAR portal, KMS/HSM ceremony logs, and formal DPO registry are **NOT IMPLEMENTED** / **PROPOSED**.
- **Government–Vendor Boundary:** HR/workforce, executive succession, internal fraud probes, and DPO governance run inside defined confidentiality barriers (`DOC 199`). Statutory breach notice, legal holds (`024_forensic_legal_holds.sql`), and cross-border sovereign data transfers require qualified counsel / Government approval.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **RBAC / Role Separation (`41` + `6` + `agent_ingestor`)** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `govshield-realm.json` | Hardware MFA & personnel vetting integration (`TBC-GOV-22`) |
| **Forensic Legal Holds Enforcement** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Link retention purge gate to DPO/DSAR (`027_*.sql`) |
| **HRIS, Insider Analytics & DPO/DSAR Portal** | `NOT IMPLEMENTED` | No HR/privacy portal module in repo | Additive privacy migration `027_*.sql` + HR integration (`031_*.sql`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Security Operations Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (read-only) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-197-01` | Critical Role Backup / Clearance Coverage | `(Critical roles with verified backup & current vetting / Total critical roles) × 100` | Workforce & Clearance Register (`TBC`) | Quarterly | `TBC` | Escalate single-person gap to Executive/Board |
| `KPI-197-02` | Privacy / DSAR & Breach Workflow Timeliness | `(Requests/notices completed within approved statutory clock / Total received) × 100` | Privacy & Breach Register (`TBC`) | Monthly | `TBC` | Legal Counsel & DPO immediate escalation |
| `KPI-197-03` | Confidentiality / Legal-Hold Compliance Rate | `(Verified legal-hold preservation checks passed / Total checks) × 100` | Legal Hold & Disposal Log | Quarterly | `TBC` | Immediate freeze on destruction jobs |

<!-- SOURCE-ADDENDUM-START: DOC_197 -->
## Source Specification Reconciliation Addendum — Document 197 (`DOC-197`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `103,968`–`104,046`). Internal specification title: *DOCUMENT 197 — Enterprise Fraud Detection & Financial Crime Investigation*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D197-ADD.1 Complete Sub-Deliverable Register (10 Items: `D197-A`–`D197-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D197-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Enterprise Fraud Detection & Financial Crime Investigation** (Fraud Analytics, Red Flag, Referral ও Case Handling); separates law, contract, voluntary standard & policy. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 64, 116) & downstream interfaces, service boundaries & authority limits. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-C`** | Master Register | Authoritative inventory schema for Enterprise Fraud Detection & Financial Crime Investigation Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `197.1`–`197.4`. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-F`** | Controls & Evidence | Preventive/detective/corrective controls for Fraud Analytics, Red Flag, Referral ও Case Handling; test method, frequency, evidence location, custodian & remediation route. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |
| **`D197-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board / `G-02` / Data Protection Authority (`TBC`)) & review record. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-197` baseline |

### D197-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-197-01` — **Enterprise Fraud Detection & Financial Crime Investigation Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-197-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D197-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Enterprise Fraud Detection & Financial Crime Investigation** (Fraud Analytics, Red Flag, Referral ও Case Handling).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `197.1` operating procedure: Financial authority, accounting treatment, budget ownership and reconciliation.
- [ ] Chapter `197.2` operating procedure: Segregation of duties, maker-checker, fraud prevention and auditability.
- [ ] Chapter `197.3` operating procedure: Forecast assumptions, sensitivity, liquidity/solvency exposure and financial reporting.
- [ ] Chapter `197.4` operating procedure: Tax, statutory, contractual and insurance dependencies requiring qualified review.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D197-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-197-01` — Subject Charter & Policy Approval Template (`D197-A`).
- `TPL-197-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-197-03` — Control Testing & Audit Evidence Sampling Checklist (`D197-F`).
- `TPL-197-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D197-J`).
- `TPL-197-05` — Data Entry & Review Record Form for *Enterprise Fraud Detection & Financial Crime Investigation Master Register*.
- `TPL-197-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-197-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-197-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-197-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-197-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D197-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 64, 116) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D197-C`) and maker-checker dry-run test verified (`D197-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (read-only)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board / `G-02` / Data Protection Authority (`TBC`)** (`D197-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-197`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_197 -->
<!-- DOC-BLOCK-END: DOC_197 -->

---

<!-- DOC-BLOCK-START: DOC_198 -->
## Document 198 — Corporate Crisis Communication & Reputation Recovery (`GOVSHIELD-DOC-198`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-198` (`DOC-198`, Deliverables: `D198-A`–`D198-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `104,047`–`104,125` |
| **Upstream Cross-References** | Documents 61, 76 |
| **Subject Scope** | Holding Statement, Spokesperson, Recovery Plan |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `HIGHLY CONFIDENTIAL — PERSONNEL / PRIVACY / SECURITY` |
| **Accountable Owner / Approver** | HR / CISO / DPO (`TBC` — role separation mandatory) / Board / `G-02` / Data Protection Authority (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_CLUSTER`):** Coordinates with `DOC 257` (Crisis Communication Approval & Information Accuracy) and `DOC 76` (Corporate Crisis). Must never speak on behalf of Government without NCA/Ministry clearance (`G-02`).

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Corporate Crisis Communication & Reputation Recovery** covering: *Holding Statement, Spokesperson, Recovery Plan*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Authentication/RBAC (`services/api/app/` & `src/server/routers/`, 21 Express routers), forensic legal-hold table migration (`database/migrations/024_forensic_legal_holds.sql`), security static lint (`npm run lint:security`) (**VERIFIED** code baseline). HRIS, compensation, insider-threat behavioral analytics, DSAR portal, KMS/HSM ceremony logs, and formal DPO registry are **NOT IMPLEMENTED** / **PROPOSED**.
- **Government–Vendor Boundary:** HR/workforce, executive succession, internal fraud probes, and DPO governance run inside defined confidentiality barriers (`DOC 199`). Statutory breach notice, legal holds (`024_forensic_legal_holds.sql`), and cross-border sovereign data transfers require qualified counsel / Government approval.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **RBAC / Role Separation (`41` + `6` + `agent_ingestor`)** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `govshield-realm.json` | Hardware MFA & personnel vetting integration (`TBC-GOV-22`) |
| **Forensic Legal Holds Enforcement** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Link retention purge gate to DPO/DSAR (`027_*.sql`) |
| **HRIS, Insider Analytics & DPO/DSAR Portal** | `NOT IMPLEMENTED` | No HR/privacy portal module in repo | Additive privacy migration `027_*.sql` + HR integration (`031_*.sql`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Security Operations Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (read-only) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-198-01` | Critical Role Backup / Clearance Coverage | `(Critical roles with verified backup & current vetting / Total critical roles) × 100` | Workforce & Clearance Register (`TBC`) | Quarterly | `TBC` | Escalate single-person gap to Executive/Board |
| `KPI-198-02` | Privacy / DSAR & Breach Workflow Timeliness | `(Requests/notices completed within approved statutory clock / Total received) × 100` | Privacy & Breach Register (`TBC`) | Monthly | `TBC` | Legal Counsel & DPO immediate escalation |
| `KPI-198-03` | Confidentiality / Legal-Hold Compliance Rate | `(Verified legal-hold preservation checks passed / Total checks) × 100` | Legal Hold & Disposal Log | Quarterly | `TBC` | Immediate freeze on destruction jobs |

<!-- SOURCE-ADDENDUM-START: DOC_198 -->
## Source Specification Reconciliation Addendum — Document 198 (`DOC-198`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `104,047`–`104,125`). Internal specification title: *DOCUMENT 198 — Corporate Crisis Communication & Reputation Recovery*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D198-ADD.1 Complete Sub-Deliverable Register (10 Items: `D198-A`–`D198-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D198-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Corporate Crisis Communication & Reputation Recovery** (Holding Statement, Spokesperson, Recovery Plan); separates law, contract, voluntary standard & policy. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 61, 76) & downstream interfaces, service boundaries & authority limits. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-C`** | Master Register | Authoritative inventory schema for Corporate Crisis Communication & Reputation Recovery Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `198.1`–`198.4`. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-F`** | Controls & Evidence | Preventive/detective/corrective controls for Holding Statement, Spokesperson, Recovery Plan; test method, frequency, evidence location, custodian & remediation route. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |
| **`D198-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board / `G-02` / Data Protection Authority (`TBC`)) & review record. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-198` baseline |

### D198-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-198-01` — **Corporate Crisis Communication & Reputation Recovery Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-198-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D198-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Corporate Crisis Communication & Reputation Recovery** (Holding Statement, Spokesperson, Recovery Plan).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `198.1` operating procedure: Trigger conditions, decision rights, scenario assumptions and escalation thresholds.
- [ ] Chapter `198.2` operating procedure: Continuity, asset/data/ip custody, obligations and stakeholder protection.
- [ ] Chapter `198.3` operating procedure: Dependency concentration, alternatives, recovery options and transition/exit controls.
- [ ] Chapter `198.4` operating procedure: Financial/legal consequences, evidence preservation and post-event assurance.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D198-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-198-01` — Subject Charter & Policy Approval Template (`D198-A`).
- `TPL-198-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-198-03` — Control Testing & Audit Evidence Sampling Checklist (`D198-F`).
- `TPL-198-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D198-J`).
- `TPL-198-05` — Data Entry & Review Record Form for *Corporate Crisis Communication & Reputation Recovery Master Register*.
- `TPL-198-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-198-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-198-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-198-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-198-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D198-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 61, 76) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D198-C`) and maker-checker dry-run test verified (`D198-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (read-only)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board / `G-02` / Data Protection Authority (`TBC`)** (`D198-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-198`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_198 -->
<!-- DOC-BLOCK-END: DOC_198 -->

---

<!-- DOC-BLOCK-START: DOC_199 -->
## Document 199 — Corporate Confidentiality, Classified Information & Information Barrier (`GOVSHIELD-DOC-199`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-199` (`DOC-199`, Deliverables: `D199-A`–`D199-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `104,126`–`104,202` |
| **Upstream Cross-References** | Documents 80, 6 |
| **Subject Scope** | Need-to-Know, Clean Team, Information Barrier |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `HIGHLY CONFIDENTIAL — PERSONNEL / PRIVACY / SECURITY` |
| **Accountable Owner / Approver** | HR / CISO / DPO (`TBC` — role separation mandatory) / Board / `G-02` / Data Protection Authority (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Corporate Confidentiality, Classified Information & Information Barrier** covering: *Need-to-Know, Clean Team, Information Barrier*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Authentication/RBAC (`services/api/app/` & `src/server/routers/`, 21 Express routers), forensic legal-hold table migration (`database/migrations/024_forensic_legal_holds.sql`), security static lint (`npm run lint:security`) (**VERIFIED** code baseline). HRIS, compensation, insider-threat behavioral analytics, DSAR portal, KMS/HSM ceremony logs, and formal DPO registry are **NOT IMPLEMENTED** / **PROPOSED**.
- **Government–Vendor Boundary:** HR/workforce, executive succession, internal fraud probes, and DPO governance run inside defined confidentiality barriers (`DOC 199`). Statutory breach notice, legal holds (`024_forensic_legal_holds.sql`), and cross-border sovereign data transfers require qualified counsel / Government approval.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **RBAC / Role Separation (`41` + `6` + `agent_ingestor`)** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `govshield-realm.json` | Hardware MFA & personnel vetting integration (`TBC-GOV-22`) |
| **Forensic Legal Holds Enforcement** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Link retention purge gate to DPO/DSAR (`027_*.sql`) |
| **HRIS, Insider Analytics & DPO/DSAR Portal** | `NOT IMPLEMENTED` | No HR/privacy portal module in repo | Additive privacy migration `027_*.sql` + HR integration (`031_*.sql`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Security Operations Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (read-only) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-199-01` | Critical Role Backup / Clearance Coverage | `(Critical roles with verified backup & current vetting / Total critical roles) × 100` | Workforce & Clearance Register (`TBC`) | Quarterly | `TBC` | Escalate single-person gap to Executive/Board |
| `KPI-199-02` | Privacy / DSAR & Breach Workflow Timeliness | `(Requests/notices completed within approved statutory clock / Total received) × 100` | Privacy & Breach Register (`TBC`) | Monthly | `TBC` | Legal Counsel & DPO immediate escalation |
| `KPI-199-03` | Confidentiality / Legal-Hold Compliance Rate | `(Verified legal-hold preservation checks passed / Total checks) × 100` | Legal Hold & Disposal Log | Quarterly | `TBC` | Immediate freeze on destruction jobs |

<!-- SOURCE-ADDENDUM-START: DOC_199 -->
## Source Specification Reconciliation Addendum — Document 199 (`DOC-199`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `104,126`–`104,202`). Internal specification title: *DOCUMENT 199 — Corporate Confidentiality, Classified Information & Information Barrier*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D199-ADD.1 Complete Sub-Deliverable Register (10 Items: `D199-A`–`D199-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D199-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Corporate Confidentiality, Classified Information & Information Barrier** (Need-to-Know, Clean Team, Information Barrier); separates law, contract, voluntary standard & policy. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 80, 6) & downstream interfaces, service boundaries & authority limits. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-C`** | Master Register | Authoritative inventory schema for Corporate Confidentiality, Classified Information & Information Barrier Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `199.1`–`199.3`. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-F`** | Controls & Evidence | Preventive/detective/corrective controls for Need-to-Know, Clean Team, Information Barrier; test method, frequency, evidence location, custodian & remediation route. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |
| **`D199-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board / `G-02` / Data Protection Authority (`TBC`)) & review record. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-199` baseline |

### D199-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-199-01` — **Corporate Confidentiality, Classified Information & Information Barrier Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-199-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D199-ADD.3 SOP, Playbook & Procedure Coverage Checklist (8 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Corporate Confidentiality, Classified Information & Information Barrier** (Need-to-Know, Clean Team, Information Barrier).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `199.1` operating procedure: Scope definition, accountable ownership, lifecycle and decision authority.
- [ ] Chapter `199.2` operating procedure: Control design, evidence requirements, exception handling and independent validation.
- [ ] Chapter `199.3` operating procedure: Risk exposure, operational dependencies, reporting and continuous improvement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D199-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-199-01` — Subject Charter & Policy Approval Template (`D199-A`).
- `TPL-199-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-199-03` — Control Testing & Audit Evidence Sampling Checklist (`D199-F`).
- `TPL-199-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D199-J`).
- `TPL-199-05` — Data Entry & Review Record Form for *Corporate Confidentiality, Classified Information & Information Barrier Master Register*.
- `TPL-199-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-199-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-199-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-199-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-199-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D199-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 80, 6) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D199-C`) and maker-checker dry-run test verified (`D199-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (read-only)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board / `G-02` / Data Protection Authority (`TBC`)** (`D199-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-199`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_199 -->
<!-- DOC-BLOCK-END: DOC_199 -->

---

<!-- DOC-BLOCK-START: DOC_200 -->
## Document 200 — Enterprise Security Awareness & Behavioural Risk Management (`GOVSHIELD-DOC-200`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-200` (`DOC-200`, Deliverables: `D200-A`–`D200-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `104,203`–`104,281` |
| **Upstream Cross-References** | Documents 10 |
| **Subject Scope** | Awareness Programme, Phishing Simulation, Behaviour KPI |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `HIGHLY CONFIDENTIAL — PERSONNEL / PRIVACY / SECURITY` |
| **Accountable Owner / Approver** | HR / CISO / DPO (`TBC` — role separation mandatory) / Board / `G-02` / Data Protection Authority (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Enterprise Security Awareness & Behavioural Risk Management** covering: *Awareness Programme, Phishing Simulation, Behaviour KPI*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Authentication/RBAC (`services/api/app/` & `src/server/routers/`, 21 Express routers), forensic legal-hold table migration (`database/migrations/024_forensic_legal_holds.sql`), security static lint (`npm run lint:security`) (**VERIFIED** code baseline). HRIS, compensation, insider-threat behavioral analytics, DSAR portal, KMS/HSM ceremony logs, and formal DPO registry are **NOT IMPLEMENTED** / **PROPOSED**.
- **Government–Vendor Boundary:** HR/workforce, executive succession, internal fraud probes, and DPO governance run inside defined confidentiality barriers (`DOC 199`). Statutory breach notice, legal holds (`024_forensic_legal_holds.sql`), and cross-border sovereign data transfers require qualified counsel / Government approval.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **RBAC / Role Separation (`41` + `6` + `agent_ingestor`)** | `VERIFIED` (code) | `services/api/app/core/governance_rbac.py`, `govshield-realm.json` | Hardware MFA & personnel vetting integration (`TBC-GOV-22`) |
| **Forensic Legal Holds Enforcement** | `VERIFIED` (SQL) | `database/migrations/024_forensic_legal_holds.sql` | Link retention purge gate to DPO/DSAR (`027_*.sql`) |
| **HRIS, Insider Analytics & DPO/DSAR Portal** | `NOT IMPLEMENTED` | No HR/privacy portal module in repo | Additive privacy migration `027_*.sql` + HR integration (`031_*.sql`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | Legal Counsel / Security Operations Lead (`TBC`) |
| **Independent Assurance** | Internal Audit / `I-01` (read-only) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-200-01` | Critical Role Backup / Clearance Coverage | `(Critical roles with verified backup & current vetting / Total critical roles) × 100` | Workforce & Clearance Register (`TBC`) | Quarterly | `TBC` | Escalate single-person gap to Executive/Board |
| `KPI-200-02` | Privacy / DSAR & Breach Workflow Timeliness | `(Requests/notices completed within approved statutory clock / Total received) × 100` | Privacy & Breach Register (`TBC`) | Monthly | `TBC` | Legal Counsel & DPO immediate escalation |
| `KPI-200-03` | Confidentiality / Legal-Hold Compliance Rate | `(Verified legal-hold preservation checks passed / Total checks) × 100` | Legal Hold & Disposal Log | Quarterly | `TBC` | Immediate freeze on destruction jobs |

<!-- SOURCE-ADDENDUM-START: DOC_200 -->
## Source Specification Reconciliation Addendum — Document 200 (`DOC-200`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `104,203`–`104,281`). Internal specification title: *DOCUMENT 200 — Enterprise Security Awareness & Behavioural Risk Management*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D200-ADD.1 Complete Sub-Deliverable Register (10 Items: `D200-A`–`D200-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D200-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Enterprise Security Awareness & Behavioural Risk Management** (Awareness Programme, Phishing Simulation, Behaviour KPI); separates law, contract, voluntary standard & policy. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 10) & downstream interfaces, service boundaries & authority limits. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-C`** | Master Register | Authoritative inventory schema for Enterprise Security Awareness & Behavioural Risk Management Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `200.1`–`200.4`. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-F`** | Controls & Evidence | Preventive/detective/corrective controls for Awareness Programme, Phishing Simulation, Behaviour KPI; test method, frequency, evidence location, custodian & remediation route. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |
| **`D200-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Board / `G-02` / Data Protection Authority (`TBC`)) & review record. | HR / CISO / DPO (`TBC` — role separation mandatory) / Internal Audit / `I-01` (read-only) | `PROPOSED` | Mapped to `DOC-200` baseline |

### D200-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-200-01` — **Enterprise Security Awareness & Behavioural Risk Management Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-200-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D200-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Enterprise Security Awareness & Behavioural Risk Management** (Awareness Programme, Phishing Simulation, Behaviour KPI).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `200.1` operating procedure: Role design, competence, appointment, training and accountability.
- [ ] Chapter `200.2` operating procedure: Least privilege, screening, confidentiality and access lifecycle.
- [ ] Chapter `200.3` operating procedure: Fairness, privacy, due process, grievance and anti-retaliation safeguards.
- [ ] Chapter `200.4` operating procedure: Succession, continuity, key-person dependency and measurable effectiveness.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D200-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-200-01` — Subject Charter & Policy Approval Template (`D200-A`).
- `TPL-200-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-200-03` — Control Testing & Audit Evidence Sampling Checklist (`D200-F`).
- `TPL-200-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D200-J`).
- `TPL-200-05` — Data Entry & Review Record Form for *Enterprise Security Awareness & Behavioural Risk Management Master Register*.
- `TPL-200-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-200-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-200-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-200-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-200-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D200-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 10) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D200-C`) and maker-checker dry-run test verified (`D200-F`).
- [ ] Independent read-only assurance review (`Internal Audit / `I-01` (read-only)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Board / `G-02` / Data Protection Authority (`TBC`)** (`D200-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-200`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_200 -->
<!-- DOC-BLOCK-END: DOC_200 -->

---
