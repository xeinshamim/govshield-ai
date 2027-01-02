# Document 26 — National Cybersecurity Data Security, Encryption, Cryptographic Key Management, PKI & Digital Trust

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-26` |
| **Specification Reference** | `Stranex Core.pdf` pp. 659–686 |
| **Status** | `PARTIALLY VERIFIED` (Ed25519 licensing, SHA-256 WORM, HMAC webhooks, SOPS/ExternalSecrets & Vault manifests verified; live HSM root ceremony `TBC-20`) |

## 1. Cryptographic Baseline Standards
| Layer | Required Standard | Repository Evidence | Status |
| :--- | :--- | :--- | :--- |
| **Encryption in Transit** | TLS 1.3 (or TLS 1.2 strong AEAD min); mTLS for Go ingest & NATS (`tls://`); `PGSSLMODE=verify-full` | `values-production.yaml`, `values-airgapped.yaml`, `itsm.py` | `VERIFIED` (manifests/code) |
| **Encryption at Rest** | AES-256-GCM envelope encryption for DB volumes, backups, MinIO WORM & model artifacts | `ADR-019`, `infrastructure/dr/` | `PARTIALLY VERIFIED` |
| **Digital Signatures & Integrity** | RS256 OIDC JWTs, Ed25519 offline licenses (`ADR-018`), Cosign container signing, SHA-256 WORM/Merkle chain, HMAC-SHA256 webhooks | `oidc.py`, `license_manager.py`, `merkle.py`, `itsm.py` | `VERIFIED` (code) |
| **Secrets & Key Management** | Vault Transit / PKCS#11 HSM, ExternalSecrets, `.sops.yaml`; zero hardcoded secrets | `infrastructure/secrets/`, `lint-ts-security.mjs` | `PARTIALLY VERIFIED` (live HSM `UNVERIFIED`) |
| **Post-Quantum Readiness** | PQC cryptographic inventory module tracking algorithms at quantum harvest risk | `docs/guides/OT_SCADA_AND_PQC_READINESS_GUIDE.md` | `PARTIALLY VERIFIED` |

## 2. Key Ceremony, Rotation & Recovery (`TBC-20`)
- Root CA & HSM Master Keys require **multi-custodian quorum** (e.g., 3-of-5 Government key custodians designated by `G-05`/`G-06`; Vendor holds zero solo root-key control).
- Automated TLS certificate renewal + alerting before expiry; documented compromise-triggered emergency key rotation & revocation procedure.

---

<!-- SOURCE-ADDENDUM-START: DOC_26 -->
## Source Specification Reconciliation Addendum — Document 26 (`DOC-26`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT TWENTY-EIGHT` (lines `19,194`–`19,958`, `765` source lines). Internal specification title: *NATIONAL CYBERSECURITY DATA SECURITY, ENCRYPTION, CRYPTOGRAPHIC KEY MANAGEMENT, PKI & DIGITAL TRUST FRAMEWORK*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D26-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `26A` | National Data Classification and Encryption Policy | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-26` baseline |
| `26B` | Cryptographic Key Management Policy and Procedures | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-26` baseline |
| `26C` | HSM/KMS Architecture and Key Custody Model | `G-05 / RL-N05 / V-02` | `PARTIALLY VERIFIED` | Mapped to `DOC-26` baseline |
| `26D` | National PKI and Certificate Governance Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-26` baseline |
| `26E` | Digital Signature and Trusted Document Framework | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-26` baseline |
| `26F` | Forensic Evidence Integrity and Chain-of-Custody Standard | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-26` baseline |
| `26G` | Cryptographic Incident Response Playbooks | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-26` baseline |
| `26H` | Cryptographic Security Testing and Assurance Plan | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-26` baseline |
| `26I` | Government–Vendor Cryptographic Responsibility Matrix | `G-05 / RL-N05 / V-02` | `PROPOSED` | Mapped to `DOC-26` baseline |
| `26J` | Cryptographic Implementation Roadmap and Cost Model | `G-05 / RL-N05 / V-02` | `TBC` | Mapped to `DOC-26` baseline |

### D26-ADD.2 Mandatory Governance Registers, Inventories & Matrices (1 Captured)

- Vendor Cryptographic Responsibility Matrix

### D26-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] Destruction evidence.
- [ ] Root keys.
- [ ] Key Encryption Keys (KEKs).
- [ ] Data Encryption Keys (DEKs).
- [ ] Signing keys.
- [ ] TLS private keys.
- [ ] API authentication secrets.
- [ ] Service account credentials.
- [ ] AI integration secrets.
- [ ] Code-signing keys.
- [ ] Evidence-signing keys.
- [ ] Design a cryptographic key inventory and ownership register.
- [ ] Suspected private-key compromise.
- [ ] Confirmed signing-key compromise.
- [ ] Encryption-key leakage.
- [ ] KMS compromise.

### D26-ADD.4 Operational Templates, Forms & Checklists (4 Captured)

- Audit logging.
- Certificate rotation.
- Certificate dependency map.
- Migration impact assessment.

### D26-ADD.5 Final Acceptance Criteria & Non-Claim Safeguards (11 Captured)

- [ ] 19. Cross-document consistency report.
- [ ] 20. Unresolved decisions and dependencies.
- [ ] Exact repository or infrastructure integration point.
- [ ] Existing behavior that must remain unchanged.
- [ ] Security objective.
- [ ] Technical implementation approach.
- [ ] Dependencies.
- [ ] Migration or compatibility impact.
- [ ] Test requirements.
- [ ] Rollback plan.
- [ ] Acceptance evidence.

> **Non-Claim Safeguard (`DOC-26`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_26 -->
