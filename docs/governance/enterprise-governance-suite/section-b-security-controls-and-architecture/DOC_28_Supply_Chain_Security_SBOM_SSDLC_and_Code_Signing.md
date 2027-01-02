# Document 28 — National Cybersecurity Supply Chain Security, SBOM, SSDLC, Artifact Integrity & Code Signing

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-28` |
| **Specification Reference** | `Stranex Core.pdf` pp. 715–750 |
| **Status** | `PARTIALLY VERIFIED` (Hardened via `CCR-08`; remote Harbor/Cosign keyless-or-HSM signing pipeline pending live runner) |

## 1. Verified SSDLC & Supply Chain Controls
- **Immutable Container Base Images (`VERIFIED`):** All 7 Dockerfiles pin immutable `@sha256:` digests (`verify-production-release.sh` PASS).
- **Pinned CI/CD Actions (`VERIFIED` `CCR-08`):** Core `actions/checkout`, `setup-node`, `setup-python`, `setup-go`, `upload-artifact` pinned to verified 40-character commit SHAs across `ci-platform.yml`, `devsecops-pipeline.yml`, and `cd-release-rollback.yml`.
- **Deterministic Dependency Locking (`VERIFIED`):** Node `npm ci` strict lockfileVersion 3 across root, `apps/console`, and `apps/corporate-web` (zero silent fallback); Go `go.sum`. Remaining gap: full Python `--require-hashes` lock compilation in remote CI (`CCR-08` follow-up).
- **SBOM, Scanning & Signing (`VERIFIED` scripts):** `infrastructure/harbor/` integrates Buildx, Trivy vulnerability gating, Syft CycloneDX SBOM generation, and Cosign image signing for all 6 Track A services.
- **Open-Source License Governance:** Automated license inventory flags copyleft/incompatible terms before national release.
- **Supply Chain Incident Response:** Emergency image revocation, SBOM blast-radius lookup, mirror quarantine, and signed hotfix rebuild workflow.

---

<!-- SOURCE-ADDENDUM-START: DOC_28 -->
## Source Specification Reconciliation Addendum — Document 28 (`DOC-28`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT THIRTY` (lines `20,808`–`21,836`, `1,029` source lines). Internal specification title: *NATIONAL CYBERSECURITY SUPPLY CHAIN SECURITY, SOFTWARE BILL OF MATERIALS (SBOM), SECURE SOFTWARE DEVELOPMENT LIFECYCLE (SSDLC), ARTIFACT INTEGRITY, CODE SIGNING*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D28-ADD.1 Complete Sub-Deliverable Register (13 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `28A` | National Software Supply Chain Security Policy | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28B` | Secure Software Development Lifecycle Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28C` | Software Component and Dependency Inventory | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28D` | SBOM and VEX Governance Standard | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-28` baseline |
| `28E` | CI/CD Pipeline Security Architecture | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-28` baseline |
| `28F` | Software Provenance and Build Attestation Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28G` | Artifact Signing, Verification and Registry Security Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28H` | Container and Infrastructure-as-Code Security Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28I` | Open-Source and Third-Party Software Governance Policy | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28J` | Software Supply Chain Incident Response Playbooks | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28K` | Government–Vendor Software Supply Chain Responsibility Schedule | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |
| `28L` | National DevSecOps Implementation Roadmap and Cost Model | `G-05 / RL-N05 / V-02` | `TBC` | Mapped to `DOC-28` baseline |
| `28M` | Software Release and Government Acceptance Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-28` baseline |

### D28-ADD.2 Mandatory Governance Registers, Inventories & Matrices (1 Captured)

- Vendor Risk Register

### D28-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] Review Dockerfiles and deployment definitions for unnecessary privileges.
- [ ] Malicious dependency discovered.
- [ ] Compromised package maintainer.
- [ ] Malicious package release.
- [ ] Compromised CI/CD workflow.
- [ ] Stolen repository credentials.
- [ ] Compromised build runner.
- [ ] Artifact signature failure.
- [ ] Registry compromise.
- [ ] SBOM mismatch.
- [ ] Unauthorized release.
- [ ] Compromised signing key.
- [ ] Malicious container image.
- [ ] Vendor security breach.
- [ ] Critical upstream vulnerability.
- [ ] 1. Detection.

### D28-ADD.4 Operational Templates, Forms & Checklists (1 Captured)

- Package lockfiles.

### D28-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (16 Captured)

- [ ] 6.2 Design
- [ ] Secure architecture.
- [ ] Trust boundaries.
- [ ] Authentication and authorization.
- [ ] Tenant isolation.
- [ ] Data protection.
- [ ] API security.
- [ ] Cryptographic requirements.
- [ ] Secure error handling.
- [ ] 6.3 Development
- [ ] Secure coding standards.
- [ ] Code review.
- [ ] Input validation.
- [ ] Output encoding.
- [ ] Secrets protection.
- [ ] Dependency governance.

> **Non-Claim Safeguard (`DOC-28`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_28 -->
