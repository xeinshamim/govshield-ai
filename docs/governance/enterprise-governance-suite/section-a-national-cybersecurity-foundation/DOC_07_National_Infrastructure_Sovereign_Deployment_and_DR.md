# Document 7 — National Infrastructure, Sovereign Deployment, Network Architecture, Scalability, DR & Business Continuity

| Document Control | Value |
| :--- | :--- |
| **Document ID** | `GOVSHIELD-DOC-07` |
| **Specification Reference** | `Stranex Core.pdf` pp. 185–205 |
| **Status** | `PARTIALLY VERIFIED` (IaC/Helm/Terraform/DR scripts verified in repo; live DC provisioning & timed failover `UNVERIFIED`) |
| **Cross-References** | `infrastructure/helm/`, `infrastructure/terraform/`, `infrastructure/dr/`, `infrastructure/nats/`, `DOC_15`, `DOC_37`, `DOC_41` |

## 1. Existing vs. Target Infrastructure Separation

| Layer | Existing in Repository (`VERIFIED`) | Target Production Requirement (`UNVERIFIED` / `PROPOSED`) |
| :--- | :--- | :--- |
| **Orchestration** | Helm chart + **12 values overlays** (`values-production.yaml`, `values-airgapped.yaml`, `values-multidc.yaml`, `values-dr.yaml`, `values-pilot.yaml`, etc.) enforcing PSS `restricted` | Live 3-zone HA Kubernetes cluster at Bangladesh NDC (`G-08`) |
| **IaC Provisioning** | `infrastructure/terraform/` baseline manifests | Sovereign DC state backend, drift detection & change control |
| **Database Tier** | PostgreSQL 16 + TimescaleDB migrations (`001`–`024`), PgBouncer Helm template | Primary + streaming replica + encrypted WAL archive |
| **Event Bus** | NATS JetStream TLS configs (`infrastructure/nats/`, supercluster conf) | Live multi-DC JetStream replication & quorum test |
| **Object Storage** | MinIO WORM architecture (`src/server/storage/wormObjectStore.ts`) | Live S3 Object Lock Compliance Mode cluster |
| **Identity & Secrets** | Keycloak realm (`govshield-realm.json`), ExternalSecrets template, `.sops.yaml` | Sovereign Vault cluster + FIPS HSM PKCS#11 (`TBC-20`) |
| **AI Compute** | Local vLLM/Ollama routing + deterministic fallback | Dedicated on-prem GPU nodes (`TBC-19`) |
| **Air-Gap Supply** | `infrastructure/airgap/` & `infrastructure/harbor/` Buildx/Trivy/Syft/Cosign scripts | Operational Harbor mirror inside sovereign DC |

## 2. Network & High-Availability Topology
- **Zone Z1 (Public/DMZ):** Corporate Website + allowlisted public Docs (`apps/corporate-web`). Zero direct route to Zone Z3 DBs or Zone Z4 admin.
- **Zone Z2 (Application/Control):** Console BFF, FastAPI (`60` routes), Go Ingest (port分離 `admin:9091`), PySigma worker, Correlator worker, Redis HA.
- **Zone Z3 (Sovereign Data & AI):** PostgreSQL/TimescaleDB, MinIO WORM, NATS JetStream, Keycloak, Vault/HSM, Local GPU AI.
- **Zone Z4 (Privileged Admin/DR):** Break-glass bastion, PAM session recorder, Prometheus/Grafana/Alertmanager, Backup/DR controller.
- **NetworkPolicies (`VERIFIED` manifests):** Default-deny ingress/egress, zero external internet egress from Zone Z3.

## 3. Backup, DR, Failover & RTO/RPO Governance
- **Verified Automation:** `infrastructure/dr/backup-sovereign-state.sh`, `infrastructure/dr/restore-sovereign-state.sh`, encrypted DR Dockerfile (`@sha256:` pinned).
- **Automated Round-Trip Check:** `test_encrypted_dr_backup_and_restore_round_trip` passes in local Python test suite.
- **Live RTO / RPO Targets:** **`TBC`** pending National Cyber BIA (`TBC-12`) and witnessed failover/failback drill (`I-04`). Do **not** cite assumed numeric RTO/RPO commitments in contracts until measured on live NDC/DR hardware.

---

<!-- SOURCE-ADDENDUM-START: DOC_07 -->
## Source Specification Reconciliation Addendum — Document 7 (`DOC-07`)

> **Provenance:** Merged directly from `Paste_January_02__2027_-_7_05AM_c213ed93` — Wrapper `DOCUMENT SEVEN` (lines `5,375`–`5,945`, `571` source lines). Internal specification title: *National Infrastructure, Sovereign Deployment, Network Architecture, Scalability, Disaster Recovery & Business Continuity Plan*. Zero application source code, API routes, RBAC definitions, migrations (`001`–`024`), or CI/CD workflows were modified during this reconciliation.

### D07-ADD.1 Complete Sub-Deliverable Register (10 Items)

| Sub-ID | Required Sub-Deliverable | Accountable / Review Role | Evidence Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `7A` | National Infrastructure Architecture | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7B` | National Network and Security Architecture | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7C` | Capacity and Scalability Plan | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7D` | High Availability and Disaster Recovery Plan | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7E` | Business Continuity Plan | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7F` | DevSecOps and Deployment Governance | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7G` | Infrastructure Bill of Materials and TCO | `G-08 / I-04 / V-05` | `TBC` | Mapped to `DOC-07` baseline |
| `7H` | Infrastructure Testing and Acceptance Plan | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7I` | Government–Vendor Infrastructure Responsibility Schedule | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |
| `7J` | Infrastructure Readiness Master Register | `G-08 / I-04 / V-05` | `PROPOSED` | Mapped to `DOC-07` baseline |

### D07-ADD.2 Mandatory Governance Registers, Inventories & Matrices (2 Captured)

- Infrastructure Readiness Master Register
- Cross-Document Issue Register

### D07-ADD.3 SOP, Playbook & Procedure Coverage Checklist (16 Captured)

- [ ] Agency coordination
- [ ] Government decision authority
- [ ] Service restoration
- [ ] Post-disruption review
- [ ] 1. Identity and access.
- [ ] 2. National SOC coordination.
- [ ] 3. Security alert processing.
- [ ] 4. Incident management.
- [ ] 5. Evidence access.
- [ ] 6. Agency operations.
- [ ] 7. Executive reporting.
- [ ] 8. AI-assisted features.
- [ ] AI-assisted functionality must not become a single point of failure for core security operations.
- [ ] Expected outcome
- [ ] Actual outcome
- [ ] Evidence

### D07-ADD.4 Operational Templates, Forms & Checklists (1 Captured)

- Identify Responsible, Accountable, Consulted and Informed parties.

> **Non-Claim Safeguard (`DOC-07`):** This addendum records governance requirements, sub-deliverables, registers, and acceptance gates from the source specification. It does **not** certify ISO/IEC 27001, SOC 2 Type II, EFQM recognition, statutory enactment, live DR/VAPT completion, customer traction, or commercial valuation without independent verifiable evidence.
<!-- SOURCE-ADDENDUM-END: DOC_07 -->
