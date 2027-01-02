# GovShield AI Enterprise Governance Suite — Section I — Product, Engineering & Resilience Governance
## Documents 134–140 (`GOVSHIELD-DOC-134` through `GOVSHIELD-DOC-140`)

| Document Control | Value |
| :--- | :--- |
| **Suite Section** | Section I — Product, Engineering & Resilience Governance (`DOC-134`–`DOC-140`) |
| **Format Alignment** | Aligned verbatim to `GOVSHIELD-DOC-01`–`DOC-88` (Executive Summary, Capability Matrix, Mermaid Diagram, `SOURCE-ADDENDUM` `D-ADD.1`–`D-ADD.5`) |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; zero code edits) |
| **Evidence Baseline** | `UNVERIFIED — non-git workspace snapshot (inspection date 2027-01-01)` |
| **Cross-References** | `GOVSHIELD-GOV-00..01C`, `00_MASTER_88_DOCUMENT_INDEX`, `02_MASTER_D001_D275_INDEX`, `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER` |

### Section Governance & Traceability Architecture

```mermaid
flowchart LR
    %% Section I (134-140)
    UP["Upstream Baseline<br/>DOC-001 / 051 / 066 + Section Refs"]
    D134["DOC-134<br/>Secure Product Lifecycle Management"]
    D135["DOC-135<br/>Software Architecture Review and Tec..."]
    D136["DOC-136<br/>Product Release, Versioning and Back..."]
    D137["DOC-137<br/>Open-Source Software and Third-Party..."]
    D138["DOC-138<br/>Product Vulnerability Disclosure and..."]
    D139["DOC-139<br/>AI Product Liability, Model Owners..."]
    D140["DOC-140<br/>Technology Obsolescence and Product ..."]
    REG["Registers & Evidence Vault<br/>(D-ADD.1..D-ADD.4 | PROPOSE/TBC)"]
    GATE["Human Approval Gate<br/>(GATE-01..10 | AUTH-01..21)"]
    UP --> D134
    D134 --> D135
    D135 --> D136
    D136 --> D137
    D137 --> D138
    D138 --> D139
    D139 --> D140
    D140 --> REG --> GATE
```

---

<!-- DOC-BLOCK-START: DOC_134 -->
## Document 134 — Secure Product Lifecycle Management (`GOVSHIELD-DOC-134`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-134` (`DOC-134`, Deliverables: `D134-A`–`D134-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `98,719`–`98,805` |
| **Upstream Cross-References** | Documents 28, 59 |
| **Subject Scope** | Secure SDLC Gate, প্রতি Release-এ Threat Model |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `INTERNAL — ENGINEERING / PRODUCT ASSURANCE` |
| **Accountable Owner / Approver** | VP Engineering / CTO (`TBC`) / Architecture Review Board / `G-02` (for CII changes) (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Secure Product Lifecycle Management** covering: *Secure SDLC Gate, প্রতি Release-এ Threat Model*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Track A FastAPI (`services/api/`), Go ingest (`services/ingest/`), `services/pysigma_worker/`, Endpoint agents (`agents/linux-endpoint/`, `agents/windows-endpoint/`), 24 PostgreSQL migrations (`database/migrations/001`–`024`, checksums verified via `database/verify_migration_checksums.sh`), 12 Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`), 3 GitHub Actions workflows (`.github/workflows/cd-release-rollback.yml`, `ci-platform.yml`, `devsecops-pipeline.yml`) + `.gitlab-ci.yml` (**VERIFIED** files exist). Formal ARB charter, recall execution record, warranty ledger, and live DR SLA proof remain **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Vendor executes secure SDLC, releases, SBOM/license checks, and root-cause analysis. Production rollouts affecting sovereign CII infrastructure, emergency recalls, or EoL sunsets require NCA/agency approval (`G-02`/`G-04`).

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **CI/CD & DevSecOps Pipelines** | `PARTIALLY VERIFIED` | `.github/workflows/` (3 files) + `.gitlab-ci.yml` | Remote runner attestations & Cosign release signing |
| **Contract & Security Static Gates** | `VERIFIED` | `npm run contracts:check` (60 routes), `lint:security` (312 TS/TSX) | Enforce SBOM & recall triggers per release |
| **PostgreSQL Schema & Checksums** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (85 tables, verified) | Additive recall/defect/warranty ledgers (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Product Security Lead (`TBC`) |
| **Independent Assurance** | QA / Independent Security Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-134-01` | Verified Release Gate Pass Rate | `(Releases passing CI/security/contract gates without bypass / Total releases) × 100` | CI/CD Pipeline Artifacts | Per Release | `TBC` | Block release promotion on failed gate |
| `KPI-134-02` | Defect / Vulnerability Remediation SLA Attainment | `(Findings remediated within severity SLA / Total closed findings) × 100` | Vulnerability & Defect Register | Monthly | `TBC` | Escalate overdue Critical/High to CISO |
| `KPI-134-03` | Architecture / Exception Closure Rate | `(Closed ADR/deviation items / Total due) × 100` | ARB & Exception Register | Quarterly | `TBC` | Mandatory re-review for expired waivers |

<!-- SOURCE-ADDENDUM-START: DOC_134 -->
## Source Specification Reconciliation Addendum — Document 134 (`DOC-134`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `98,719`–`98,805`). Internal specification title: *DOCUMENT 134 — Secure Product Lifecycle Management*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D134-ADD.1 Complete Sub-Deliverable Register (10 Items: `D134-A`–`D134-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D134-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Secure Product Lifecycle Management** (Secure SDLC Gate, প্রতি Release-এ Threat Model); separates law, contract, voluntary standard & policy. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 28, 59) & downstream interfaces, service boundaries & authority limits. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-C`** | Master Register | Authoritative inventory schema for Secure Product Lifecycle Management Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `134.1`–`134.8`. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-F`** | Controls & Evidence | Preventive/detective/corrective controls for Secure SDLC Gate, প্রতি Release-এ Threat Model; test method, frequency, evidence location, custodian & remediation route. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |
| **`D134-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Architecture Review Board / `G-02` (for CII changes) (`TBC`)) & review record. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-134` baseline |

### D134-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-134-01` — **Secure Product Lifecycle Management Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-134-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D134-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Secure Product Lifecycle Management** (Secure SDLC Gate, প্রতি Release-এ Threat Model).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `134.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `134.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `134.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `134.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `134.5` operating procedure: Lawful basis, data/model ownership, provenance, purpose limitation and minimization.
- [ ] Chapter `134.6` operating procedure: Security classification, access, retention, transfer, deletion and evidence integrity.
- [ ] Chapter `134.7` operating procedure: Human oversight, explainability, fairness, contestability and safety where ai is in scope.
- [ ] Chapter `134.8` operating procedure: Assurance mapping, independent assessment, exceptions and certification-scope discipline.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D134-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-134-01` — Subject Charter & Policy Approval Template (`D134-A`).
- `TPL-134-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-134-03` — Control Testing & Audit Evidence Sampling Checklist (`D134-F`).
- `TPL-134-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D134-J`).
- `TPL-134-05` — Data Entry & Review Record Form for *Secure Product Lifecycle Management Master Register*.
- `TPL-134-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-134-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-134-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-134-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-134-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D134-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 28, 59) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D134-C`) and maker-checker dry-run test verified (`D134-F`).
- [ ] Independent read-only assurance review (`QA / Independent Security Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Architecture Review Board / `G-02` (for CII changes) (`TBC`)** (`D134-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-134`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_134 -->
<!-- DOC-BLOCK-END: DOC_134 -->

---

<!-- DOC-BLOCK-START: DOC_135 -->
## Document 135 — Software Architecture Review & Technical Decision Governance (`GOVSHIELD-DOC-135`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-135` (`DOC-135`, Deliverables: `D135-A`–`D135-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `98,806`–`98,884` |
| **Upstream Cross-References** | Documents 17, 30 |
| **Subject Scope** | ARB, ADR, Review SLA, Architecture Exception |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `INTERNAL — ENGINEERING / PRODUCT ASSURANCE` |
| **Accountable Owner / Approver** | VP Engineering / CTO (`TBC`) / Architecture Review Board / `G-02` (for CII changes) (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Software Architecture Review & Technical Decision Governance** covering: *ARB, ADR, Review SLA, Architecture Exception*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Track A FastAPI (`services/api/`), Go ingest (`services/ingest/`), `services/pysigma_worker/`, Endpoint agents (`agents/linux-endpoint/`, `agents/windows-endpoint/`), 24 PostgreSQL migrations (`database/migrations/001`–`024`, checksums verified via `database/verify_migration_checksums.sh`), 12 Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`), 3 GitHub Actions workflows (`.github/workflows/cd-release-rollback.yml`, `ci-platform.yml`, `devsecops-pipeline.yml`) + `.gitlab-ci.yml` (**VERIFIED** files exist). Formal ARB charter, recall execution record, warranty ledger, and live DR SLA proof remain **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Vendor executes secure SDLC, releases, SBOM/license checks, and root-cause analysis. Production rollouts affecting sovereign CII infrastructure, emergency recalls, or EoL sunsets require NCA/agency approval (`G-02`/`G-04`).

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **CI/CD & DevSecOps Pipelines** | `PARTIALLY VERIFIED` | `.github/workflows/` (3 files) + `.gitlab-ci.yml` | Remote runner attestations & Cosign release signing |
| **Contract & Security Static Gates** | `VERIFIED` | `npm run contracts:check` (60 routes), `lint:security` (312 TS/TSX) | Enforce SBOM & recall triggers per release |
| **PostgreSQL Schema & Checksums** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (85 tables, verified) | Additive recall/defect/warranty ledgers (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Product Security Lead (`TBC`) |
| **Independent Assurance** | QA / Independent Security Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-135-01` | Verified Release Gate Pass Rate | `(Releases passing CI/security/contract gates without bypass / Total releases) × 100` | CI/CD Pipeline Artifacts | Per Release | `TBC` | Block release promotion on failed gate |
| `KPI-135-02` | Defect / Vulnerability Remediation SLA Attainment | `(Findings remediated within severity SLA / Total closed findings) × 100` | Vulnerability & Defect Register | Monthly | `TBC` | Escalate overdue Critical/High to CISO |
| `KPI-135-03` | Architecture / Exception Closure Rate | `(Closed ADR/deviation items / Total due) × 100` | ARB & Exception Register | Quarterly | `TBC` | Mandatory re-review for expired waivers |

<!-- SOURCE-ADDENDUM-START: DOC_135 -->
## Source Specification Reconciliation Addendum — Document 135 (`DOC-135`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `98,806`–`98,884`). Internal specification title: *DOCUMENT 135 — Software Architecture Review & Technical Decision Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D135-ADD.1 Complete Sub-Deliverable Register (10 Items: `D135-A`–`D135-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D135-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Software Architecture Review & Technical Decision Governance** (ARB, ADR, Review SLA, Architecture Exception); separates law, contract, voluntary standard & policy. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 17, 30) & downstream interfaces, service boundaries & authority limits. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-C`** | Master Register | Authoritative inventory schema for Software Architecture Review & Technical Decision Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `135.1`–`135.4`. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-F`** | Controls & Evidence | Preventive/detective/corrective controls for ARB, ADR, Review SLA, Architecture Exception; test method, frequency, evidence location, custodian & remediation route. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |
| **`D135-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Architecture Review Board / `G-02` (for CII changes) (`TBC`)) & review record. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-135` baseline |

### D135-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-135-01` — **Software Architecture Review & Technical Decision Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-135-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D135-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Software Architecture Review & Technical Decision Governance** (ARB, ADR, Review SLA, Architecture Exception).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `135.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `135.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `135.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `135.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D135-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-135-01` — Subject Charter & Policy Approval Template (`D135-A`).
- `TPL-135-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-135-03` — Control Testing & Audit Evidence Sampling Checklist (`D135-F`).
- `TPL-135-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D135-J`).
- `TPL-135-05` — Data Entry & Review Record Form for *Software Architecture Review & Technical Decision Governance Master Register*.
- `TPL-135-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-135-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-135-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-135-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-135-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D135-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 17, 30) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D135-C`) and maker-checker dry-run test verified (`D135-F`).
- [ ] Independent read-only assurance review (`QA / Independent Security Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Architecture Review Board / `G-02` (for CII changes) (`TBC`)** (`D135-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-135`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_135 -->
<!-- DOC-BLOCK-END: DOC_135 -->

---

<!-- DOC-BLOCK-START: DOC_136 -->
## Document 136 — Product Release, Versioning & Backward Compatibility Governance (`GOVSHIELD-DOC-136`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-136` (`DOC-136`, Deliverables: `D136-A`–`D136-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `98,885`–`98,963` |
| **Upstream Cross-References** | Documents 35, 59 |
| **Subject Scope** | Semantic Versioning, API Deprecation Policy, Release Gate |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `INTERNAL — ENGINEERING / PRODUCT ASSURANCE` |
| **Accountable Owner / Approver** | VP Engineering / CTO (`TBC`) / Architecture Review Board / `G-02` (for CII changes) (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Product Release, Versioning & Backward Compatibility Governance** covering: *Semantic Versioning, API Deprecation Policy, Release Gate*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Track A FastAPI (`services/api/`), Go ingest (`services/ingest/`), `services/pysigma_worker/`, Endpoint agents (`agents/linux-endpoint/`, `agents/windows-endpoint/`), 24 PostgreSQL migrations (`database/migrations/001`–`024`, checksums verified via `database/verify_migration_checksums.sh`), 12 Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`), 3 GitHub Actions workflows (`.github/workflows/cd-release-rollback.yml`, `ci-platform.yml`, `devsecops-pipeline.yml`) + `.gitlab-ci.yml` (**VERIFIED** files exist). Formal ARB charter, recall execution record, warranty ledger, and live DR SLA proof remain **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Vendor executes secure SDLC, releases, SBOM/license checks, and root-cause analysis. Production rollouts affecting sovereign CII infrastructure, emergency recalls, or EoL sunsets require NCA/agency approval (`G-02`/`G-04`).

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **CI/CD & DevSecOps Pipelines** | `PARTIALLY VERIFIED` | `.github/workflows/` (3 files) + `.gitlab-ci.yml` | Remote runner attestations & Cosign release signing |
| **Contract & Security Static Gates** | `VERIFIED` | `npm run contracts:check` (60 routes), `lint:security` (312 TS/TSX) | Enforce SBOM & recall triggers per release |
| **PostgreSQL Schema & Checksums** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (85 tables, verified) | Additive recall/defect/warranty ledgers (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Product Security Lead (`TBC`) |
| **Independent Assurance** | QA / Independent Security Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-136-01` | Verified Release Gate Pass Rate | `(Releases passing CI/security/contract gates without bypass / Total releases) × 100` | CI/CD Pipeline Artifacts | Per Release | `TBC` | Block release promotion on failed gate |
| `KPI-136-02` | Defect / Vulnerability Remediation SLA Attainment | `(Findings remediated within severity SLA / Total closed findings) × 100` | Vulnerability & Defect Register | Monthly | `TBC` | Escalate overdue Critical/High to CISO |
| `KPI-136-03` | Architecture / Exception Closure Rate | `(Closed ADR/deviation items / Total due) × 100` | ARB & Exception Register | Quarterly | `TBC` | Mandatory re-review for expired waivers |

<!-- SOURCE-ADDENDUM-START: DOC_136 -->
## Source Specification Reconciliation Addendum — Document 136 (`DOC-136`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `98,885`–`98,963`). Internal specification title: *DOCUMENT 136 — Product Release, Versioning & Backward Compatibility Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D136-ADD.1 Complete Sub-Deliverable Register (10 Items: `D136-A`–`D136-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D136-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Product Release, Versioning & Backward Compatibility Governance** (Semantic Versioning, API Deprecation Policy, Release Gate); separates law, contract, voluntary standard & policy. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 35, 59) & downstream interfaces, service boundaries & authority limits. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-C`** | Master Register | Authoritative inventory schema for Product Release, Versioning & Backward Compatibility Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `136.1`–`136.4`. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-F`** | Controls & Evidence | Preventive/detective/corrective controls for Semantic Versioning, API Deprecation Policy, Release Gate; test method, frequency, evidence location, custodian & remediation route. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |
| **`D136-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Architecture Review Board / `G-02` (for CII changes) (`TBC`)) & review record. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-136` baseline |

### D136-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-136-01` — **Product Release, Versioning & Backward Compatibility Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-136-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D136-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Product Release, Versioning & Backward Compatibility Governance** (Semantic Versioning, API Deprecation Policy, Release Gate).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `136.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `136.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `136.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `136.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D136-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-136-01` — Subject Charter & Policy Approval Template (`D136-A`).
- `TPL-136-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-136-03` — Control Testing & Audit Evidence Sampling Checklist (`D136-F`).
- `TPL-136-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D136-J`).
- `TPL-136-05` — Data Entry & Review Record Form for *Product Release, Versioning & Backward Compatibility Governance Master Register*.
- `TPL-136-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-136-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-136-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-136-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-136-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D136-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 35, 59) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D136-C`) and maker-checker dry-run test verified (`D136-F`).
- [ ] Independent read-only assurance review (`QA / Independent Security Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Architecture Review Board / `G-02` (for CII changes) (`TBC`)** (`D136-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-136`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_136 -->
<!-- DOC-BLOCK-END: DOC_136 -->

---

<!-- DOC-BLOCK-START: DOC_137 -->
## Document 137 — Open-Source Software & Third-Party License Compliance (`GOVSHIELD-DOC-137`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-137` (`DOC-137`, Deliverables: `D137-A`–`D137-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `98,964`–`99,042` |
| **Upstream Cross-References** | Documents 28, 81 |
| **Subject Scope** | OSS Inventory, License Scan, Copyleft Risk |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `INTERNAL — ENGINEERING / PRODUCT ASSURANCE` |
| **Accountable Owner / Approver** | VP Engineering / CTO (`TBC`) / Architecture Review Board / `G-02` (for CII changes) (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Open-Source Software & Third-Party License Compliance** covering: *OSS Inventory, License Scan, Copyleft Risk*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Track A FastAPI (`services/api/`), Go ingest (`services/ingest/`), `services/pysigma_worker/`, Endpoint agents (`agents/linux-endpoint/`, `agents/windows-endpoint/`), 24 PostgreSQL migrations (`database/migrations/001`–`024`, checksums verified via `database/verify_migration_checksums.sh`), 12 Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`), 3 GitHub Actions workflows (`.github/workflows/cd-release-rollback.yml`, `ci-platform.yml`, `devsecops-pipeline.yml`) + `.gitlab-ci.yml` (**VERIFIED** files exist). Formal ARB charter, recall execution record, warranty ledger, and live DR SLA proof remain **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Vendor executes secure SDLC, releases, SBOM/license checks, and root-cause analysis. Production rollouts affecting sovereign CII infrastructure, emergency recalls, or EoL sunsets require NCA/agency approval (`G-02`/`G-04`).

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **CI/CD & DevSecOps Pipelines** | `PARTIALLY VERIFIED` | `.github/workflows/` (3 files) + `.gitlab-ci.yml` | Remote runner attestations & Cosign release signing |
| **Contract & Security Static Gates** | `VERIFIED` | `npm run contracts:check` (60 routes), `lint:security` (312 TS/TSX) | Enforce SBOM & recall triggers per release |
| **PostgreSQL Schema & Checksums** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (85 tables, verified) | Additive recall/defect/warranty ledgers (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Product Security Lead (`TBC`) |
| **Independent Assurance** | QA / Independent Security Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-137-01` | Verified Release Gate Pass Rate | `(Releases passing CI/security/contract gates without bypass / Total releases) × 100` | CI/CD Pipeline Artifacts | Per Release | `TBC` | Block release promotion on failed gate |
| `KPI-137-02` | Defect / Vulnerability Remediation SLA Attainment | `(Findings remediated within severity SLA / Total closed findings) × 100` | Vulnerability & Defect Register | Monthly | `TBC` | Escalate overdue Critical/High to CISO |
| `KPI-137-03` | Architecture / Exception Closure Rate | `(Closed ADR/deviation items / Total due) × 100` | ARB & Exception Register | Quarterly | `TBC` | Mandatory re-review for expired waivers |

<!-- SOURCE-ADDENDUM-START: DOC_137 -->
## Source Specification Reconciliation Addendum — Document 137 (`DOC-137`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `98,964`–`99,042`). Internal specification title: *DOCUMENT 137 — Open-Source Software & Third-Party License Compliance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D137-ADD.1 Complete Sub-Deliverable Register (10 Items: `D137-A`–`D137-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D137-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Open-Source Software & Third-Party License Compliance** (OSS Inventory, License Scan, Copyleft Risk); separates law, contract, voluntary standard & policy. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 28, 81) & downstream interfaces, service boundaries & authority limits. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-C`** | Master Register | Authoritative inventory schema for Open-Source Software & Third-Party License Compliance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `137.1`–`137.4`. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-F`** | Controls & Evidence | Preventive/detective/corrective controls for OSS Inventory, License Scan, Copyleft Risk; test method, frequency, evidence location, custodian & remediation route. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |
| **`D137-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Architecture Review Board / `G-02` (for CII changes) (`TBC`)) & review record. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-137` baseline |

### D137-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-137-01` — **Open-Source Software & Third-Party License Compliance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-137-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D137-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Open-Source Software & Third-Party License Compliance** (OSS Inventory, License Scan, Copyleft Risk).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `137.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `137.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `137.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `137.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D137-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-137-01` — Subject Charter & Policy Approval Template (`D137-A`).
- `TPL-137-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-137-03` — Control Testing & Audit Evidence Sampling Checklist (`D137-F`).
- `TPL-137-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D137-J`).
- `TPL-137-05` — Data Entry & Review Record Form for *Open-Source Software & Third-Party License Compliance Master Register*.
- `TPL-137-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-137-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-137-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-137-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-137-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D137-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 28, 81) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D137-C`) and maker-checker dry-run test verified (`D137-F`).
- [ ] Independent read-only assurance review (`QA / Independent Security Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Architecture Review Board / `G-02` (for CII changes) (`TBC`)** (`D137-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-137`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_137 -->
<!-- DOC-BLOCK-END: DOC_137 -->

---

<!-- DOC-BLOCK-START: DOC_138 -->
## Document 138 — Product Vulnerability Disclosure & Security Support Lifecycle (`GOVSHIELD-DOC-138`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-138` (`DOC-138`, Deliverables: `D138-A`–`D138-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `99,043`–`99,129` |
| **Upstream Cross-References** | Documents 24, 28 |
| **Subject Scope** | CVD Policy, Security SLA, Support Window |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `INTERNAL — ENGINEERING / PRODUCT ASSURANCE` |
| **Accountable Owner / Approver** | VP Engineering / CTO (`TBC`) / Architecture Review Board / `G-02` (for CII changes) (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_CLUSTER`):** Coordinates with `DOC 239` (Responsible Vulnerability Researcher & Bug Bounty Governance). `DOC 138` governs internal product security lifecycle & CVE/support SLAs; `DOC 239` governs external researcher intake & safe harbour.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Product Vulnerability Disclosure & Security Support Lifecycle** covering: *CVD Policy, Security SLA, Support Window*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Track A FastAPI (`services/api/`), Go ingest (`services/ingest/`), `services/pysigma_worker/`, Endpoint agents (`agents/linux-endpoint/`, `agents/windows-endpoint/`), 24 PostgreSQL migrations (`database/migrations/001`–`024`, checksums verified via `database/verify_migration_checksums.sh`), 12 Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`), 3 GitHub Actions workflows (`.github/workflows/cd-release-rollback.yml`, `ci-platform.yml`, `devsecops-pipeline.yml`) + `.gitlab-ci.yml` (**VERIFIED** files exist). Formal ARB charter, recall execution record, warranty ledger, and live DR SLA proof remain **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Vendor executes secure SDLC, releases, SBOM/license checks, and root-cause analysis. Production rollouts affecting sovereign CII infrastructure, emergency recalls, or EoL sunsets require NCA/agency approval (`G-02`/`G-04`).

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **CI/CD & DevSecOps Pipelines** | `PARTIALLY VERIFIED` | `.github/workflows/` (3 files) + `.gitlab-ci.yml` | Remote runner attestations & Cosign release signing |
| **Contract & Security Static Gates** | `VERIFIED` | `npm run contracts:check` (60 routes), `lint:security` (312 TS/TSX) | Enforce SBOM & recall triggers per release |
| **PostgreSQL Schema & Checksums** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (85 tables, verified) | Additive recall/defect/warranty ledgers (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Product Security Lead (`TBC`) |
| **Independent Assurance** | QA / Independent Security Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-138-01` | Verified Release Gate Pass Rate | `(Releases passing CI/security/contract gates without bypass / Total releases) × 100` | CI/CD Pipeline Artifacts | Per Release | `TBC` | Block release promotion on failed gate |
| `KPI-138-02` | Defect / Vulnerability Remediation SLA Attainment | `(Findings remediated within severity SLA / Total closed findings) × 100` | Vulnerability & Defect Register | Monthly | `TBC` | Escalate overdue Critical/High to CISO |
| `KPI-138-03` | Architecture / Exception Closure Rate | `(Closed ADR/deviation items / Total due) × 100` | ARB & Exception Register | Quarterly | `TBC` | Mandatory re-review for expired waivers |

<!-- SOURCE-ADDENDUM-START: DOC_138 -->
## Source Specification Reconciliation Addendum — Document 138 (`DOC-138`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `99,043`–`99,129`). Internal specification title: *DOCUMENT 138 — Product Vulnerability Disclosure & Security Support Lifecycle*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D138-ADD.1 Complete Sub-Deliverable Register (10 Items: `D138-A`–`D138-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D138-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Product Vulnerability Disclosure & Security Support Lifecycle** (CVD Policy, Security SLA, Support Window); separates law, contract, voluntary standard & policy. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 24, 28) & downstream interfaces, service boundaries & authority limits. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-C`** | Master Register | Authoritative inventory schema for Product Vulnerability Disclosure & Security Support Lifecycle Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `138.1`–`138.8`. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-F`** | Controls & Evidence | Preventive/detective/corrective controls for CVD Policy, Security SLA, Support Window; test method, frequency, evidence location, custodian & remediation route. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |
| **`D138-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Architecture Review Board / `G-02` (for CII changes) (`TBC`)) & review record. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-138` baseline |

### D138-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-138-01` — **Product Vulnerability Disclosure & Security Support Lifecycle Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-138-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D138-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Product Vulnerability Disclosure & Security Support Lifecycle** (CVD Policy, Security SLA, Support Window).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `138.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `138.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `138.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `138.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `138.5` operating procedure: Trigger conditions, decision rights, scenario assumptions and escalation thresholds.
- [ ] Chapter `138.6` operating procedure: Continuity, asset/data/ip custody, obligations and stakeholder protection.
- [ ] Chapter `138.7` operating procedure: Dependency concentration, alternatives, recovery options and transition/exit controls.
- [ ] Chapter `138.8` operating procedure: Financial/legal consequences, evidence preservation and post-event assurance.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D138-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-138-01` — Subject Charter & Policy Approval Template (`D138-A`).
- `TPL-138-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-138-03` — Control Testing & Audit Evidence Sampling Checklist (`D138-F`).
- `TPL-138-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D138-J`).
- `TPL-138-05` — Data Entry & Review Record Form for *Product Vulnerability Disclosure & Security Support Lifecycle Master Register*.
- `TPL-138-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-138-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-138-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-138-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-138-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D138-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 24, 28) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D138-C`) and maker-checker dry-run test verified (`D138-F`).
- [ ] Independent read-only assurance review (`QA / Independent Security Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Architecture Review Board / `G-02` (for CII changes) (`TBC`)** (`D138-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-138`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_138 -->
<!-- DOC-BLOCK-END: DOC_138 -->

---

<!-- DOC-BLOCK-START: DOC_139 -->
## Document 139 — AI Product Liability, Model Ownership & IP Protection (`GOVSHIELD-DOC-139`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-139` (`DOC-139`, Deliverables: `D139-A`–`D139-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `99,130`–`99,216` |
| **Upstream Cross-References** | Documents 9, 81 |
| **Subject Scope** | Model Inventory, Ownership, Training Data Rights |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `INTERNAL — ENGINEERING / PRODUCT ASSURANCE` |
| **Accountable Owner / Approver** | VP Engineering / CTO (`TBC`) / Architecture Review Board / `G-02` (for CII changes) (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **AI Product Liability, Model Ownership & IP Protection** covering: *Model Inventory, Ownership, Training Data Rights*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Track A FastAPI (`services/api/`), Go ingest (`services/ingest/`), `services/pysigma_worker/`, Endpoint agents (`agents/linux-endpoint/`, `agents/windows-endpoint/`), 24 PostgreSQL migrations (`database/migrations/001`–`024`, checksums verified via `database/verify_migration_checksums.sh`), 12 Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`), 3 GitHub Actions workflows (`.github/workflows/cd-release-rollback.yml`, `ci-platform.yml`, `devsecops-pipeline.yml`) + `.gitlab-ci.yml` (**VERIFIED** files exist). Formal ARB charter, recall execution record, warranty ledger, and live DR SLA proof remain **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Vendor executes secure SDLC, releases, SBOM/license checks, and root-cause analysis. Production rollouts affecting sovereign CII infrastructure, emergency recalls, or EoL sunsets require NCA/agency approval (`G-02`/`G-04`).

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **CI/CD & DevSecOps Pipelines** | `PARTIALLY VERIFIED` | `.github/workflows/` (3 files) + `.gitlab-ci.yml` | Remote runner attestations & Cosign release signing |
| **Contract & Security Static Gates** | `VERIFIED` | `npm run contracts:check` (60 routes), `lint:security` (312 TS/TSX) | Enforce SBOM & recall triggers per release |
| **PostgreSQL Schema & Checksums** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (85 tables, verified) | Additive recall/defect/warranty ledgers (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Product Security Lead (`TBC`) |
| **Independent Assurance** | QA / Independent Security Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-139-01` | Verified Release Gate Pass Rate | `(Releases passing CI/security/contract gates without bypass / Total releases) × 100` | CI/CD Pipeline Artifacts | Per Release | `TBC` | Block release promotion on failed gate |
| `KPI-139-02` | Defect / Vulnerability Remediation SLA Attainment | `(Findings remediated within severity SLA / Total closed findings) × 100` | Vulnerability & Defect Register | Monthly | `TBC` | Escalate overdue Critical/High to CISO |
| `KPI-139-03` | Architecture / Exception Closure Rate | `(Closed ADR/deviation items / Total due) × 100` | ARB & Exception Register | Quarterly | `TBC` | Mandatory re-review for expired waivers |

<!-- SOURCE-ADDENDUM-START: DOC_139 -->
## Source Specification Reconciliation Addendum — Document 139 (`DOC-139`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `99,130`–`99,216`). Internal specification title: *DOCUMENT 139 — AI Product Liability, Model Ownership & IP Protection*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D139-ADD.1 Complete Sub-Deliverable Register (10 Items: `D139-A`–`D139-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D139-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **AI Product Liability, Model Ownership & IP Protection** (Model Inventory, Ownership, Training Data Rights); separates law, contract, voluntary standard & policy. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 9, 81) & downstream interfaces, service boundaries & authority limits. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-C`** | Master Register | Authoritative inventory schema for AI Product Liability, Model Ownership & IP Protection Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `139.1`–`139.8`. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-F`** | Controls & Evidence | Preventive/detective/corrective controls for Model Inventory, Ownership, Training Data Rights; test method, frequency, evidence location, custodian & remediation route. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |
| **`D139-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Architecture Review Board / `G-02` (for CII changes) (`TBC`)) & review record. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-139` baseline |

### D139-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-139-01` — **AI Product Liability, Model Ownership & IP Protection Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-139-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D139-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **AI Product Liability, Model Ownership & IP Protection** (Model Inventory, Ownership, Training Data Rights).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `139.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `139.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `139.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `139.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `139.5` operating procedure: Role design, competence, appointment, training and accountability.
- [ ] Chapter `139.6` operating procedure: Least privilege, screening, confidentiality and access lifecycle.
- [ ] Chapter `139.7` operating procedure: Fairness, privacy, due process, grievance and anti-retaliation safeguards.
- [ ] Chapter `139.8` operating procedure: Succession, continuity, key-person dependency and measurable effectiveness.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D139-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-139-01` — Subject Charter & Policy Approval Template (`D139-A`).
- `TPL-139-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-139-03` — Control Testing & Audit Evidence Sampling Checklist (`D139-F`).
- `TPL-139-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D139-J`).
- `TPL-139-05` — Data Entry & Review Record Form for *AI Product Liability, Model Ownership & IP Protection Master Register*.
- `TPL-139-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-139-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-139-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-139-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-139-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D139-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 9, 81) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D139-C`) and maker-checker dry-run test verified (`D139-F`).
- [ ] Independent read-only assurance review (`QA / Independent Security Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Architecture Review Board / `G-02` (for CII changes) (`TBC`)** (`D139-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-139`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_139 -->
<!-- DOC-BLOCK-END: DOC_139 -->

---

<!-- DOC-BLOCK-START: DOC_140 -->
## Document 140 — Technology Obsolescence & Product End-of-Life Management (`GOVSHIELD-DOC-140`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-140` (`DOC-140`, Deliverables: `D140-A`–`D140-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `99,217`–`99,295` |
| **Upstream Cross-References** | Documents 85 |
| **Subject Scope** | EoL Policy, Migration Path, Notice Period |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `INTERNAL — ENGINEERING / PRODUCT ASSURANCE` |
| **Accountable Owner / Approver** | VP Engineering / CTO (`TBC`) / Architecture Review Board / `G-02` (for CII changes) (`TBC`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_CLUSTER`):** Coordinates with `DOC 153` (Software End-of-Life Customer Protection). `DOC 140` tracks engineering obsolescence/roadmap; `DOC 153` governs government/customer transition protection & notice periods.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Technology Obsolescence & Product End-of-Life Management** covering: *EoL Policy, Migration Path, Notice Period*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Track A FastAPI (`services/api/`), Go ingest (`services/ingest/`), `services/pysigma_worker/`, Endpoint agents (`agents/linux-endpoint/`, `agents/windows-endpoint/`), 24 PostgreSQL migrations (`database/migrations/001`–`024`, checksums verified via `database/verify_migration_checksums.sh`), 12 Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`), 3 GitHub Actions workflows (`.github/workflows/cd-release-rollback.yml`, `ci-platform.yml`, `devsecops-pipeline.yml`) + `.gitlab-ci.yml` (**VERIFIED** files exist). Formal ARB charter, recall execution record, warranty ledger, and live DR SLA proof remain **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Vendor executes secure SDLC, releases, SBOM/license checks, and root-cause analysis. Production rollouts affecting sovereign CII infrastructure, emergency recalls, or EoL sunsets require NCA/agency approval (`G-02`/`G-04`).

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **CI/CD & DevSecOps Pipelines** | `PARTIALLY VERIFIED` | `.github/workflows/` (3 files) + `.gitlab-ci.yml` | Remote runner attestations & Cosign release signing |
| **Contract & Security Static Gates** | `VERIFIED` | `npm run contracts:check` (60 routes), `lint:security` (312 TS/TSX) | Enforce SBOM & recall triggers per release |
| **PostgreSQL Schema & Checksums** | `VERIFIED` (SQL) | `database/migrations/001`–`024` (85 tables, verified) | Additive recall/defect/warranty ledgers (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Product Security Lead (`TBC`) |
| **Independent Assurance** | QA / Independent Security Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-140-01` | Verified Release Gate Pass Rate | `(Releases passing CI/security/contract gates without bypass / Total releases) × 100` | CI/CD Pipeline Artifacts | Per Release | `TBC` | Block release promotion on failed gate |
| `KPI-140-02` | Defect / Vulnerability Remediation SLA Attainment | `(Findings remediated within severity SLA / Total closed findings) × 100` | Vulnerability & Defect Register | Monthly | `TBC` | Escalate overdue Critical/High to CISO |
| `KPI-140-03` | Architecture / Exception Closure Rate | `(Closed ADR/deviation items / Total due) × 100` | ARB & Exception Register | Quarterly | `TBC` | Mandatory re-review for expired waivers |

<!-- SOURCE-ADDENDUM-START: DOC_140 -->
## Source Specification Reconciliation Addendum — Document 140 (`DOC-140`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `99,217`–`99,295`). Internal specification title: *DOCUMENT 140 — Technology Obsolescence & Product End-of-Life Management*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D140-ADD.1 Complete Sub-Deliverable Register (10 Items: `D140-A`–`D140-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D140-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Technology Obsolescence & Product End-of-Life Management** (EoL Policy, Migration Path, Notice Period); separates law, contract, voluntary standard & policy. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 85) & downstream interfaces, service boundaries & authority limits. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-C`** | Master Register | Authoritative inventory schema for Technology Obsolescence & Product End-of-Life Management Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `140.1`–`140.4`. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-F`** | Controls & Evidence | Preventive/detective/corrective controls for EoL Policy, Migration Path, Notice Period; test method, frequency, evidence location, custodian & remediation route. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |
| **`D140-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (Architecture Review Board / `G-02` (for CII changes) (`TBC`)) & review record. | VP Engineering / CTO (`TBC`) / QA / Independent Security Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-140` baseline |

### D140-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-140-01` — **Technology Obsolescence & Product End-of-Life Management Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-140-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D140-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Technology Obsolescence & Product End-of-Life Management** (EoL Policy, Migration Path, Notice Period).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `140.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `140.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `140.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `140.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D140-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-140-01` — Subject Charter & Policy Approval Template (`D140-A`).
- `TPL-140-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-140-03` — Control Testing & Audit Evidence Sampling Checklist (`D140-F`).
- `TPL-140-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D140-J`).
- `TPL-140-05` — Data Entry & Review Record Form for *Technology Obsolescence & Product End-of-Life Management Master Register*.
- `TPL-140-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-140-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-140-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-140-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-140-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D140-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 85) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D140-C`) and maker-checker dry-run test verified (`D140-F`).
- [ ] Independent read-only assurance review (`QA / Independent Security Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **Architecture Review Board / `G-02` (for CII changes) (`TBC`)** (`D140-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-140`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_140 -->
<!-- DOC-BLOCK-END: DOC_140 -->

---
