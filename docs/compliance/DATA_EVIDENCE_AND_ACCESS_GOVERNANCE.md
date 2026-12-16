# GovShield AI — Data Classification, Retention, Evidence Preservation, Access Review & Vendor Risk Governance

## 1. Data Classification Policy

| Classification Level | Examples in GovShield AI | Storage & Handling Mandate |
| --- | --- | --- |
| **RESTRICTED (Sovereign / Secret)** | Private signing keys, OIDC client secrets, raw forensic disk/memory captures, CII topology maps | Sovereign HSM/Vault + MinIO encrypted buckets; **never** transmitted to external public AI APIs (`airgapped` or redacted sovereign inference only) |
| **CONFIDENTIAL (Agency-Scoped)** | SIEM telemetry events, SOC alerts, analyst triage notes, WORM audit ledger entries, operator profiles | PostgreSQL/TimescaleDB with strict `tenant_id` Row-Level Security (RLS) + TLS 1.3 + AES-256 at rest |
| **INTERNAL (Platform Governance)** | Non-sensitive Sigma detection rules, sanitized architecture docs, aggregated anonymous pilot metrics | Version-controlled repository + access-controlled internal portals |
| **PUBLIC (Unclassified)** | Public marketing portal pages (`apps/corporate-web`), public user manual pages | Public CDN / unprivileged ingress tier (`Z1`), strictly isolated from `Z4` SOC infrastructure |

---

## 2. Data Retention & Deletion Policy

| Record Category | Minimum Hot Retention | Cold / WORM Archive | Disposition Method |
| --- | --- | --- | --- |
| **WORM Audit Ledger (`audit_logs`)** | 365 days | 7 years (regulatory minimum) | Append-only; early deletion prohibited by DB trigger; archival via signed Merkle-anchored export |
| **Forensic Evidence Packages** | 180 days active case | 5–7 years per legal hold | Cryptographic erasure (`crypto-shredding` of per-case DEK) after legal hold release & CISO dual-approval |
| **Raw Telemetry Events (`events`)** | 90 days TimescaleDB | 365 days object archive | Automated TimescaleDB chunk drop policies after checksummed cold backup |
| **Application & BFF Session State** | Session lifetime (`<= 12h` idle/abs) | Not retained | Immediate revocation / HttpOnly cookie expiry |

---

## 3. Digital Forensic Evidence Preservation & Chain of Custody

1. **Immutability at Acquisition:** Forensic artifacts uploaded to sovereign MinIO/object storage must be hashed immediately (`SHA-256`) with metadata recorded in PostgreSQL (`chain_of_custody` / WORM ledger).
2. **Cryptographic Verification:** Every analyst access, export, or integrity verification appends an immutable audit record linked to the previous entry via `SHA-256` chaining and periodic **RFC 6962 Merkle Tree anchors** (`POST /api/v1/audit/merkle/verify`).
3. **Human Accountability:** AI Forensic Studio generates strictly advisory briefs marked with evidence citations and prompt-injection warnings; AI cannot alter custody records or certify forensic admissibility.

---

## 4. Periodic Access Review Policy

- **Frequency:**
  - Privileged roles (`platform_superadmin`, `tenant_admin`, `soc_lead`): **Monthly (30 days)** access recertification.
  - Standard SOC operators (`soc_analyst`, `auditor_readonly`) & service accounts: **Quarterly (90 days)**.
- **Break-Glass Emergency Access:**
  - Stored in sealed sovereign Vault / dual-custody envelope; triggers immediate critical SIEM alert, mandatory MFA, maximum 4-hour TTL, and mandatory post-use WORM audit review within 24 hours.
- **Offboarding SLA:** Identity revocation in Keycloak/OIDC invalidates active access within token TTL (`<= 5 min` access token or immediate BFF logout/revocation).

---

## 5. Third-Party Vendor & Supply-Chain Risk Management

1. **Software Supply Chain:** Zero known Critical/High npm CVEs (`npm audit`), pinned container base images (`@sha256:` immutable digests), CycloneDX/SPDX SBOM generation, and signed image provenance (`cosign`) enforced in CI prior to deployment.
2. **External AI & Dependency Boundary:** GovShield AI core detection/triage paths operate deterministically or with local sovereign LLMs (`local_llm`) without external vendor egress in air-gapped deployments. Any optional cloud provider requires formal vendor security questionnaire, DPA, and data-residency approval.
3. **Annual Vendor Re-Evaluation:** Critical sub-processors, HSM/IAM vendors, and infrastructure providers undergo annual SOC 2 Type II / ISO 27001 attestation verification.

---

## 6. Security Incident Reporting Governance

- **Internal Escalation:** Severity `Critical` / suspected breach escalates to SOC Lead & CISO within **15 minutes** via Situation Room & out-of-band secure dispatch.
- **External / National Authority Notification:** Aligned with **Bangladesh Cyber Security Act 2023** & BGD e-GOV CIRT / sector regulator (e.g., Bangladesh Bank) mandatory incident reporting timelines upon confirmation of CII or regulated-entity impact.
