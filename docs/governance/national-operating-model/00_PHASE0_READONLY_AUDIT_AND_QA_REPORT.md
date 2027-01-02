# Document 00 — GovShield AI Phase 0 Read-Only Architecture Audit, Cross-Document Consistency Matrix, QA Report & Implementation Roadmap
## Bangladesh Sovereign Government Edition — Master Index & Verification Baseline

| Document Control Field | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-GOV-00` |
| **Version** | `1.0.0-DRAFT` (Phase 0 Read-Only Evidence Baseline) |
| **Status** | `PROPOSED — READY FOR GOVERNMENT GOVERNANCE REVIEW & APPROVAL` |
| **Classification** | `RESTRICTED — GOVERNMENT GOVERNANCE & ARCHITECTURE ASSURANCE` |
| **Execution Mode** | **STRICTLY READ-ONLY GOVERNANCE DOCUMENTATION** (Zero existing source files, configs, migrations, lockfiles, or tests modified) |
| **Package Deliverables** | `GOVSHIELD-GOV-00` (This Master Audit & QA Index), `GOVSHIELD-GOV-01` (Charter), `GOVSHIELD-GOV-01A` (RACI Matrix), `GOVSHIELD-GOV-01B` (Role-Permission Matrix), `GOVSHIELD-GOV-01C` (Gov-Vendor Responsibility Schedule & SLA Framework) |
| **Deliverable Format Disclosure** | All deliverables are authored as complete, editable, government-grade Markdown documents with Mermaid architecture diagrams and Excel/Word-ready structured tables under `/docs/governance/national-operating-model/`. Binary export utilities (`python-docx`, `openpyxl`, `reportlab`, `weasyprint`, `pandoc`, `libreoffice`, `wkhtmltopdf`) were verified absent in this execution environment; therefore, no `.docx`, `.xlsx`, or `.pdf` files are claimed to exist. |

---

## 1. Strict Source Code Preservation & Read-Only Attestation

During this entire engagement:
- **Zero existing repository source files** were deleted, renamed, refactored, or modified (`services/`, `agents/`, `apps/`, `src/`, `server.ts`, `database/`, `infrastructure/`, `packages/`, `tests/`, `security/`, `firestore.rules`, `package.json`, `package-lock.json`).
- **Zero dependencies** were installed or upgraded.
- **Zero database migrations, RBAC/ABAC runtime changes, API changes, or deployment changes** were applied.
- **Only five (5) new governance documentation files** were authored inside `/docs/governance/national-operating-model/`:
  1. `/docs/governance/national-operating-model/00_PHASE0_READONLY_AUDIT_AND_QA_REPORT.md`
  2. `/docs/governance/national-operating-model/01_GovShield_National_Operating_Model_Governance_Charter.md`
  3. `/docs/governance/national-operating-model/01A_GovShield_Detailed_RACI_Matrix.md`
  4. `/docs/governance/national-operating-model/01B_GovShield_Role_Permission_Matrix.md`
  5. `/docs/governance/national-operating-model/01C_GovShield_Government_Vendor_Responsibility_Schedule.md`

---

## 2. Phase 0 Evidence-Based Read-Only Architecture Audit Summary

Every technical fact referenced across Documents 1, 1A, 1B, and 1C was inspected directly from the GovShield AI repository and strictly classified into five evidence statuses: **`VERIFIED`**, **`PARTIALLY VERIFIED`**, **`PROPOSED`**, **`UNVERIFIED`**, and **`NOT IMPLEMENTED`**.

### 2.1 Verified Repository Architecture Baseline (`VERIFIED`)

| Architecture Layer | Inspected Source Evidence | Verified Findings | Governance Implication |
| :--- | :--- | :--- | :--- |
| **Dual-Track Separation** | `docs/adr/ADR-008`, `ADR-014`, `ADR-018`, `infrastructure/scripts/export-track-a-release.sh` | **Track A** is the canonical sovereign production stack (`services/api`, `services/ingest`, `services/pysigma_worker`, `agents/*`, `apps/console`, `apps/corporate-web`, `database/`, `infrastructure/`). **Track B** (`server.ts`, `src/`, `firestore.rules`) is the integrated operational preview workbench and is excluded from Track A sovereign exports. | All sovereign production deployments, CAB releases, and VAPT scopes must target Track A; Track B capabilities without Track A parity are flagged explicitly. |
| **Track A Backend API** | `services/api/app/`, `packages/contracts/schemas/govshield-api-routes.contract.json` | Python FastAPI service exposing **39 contract-verified endpoints** across 38 unique paths (`TA-001`..`TA-039`), covering health, tenants, agents, events, alerts, rules, approvals (4-eyes), AI governance, forensics, audit, and licensing. | Authoritative sovereign production API plane; enforces OIDC JWT, `ActorPrincipal`, and `authorize_action()`. |
| **Track A Telemetry Ingest & Rule Worker** | `services/ingest/` (Go), `services/pysigma_worker/` (Python), `agents/linux-endpoint/` (Go+C eBPF), `agents/windows-endpoint/` (Go+Sysmon/WiX MSI) | mTLS-authenticated Go ingestion to NATS JetStream; PySigma transpilation worker; Linux eBPF and Windows MSI endpoint agents with passive OT defaults. | Separates high-throughput ingestion from interactive control plane; requires sovereign PKI (`INF-16`). |
| **Track A Web Applications** | `apps/console/` (Next.js 15 BFF — **25 `/api/*` routes**), `apps/corporate-web/` (Next.js 15 — **3 `/api/*` routes**, 19 localized pages) | Strict deployment-zone isolation between public Zone Z1 (`corporate-web` + Docs) and authenticated Zone Z2 (`console` BFF). | Zone Z1 public web must never share session tokens, databases, or network routes with Zone Z2/Z3 SOC planes. |
| **Track B Backend & Unified UI** | `server.ts` (**11 routes**) + 18 router modules under `src/server/routers/` (**171 routes**) = **182 Express routes**; `src/shared/portalAccess.ts`, `src/localization/platformCatalog.ts` | Unified portal catalog covering **2 public Zone Z1 apps** + **5 secure portals** (`command` [10 domains + 10 legacy views], `soc` [21 modules], `forensics` [3 modules], `rules` [3 modules], `executive` [9 modules] = **36 Console modules** + **10 Command domains**). | Provides the rich operational governance blueprint; features such as Assurance Vault (`migration 019`) and Governance Policy routes exist in Track B and require controlled Track A parity planning (`CCR-07`). |
| **Database & Multi-Tenant RLS** | `database/migrations/001..022` (**22 numbered SQL migrations**, **81 `CREATE TABLE` statements**, SHA-256 locked) | Enforces `FORCE ROW LEVEL SECURITY`, `NOBYPASSRLS`, `app.current_tenant_id` session scoping, WORM audit triggers, `verify_audit_worm_chain()`, `soc.user_portal_assignments` (`018`), Assurance Vault (`019`), Federated Benchmarking (`020`), and hardening (`022`). | Historical migrations `001`–`022` are immutable; all future schema additions must be strictly additive (`023+`). |
| **Identity, RBAC & Dual-Control** | `services/api/app/core/security.py`, `infrastructure/keycloak/govshield-realm.json`, `security/RBAC_MATRIX.md`, `src/server/identityGovernanceService.ts`, `src/server/rbacTaxonomyAdapter.ts`, `src/server/criticalActionAuthService.ts` | Track A implements **6 roles** (`platform_superadmin`, `tenant_admin`, `soc_lead`, `soc_analyst`, `auditor_readonly`, `agent_ingestor`) and **10 permissions**. Track B implements **11–13 role enums** bridged via `rbacTaxonomyAdapter.ts`. Dual-control verifies **5 `CriticalActionType` operations** (`GLOBAL_AI_SHUTDOWN`, `EXTERNAL_AI_EGRESS_SHUTDOWN`, `GLOBAL_AI_REACTIVATION`, `DETECTION_RULE_PUBLISH`, `PRIVILEGED_POLICY_CHANGE`) + Track A 4-eyes approval routes. | Core RBAC + 4-eyes foundation is verified; expansion to the 41-role national taxonomy is strictly `PROPOSED` (`CCR-01`). |
| **Sovereign AI & OT Safety** | `src/server/sovereignAiGateway.ts`, `services/api/app/ai/` | Local-first sovereign AI routing (external egress OFF by default), global/agency kill switches, `>=20` adversarial evaluation gate before rollout promotion, hard `403` passive-only OT/SCADA interlock. | Enforces human-in-the-loop and national data sovereignty in code; live on-prem GPU/vLLM inference remains `UNVERIFIED`. |
| **Infrastructure & DR Automation** | `infrastructure/` (15 subdirectories: 11 Helm overlays, Terraform, Keycloak, Vault, Harbor, Air-Gap, Monitoring, Benchmarks, `backup-sovereign-state.sh`, `restore-sovereign-state.sh`) | Complete IaC, PSS `restricted` Helm templates, Cosign/SBOM scripts, and sovereign backup/restore scripts exist in repo. | Manifests and scripts are verified in code; live cluster apply and timed DR failover remain `UNVERIFIED`. |

### 2.2 Evidence Status Separation Matrix (`PARTIALLY VERIFIED` / `UNVERIFIED` / `NOT IMPLEMENTED`)

| Item ID | Capability / Control | Status | Concrete Evidence / Gap Explanation |
| :--- | :--- | :--- | :--- |
| **AUD-01** | Dual-Track RBAC Alignment (Track A 6 roles vs. Track B 11–13 roles) | `PARTIALLY VERIFIED` | `rbacTaxonomyAdapter.ts` bridges taxonomies in Track B, but Track A `security.py` and `govshield-realm.json` enforce the 6-role canonical set. |
| **AUD-02** | Cross-Agency Telemetry Fan-Out Governance (`AUTH-05`) | `PARTIALLY VERIFIED` | Audit logging (`GLOBAL_CROSS_TENANT_FANOUT`) exists, but formal warrant/crisis-order authorization workflow is `PROPOSED`. |
| **AUD-03** | CI/CD Supply-Chain Hardening (Full SHA Pinning & Python `--require-hashes`) | `PARTIALLY VERIFIED` | SBOM and Cosign scripts exist, but full GitHub Actions commit-SHA pinning and Python digest locks require final release engineering completion. |
| **AUD-04** | Live Keycloak OIDC PKCE & MFA Runtime Drill | `UNVERIFIED` | `govshield-realm.json` is verified; live IdP execution requires sovereign runtime environment. |
| **AUD-05** | Live PostgreSQL `NOBYPASSRLS` & Multi-Tenant Isolation Drill | `UNVERIFIED` | SQL migrations `001`, `018`, `022` are verified; live `psql` negative cross-tenant test requires runtime DB cluster. |
| **AUD-06** | Live MinIO S3 Object Lock WORM Compliance Drill | `UNVERIFIED` | WORM architecture and hash-chain verification SQL exist; live negative-delete test requires MinIO cluster. |
| **AUD-07** | Live On-Premises Sovereign AI (vLLM / Ollama GPU) Inference Drill | `UNVERIFIED` | Local-first gateway and kill switch are verified in code; live sovereign GPU cluster test pending. |
| **AUD-08** | Live 5,000–10,000 EPS k6 Performance Soak Test | `UNVERIFIED` | Benchmark scripts exist in `infrastructure/benchmarks/`; sustained cluster soak run pending. |
| **AUD-09** | Live Timed Disaster Recovery Backup/Restore Drill & Witnessing (`I-04`) | `UNVERIFIED` | `backup/restore-sovereign-state.sh` verified in repo; actual measured RTO/RPO requires live DR site & independent witness. |
| **AUD-10** | Accredited Third-Party VAPT (`I-01`) & ISO/IEC 27001 / Compliance Audit (`I-02`) | `UNVERIFIED` | Must be executed externally by accredited independent organizations; never self-certified. |
| **AUD-11** | 41-Role National Keycloak Taxonomy & Clearance/Enclave ABAC Claims | `NOT IMPLEMENTED` | Specified as `PROPOSED` in Document 1B (`CCR-01`, `CCR-02`); not yet provisioned in `govshield-realm.json` or `security.py`. |
| **AUD-12** | Automated `legal_hold_active` Retention Freeze Flag & Judicial Hold Workflow | `NOT IMPLEMENTED` | Specified as `PROPOSED` (`CCR-04`); requires additive SQL migration `023+` after approval. |
| **AUD-13** | External Government ITSM / CAB Ticket Validation Webhook | `NOT IMPLEMENTED` | Specified as `PROPOSED` (`CCR-05`) for ticket-linked JIT (`AUTH-16`) and CAB releases (`AUTH-13`). |
| **AUD-14** | Track A FastAPI Parity for Assurance Vault (`migration 019`) & Governance Policy Routes | `NOT IMPLEMENTED` | Tables exist in SQL `019` and routes exist in Track B Express, but Track A FastAPI does not yet expose dedicated endpoints (`CCR-07`). |

---

## 3. Common Terminology & Cross-Document Identifier Register

All five documents in `/docs/governance/national-operating-model/` enforce 100% identical naming and ID schemes:

| Identifier Family | Exact Scope & Format | Authoritative Source Document | Programmatically Verified Count |
| :--- | :--- | :--- | :--- |
| **Stakeholder Actors** | `G-01`..`G-10` (Government), `A-01`..`A-12` (Agency), `N-01`..`N-10` (National SOC), `V-01`..`V-13` (Vendor), `I-01`..`I-05` (Independent) | Document 1 Appendix A | **50 actors** across 5 tiers |
| **Decision Authorities** | `AUTH-01` through `AUTH-21` | Document 1 §5 | **21 sovereign authority gates** |
| **RACI Lifecycle Activities** | `RACI-A-001` through `RACI-N-010` across Worksheets `A`–`N` | Document 1A §2 | **153 unique activities** across 14 domains |
| **Governance Roles** | `RL-N01`..`10`, `RL-A01`..`10`, `RL-S01`..`10`, `RL-V01`..`08`, `RL-I01`..`03` + machine workload `agent_ingestor` | Document 1B §2 | **41 human roles + 1 machine workload** |
| **Secure Portals & Public Zones** | Secure: `command`, `soc`, `forensics`, `rules`, `executive` (Zone Z2/Z3); Public: Corporate Website, Docs Portal (Zone Z1) | Document 1B §3 & `portalAccess.ts` | **5 secure portals + 2 public Zone Z1 apps** |
| **API Endpoint Contracts** | Track A FastAPI (`TA-001`..`TA-039`), Console BFF (25 routes), Corporate Web (3 routes), Track B Express (`TB-01`..`TB-18` covering 182 routes) | Document 1B §5 | **39 Track A + 25 BFF + 3 Web + 182 Track B** |
| **Privileged Actions** | `PRIV-01` through `PRIV-23` | Document 1B §7 | **23 high-risk governed actions** |
| **Authorization Test Cases** | `ATEST-01` through `ATEST-14` | Document 1B §10 | **14 mandatory security test cases** |
| **Contract Responsibilities** | `RS-001` through `RS-080` across 10 service areas | Document 1C §9 | **80 contract-ready responsibility rows** |
| **SLA / KPI Categories** | `SLA-01` through `SLA-14` | Document 1C §8 | **14 SLA/KPI categories** (Targets `TBC`) |
| **Contractual Clauses** | `CLAUSE-01` through `CLAUSE-27` | Document 1C §10 | **27 proposed legal clauses** (`TBC`) |
| **Incident Severities** | `SEV-1` (National/Multi-Agency Crisis), `SEV-2` (Major Agency/CII), `SEV-3` (Moderate Agency), `SEV-4` (Low/Informational) | Document 1 §7 & 1C §6 | **4 standardized severity tiers** |

---

## 4. End-to-End Cross-Document Consistency Matrix

This matrix proves unbroken traceability from Charter Decision Authority through RACI, RBAC/ABAC, API Enforcement, Security Testing, Responsibility Schedule, Contractual Clauses, Evidence, Audit, and SLA across **10 critical sovereign chains**:

| Chain # | Governance Domain | Doc 1 Charter Authority | Doc 1A RACI (`A`) | Doc 1B Role & Permission | Doc 1B Privileged Gate & API | Doc 1B Security Test | Doc 1C Schedule & Clause | Verification Evidence & Audit | Doc 1C SLA |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **National Policy & Governance** | `AUTH-01` (`G-01` NCGB) | `RACI-A-001` (`G-01`) | `RL-N01` (`governance:policy:approve`) | `PRIV-01` / `TB-14` (`POST /api/v1/governance/policies`) | `ATEST-01`, `ATEST-12` | `RS-001`, `RS-002`, `CLAUSE-01` | Signed Charter + WORM policy record (`G-09`) | `SLA-14` |
| **2** | **Agency Onboarding & Tenant RLS** | `AUTH-02` (`G-03`), `AUTH-03` (`G-04`) | `RACI-B-001`, `RACI-B-005` | `RL-N03`, `RL-N04` (`tenants:manage`) | `PRIV-02` / `TA-004` (`POST /api/v1/tenants`) | `ATEST-02`, `ATEST-03` | `RS-007`, `RS-030`, `RS-063`, `CLAUSE-02` | Tenant UUID + live `NOBYPASSRLS` negative test | `SLA-11` |
| **3** | **Privileged IAM & Vendor JIT** | `AUTH-04` (`G-05`), `AUTH-16` (`G-04`+`G-05`) | `RACI-C-003`, `RACI-C-006` | `RL-N05`, `RL-V03` (`iam:jit:approve`) | `PRIV-03`, `PRIV-04` / `TB-04` (`portal-assignments`) | `ATEST-04`, `ATEST-05`, `ATEST-11` | `RS-032`, `RS-034`, `CLAUSE-04` | Ticket-linked JIT TTL + PAM recording (`G-09`) | `SLA-13` |
| **4** | **Cross-Agency Telemetry Access** | `AUTH-05` (`G-02` / `G-06`+`A-12`) | `RACI-D-011`, `RACI-E-005` | `RL-N02`, `RL-N06` (`telemetry:cross_tenant:authorize`) | `PRIV-06` / `TA-012` (`events:read` + fan-out audit) | `ATEST-02`, `ATEST-06` | `RS-047`, `CLAUSE-01`, `CLAUSE-02` | `GLOBAL_CROSS_TENANT_FANOUT` WORM ledger | `SLA-11` |
| **5** | **National SEV-1 Crisis & Containment** | `AUTH-06` (`G-02`), `AUTH-17` (`A-08`/`G-02`+OT Safety) | `RACI-F-001`, `RACI-F-006` | `RL-N02`, `RL-S08`, `RL-A08` (`approvals:execute`) | `PRIV-07`, `PRIV-08`, `PRIV-09` / `TA-022`..`025` | `ATEST-07`, `ATEST-08` | `RS-046`, `RS-049`, `RS-051`, `CLAUSE-14` | 4-eyes approval + hard `403` OT passive proof | `SLA-05` |
| **6** | **Detection Rule 4-Eyes Publishing** | `AUTH-11`, `AUTH-12` (`N-02`/`G-05`) | `RACI-G-006`, `RACI-G-007` | `RL-S02`, `RL-S09` (`rules:manage` + 4-eyes) | `PRIV-11`, `PRIV-12` / `TA-018`..`021` | `ATEST-07`, `ATEST-09` | `RS-042`, `RS-043`, `CLAUSE-08` | `DETECTION_RULE_PUBLISH` WORM record + fixtures | `SLA-03` |
| **7** | **Forensic WORM Custody & Export** | `AUTH-09` (`A-10`), `AUTH-10` (`A-01`+`A-10`) | `RACI-H-002`, `RACI-H-009` | `RL-A09`, `RL-A10` (`forensics:export:seal`) | `PRIV-13`, `PRIV-14` / `TA-030`..`033`, `TB-07` | `ATEST-09`, `ATEST-10` | `RS-053`..`RS-055`, `CLAUSE-15` | SHA-256 manifest + MinIO Object Lock + watermark | `SLA-10` |
| **8** | **Sovereign AI Safety & Kill Switch** | `AUTH-14` (`G-05`), `AUTH-15` (`G-01`+`G-06`), `AUTH-20` | `RACI-I-004`, `RACI-I-009`, `RACI-I-011` | `RL-N05`, `RL-S01` (`ai:killswitch:global`) | `PRIV-16`, `PRIV-17`, `PRIV-18` / `TA-026`..`029`, `TB-10` | `ATEST-10`, `ATEST-13` | `RS-065`..`RS-068`, `CLAUSE-12`, `CLAUSE-13` | `>=20` eval score + zero-egress test + kill-switch log | `SLA-12` |
| **9** | **CAB Release, Supply Chain & VAPT** | `AUTH-13` (`G-04`+`G-05`), `AUTH-21` (`G-01`) | `RACI-J-005`, `RACI-K-004`, `RACI-K-008` | `RL-N04`, `RL-N05`, `RL-I01` (`release:approve`) | `PRIV-19`, `PRIV-20` / Harbor + CI/CD gates | `ATEST-11`, `ATEST-14` | `RS-022`, `RS-025`, `RS-057`..`059`, `CLAUSE-10`, `CLAUSE-11` | Cosign digest + CycloneDX SBOM + `I-01` VAPT report | `SLA-07` |
| **10** | **Backup, DR Failover & Independent Audit** | `AUTH-18` (`G-06`), `AUTH-19` (`G-10`+`G-03`) | `RACI-L-005`, `RACI-M-004`, `RACI-N-006` | `RL-N10`, `RL-N09`, `RL-I02` (`dr:activate`, `audit_logs:read`) | `PRIV-21`, `PRIV-22`, `PRIV-23` / `TA-034`..`036` | `ATEST-12`, `ATEST-14` | `RS-060`, `RS-071`..`076`, `CLAUSE-10`, `CLAUSE-19` | `verify_audit_worm_chain()` + `I-04` DR Witness report | `SLA-08`, `SLA-09`, `SLA-10` |

### 4.1 Explicit Architectural & Institutional Ambiguities Recorded (Not Silently Invented)

| Ambiguity ID | Detected Gap / Ambiguity | Source Evidence | Recommended Resolution Path |
| :--- | :--- | :--- | :--- |
| **AMBIG-01** | Track A exposes 39 FastAPI routes (`govshield-api-routes.contract.json`) whereas Track B exposes 182 Express routes (`server.ts` + 18 routers), including Assurance Vault (`migration 019`) and Governance Policy APIs. | `packages/contracts/schemas/`, `src/server/routers/` | Government GPO (`G-03`) and GSO (`G-04`) decide Track A parity roadmap (`CCR-07`) during Phase 2; Track B remains excluded from sovereign production exports. |
| **AMBIG-02** | Track A implements 6 Keycloak/API roles (`security.py`) while Track B uses 11–13 role enums bridged by `rbacTaxonomyAdapter.ts`; Document 1B proposes 41 national governance roles. | `services/api/app/core/security.py`, `src/server/rbacTaxonomyAdapter.ts` | Keep Track A 6 roles unmodified now; execute `CCR-01` after Phase 1 Governance approval to align Keycloak realms & claims. |
| **AMBIG-03** | Official Bangladesh Government statutory mandates for `G-01` (NCGB), `G-02` (NCA), `G-06` (Data Gov), and judicial forensic warrant powers (`AUTH-05`, `AUTH-06`, `AUTH-09`) are institutional decisions outside repository scope. | Document 1 §17 & Appendix A | Designated officially by Government Legal Counsel (`I-05`) and Cabinet/Ministry directives during Phase 1 (`TBC-01`..`TBC-05`). |
| **AMBIG-04** | Hosting Provider vs. Government DC Operations (`G-08`) may be unified (Bangladesh National Data Centre) or split (contracted Tier-III/IV sovereign hosting partner). | Document 1C §0 & §1 | Confirmed during Phase 3 procurement architecture selection (`TBC-11`). |
| **AMBIG-05** | National SOC Staffing Model (Model 1 Government-Led vs. Model 2 Transitional Surge vs. Model 3 Co-Managed) is a sovereign policy and budget choice. | Document 1C §7 | Ratified by NCGB/GPO during Phase 1/Phase 3 (`TBC-13`). |

---

## 5. Programmatically Verified Quality Assurance (QA) Report

All quantitative metrics below were **computed directly from the authored Markdown files and repository contracts** using deterministic inspection scripts (zero hand-estimated or fabricated counts):

| QA Metric Category | Verified Count / Result | Source Artifact(s) | QA Check Status |
| :--- | :--- | :--- | :--- |
| **Standardized Institutional & Operational Actors** | **50 actors** (`10` Gov + `12` Agency + `10` NSOC + `13` Vendor + `5` Independent) | `GOVSHIELD-GOV-01` Appendix A | **PASS** |
| **Formal Sovereign Decision Authorities** | **21 decisions** (`AUTH-01`–`AUTH-21`) | `GOVSHIELD-GOV-01` §5 | **PASS** |
| **Governance & Architecture Mermaid Diagrams** | **10 complete Mermaid diagrams** (Diagrams 1–10) | `GOVSHIELD-GOV-01` Appendix B | **PASS** |
| **RACI Lifecycle Domain Worksheets** | **14 worksheets** (`A`–`N`) | `GOVSHIELD-GOV-01A` §2 | **PASS** |
| **Unique Indexed RACI Activities** | **153 unique activities** (`A:8, B:11, C:10, D:15, E:10, F:10, G:13, H:12, I:13, J:11, K:12, L:9, M:9, N:10`) | `GOVSHIELD-GOV-01A` §2 | **PASS** |
| **RACI Activities Missing Accountable (`A`)** | **0** (100% single or explicitly governed joint-`A` coverage) | `GOVSHIELD-GOV-01A` §2–§3 | **PASS** |
| **Governance Roles & Machine Identities Mapped** | **41 human roles + 1 machine workload** (`agent_ingestor`) mapped to verified Track A (6 roles / 10 perms) & Track B (11–13 roles) | `GOVSHIELD-GOV-01B` §1–§2 | **PASS** |
| **Portals & Verified Modules Mapped** | **5 secure portals** (`command`, `soc`, `forensics`, `rules`, `executive`) + **2 public Zone Z1 apps**; **36 Console modules** + **10 Command domains** | `GOVSHIELD-GOV-01B` §3–§4 | **PASS** |
| **API Endpoints Mapped** | **39 Track A FastAPI** (`TA-001`..`TA-039`) + **25 Console BFF** + **3 Corporate Web** + **182 Track B Express** (`TB-01`..`TB-18`) | `GOVSHIELD-GOV-01B` §5 | **PASS** |
| **Privileged High-Risk Actions & Controls** | **23 privileged actions** (`PRIV-01`..`PRIV-23`), **15 ABAC attributes**, **11 fail-closed deny rules**, **14 security test cases** (`ATEST-01`..`ATEST-14`) | `GOVSHIELD-GOV-01B` §7–§10 | **PASS** |
| **Infrastructure & Operations Demarcations** | **18 Infra layers** (`INF-01`..`18`), **14 App Ops** (`APP-01`..`14`), **11 SecOps** (`SEC-01`..`11`), **15 Backup/DR** (`DR-01`..`15`), **11 Vuln** (`VULN-01`..`11`), **14 IR** (`IR-01`..`14`), **13 Staffing dims** (`STF-01`..`13`, 3 models) | `GOVSHIELD-GOV-01C` §1–§7 | **PASS** |
| **Contract-Ready Responsibility Schedule Rows** | **80 rows** (`RS-001`–`RS-080`); **0 rows** with vague phrasing (`"jointly responsible"` / `"shared responsibility"` count = `0`) | `GOVSHIELD-GOV-01C` §9 | **PASS** |
| **Proposed SLA Categories & Contractual Clauses** | **14 SLA categories** (`SLA-01`..`14`, all targets `TBC`) & **27 contractual clauses** (`CLAUSE-01`..`27`, all tagged for Bangladesh legal review) | `GOVSHIELD-GOV-01C` §8, §10 | **PASS** |
| **Evidence Honesty Tagging Across 4 Core Docs** | `VERIFIED`: **345**, `PARTIALLY VERIFIED`: **40**, `PROPOSED`: **133**, `UNVERIFIED`: **16**, `NOT IMPLEMENTED`: **5**, `TBC`: **258** | Computed across `01`, `01A`, `01B`, `01C` | **PASS** |
| **Verified Repo Contract & Schema Baseline** | **39** contract endpoints in `govshield-api-routes.contract.json`; **22** SQL migrations (`001`–`022`) containing **81** `CREATE TABLE` statements | Direct read-only repo inspection | **PASS** |
| **Zero Source Code Modification Check** | **0** existing repository files altered; **5** new Markdown files created under `/docs/governance/national-operating-model/` | Workspace inspection | **PASS** |

---

## 6. Consolidated Unresolved Government Decisions Register (`TBC-01` – `TBC-20`)

No Phase 4 technical implementation or procurement award should proceed until the Bangladesh Government formally resolves the following `TBC` decisions:

| TBC ID | Unresolved Governance / Legal / Commercial Decision | Primary Decider (`PROPOSED`) | Affected Documents |
| :--- | :--- | :--- | :--- |
| `TBC-01` | Official institutional designation of **NCGB (`G-01`)**, **NCA (`G-02`)**, **GPO (`G-03`)**, **GSO (`G-04`)**, **GISO (`G-05`)**, and **Gov Data Governance Authority (`G-06`)** | Apex Bangladesh Government / ICT Division / Cabinet (`TBC`) | 1, 1A, 1B, 1C |
| `TBC-02` | Statutory mandate & legal authority for National SEV-1 Declaration (`AUTH-06`) and mandatory cross-agency incident directives | Government Legal Counsel (`I-05`) & NCA (`G-02`) | 1, 1A, 1C |
| `TBC-03` | Legal basis and warrant/executive-order workflow for emergency cross-agency telemetry & forensic access (`AUTH-05`, `AUTH-09`) | Legal Counsel (`I-05`) & Gov Data Gov (`G-06`) | 1, 1A, 1B, 1C |
| `TBC-04` | Official Bangladesh security classification tiers & clearance levels for ABAC token claims (`PUBLIC`, `RESTRICTED`, `CONFIDENTIAL`, `SECRET`, etc.) | GISO (`G-05`) & Security Vetting Authority (`TBC`) | 1, 1B |
| `TBC-05` | Statutory retention periods (telemetry, WORM audit logs, forensic evidence, judicial holds) aligned with Bangladesh evidentiary & archival law | Gov Data Gov (`G-06`), Legal (`I-05`), Audit (`G-09`) | 1, 1A, 1C |
| `TBC-06` | National AI Egress Governance Policy: confirm permanent Sovereign-Only (`OFF`) vs. exceptional NCGB-approved override criteria (`AUTH-15`) | NCGB (`G-01`) & Gov Data Gov (`G-06`) | 1, 1B, 1C |
| `TBC-07` | OT / SCADA / CII Sector Safety Interlock protocols with Power, Telecom, Banking & Energy regulators | NCA (`G-02`) & Sector CII Regulators (`TBC`) | 1, 1B, 1C |
| `TBC-08` | Ratification of the 41-Role National Governance Taxonomy & Keycloak realm mapping (`CCR-01`) vs. phased adoption from 6 canonical roles | GISO (`G-05`) & GSO (`G-04`) | 1B, 00 |
| `TBC-09` | Track A vs. Track B Parity Scope: confirm which Track B capabilities (e.g., Assurance Vault APIs, Governance Policy routes) migrate into Track A (`CCR-07`) | GPO (`G-03`) & GSO (`G-04`) | 1B, 00 |
| `TBC-10` | Selection of Government ITSM / CAB platform for mandatory ticket-linked JIT (`AUTH-16`) and release approval webhooks (`CCR-05`) | GSO (`G-04`) & GISO (`G-05`) | 1A, 1B, 1C |
| `TBC-11` | Sovereign Hosting Model: Unified National Data Centre (`G-08`) vs. Contracted Sovereign Tier-III/IV Hosting Partner | GPO (`G-03`), `G-08`, Procurement (`G-07`) | 1C |
| `TBC-12` | National Cyber Business Impact Analysis (BIA) establishing final Tier-1 CII / Tier-2 Agency **RTO & RPO commitments** | BC/DR Authority (`G-10`) & NCGB (`G-01`) | 1, 1C |
| `TBC-13` | Selection of National SOC Staffing Model (**Model 1 Government-Led**, **Model 2 Transitional Surge**, or **Model 3 Co-Managed**) & localization exit timeline | NCGB (`G-01`), GPO (`G-03`), NSOC Director (`N-01`) | 1C |
| `TBC-14` | Final negotiated numeric SLA targets (`SLA-01`..`SLA-14`), measurement exclusions, and service-credit / financial penalty schedule | Procurement (`G-07`) & GPO (`G-03`) | 1C |
| `TBC-15` | Final vulnerability remediation SLA windows (§5.2) and maximum residual risk exception durations (`AUTH-21`) | GISO (`G-05`) & Procurement (`G-07`) | 1C |
| `TBC-16` | Bangladesh Public Procurement Rules (PPR) legal review & ratification of all 27 contractual provisions (`CLAUSE-01`..`CLAUSE-27`) | Legal Counsel (`I-05`) & Procurement (`G-07`) | 1C |
| `TBC-17` | Source code escrow custodian selection & sovereign release trigger thresholds (`CLAUSE-09`) | Procurement (`G-07`) & Legal Counsel (`I-05`) | 1C |
| `TBC-18` | Accreditation criteria & procurement of Independent VAPT Provider (`I-01`), Security Auditor (`I-02`), and DR Test Witness (`I-04`) | Gov Audit Authority (`G-09`), GISO (`G-05`), `G-07` | 1, 1C |
| `TBC-19` | Sovereign GPU / On-Premises AI hardware capacity budget (vLLM / Ollama cluster sizing for local-first inference) | GPO (`G-03`) & `G-08` | 1C |
| `TBC-20` | Sovereign PKI / HSM root key ceremony custodianship quorum (e.g., 3-of-5 Government key custodians) | GISO (`G-05`) & Gov Data Gov (`G-06`) | 1, 1C |

---

## 7. Five-Phase Sovereign Implementation Roadmap

| Phase | Phase Name | Key Objectives & Activities | Gate / Approval Requirement | Exit Deliverables |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1** | **Governance Charter & Institutional Ratification** | Resolve `TBC-01`–`TBC-07`; formally designate NCGB, NCA, GPO, GSO, GISO, Gov Data Gov, and BC/DR Authority; ratify Charter (`GOVSHIELD-GOV-01`) and RACI (`GOVSHIELD-GOV-01A`). | Formal NCGB (`G-01`) & Legal (`I-05`) Sign-Off | Signed National Governance Charter & Ratified RACI Matrix |
| **Phase 2** | **Technical Authorization & Architecture Change Design** | Resolve `TBC-08`–`TBC-10`; review and approve Change Control Requests `CCR-01`..`CCR-08` (below); finalize Keycloak 41-role schema, ABAC JWT claims, additive SQL migration `023+`, and Track A parity specs. | GSO (`G-04`) + GISO (`G-05`) Technical Architecture Board Approval | Approved Engineering Specifications, OpenAPI Diffs & ADR Updates |
| **Phase 3** | **Contract, BIA, Hosting & Service Governance Execution** | Resolve `TBC-11`–`TBC-20`; complete National Cyber BIA (final RTO/RPO); select SOC Staffing Model (1, 2, or 3); finalize Bangladesh legal review of `CLAUSE-01`..`CLAUSE-27` and `SLA-01`..`SLA-14`; appoint `I-01`/`I-02`/`I-04`. | Procurement (`G-07`), Legal (`I-05`) & GPO (`G-03`) Contract Execution | Executed Master Contract, Ratified Responsibility Schedule & BIA |
| **Phase 4** | **Controlled Technical Implementation *(GATED — NOT EXECUTED HERE)*** | Implement approved `CCR-01`..`CCR-08` strictly in backend first (Track A FastAPI, Keycloak realm, additive SQL migrations, ITSM webhook, Assurance Vault parity), followed by verified UI integration, unit/API/RLS tests, and signed Track A export. | Explicit Written Change Control Authorization before ANY code edit | Passing CI/CD Security Gates, Signed Harbor Images, SBOMs & Automated `ATEST-01`..`14` |
| **Phase 5** | **Live Sovereign Verification, Independent VAPT, DR Drill & Production Acceptance** | Deploy Track A to sovereign cluster; execute live Keycloak PKCE drill, live `psql` `NOBYPASSRLS` test, live MinIO WORM negative-delete test, live local GPU/vLLM inference test, 5k–10k EPS k6 soak test, accredited `I-01` VAPT, and `I-04` witnessed DR failover. | Independent Sign-Off from `I-01`, `I-02`, `I-04`, `G-05`, `G-09` & `G-03` | Sovereign Production Readiness Certificate & Operational Go-Live |

---

## 8. SEPARATE SECTION — Future Implementation Recommendations & Change Control Requests (`CCR-01` – `CCR-08`)

> **STRICT SEPARATION NOTICE:** None of the technical changes listed below have been implemented during this read-only governance task. Every Change Control Request (`CCR`) below requires **explicit written user / Government approval**, formal Phase 2 technical design review, backend-first verification, and regression testing before any source file is modified.

| CCR ID | Proposed Future Enhancement | Target Codebase Paths (For Future Phase 4 Only) | Backward Compatibility & Security Requirements | Mandatory Test Verification |
| :--- | :--- | :--- | :--- | :--- |
| **`CCR-01`** | **41-Role National Governance Taxonomy in Keycloak & Track A FastAPI** | `infrastructure/keycloak/govshield-realm.json`, `services/api/app/core/security.py`, `src/server/rbacTaxonomyAdapter.ts` | Retain full backward compatibility with the 6 existing canonical Track A roles via hierarchical role mapping; default-deny any unrecognized claim. | Unit + API + live Keycloak PKCE `ATEST-01`, `ATEST-04`, `ATEST-05` |
| **`CCR-02`** | **ABAC Contextual Claims (Clearance Tier, `org_type=vendor`, Sovereign Enclave, MFA Assurance)** | `services/api/app/core/security.py`, `apps/console/src/lib/auth.ts`, `infrastructure/keycloak/govshield-realm.json` | Fail-closed when `org_type=vendor` attempts restricted agency export or standing prod admin without active JIT grant (`expires_at`). | Negative ABAC test suite (`ATEST-04`, `ATEST-11`) |
| **`CCR-03`** | **Warrant / Crisis-Order Backed Cross-Agency Temporary Read Workflow (`AUTH-05`)** | Additive SQL migration `023_cross_agency_grants.sql`, `services/api/app/tenants/`, `services/api/app/events/` | Strictly additive migration (zero edits to `001`–`022`); mandatory `expires_at` TTL, legal reference ID, dual-control approval, and WORM `GLOBAL_CROSS_TENANT_FANOUT` audit. | Live `psql` RLS isolation + expiry revocation test (`ATEST-02`, `ATEST-06`) |
| **`CCR-04`** | **Automated `legal_hold_active` Retention Freeze Flag on Forensics & Audit Vaults (`AUTH-18`)** | Additive SQL migration `024_forensic_legal_holds.sql`, `services/api/app/forensics/` | Append-only WORM trigger blocks automated retention purge whenever `legal_hold_active = true`; only `A-10` + `I-05` dual-control can lift hold. | Negative-delete & retention-job bypass test (`ATEST-09`) |
| **`CCR-05`** | **Government ITSM / CAB Ticket Validation Webhook for JIT & Production Releases (`AUTH-13`, `AUTH-16`)** | `services/api/app/approvals/`, `infrastructure/helm/` | Fail-closed validation verifying active, approved Government ticket ID before activating `TEMPORARY`/`EMERGENCY` vendor grants or CAB deployments. | Integration mock + live ITSM sandbox verification |
| **`CCR-06`** | **Formal National SEV-1 Declaration & Inter-Agency Command Workflow (`AUTH-06`, `AUTH-07`)** | `services/api/app/incidents/` (new module), `apps/console/` | Dedicated Track A incident lifecycle endpoints separating `SEV-1` (NCA-only declaration) from `SEV-2`–`SEV-4` (Agency IC declaration), with immutable state transitions. | API RBAC + state-machine regression tests (`ATEST-07`) |
| **`CCR-07`** | **Track A FastAPI Parity for Assurance Vault (`migration 019`) & Governance Policy Routes** | `services/api/app/assurance/` (new module), `services/api/app/governance/`, `packages/contracts/schemas/govshield-api-routes.contract.json` | Expose read-only time-bound `assurance_assessor_grants` (`I-01`/`I-02`) and governance risk/policy endpoints in Track A with strict OpenAPI contract updates. | OpenAPI schema contract test + assessor read-only isolation test (`ATEST-12`, `ATEST-14`) |
| **`CCR-08`** | **Full CI/CD Supply-Chain Commit-SHA Pinning, Python `--require-hashes` & Automated DR/RLS CI Harness** | `.github/workflows/`, `services/api/requirements*.txt`, `infrastructure/scripts/` | Pin all GitHub Actions to immutable commit SHAs, enforce hash-verified Python installs, and add automated CI jobs for live `NOBYPASSRLS` & `ATEST-01`..`14`. | Full CI pipeline green run + Trivy/SBOM/Cosign verification |

---

## 9. Phase 4 Controlled Technical Implementation Addendum (`CCR-01` – `CCR-08`)

Following explicit written change-control authorization (`APPROVE ALL`), Phase 4 controlled implementation was executed strictly additively with full backward compatibility for the 6 canonical Track A roles, all 39 legacy Track A API endpoints, and historical SQL migrations `001`–`022`:

| CCR ID | Implementation Status | Implemented Codebase Artifacts | Verification Status |
| :--- | :--- | :--- | :--- |
| **`CCR-01`** | **IMPLEMENTED (Code + Automated Tests)** | `services/api/app/core/governance_rbac.py`, `services/api/app/core/security.py`, `services/api/app/core/oidc.py`, `infrastructure/keycloak/govshield-realm.json`, `src/server/rbacTaxonomyAdapter.ts`, `apps/console/src/lib/contracts.ts` | Automated Python & TypeScript tests (`ATEST-01`..`14`); live Keycloak cluster PKCE drill remains **Phase 5 UNVERIFIED** |
| **`CCR-02`** | **IMPLEMENTED (Code + Automated Tests)** | ABAC claims (`governance_role`, `org_type`, `clearance_tier`, `sovereign_enclave`) across OIDC verification, Keycloak protocol mappers, FastAPI `authorize_action()`, Track B adapter, and Console JWT display parser with fail-closed vendor superadmin prohibition | Automated Python & TypeScript tests (`ATEST-02`, `ATEST-03`, `ATEST-04`, `ATEST-05`, `ATEST-13`) |
| **`CCR-03`** | **IMPLEMENTED (SQL + API + Automated Tests)** | `database/migrations/023_cross_agency_grants.sql` (pinned in `CHECKSUMS_ADDITIVE.sha256`), `services/api/app/handlers/governance_workflows.py`, `/api/v1/governance/cross-agency-grants*` | Automated checksum lock + API 4-eyes & `GLOBAL_CROSS_TENANT_FANOUT` tests (`ATEST-08`, `ATEST-09`); live `psql` RLS run remains **Phase 5 UNVERIFIED** |
| **`CCR-04`** | **IMPLEMENTED (SQL + API + Automated Tests)** | `database/migrations/024_forensic_legal_holds.sql` (pinned in `CHECKSUMS_ADDITIVE.sha256`), `services/api/app/handlers/governance_workflows.py`, `/api/v1/forensics/legal-holds*` | Automated checksum lock + retention-block 409 & 4-eyes lift tests (`ATEST-10`, `ATEST-11`, `ATEST-12`) |
| **`CCR-05`** | **IMPLEMENTED (Core + Wired Handlers + Tests)** | `services/api/app/core/itsm.py` (HTTPS-only, SSRF-hardened, HMAC-SHA256 signed), wired into `portal_admin.py` (`AUTH-16`) & `approvals_and_compliance.py` (`AUTH-13`), env placeholders in `.env.example` | Automated SSRF, HMAC & fail-closed webhook tests (`ATEST-14`); live Government ITSM sandbox integration remains **Phase 5 UNVERIFIED** |
| **`CCR-06`** | **IMPLEMENTED (API + Automated Tests)** | `services/api/app/handlers/incidents.py`, `/api/v1/incidents*` enforcing NCA-only MFA + `SECRET` clearance for `SEV-1` (`AUTH-06`) vs tenant-scoped `SEV-2`–`SEV-4` (`AUTH-07`) | Automated RBAC, clearance & state-machine tests (`ATEST-06`, `ATEST-07`) |
| **`CCR-07`** | **IMPLEMENTED (API + OpenAPI Contract + Tests)** | `services/api/app/handlers/assurance.py`, `services/api/app/handlers/governance_workflows.py`, `/api/v1/assurance/*`, `/api/v1/governance/policies`, `/api/v1/governance/risks*`, synced `packages/contracts/schemas/govshield-api-routes.contract.json` (60 routes) | Automated OpenAPI contract check + Migration 019 invariant tests (`ATEST-04`, `ATEST-13`) |
| **`CCR-08`** | **PARTIALLY IMPLEMENTED (SHA Pinning + CI Gates)** | Verified 40-char commit SHA pinning for core `actions/*` in `ci-platform.yml`, `devsecops-pipeline.yml`, and `cd-release-rollback.yml`; CI step for `test_phase4_national_governance_ccr.py` & `001`–`024` checksum lock | Local Python/TS/contract/checksum gates verified; third-party actions & live remote GitHub runner / Cosign / VAPT / DR execution remain **Phase 5 UNVERIFIED** |

---

*End of Document 00 (`GOVSHIELD-GOV-00`). Phase 0 audit baseline preserved intact; Phase 4 `CCR-01`–`CCR-08` implementation addendum appended following explicit approval. Live sovereign cluster deployment, external VAPT, and witnessed DR failover remain gated in Phase 5.*

