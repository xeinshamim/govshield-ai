# GovShield AI — Approval, Legal Review & `TBC` Decision Register (`D001`–`D275`)

| Document Control Field | Value |
| :--- | :--- |
| **Register ID** | `GOVSHIELD-EG-APPROVAL-275` |
| **Version** | `1.1.0` |
| **Status** | `AWAITING WRITTEN HUMAN SIGN-OFF` (Zero fabricated approvals or legal opinions) |
| **Scope** | All 275 governance specifications (`DOC-001`–`DOC-275`) across Sections A–N (`GOVSHIELD-GOV-00..01C` + `DOC-002`–`DOC-275`) |
| **Evidence Baseline** | `Verified repository state (2027-01-01): 31 migrations (001–016 protected + 017–031 additive) + 7 rollbacks, 98 FastAPI routes / 80 unique paths` |
| **Classification** | `RESTRICTED — GOVERNANCE APPROVAL & LEGAL REVIEW PACK` |
| **Authority Rule** | No policy, schema migration, API route, deployment, procurement, legal commitment, or public representation is effective until the named competent authority signs below in writing. |

---

## 1. Consolidated Sign-Off Matrix (Sovereign, Board, Legal & Assurance)

> **Integrity Notice:** Every signature block below is intentionally **blank (`AWAITING SIGNATURE`)**. No AI engine, vendor, or automated script may mark these approved or execute sovereign actions (`AUTH-01`–`AUTH-21`).

| Gate ID | Governance Scope | Docs Covered | Required Approving Authority | Conditions Precedent | Signature / Ref | Date | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **`GATE-01`** | National Mandate, Command Authority & Sovereign Boundaries | `DOC-001`, `014`, `016`, `109`, `165` | `G-01` / `G-02` (NCA / Ministry) | Legal statutory basis confirmed; non-delegable vendor boundary verified | `________________` | `TBC` | `PENDING` |
| **`GATE-02`** | Corporate Board Charter, Executive Rights & DoA Thresholds | `DOC-051`, `064`, `066`, `072`, `089`–`091` | Board of Directors Chair (`TBC`) | Single consolidated DoA threshold table ratified (`XDOC-003`) | `________________` | `TBC` | `PENDING` |
| **`GATE-03`** | Financial Controls, Treasury, Deal Desk, Tax & Insurance | `DOC-033`, `053`, `074`–`075`, `111`–`133` | CFO / Audit Committee / `G-05` (public funds) | Statutory tax/audit counsel review; dual maker-checker sign-off | `________________` | `TBC` | `PENDING` |
| **`GATE-04`** | Secure SDLC, Product Liability, Recall, EoL & Resilience | `DOC-015`, `019`, `024`, `028`, `035`, `041`, `134`–`155` | CTO / CISO / `G-02` (CII recalls) | Verified CI/CD gate rules; recall escalation SLA ratified | `________________` | `TBC` | `PENDING` |
| **`GATE-05`** | Sovereignty, Control-Plane, Crypto, Exit & G2G Operations | `DOC-006`–`007`, `026`, `156`–`186` | `G-01` / `G-02` / Sovereignty Architect | `XDOC-002` redirect confirmed (`DOC-161` → `056/156/168`); escrow terms drafted | `________________` | `TBC` | `PENDING` |
| **`GATE-06`** | Workforce, Insider Risk, Physical Security (`077+193`) & Privacy | `DOC-025`, `044`, `077`, `080`, `187`–`208` | HR / CISO / DPO / Legal Counsel | Confidentiality barriers (`DOC-199`); `024_forensic_legal_holds.sql` disposal gate | `________________` | `TBC` | `PENDING` |
| **`GATE-07`** | Responsible AI, Kill-Switch & Standards Certification Scope | `DOC-005`, `009`, `040`, `209`–`225` | AI Oversight Committee / `G-02` / `I-01` | Zero autonomous sovereign AI actions; no uncertified claims | `________________` | `TBC` | `PENDING` |
| **`GATE-08`** | Intelligence, PQC, Bug Bounty, Localization & Public Claims | `DOC-013`, `045`, `061`, `226`–`259` | Exec Committee / Legal / `G-02` | `DOC-259` No-Overclaim policy enforced across public surfaces | `________________` | `TBC` | `PENDING` |
| **`GATE-09`** | Portfolio, M&A, Insolvency, Maintenance Fund & Legacy | `DOC-050`, `055`, `067`, `260`–`275` | Board / CFO / `G-01` (sovereign continuity) | Ring-fenced escrow/continuity fund structure legally vetted | `________________` | `TBC` | `PENDING` |
| **`GATE-10`** | Independent Read-Only Assurance Readiness Attestation | All (`DOC-001`–`275`) | `I-01`–`I-03` (Independent Auditor) | Access locked strictly read-only (`ATEST-04`, `CCR-07`) | `________________` | `TBC` | `PENDING` |

---

## 2. Bangladesh & Jurisdictional Legal Counsel Review Brief

Submit the items below to **qualified legal counsel** before authorizing Phase 2 execution or any Government-facing representation:

| Brief ID | Legal Question Requiring Written Opinion | Affected Docs | Current Assumption | Required Output | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **`LEG-01`** | Statutory authority of NCA / host agency to mandate telemetry ingestion, issue cross-agency warrants, and enforce CII directives under applicable Bangladesh cybersecurity law. | `DOC-001`, `012`, `014`, `016`, `109`, `165` | `PROPOSED` (do not cite unverified statute text) | Signed Legal Memo + Statutory Citation Matrix | `TBC` |
| **`LEG-02`** | Corporate entity structure, Board fiduciary duties, committee quorum, and Bangladesh Companies Act obligations for Vendor vs. SPV/JV entities. | `DOC-051`, `052`, `089`–`091`, `179`–`180` | `TBC` (entity not verified in repo) | Incorporation & Governance Opinion | `TBC` |
| **`LEG-03`** | Personal data protection, statutory breach notification clocks, DSAR timelines, cross-border data transfer rules, and lawful interception boundaries. | `DOC-006`, `166`, `201`–`205`, `208` | `TBC` (timelines unverified) | Privacy & Cross-Border Transfer Memo | `TBC` |
| **`LEG-04`** | Forensic evidence admissibility, judicial legal holds (`024_forensic_legal_holds.sql`), retention schedules, and chain-of-custody standards in court. | `DOC-009`, `080`, `100`, `101`, `205` | `PROPOSED` (technical table exists) | Evidentiary Admissibility & Retention Schedule | `TBC` |
| **`LEG-05`** | Public Procurement Rules (PPR), tender compliance, conflict-of-interest, anti-corruption, and public-fund accountability rules. | `DOC-011`, `056`, `072`, `106`–`107`, `119`, `167` | `TBC` | Procurement Compliance Opinion | `TBC` |
| **`LEG-06`** | Liability caps, sovereign immunity, product/AI liability, indemnification, cyber/E&O/D&O insurance adequacy, and safe-harbour language for VDP/Bug Bounty. | `DOC-073`, `074`, `124`, `126`–`133`, `139`, `148`, `150`, `239` | `TBC` | Model Contract Clauses & Safe-Harbour Text | `TBC` |
| **`LEG-07`** | Export controls, dual-use cryptography restrictions, sanctions screening, and foreign jurisdiction governing-law clauses. | `DOC-102`, `116`, `168`, `185`, `186` | `TBC` | Trade & Sanctions Compliance Policy | `TBC` |
| **`LEG-08`** | IP ownership (Vendor platform IP vs. Government 100% data/rules/evidence ownership), OSS license obligations, AI training-data rights, and source-code escrow enforceability. | `DOC-081`, `137`, `139`, `213`–`214`, `233`, `273` | `PROPOSED` (policy rule documented) | IP & Escrow Legal Opinion + Tripartite Draft | `TBC` |

---

## 3. Master `TBC` Decision & Threshold Register (`TBC-GOV-01`–`TBC-GOV-32`)

| TBC ID | Unresolved Decision / Threshold | Governing Docs | Owner | Target Gate | Status |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `TBC-GOV-01` | Exact Board size, independent director ratio, and committee consolidation | `DOC-089` | Board Chair (`TBC`) | `GATE-02` | `TBC` |
| `TBC-GOV-02` | Single Delegation of Authority (DoA) monetary approval tiers (BDT/USD) | `DOC-091`, `064`, `072` | Board / CFO (`TBC`) | `GATE-02` | `TBC` |
| `TBC-GOV-03` | Incompatible dual-hatting matrix (CEO/CTO/CISO/DPO/Audit) | `DOC-090`, `201` | Board / `G-01` | `GATE-02` | `TBC` |
| `TBC-GOV-04` | Official sovereign hosting region, DC tier & DR site locations | `DOC-007`, `143`, `157` | `G-01` / `G-02` | `GATE-05` | `TBC` |
| `TBC-GOV-05` | Formal national RTO / RPO / EPS / uptime SLA targets | `DOC-004`, `015`, `041`, `147`, `175` | `G-02` / CTO | `GATE-04` | `TBC` |
| `TBC-GOV-06` | Vulnerability remediation SLAs by severity (Critical/High/Medium/Low) | `DOC-024`, `138`, `239` | CISO / `G-02` | `GATE-04` | `TBC` |
| `TBC-GOV-07` | Emergency product recall & CII withdrawal notice/approval clock | `DOC-149`, `154` | CTO / `G-02` | `GATE-04` | `TBC` |
| `TBC-GOV-08` | Software EoL minimum notice window & extended security support period | `DOC-140`, `153`, `178` | VP Eng / `G-02` | `GATE-04` | `TBC` |
| `TBC-GOV-09` | Warranty term, service credit cap, and liability cap formula | `DOC-124`, `133`, `150` | Legal / CFO | `GATE-03` | `TBC` |
| `TBC-GOV-10` | Cyber, PI/E&O, D&O, and Product Liability insurance policy limits | `DOC-126`–`132` | CFO / Risk Lead | `GATE-03` | `TBC` |
| `TBC-GOV-11` | Annual budget envelope, variance re-forecast trigger (%) & liquidity reserve | `DOC-033`, `075`, `111`–`112` | CFO / Board | `GATE-03` | `TBC` |
| `TBC-GOV-12` | Sales pricing authority floor, discount cap & channel commission rules | `DOC-114`, `118`, `120`–`121` | CFO / Commercial Lead | `GATE-03` | `TBC` |
| `TBC-GOV-13` | Customer credit limits, payment terms & default suspension policy | `DOC-122`, `123` | CFO | `GATE-03` | `TBC` |
| `TBC-GOV-14` | Sovereign cryptographic key custody model & HSM ceremony quorum (`M`-of-`N`) | `DOC-026`, `158`, `207` | `G-02` / CISO | `GATE-05` | `TBC` |
| `TBC-GOV-15` | Post-Quantum Cryptography (PQC) target algorithm suite & migration year | `DOC-235` | CISO / Crypto Lead | `GATE-08` | `TBC` |
| `TBC-GOV-16` | Source-code escrow agent, deposit cadence & release trigger events | `DOC-162`, `273` | Legal / `G-01` | `GATE-05` | `TBC` |
| `TBC-GOV-17` | Ring-fenced long-term maintenance fund sizing & custody bank mandate | `DOC-271` | CFO / `G-01` | `GATE-09` | `TBC` |
| `TBC-GOV-18` | Data retention schedules per class (telemetry, audit, HR, financial, forensic) | `DOC-080`, `205` | Legal / DPO / `G-02` | `GATE-06` | `TBC` |
| `TBC-GOV-19` | Statutory data breach & incident notification deadlines (hours/days) | `DOC-014`, `154`, `204` | Legal / DPO / `G-02` | `GATE-06` | `TBC` |
| `TBC-GOV-20` | DSAR response SLA, identity-verification rule & exception list | `DOC-202` | DPO / Legal | `GATE-06` | `TBC` |
| `TBC-GOV-21` | Cross-border transfer adequacy list & approved supplementary controls | `DOC-166`, `184`, `203` | `G-02` / DPO | `GATE-05` | `TBC` |
| `TBC-GOV-22` | Personnel vetting / security clearance tiers & re-vetting intervals | `DOC-044`, `192`, `195` | HR / CISO / `G-02` | `GATE-06` | `TBC` |
| `TBC-GOV-23` | Physical facility security zone tiers & CCTV retention duration (`DOC-077+193`) | `DOC-077`, `193`, `194` | Corporate Security | `GATE-06` | `TBC` |
| `TBC-GOV-24` | Executive incapacity trigger criteria & temporary delegation duration | `DOC-187`, `270` | Board / Legal | `GATE-09` | `TBC` |
| `TBC-GOV-25` | AI risk classification tiers, fairness metrics & human-oversight threshold | `DOC-009`, `209`–`212`, `215` | AI Committee / `G-02` | `GATE-07` | `TBC` |
| `TBC-GOV-26` | External certification priority order & budget (`ISO 27001`/`SOC 2`/`22301`/`42001`) | `DOC-005`, `217`–`225` | CISO / CFO / Board | `GATE-07` | `TBC` |
| `TBC-GOV-27` | Bug bounty scope, safe-harbour terms & monetary reward bands | `DOC-239` | CISO / Legal / CFO | `GATE-08` | `TBC` |
| `TBC-GOV-28` | ISAC threat-sharing TLP handling rules & bilateral MoU templates | `DOC-013`, `245` | `G-02` / CTI Lead | `GATE-08` | `TBC` |
| `TBC-GOV-29` | Bilingual (Bangla/English) official terminology glossary & sign-off owner | `DOC-252`, `253` | Comms / `G-02` | `GATE-08` | `TBC` |
| `TBC-GOV-30` | Target WCAG conformance level & independent accessibility audit cadence | `DOC-254`, `255` | Product / QA | `GATE-08` | `TBC` |
| `TBC-GOV-31` | Public claims evidence review SLA & retraction escalation owner | `DOC-259` | Legal / Exec Committee | `GATE-08` | `TBC` |
| `TBC-GOV-32` | Strategic wind-down / insolvency continuity duration & creditor priority plan | `DOC-267`, `268`, `275` | Board / Legal / `G-01` | `GATE-09` | `TBC` |

---

## 4. Document Change & Resolution Record

- **`2027-01-01` (`v1.0.0`):** Created initial consolidated approval, legal review brief, and `TBC-GOV-01`–`32` decision register. Confirmed **`XDOC-001`** (`DOC-193` merged into `DOC-077`), **`XDOC-002`** (`DOC-161` upstream `113→(নতুন 113 নয়)` redirected to `DOC-056`, `DOC-156`, `DOC-168`), and **`XDOC-016`** (Part I mathematical token-bag parity verified). **Zero approvals forged.**
- **`2027-01-01` (`v1.1.0`):** Refreshed evidence baseline to note completed `M1`–`M7` software modules, migrations `025`–`031` + 7 guarded `DOWN` rollback scripts, `apps/console/` panel, and Track B preview mirror/tests. All **`GATE-01`–`10`**, **`LEG-01`–`08`**, and **`TBC-GOV-01`–`32`** entries remain strictly **`PENDING` / `TBC`** pending written human authority.
