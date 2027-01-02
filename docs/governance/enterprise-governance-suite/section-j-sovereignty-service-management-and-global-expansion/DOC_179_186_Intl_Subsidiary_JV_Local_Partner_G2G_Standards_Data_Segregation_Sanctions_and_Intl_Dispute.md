# GovShield AI Enterprise Governance Suite — Section J — Sovereignty, Service Management & Global Expansion
## Documents 179–186 (`GOVSHIELD-DOC-179` through `GOVSHIELD-DOC-186`)

| Document Control | Value |
| :--- | :--- |
| **Suite Section** | Section J — Sovereignty, Service Management & Global Expansion (`DOC-179`–`DOC-186`) |
| **Format Alignment** | Aligned verbatim to `GOVSHIELD-DOC-01`–`DOC-88` (Executive Summary, Capability Matrix, Mermaid Diagram, `SOURCE-ADDENDUM` `D-ADD.1`–`D-ADD.5`) |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; zero code edits) |
| **Evidence Baseline** | `UNVERIFIED — non-git workspace snapshot (inspection date 2027-01-01)` |
| **Cross-References** | `GOVSHIELD-GOV-00..01C`, `00_MASTER_88_DOCUMENT_INDEX`, `02_MASTER_D001_D275_INDEX`, `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER` |

### Section Governance & Traceability Architecture

```mermaid
flowchart LR
    %% Section J (179-186)
    UP["Upstream Baseline<br/>DOC-001 / 051 / 066 + Section Refs"]
    D179["DOC-179<br/>International Subsidiary Governance"]
    D180["DOC-180<br/>International Joint Venture and Cons..."]
    D181["DOC-181<br/>Country Representative and Local Par..."]
    D182["DOC-182<br/>International Government-to-Govern..."]
    D183["DOC-183<br/>International Cybersecurity Standa..."]
    D184["DOC-184<br/>Global Customer Data Segregation and..."]
    D185["DOC-185<br/>International Sanctions, Restricte..."]
    D186["DOC-186<br/>International Dispute, Jurisdictio..."]
    REG["Registers & Evidence Vault<br/>(D-ADD.1..D-ADD.4 | PROPOSE/TBC)"]
    GATE["Human Approval Gate<br/>(GATE-01..10 | AUTH-01..21)"]
    UP --> D179
    D179 --> D180
    D180 --> D181
    D181 --> D182
    D182 --> D183
    D183 --> D184
    D184 --> D185
    D185 --> D186
    D186 --> REG --> GATE
```

---

<!-- DOC-BLOCK-START: DOC_179 -->
## Document 179 — International Subsidiary Governance (`GOVSHIELD-DOC-179`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-179` (`DOC-179`, Deliverables: `D179-A`–`D179-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `102,502`–`102,580` |
| **Upstream Cross-References** | Documents 52 |
| **Subject Scope** | Subsidiary Board, Local Compliance, Reporting Line |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **International Subsidiary Governance** covering: *Subsidiary Board, Local Compliance, Reporting Line*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-179-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-179-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-179-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_179 -->
## Source Specification Reconciliation Addendum — Document 179 (`DOC-179`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `102,502`–`102,580`). Internal specification title: *DOCUMENT 179 — International Subsidiary Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D179-ADD.1 Complete Sub-Deliverable Register (10 Items: `D179-A`–`D179-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D179-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **International Subsidiary Governance** (Subsidiary Board, Local Compliance, Reporting Line); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 52) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-C`** | Master Register | Authoritative inventory schema for International Subsidiary Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `179.1`–`179.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-F`** | Controls & Evidence | Preventive/detective/corrective controls for Subsidiary Board, Local Compliance, Reporting Line; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |
| **`D179-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-179` baseline |

### D179-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-179-01` — **International Subsidiary Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-179-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D179-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **International Subsidiary Governance** (Subsidiary Board, Local Compliance, Reporting Line).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `179.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `179.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `179.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `179.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D179-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-179-01` — Subject Charter & Policy Approval Template (`D179-A`).
- `TPL-179-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-179-03` — Control Testing & Audit Evidence Sampling Checklist (`D179-F`).
- `TPL-179-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D179-J`).
- `TPL-179-05` — Data Entry & Review Record Form for *International Subsidiary Governance Master Register*.
- `TPL-179-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-179-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-179-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-179-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-179-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D179-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 52) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D179-C`) and maker-checker dry-run test verified (`D179-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D179-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-179`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_179 -->
<!-- DOC-BLOCK-END: DOC_179 -->

---

<!-- DOC-BLOCK-START: DOC_180 -->
## Document 180 — International Joint Venture & Consortium Management (`GOVSHIELD-DOC-180`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-180` (`DOC-180`, Deliverables: `D180-A`–`D180-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `102,581`–`102,659` |
| **Upstream Cross-References** | Documents 60 |
| **Subject Scope** | JV Governance, Deadlock, Profit Share, Exit |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **International Joint Venture & Consortium Management** covering: *JV Governance, Deadlock, Profit Share, Exit*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-180-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-180-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-180-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_180 -->
## Source Specification Reconciliation Addendum — Document 180 (`DOC-180`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `102,581`–`102,659`). Internal specification title: *DOCUMENT 180 — International Joint Venture & Consortium Management*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D180-ADD.1 Complete Sub-Deliverable Register (10 Items: `D180-A`–`D180-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D180-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **International Joint Venture & Consortium Management** (JV Governance, Deadlock, Profit Share, Exit); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 60) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-C`** | Master Register | Authoritative inventory schema for International Joint Venture & Consortium Management Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `180.1`–`180.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-F`** | Controls & Evidence | Preventive/detective/corrective controls for JV Governance, Deadlock, Profit Share, Exit; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |
| **`D180-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-180` baseline |

### D180-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-180-01` — **International Joint Venture & Consortium Management Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-180-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D180-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **International Joint Venture & Consortium Management** (JV Governance, Deadlock, Profit Share, Exit).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `180.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `180.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `180.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `180.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D180-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-180-01` — Subject Charter & Policy Approval Template (`D180-A`).
- `TPL-180-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-180-03` — Control Testing & Audit Evidence Sampling Checklist (`D180-F`).
- `TPL-180-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D180-J`).
- `TPL-180-05` — Data Entry & Review Record Form for *International Joint Venture & Consortium Management Master Register*.
- `TPL-180-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-180-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-180-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-180-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-180-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D180-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 60) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D180-C`) and maker-checker dry-run test verified (`D180-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D180-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-180`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_180 -->
<!-- DOC-BLOCK-END: DOC_180 -->

---

<!-- DOC-BLOCK-START: DOC_181 -->
## Document 181 — Country Representative & Local Partner Governance (`GOVSHIELD-DOC-181`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-181` (`DOC-181`, Deliverables: `D181-A`–`D181-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `102,660`–`102,736` |
| **Upstream Cross-References** | Documents 56, 62 |
| **Subject Scope** | Representative Agreement, Anti-Bribery, Performance |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Country Representative & Local Partner Governance** covering: *Representative Agreement, Anti-Bribery, Performance*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-181-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-181-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-181-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_181 -->
## Source Specification Reconciliation Addendum — Document 181 (`DOC-181`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `102,660`–`102,736`). Internal specification title: *DOCUMENT 181 — Country Representative & Local Partner Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D181-ADD.1 Complete Sub-Deliverable Register (10 Items: `D181-A`–`D181-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D181-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Country Representative & Local Partner Governance** (Representative Agreement, Anti-Bribery, Performance); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 56, 62) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-C`** | Master Register | Authoritative inventory schema for Country Representative & Local Partner Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `181.1`–`181.3`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-F`** | Controls & Evidence | Preventive/detective/corrective controls for Representative Agreement, Anti-Bribery, Performance; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |
| **`D181-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-181` baseline |

### D181-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-181-01` — **Country Representative & Local Partner Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-181-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D181-ADD.3 SOP, Playbook & Procedure Coverage Checklist (8 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Country Representative & Local Partner Governance** (Representative Agreement, Anti-Bribery, Performance).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `181.1` operating procedure: Scope definition, accountable ownership, lifecycle and decision authority.
- [ ] Chapter `181.2` operating procedure: Control design, evidence requirements, exception handling and independent validation.
- [ ] Chapter `181.3` operating procedure: Risk exposure, operational dependencies, reporting and continuous improvement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D181-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-181-01` — Subject Charter & Policy Approval Template (`D181-A`).
- `TPL-181-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-181-03` — Control Testing & Audit Evidence Sampling Checklist (`D181-F`).
- `TPL-181-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D181-J`).
- `TPL-181-05` — Data Entry & Review Record Form for *Country Representative & Local Partner Governance Master Register*.
- `TPL-181-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-181-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-181-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-181-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-181-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D181-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 56, 62) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D181-C`) and maker-checker dry-run test verified (`D181-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D181-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-181`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_181 -->
<!-- DOC-BLOCK-END: DOC_181 -->

---

<!-- DOC-BLOCK-START: DOC_182 -->
## Document 182 — International Government-to-Government Cooperation (`GOVSHIELD-DOC-182`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-182` (`DOC-182`, Deliverables: `D182-A`–`D182-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `102,737`–`102,823` |
| **Upstream Cross-References** | Documents 56 |
| **Subject Scope** | G2G MoU, Sovereignty শর্ত, Data Sharing |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **International Government-to-Government Cooperation** covering: *G2G MoU, Sovereignty শর্ত, Data Sharing*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-182-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-182-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-182-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_182 -->
## Source Specification Reconciliation Addendum — Document 182 (`DOC-182`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `102,737`–`102,823`). Internal specification title: *DOCUMENT 182 — International Government-to-Government Cooperation*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D182-ADD.1 Complete Sub-Deliverable Register (10 Items: `D182-A`–`D182-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D182-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **International Government-to-Government Cooperation** (G2G MoU, Sovereignty শর্ত, Data Sharing); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 56) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-C`** | Master Register | Authoritative inventory schema for International Government-to-Government Cooperation Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `182.1`–`182.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-F`** | Controls & Evidence | Preventive/detective/corrective controls for G2G MoU, Sovereignty শর্ত, Data Sharing; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |
| **`D182-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-182` baseline |

### D182-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-182-01` — **International Government-to-Government Cooperation Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-182-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D182-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **International Government-to-Government Cooperation** (G2G MoU, Sovereignty শর্ত, Data Sharing).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `182.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `182.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `182.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `182.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Chapter `182.5` operating procedure: Lawful basis, data/model ownership, provenance, purpose limitation and minimization.
- [ ] Chapter `182.6` operating procedure: Security classification, access, retention, transfer, deletion and evidence integrity.
- [ ] Chapter `182.7` operating procedure: Human oversight, explainability, fairness, contestability and safety where ai is in scope.
- [ ] Chapter `182.8` operating procedure: Assurance mapping, independent assessment, exceptions and certification-scope discipline.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D182-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-182-01` — Subject Charter & Policy Approval Template (`D182-A`).
- `TPL-182-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-182-03` — Control Testing & Audit Evidence Sampling Checklist (`D182-F`).
- `TPL-182-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D182-J`).
- `TPL-182-05` — Data Entry & Review Record Form for *International Government-to-Government Cooperation Master Register*.
- `TPL-182-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-182-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-182-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-182-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-182-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D182-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 56) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D182-C`) and maker-checker dry-run test verified (`D182-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D182-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-182`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_182 -->
<!-- DOC-BLOCK-END: DOC_182 -->

---

<!-- DOC-BLOCK-START: DOC_183 -->
## Document 183 — International Cybersecurity Standards Participation (`GOVSHIELD-DOC-183`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-183` (`DOC-183`, Deliverables: `D183-A`–`D183-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `102,824`–`102,910` |
| **Upstream Cross-References** | Documents 12 |
| **Subject Scope** | Standards Body Participation, Contribution Policy |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **International Cybersecurity Standards Participation** covering: *Standards Body Participation, Contribution Policy*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-183-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-183-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-183-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_183 -->
## Source Specification Reconciliation Addendum — Document 183 (`DOC-183`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `102,824`–`102,910`). Internal specification title: *DOCUMENT 183 — International Cybersecurity Standards Participation*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D183-ADD.1 Complete Sub-Deliverable Register (10 Items: `D183-A`–`D183-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D183-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **International Cybersecurity Standards Participation** (Standards Body Participation, Contribution Policy); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 12) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-C`** | Master Register | Authoritative inventory schema for International Cybersecurity Standards Participation Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `183.1`–`183.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-F`** | Controls & Evidence | Preventive/detective/corrective controls for Standards Body Participation, Contribution Policy; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |
| **`D183-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-183` baseline |

### D183-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-183-01` — **International Cybersecurity Standards Participation Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-183-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D183-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **International Cybersecurity Standards Participation** (Standards Body Participation, Contribution Policy).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `183.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `183.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `183.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `183.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Chapter `183.5` operating procedure: Lawful basis, data/model ownership, provenance, purpose limitation and minimization.
- [ ] Chapter `183.6` operating procedure: Security classification, access, retention, transfer, deletion and evidence integrity.
- [ ] Chapter `183.7` operating procedure: Human oversight, explainability, fairness, contestability and safety where ai is in scope.
- [ ] Chapter `183.8` operating procedure: Assurance mapping, independent assessment, exceptions and certification-scope discipline.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D183-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-183-01` — Subject Charter & Policy Approval Template (`D183-A`).
- `TPL-183-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-183-03` — Control Testing & Audit Evidence Sampling Checklist (`D183-F`).
- `TPL-183-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D183-J`).
- `TPL-183-05` — Data Entry & Review Record Form for *International Cybersecurity Standards Participation Master Register*.
- `TPL-183-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-183-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-183-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-183-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-183-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D183-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 12) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D183-C`) and maker-checker dry-run test verified (`D183-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D183-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-183`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_183 -->
<!-- DOC-BLOCK-END: DOC_183 -->

---

<!-- DOC-BLOCK-START: DOC_184 -->
## Document 184 — Global Customer Data Segregation & Regional Control-Plane Governance (`GOVSHIELD-DOC-184`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-184` (`DOC-184`, Deliverables: `D184-A`–`D184-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `102,911`–`102,997` |
| **Upstream Cross-References** | Documents 6, 7 |
| **Subject Scope** | Tenant ও Region Isolation, Control Plane Residency |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

> **Cross-Document Note (`CROSS_LINK`):** Repo `database/migrations/` RLS isolation policies & Helm per-deployment overlays (`infrastructure/helm/govshield-platform/values*.yaml`) provide architectural baseline only; multi-country regional control-plane segregation is `PROPOSED` / `NOT IMPLEMENTED`.

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **Global Customer Data Segregation & Regional Control-Plane Governance** covering: *Tenant ও Region Isolation, Control Plane Residency*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-184-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-184-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-184-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_184 -->
## Source Specification Reconciliation Addendum — Document 184 (`DOC-184`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `102,911`–`102,997`). Internal specification title: *DOCUMENT 184 — Global Customer Data Segregation & Regional Control-Plane Governance*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D184-ADD.1 Complete Sub-Deliverable Register (10 Items: `D184-A`–`D184-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D184-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **Global Customer Data Segregation & Regional Control-Plane Governance** (Tenant ও Region Isolation, Control Plane Residency); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 6, 7) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-C`** | Master Register | Authoritative inventory schema for Global Customer Data Segregation & Regional Control-Plane Governance Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `184.1`–`184.8`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-F`** | Controls & Evidence | Preventive/detective/corrective controls for Tenant ও Region Isolation, Control Plane Residency; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |
| **`D184-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-184` baseline |

### D184-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-184-01` — **Global Customer Data Segregation & Regional Control-Plane Governance Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-184-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D184-ADD.3 SOP, Playbook & Procedure Coverage Checklist (13 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **Global Customer Data Segregation & Regional Control-Plane Governance** (Tenant ও Region Isolation, Control Plane Residency).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `184.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `184.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `184.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `184.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Chapter `184.5` operating procedure: Lawful basis, data/model ownership, provenance, purpose limitation and minimization.
- [ ] Chapter `184.6` operating procedure: Security classification, access, retention, transfer, deletion and evidence integrity.
- [ ] Chapter `184.7` operating procedure: Human oversight, explainability, fairness, contestability and safety where ai is in scope.
- [ ] Chapter `184.8` operating procedure: Assurance mapping, independent assessment, exceptions and certification-scope discipline.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D184-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-184-01` — Subject Charter & Policy Approval Template (`D184-A`).
- `TPL-184-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-184-03` — Control Testing & Audit Evidence Sampling Checklist (`D184-F`).
- `TPL-184-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D184-J`).
- `TPL-184-05` — Data Entry & Review Record Form for *Global Customer Data Segregation & Regional Control-Plane Governance Master Register*.
- `TPL-184-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-184-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-184-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-184-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-184-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D184-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 6, 7) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D184-C`) and maker-checker dry-run test verified (`D184-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D184-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-184`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_184 -->
<!-- DOC-BLOCK-END: DOC_184 -->

---

<!-- DOC-BLOCK-START: DOC_185 -->
## Document 185 — International Sanctions, Restricted Party & Counterparty Screening (`GOVSHIELD-DOC-185`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-185` (`DOC-185`, Deliverables: `D185-A`–`D185-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `102,998`–`103,076` |
| **Upstream Cross-References** | Documents 62 |
| **Subject Scope** | Screening List, Escalation, Record Keeping |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **International Sanctions, Restricted Party & Counterparty Screening** covering: *Screening List, Escalation, Record Keeping*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-185-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-185-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-185-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_185 -->
## Source Specification Reconciliation Addendum — Document 185 (`DOC-185`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `102,998`–`103,076`). Internal specification title: *DOCUMENT 185 — International Sanctions, Restricted Party & Counterparty Screening*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D185-ADD.1 Complete Sub-Deliverable Register (10 Items: `D185-A`–`D185-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D185-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **International Sanctions, Restricted Party & Counterparty Screening** (Screening List, Escalation, Record Keeping); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 62) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-C`** | Master Register | Authoritative inventory schema for International Sanctions, Restricted Party & Counterparty Screening Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `185.1`–`185.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-F`** | Controls & Evidence | Preventive/detective/corrective controls for Screening List, Escalation, Record Keeping; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |
| **`D185-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-185` baseline |

### D185-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-185-01` — **International Sanctions, Restricted Party & Counterparty Screening Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-185-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D185-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **International Sanctions, Restricted Party & Counterparty Screening** (Screening List, Escalation, Record Keeping).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `185.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `185.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `185.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `185.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D185-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-185-01` — Subject Charter & Policy Approval Template (`D185-A`).
- `TPL-185-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-185-03` — Control Testing & Audit Evidence Sampling Checklist (`D185-F`).
- `TPL-185-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D185-J`).
- `TPL-185-05` — Data Entry & Review Record Form for *International Sanctions, Restricted Party & Counterparty Screening Master Register*.
- `TPL-185-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-185-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-185-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-185-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-185-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D185-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 62) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D185-C`) and maker-checker dry-run test verified (`D185-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D185-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-185`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_185 -->
<!-- DOC-BLOCK-END: DOC_185 -->

---

<!-- DOC-BLOCK-START: DOC_186 -->
## Document 186 — International Dispute, Jurisdiction & Governing-Law Management (`GOVSHIELD-DOC-186`)

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-186` (`DOC-186`, Deliverables: `D186-A`–`D186-J`) |
| **Source Reference** | `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`), lines `103,077`–`103,155` |
| **Upstream Cross-References** | Documents 73 |
| **Subject Scope** | Governing Law, Arbitration Seat, Enforcement |
| **Version / Status** | `2.0.0` — `PROPOSED` (Phase 0 Read-Only Governance Baseline; aligned to `DOC-001`–`088` format) |
| **Classification** | `RESTRICTED — SOVEREIGNTY / SERVICE DELIVERY` |
| **Accountable Owner / Approver** | G-02 / Sovereign Programme Lead (`TBC`) / NCA / Competent Ministry (`G-01`/`G-02`) |
| **Effective Date / Review** | `TBC` (pending `GATE` written approval) / Annual + event-driven |

### Executive Summary
This specification establishes an auditable, evidence-led governance and operating framework for **International Dispute, Jurisdiction & Governing-Law Management** covering: *Governing Law, Arbitration Seat, Enforcement*. Consistent with `GOVSHIELD-DOC-01` through `GOVSHIELD-DOC-88`, **only inspectable repository capabilities are classified as `VERIFIED`**; unbuilt systems, unratified policies, legal obligations, financial values, SLAs, and third-party certifications remain explicitly tagged `PROPOSED`, `NOT IMPLEMENTED`, `UNVERIFIED`, or `TBC`.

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
| `KPI-186-01` | Sovereign Portability / Export Test Pass Rate | `(Successful exit/export drills / Scheduled drills) × 100` | Portability Test Log (`TBC`) | Semi-Annual | `TBC` | Escalate failed restore/export to `G-02` |
| `KPI-186-02` | Critical Dependency Substitution Readiness | `(Critical foreign/vendor deps with approved substitution plan / Total critical deps) × 100` | Dependency Register | Quarterly | `TBC` | Mandatory mitigation plan if unmapped |
| `KPI-186-03` | Service Catalogue / SLA Evidence Completeness | `(Active services with current acceptance & owner record / Total active services) × 100` | Service Catalogue | Quarterly | `TBC` | Hold acceptance sign-off on incomplete pack |

<!-- SOURCE-ADDENDUM-START: DOC_186 -->
## Source Specification Reconciliation Addendum — Document 186 (`DOC-186`)

> **Provenance:** Reconciled directly from `GovShield_AI_Complete_Master_Prompt_Collection_D001-D275_cfda1915.md` — Part III (`111–275`) (lines `103,077`–`103,155`). Internal specification title: *DOCUMENT 186 — International Dispute, Jurisdiction & Governing-Law Management*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D186-ADD.1 Complete Sub-Deliverable Register (10 Items: `D186-A`–`D186-J`)

| Sub-ID | Required Sub-Deliverable | Tailored Content & Scope | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`D186-A`** | Charter / Policy | Subject-specific governance charter & binding policy principles for **International Dispute, Jurisdiction & Governing-Law Management** (Governing Law, Arbitration Seat, Enforcement); separates law, contract, voluntary standard & policy. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-B`** | Operating Model | Scope boundaries, lifecycle stages, upstream (Documents 73) & downstream interfaces, service boundaries & authority limits. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-C`** | Master Register | Authoritative inventory schema for International Dispute, Jurisdiction & Governing-Law Management Master Register, obligation/requirement register, decision and approval register with stable IDs, owner, dates & legal-hold flags. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-D`** | Framework / Methodology | Decision criteria, workflow, escalation paths, exception/waiver lifecycle & verification rules mapped to Chapters `186.1`–`186.4`. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-E`** | Responsibility Matrix | RACI, decision rights, RBAC/ABAC mapping (`GOVSHIELD-GOV-01B`: 41 proposed + 6 Track A + `agent_ingestor`) & Government–Vendor split. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-F`** | Controls & Evidence | Preventive/detective/corrective controls for Governing Law, Arbitration Seat, Enforcement; test method, frequency, evidence location, custodian & remediation route. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-G`** | KPI/KRI & Reporting | Metric formulas, source systems, reporting cadence, `TBC` thresholds (zero invented achieved values) & dashboard spec. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-H`** | Risk & Gap Assessment | Inherent/residual risks, Phase 0 repo gaps, cross-document overlaps/conflicts & residual-risk acceptance authority. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-I`** | Phased Roadmap | Phase 0 (complete) → Phase 1 (approval gate) → Phase 2–4 (five-year outlook, dependencies, resources & exit criteria). | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |
| **`D186-J`** | Approval & Acceptance Pack | Decisions required, unresolved `TBC` items, conditions precedent, rollback/exit plan, approver (NCA / Competent Ministry (`G-01`/`G-02`)) & review record. | G-02 / Sovereign Programme Lead (`TBC`) / Independent Assessor (`I-01`–`I-03`) | `PROPOSED` | Mapped to `DOC-186` baseline |

### D186-ADD.2 Mandatory Governance Registers, Inventories & Matrices (10 Captured)

- `REG-186-01` — **International Dispute, Jurisdiction & Governing-Law Management Master Register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-02` — **obligation/requirement register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-03` — **decision and approval register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-04` — **risk and issue register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-05` — **control and evidence register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-06` — **exception/deviation register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-07` — **dependency/interface register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-08` — **KPI/KRI register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-09` — **corrective-action register** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*
- `REG-186-10` — **and (10) review/change history** *(Schema `PROPOSED`; population `NOT IMPLEMENTED`; retain/hold per `024_forensic_legal_holds.sql`)*

### D186-ADD.3 SOP, Playbook & Procedure Coverage Checklist (9 Captured)

- [ ] Scope initiation, authority confirmation, and stakeholder notification for **International Dispute, Jurisdiction & Governing-Law Management** (Governing Law, Arbitration Seat, Enforcement).
- [ ] Phase 0 read-only evidence collection and classification (`VERIFIED` / `PARTIALLY VERIFIED` / `PROPOSED` / `UNVERIFIED` / `NOT IMPLEMENTED` / `BLOCKED` / `TBC` / `NOT APPLICABLE`).
- [ ] Chapter `186.1` operating procedure: Government mandate, agency authority and government–vendor boundary.
- [ ] Chapter `186.2` operating procedure: Public-sector accountability, transparency, accessibility and service outcomes.
- [ ] Chapter `186.3` operating procedure: Contractual obligations, procurement integrity, official correspondence and audit evidence.
- [ ] Chapter `186.4` operating procedure: Sovereign decision rights, escalation, inter-agency coordination and public-value measurement.
- [ ] Maker-checker review, exception/waiver intake with mandatory expiry date, and escalation path.
- [ ] Periodic control effectiveness test, evidence hashing/archival, and legal-hold preservation check (`024_forensic_legal_holds.sql`).
- [ ] Post-incident / post-audit CAPA remediation tracking and Management Review reporting.

### D186-ADD.4 Operational Templates, Forms & Checklists (10 Captured)

- `TPL-186-01` — Subject Charter & Policy Approval Template (`D186-A`).
- `TPL-186-02` — Exception, Waiver & Deviation Request Form (with expiry & compensating control).
- `TPL-186-03` — Control Testing & Audit Evidence Sampling Checklist (`D186-F`).
- `TPL-186-04` — Approval Gate & Conditions Precedent Sign-Off Sheet (`D186-J`).
- `TPL-186-05` — Data Entry & Review Record Form for *International Dispute, Jurisdiction & Governing-Law Management Master Register*.
- `TPL-186-06` — Data Entry & Review Record Form for *obligation/requirement register*.
- `TPL-186-07` — Data Entry & Review Record Form for *decision and approval register*.
- `TPL-186-08` — Data Entry & Review Record Form for *risk and issue register*.
- `TPL-186-09` — Data Entry & Review Record Form for *control and evidence register*.
- `TPL-186-10` — Data Entry & Review Record Form for *exception/deviation register*.

### D186-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (7 Captured)

- [ ] Upstream dependency reconciliation completed (Documents 73) with zero silent overwrites.
- [ ] Qualified legal / statutory counsel review completed for jurisdictional items (`LEG-01`–`08`).
- [ ] All unresolved `TBC` thresholds, SLAs, retention windows, and owner assignments ratified in `03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md`.
- [ ] Baseline registers populated (`D186-C`) and maker-checker dry-run test verified (`D186-F`).
- [ ] Independent read-only assurance review (`Independent Assessor (`I-01`–`I-03`)`) recorded without open Critical findings.
- [ ] Explicit written authorization signed by **NCA / Competent Ministry (`G-01`/`G-02`)** (`D186-J`) before any implementation, migration, deployment, or public claim.
- [ ] Public-facing statements cross-checked under **`DOC-259` No-Overclaim Policy** (`VERIFIED` evidence link required).

> **Non-Claim Safeguard (`DOC-186`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, ISO 22301, ISO/IEC 42001, EFQM recognition, PQC readiness, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_186 -->
<!-- DOC-BLOCK-END: DOC_186 -->

---
