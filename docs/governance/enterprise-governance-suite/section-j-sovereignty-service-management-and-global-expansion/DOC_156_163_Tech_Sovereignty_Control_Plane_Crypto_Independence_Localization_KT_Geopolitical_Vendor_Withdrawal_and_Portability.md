# GovShield AI Enterprise Governance Suite — Section J — Sovereignty, Service Management & Global Expansion
## Documents 156–163 (`GOVSHIELD-DOC-156` through `GOVSHIELD-DOC-163`)

| Document Control | Value |
| :--- | :--- |
| **Suite Section** | Section J — Sovereignty, Service Management & Global Expansion (`DOC-156`–`DOC-163`) |
| **Format Alignment** | Aligned verbatim to `GOVSHIELD-DOC-01`–`DOC-88` (Executive Summary, Capability Matrix, Mermaid Diagram, `SOURCE-ADDENDUM` `D-ADD.1`–`D-ADD.5`) |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; zero code edits) |
| **Evidence Baseline** | `UNVERIFIED — non-git workspace snapshot (inspection date 2027-01-01)` |
| **Cross-References** | `GOVSHIELD-GOV-00..01C`, `00_MASTER_88_DOCUMENT_INDEX`, `02_MASTER_D001_D275_INDEX`, `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER` |

### Section Governance & Traceability Architecture

```mermaid
flowchart LR
    %% Section J (156-163)
    UP["Upstream Baseline<br/>DOC-001 / 051 / 066 + Section Refs"]
    D156["DOC-156<br/>National Technology Sovereignty and ..."]
    D157["DOC-157<br/>Sovereign Cloud, Infrastructure and ..."]
    D158["DOC-158<br/>National Cryptographic Independenc..."]
    D159["DOC-159<br/>Strategic Technology Localization ..."]
    D160["DOC-160<br/>National Cybersecurity Technology ..."]
    D161["DOC-161<br/>Foreign Technology Dependency and Ge..."]
    D162["DOC-162<br/>National Cybersecurity Platform Co..."]
    D163["DOC-163<br/>Government Data and Technology Por..."]
    REG["Registers & Evidence Vault<br/>(D-ADD.1..D-ADD.4 | PROPOSE/TBC)"]
    GATE["Human Approval Gate<br/>(GATE-01..10 | AUTH-01..21)"]
    UP --> D156
    D156 --> D157
    D157 --> D158
    D158 --> D159
    D159 --> D160
    D160 --> D161
    D161 --> D162
    D162 --> D163
    D163 --> REG --> GATE
```

---

<!-- DOC-BLOCK-START: DOC_156 -->
## Document 156 — National Technology Sovereignty & Strategic Dependency Governance (`GOVSHIELD-DOC-156`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-156` (`DOC-156`, Deliverables: `D156-A`–`D156-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `100,575`–`100,661` |
| **Upstream Cross-References** | Documents 50, 6 |
| **Subject Scope** | Sovereignty Definition, Dependency Register, Board Reporting |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **National Technology Sovereignty & Strategic Dependency Governance** covering: *Sovereignty Definition, Dependency Register, Board Reporting*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-156-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-156-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-156-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_156 -->
## Source Specification Reconciliation Addendum — Document 156 (`DOC-156`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `100,575`–`100,661`). Internal specification title: *DOCUMENT 156 — National Technology Sovereignty & Strategic Dependency Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D156-ADD.1 Complete Sub-Deliverable Register (10 Items: `D156-A`–`D156-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D156-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **National Technology Sovereignty & Strategic Dependency Governance** (Sovereignty Definition, Dependency Register, Board Reporting); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 50, 6) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-C`** | Master Register | Authoritative inventory schema for National Technology Sovereignty & Strategic Dependency Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `156.1`–`156.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-F`** | Controls & Evidence | Preventive/detective/corrective controls for Sovereignty Definition, Dependency Register, Board Reporting; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |
| **`D156-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-156` baseline |

### D156-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-156-01` — **National Technology Sovereignty & Strategic Dependency Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-156-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D156-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **National Technology Sovereignty & Strategic Dependency Governance** (Sovereignty Definition, Dependency Register, Board Reporting).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `156.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `156.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `156.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `156.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `156.5` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `156.6` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `156.7` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `156.8` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D156-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-156-01` — Subject Charter & Policy Approval Template (`D156-A`).
- `TPL-156-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-156-03` — Control Testing & Audit Evidence Sampling Checklist (`D156-F`).
- `TPL-156-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D156-J`).
- `TPL-156-05` — Data Entry & Review Record Form for *National Technology Sovereignty & Strategic Dependency Governance Master Register*.
- `TPL-156-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-156-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-156-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-156-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-156-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D156-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 50, 6) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D156-C`) and maker-checker dry-run test verified (`D156-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D156-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-156`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_156 -->
<!-- DOC-BLOCK-END: DOC_156 -->

---

<!-- DOC-BLOCK-START: DOC_157 -->
## Document 157 — Sovereign Cloud, Infrastructure & Control-Plane Independence (`GOVSHIELD-DOC-157`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-157` (`DOC-157`, Deliverables: `D157-A`–`D157-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `100,662`–`100,740` |
| **Upstream Cross-References** | Documents 7 |
| **Subject Scope** | Control Plane In-Country, Exit Assurance, Vendor Independence |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Sovereign Cloud, Infrastructure & Control-Plane Independence** covering: *Control Plane In-Country, Exit Assurance, Vendor Independence*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-157-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-157-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-157-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_157 -->
## Source Specification Reconciliation Addendum — Document 157 (`DOC-157`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `100,662`–`100,740`). Internal specification title: *DOCUMENT 157 — Sovereign Cloud, Infrastructure & Control-Plane Independence*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D157-ADD.1 Complete Sub-Deliverable Register (10 Items: `D157-A`–`D157-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D157-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Sovereign Cloud, Infrastructure & Control-Plane Independence** (Control Plane In-Country, Exit Assurance, Vendor Independence); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 7) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-C`** | Master Register | Authoritative inventory schema for Sovereign Cloud, Infrastructure & Control-Plane Independence Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `157.1`–`157.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-F`** | Controls & Evidence | Preventive/detective/corrective controls for Control Plane In-Country, Exit Assurance, Vendor Independence; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |
| **`D157-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-157` baseline |

### D157-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-157-01` — **Sovereign Cloud, Infrastructure & Control-Plane Independence Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-157-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D157-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Sovereign Cloud, Infrastructure & Control-Plane Independence** (Control Plane In-Country, Exit Assurance, Vendor Independence).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `157.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `157.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `157.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `157.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D157-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-157-01` — Subject Charter & Policy Approval Template (`D157-A`).
- `TPL-157-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-157-03` — Control Testing & Audit Evidence Sampling Checklist (`D157-F`).
- `TPL-157-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D157-J`).
- `TPL-157-05` — Data Entry & Review Record Form for *Sovereign Cloud, Infrastructure & Control-Plane Independence Master Register*.
- `TPL-157-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-157-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-157-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-157-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-157-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D157-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 7) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D157-C`) and maker-checker dry-run test verified (`D157-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D157-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-157`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_157 -->
<!-- DOC-BLOCK-END: DOC_157 -->

---

<!-- DOC-BLOCK-START: DOC_158 -->
## Document 158 — National Cryptographic Independence & Key Sovereignty (`GOVSHIELD-DOC-158`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-158` (`DOC-158`, Deliverables: `D158-A`–`D158-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `100,741`–`100,827` |
| **Upstream Cross-References** | Documents 26 |
| **Subject Scope** | National Key Custody, Algorithm Independence, HSM নীতি |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **National Cryptographic Independence & Key Sovereignty** covering: *National Key Custody, Algorithm Independence, HSM নীতি*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-158-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-158-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-158-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_158 -->
## Source Specification Reconciliation Addendum — Document 158 (`DOC-158`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `100,741`–`100,827`). Internal specification title: *DOCUMENT 158 — National Cryptographic Independence & Key Sovereignty*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D158-ADD.1 Complete Sub-Deliverable Register (10 Items: `D158-A`–`D158-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D158-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **National Cryptographic Independence & Key Sovereignty** (National Key Custody, Algorithm Independence, HSM নীতি); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 26) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-C`** | Master Register | Authoritative inventory schema for National Cryptographic Independence & Key Sovereignty Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `158.1`–`158.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-F`** | Controls & Evidence | Preventive/detective/corrective controls for National Key Custody, Algorithm Independence, HSM নীতি; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |
| **`D158-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-158` baseline |

### D158-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-158-01` — **National Cryptographic Independence & Key Sovereignty Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-158-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D158-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **National Cryptographic Independence & Key Sovereignty** (National Key Custody, Algorithm Independence, HSM নীতি).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `158.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `158.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `158.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `158.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `158.5` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `158.6` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `158.7` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `158.8` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D158-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-158-01` — Subject Charter & Policy Approval Template (`D158-A`).
- `TPL-158-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-158-03` — Control Testing & Audit Evidence Sampling Checklist (`D158-F`).
- `TPL-158-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D158-J`).
- `TPL-158-05` — Data Entry & Review Record Form for *National Cryptographic Independence & Key Sovereignty Master Register*.
- `TPL-158-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-158-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-158-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-158-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-158-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D158-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 26) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D158-C`) and maker-checker dry-run test verified (`D158-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D158-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-158`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_158 -->
<!-- DOC-BLOCK-END: DOC_158 -->

---

<!-- DOC-BLOCK-START: DOC_159 -->
## Document 159 — Strategic Technology Localization & Domestic Capability Development (`GOVSHIELD-DOC-159`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-159` (`DOC-159`, Deliverables: `D159-A`–`D159-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `100,828`–`100,914` |
| **Upstream Cross-References** | Documents 10, 50 |
| **Subject Scope** | Localization Roadmap, Local Workforce, Supply Localisation |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Strategic Technology Localization & Domestic Capability Development** covering: *Localization Roadmap, Local Workforce, Supply Localisation*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-159-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-159-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-159-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_159 -->
## Source Specification Reconciliation Addendum — Document 159 (`DOC-159`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `100,828`–`100,914`). Internal specification title: *DOCUMENT 159 — Strategic Technology Localization & Domestic Capability Development*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D159-ADD.1 Complete Sub-Deliverable Register (10 Items: `D159-A`–`D159-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D159-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Strategic Technology Localization & Domestic Capability Development** (Localization Roadmap, Local Workforce, Supply Localisation); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 10, 50) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-C`** | Master Register | Authoritative inventory schema for Strategic Technology Localization & Domestic Capability Development Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `159.1`–`159.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-F`** | Controls & Evidence | Preventive/detective/corrective controls for Localization Roadmap, Local Workforce, Supply Localisation; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |
| **`D159-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-159` baseline |

### D159-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-159-01` — **Strategic Technology Localization & Domestic Capability Development Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-159-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D159-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Strategic Technology Localization & Domestic Capability Development** (Localization Roadmap, Local Workforce, Supply Localisation).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `159.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `159.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `159.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `159.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `159.5` operating procedure: Role design, competence, appointment, training and accountability.
- [ ] Chapter `159.6` operating procedure: Least privilege, screening, confidentiality and access lifecycle.
- [ ] Chapter `159.7` operating procedure: Fairness, privacy, due process, grievance and anti-retaliation safeguards.
- [ ] Chapter `159.8` operating procedure: Succession, continuity, key-person dependency and measurable effectiveness.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D159-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-159-01` — Subject Charter & Policy Approval Template (`D159-A`).
- `TPL-159-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-159-03` — Control Testing & Audit Evidence Sampling Checklist (`D159-F`).
- `TPL-159-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D159-J`).
- `TPL-159-05` — Data Entry & Review Record Form for *Strategic Technology Localization & Domestic Capability Development Master Register*.
- `TPL-159-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-159-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-159-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-159-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-159-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D159-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 10, 50) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D159-C`) and maker-checker dry-run test verified (`D159-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D159-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-159`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_159 -->
<!-- DOC-BLOCK-END: DOC_159 -->

---

<!-- DOC-BLOCK-START: DOC_160 -->
## Document 160 — National Cybersecurity Technology Transfer & Knowledge Retention (`GOVSHIELD-DOC-160`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-160` (`DOC-160`, Deliverables: `D160-A`–`D160-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `100,915`–`101,001` |
| **Upstream Cross-References** | Documents 10, 82 |
| **Subject Scope** | KT Plan, Government Capability Uptake, Retention Evidence |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **National Cybersecurity Technology Transfer & Knowledge Retention** covering: *KT Plan, Government Capability Uptake, Retention Evidence*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-160-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-160-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-160-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_160 -->
## Source Specification Reconciliation Addendum — Document 160 (`DOC-160`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `100,915`–`101,001`). Internal specification title: *DOCUMENT 160 — National Cybersecurity Technology Transfer & Knowledge Retention*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D160-ADD.1 Complete Sub-Deliverable Register (10 Items: `D160-A`–`D160-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D160-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **National Cybersecurity Technology Transfer & Knowledge Retention** (KT Plan, Government Capability Uptake, Retention Evidence); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 10, 82) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-C`** | Master Register | Authoritative inventory schema for National Cybersecurity Technology Transfer & Knowledge Retention Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `160.1`–`160.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-F`** | Controls & Evidence | Preventive/detective/corrective controls for KT Plan, Government Capability Uptake, Retention Evidence; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |
| **`D160-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-160` baseline |

### D160-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-160-01` — **National Cybersecurity Technology Transfer & Knowledge Retention Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-160-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D160-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **National Cybersecurity Technology Transfer & Knowledge Retention** (KT Plan, Government Capability Uptake, Retention Evidence).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `160.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `160.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `160.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `160.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `160.5` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `160.6` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `160.7` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `160.8` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D160-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-160-01` — Subject Charter & Policy Approval Template (`D160-A`).
- `TPL-160-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-160-03` — Control Testing & Audit Evidence Sampling Checklist (`D160-F`).
- `TPL-160-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D160-J`).
- `TPL-160-05` — Data Entry & Review Record Form for *National Cybersecurity Technology Transfer & Knowledge Retention Master Register*.
- `TPL-160-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-160-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-160-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-160-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-160-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D160-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 10, 82) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D160-C`) and maker-checker dry-run test verified (`D160-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D160-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-160`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_160 -->
<!-- DOC-BLOCK-END: DOC_160 -->

---

<!-- DOC-BLOCK-START: DOC_161 -->
## Document 161 — Foreign Technology Dependency & Geopolitical Exposure Assessment (`GOVSHIELD-DOC-161`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-161` (`DOC-161`, Deliverables: `D161-A`–`D161-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,002`–`101,088` |
| **Upstream Cross-References** | **Resolved (`XDOC-002`):** `DOC-056`, `DOC-156`, `DOC-168` *(original source text: `Documents 56, 113→(নতুন 113 নয়)` — `DOC-113` excluded as numbering collision)* |
| **Subject Scope** | Exposure Assessment, Substitution Plan, Scenario Analysis |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`REF_DISCREPANCY`):** **SOURCE CROSS-REFERENCE DISCREPANCY (HIGH):** Source prompt specifies `Upstream Documents 56, 113→(নতুন 113 নয়)`. In this D001–D275 collection, `DOC 113` is *Revenue Recognition, Billing & Financial Reporting* (unrelated to foreign tech dependency). Recommended reconciliation target: `DOC 56` + `DOC 156` (National Technology Sovereignty) + `DOC 168` (Country Risk & Sanctions). Recorded in Master Discrepancy Register — do NOT link to `DOC 113`.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Foreign Technology Dependency & Geopolitical Exposure Assessment** covering: *Exposure Assessment, Substitution Plan, Scenario Analysis*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-161-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-161-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-161-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_161 -->
## Source Specification Reconciliation Addendum — Document 161 (`DOC-161`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,002`–`101,088`). Internal specification title: *DOCUMENT 161 — Foreign Technology Dependency & Geopolitical Exposure Assessment*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D161-ADD.1 Complete Sub-Deliverable Register (10 Items: `D161-A`–`D161-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D161-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Foreign Technology Dependency & Geopolitical Exposure Assessment** (Exposure Assessment, Substitution Plan, Scenario Analysis); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (**Resolved (`XDOC-002`):** `DOC-056`, `DOC-156`, `DOC-168` *(original source text: `Documents 56, 113→(নতুন 113 নয়)` — `DOC-113` excluded as numbering collision)*) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-C`** | Master Register | Authoritative inventory schema for Foreign Technology Dependency & Geopolitical Exposure Assessment Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `161.1`–`161.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-F`** | Controls & Evidence | Preventive/detective/corrective controls for Exposure Assessment, Substitution Plan, Scenario Analysis; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |
| **`D161-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-161` baseline |

### D161-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-161-01` — **Foreign Technology Dependency & Geopolitical Exposure Assessment Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-161-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D161-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Foreign Technology Dependency & Geopolitical Exposure Assessment** (Exposure Assessment, Substitution Plan, Scenario Analysis).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `161.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `161.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `161.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `161.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `161.5` operating procedure: Trigger conditions, decision rights, scenario assumptions and escalation thresholds.
- [ ] Chapter `161.6` operating procedure: Continuity, asset/data/ip custody, obligations and stakeholder protection.
- [ ] Chapter `161.7` operating procedure: Dependency concentration, alternatives, recovery options and transition/exit controls.
- [ ] Chapter `161.8` operating procedure: Financial/legal consequences, evidence preservation and post-event assurance.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D161-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-161-01` — Subject Charter & Policy Approval Template (`D161-A`).
- `TPL-161-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-161-03` — Control Testing & Audit Evidence Sampling Checklist (`D161-F`).
- `TPL-161-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D161-J`).
- `TPL-161-05` — Data Entry & Review Record Form for *Foreign Technology Dependency & Geopolitical Exposure Assessment Master Register*.
- `TPL-161-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-161-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-161-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-161-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-161-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D161-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (**Resolved (`XDOC-002`):** `DOC-056`, `DOC-156`, `DOC-168` *(original source text: `Documents 56, 113→(নতুন 113 নয়)` — `DOC-113` excluded as numbering collision)*) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D161-C`) and maker-checker dry-run test verified (`D161-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D161-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-161`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_161 -->
<!-- DOC-BLOCK-END: DOC_161 -->

---

<!-- DOC-BLOCK-START: DOC_162 -->
## Document 162 — National Cybersecurity Platform Continuity Under Vendor Withdrawal (`GOVSHIELD-DOC-162`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-162` (`DOC-162`, Deliverables: `D162-A`–`D162-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,089`–`101,175` |
| **Upstream Cross-References** | Documents 11, 43 |
| **Subject Scope** | Continuity Plan, Escrow, Transition Assistance |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`OVERLAP_CLUSTER`):** Part of Exit/Continuity cluster (`DOC 146`, `DOC 162`, `DOC 169`, `DOC 178`). Links directly to `DOC 273` (Source Code & IP Escrow).

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **National Cybersecurity Platform Continuity Under Vendor Withdrawal** covering: *Continuity Plan, Escrow, Transition Assistance*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-162-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-162-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-162-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_162 -->
## Source Specification Reconciliation Addendum — Document 162 (`DOC-162`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,089`–`101,175`). Internal specification title: *DOCUMENT 162 — National Cybersecurity Platform Continuity Under Vendor Withdrawal*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D162-ADD.1 Complete Sub-Deliverable Register (10 Items: `D162-A`–`D162-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D162-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **National Cybersecurity Platform Continuity Under Vendor Withdrawal** (Continuity Plan, Escrow, Transition Assistance); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 11, 43) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-C`** | Master Register | Authoritative inventory schema for National Cybersecurity Platform Continuity Under Vendor Withdrawal Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `162.1`–`162.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-F`** | Controls & Evidence | Preventive/detective/corrective controls for Continuity Plan, Escrow, Transition Assistance; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |
| **`D162-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-162` baseline |

### D162-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-162-01` — **National Cybersecurity Platform Continuity Under Vendor Withdrawal Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-162-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D162-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **National Cybersecurity Platform Continuity Under Vendor Withdrawal** (Continuity Plan, Escrow, Transition Assistance).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `162.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `162.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `162.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `162.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Chapter `162.5` operating procedure: Trigger conditions, decision rights, scenario assumptions and escalation thresholds.
- [ ] Chapter `162.6` operating procedure: Continuity, asset/data/ip custody, obligations and stakeholder protection.
- [ ] Chapter `162.7` operating procedure: Dependency concentration, alternatives, recovery options and transition/exit controls.
- [ ] Chapter `162.8` operating procedure: Financial/legal consequences, evidence preservation and post-event assurance.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D162-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-162-01` — Subject Charter & Policy Approval Template (`D162-A`).
- `TPL-162-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-162-03` — Control Testing & Audit Evidence Sampling Checklist (`D162-F`).
- `TPL-162-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D162-J`).
- `TPL-162-05` — Data Entry & Review Record Form for *National Cybersecurity Platform Continuity Under Vendor Withdrawal Master Register*.
- `TPL-162-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-162-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-162-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-162-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-162-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D162-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 11, 43) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D162-C`) and maker-checker dry-run test verified (`D162-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D162-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-162`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_162 -->
<!-- DOC-BLOCK-END: DOC_162 -->

---

<!-- DOC-BLOCK-START: DOC_163 -->
## Document 163 — Government Data and Technology Portability Assurance (`GOVSHIELD-DOC-163`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-163` (`DOC-163`, Deliverables: `D163-A`–`D163-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `101,176`–`101,262` |
| **Upstream Cross-References** | Documents 6, 11 |
| **Subject Scope** | Portability Format, Exit Test, Verified Export |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Government Data and Technology Portability Assurance** covering: *Portability Format, Exit Test, Verified Export*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

- **Repository Evidence Anchor:** Helm overlays (`infrastructure/helm/govshield-platform/values*.yaml`, 12 files), mTLS & Ed25519 license verification in `services/ingest/`, schema migrations (`database/migrations/001`–`024`), role taxonomy (`GOVSHIELD-GOV-01B`: 41 proposed roles + 6 Track A + `agent_ingestor`) (**VERIFIED** artifacts). Multi-country regional control planes, sovereign HSM ceremonies, formal vendor-withdrawal escrows, and G2G treaty mappings are **PROPOSED** / **NOT IMPLEMENTED**.
- **Government–Vendor Boundary:** Sovereign technology decisions, key custody, data residency, G2G cooperation, sanctions compliance, and emergency service overrides remain strictly sovereign (`G-01`–`G-05`). Vendor provides portable artifacts, exit packs, and operational telemetry only.

### Verified Capability Assessment (Existing vs. Proposed)

| Capability Area | Current Status | Repository Evidence | Proposed Target Enhancement |
| :--- | :--- | :--- | :--- |
| **Sovereign Deployment Overlays (Air-Gap / Multi-DC)** | `VERIFIED` (manifests) | `infrastructure/helm/govshield-platform/values*.yaml` (12 files) | Live DC deployment & regional isolation verification |
| **mTLS & Ed25519 Offline License Verifier** | `VERIFIED` (code) | `services/ingest/` | FIPS HSM key ceremony & PQC roadmap (`TBC-GOV-14`/`15`) |
| **Vendor Withdrawal Escrow & Multi-Country Control Plane** | `NOT IMPLEMENTED` | No escrow deposit or regional plane in repo | Tripartite escrow + additive migration `029_*.sql` (`PROPOSED`) |

### Core Operating Framework, RACI & KPI/KRI Controls

| Governance Dimension | Specification |
| :--- | :--- |
| **Operational Custodian** | CISO / Cloud & Sovereignty Architect (`TBC`) |
| **Independent Assurance** | Independent Assessor (`I-01`–`I-03`) (strictly read-only per `ATEST-04` / `CCR-07`) |
| **Sovereign vs. Vendor Rule** | Government (`G-01`–`G-10`) holds **A/R** on sovereign mandate & risk acceptance; Vendor (`V-*`) executes operations & evidence compilation; zero standing `platform_superadmin` for `org_type=vendor`. |
| **Core Lifecycle** | `Phase 0` (Read-Only, Complete) → `Phase 1` (Legal/`TBC` Gate) → `Phase 2` (Registers & SOPs) → `Phase 3` (Additive Integration & Test) → `Phase 4` (5-Year Continuous Review) |

| Metric ID | KPI / KRI Name | Formula | Source | Cadence | Target | Escalation |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `KPI-163-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-163-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-163-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_163 -->
## Source Specification Reconciliation Addendum — Document 163 (`DOC-163`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `101,176`–`101,262`). Internal specification title: *DOCUMENT 163 — Government Data and Technology Portability Assurance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D163-ADD.1 Complete Sub-Deliverable Register (10 Items: `D163-A`–`D163-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D163-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Government Data and Technology Portability Assurance** (Portability Format, Exit Test, Verified Export); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 6, 11) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-C`** | Master Register | Authoritative inventory schema for Government Data and Technology Portability Assurance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `163.1`–`163.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-F`** | Controls & Evidence | Preventive/detective/corrective controls for Portability Format, Exit Test, Verified Export; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |
| **`D163-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-163` baseline |

### D163-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-163-01` — **Government Data and Technology Portability Assurance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-163-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D163-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Government Data and Technology Portability Assurance** (Portability Format, Exit Test, Verified Export).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `163.1` operating procedure: Architecture and asset inventory; lifecycle, ownership and technical decision authority.
- [ ] Chapter `163.2` operating procedure: Security-by-design, threat modelling, testing, release/change control and rollback.
- [ ] Chapter `163.3` operating procedure: Availability, resilience, capacity, backup/restore, portability and supplier dependencies.
- [ ] Chapter `163.4` operating procedure: Technical evidence, configuration baselines, exception handling and end-of-life controls.
- [ ] Chapter `163.5` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `163.6` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `163.7` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `163.8` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D163-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-163-01` — Subject Charter & Policy Approval Template (`D163-A`).
- `TPL-163-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-163-03` — Control Testing & Audit Evidence Sampling Checklist (`D163-F`).
- `TPL-163-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D163-J`).
- `TPL-163-05` — Data Entry & Review Record Form for *Government Data and Technology Portability Assurance Master Register*.
- `TPL-163-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-163-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-163-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-163-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-163-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D163-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 6, 11) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D163-C`) and maker-checker dry-run test verified (`D163-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D163-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-163`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_163 -->
<!-- DOC-BLOCK-END: DOC_163 -->

---
