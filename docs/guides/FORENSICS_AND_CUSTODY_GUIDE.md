# GovShield AI — Digital Forensics Studio & Legal Chain of Custody Guide

> **Classification:** Operational & Legal Evidence Procedure (Z2-SOC / Z4-Command)  
> **Target Audience:** Digital Forensic Investigators (DFIR), SOC Managers, Legal/Compliance Auditors  
> **Portal Route:** `/console/forensics` (AI Forensic Studio)  
> **Storage Architecture:** MinIO / S3 Object Lock (WORM Compliance Mode) + PostgreSQL Tamper-Chained Ledger

---

## 1. Evidence Integrity Principles

Forensic evidence collected during a national or enterprise cyber incident must withstand technical scrutiny, regulatory review, and judicial admissibility requirements. GovShield AI enforces five architectural guarantees:

1. **Zero Binary Blobs in Transactional Databases:** Raw disk images, PCAPs, memory snapshots, and log bundles are never stored in ordinary PostgreSQL columns. Binaries reside exclusively in sovereign S3-compatible object storage (MinIO) configured with **Object Lock WORM (`COMPLIANCE` retention mode)** and TLS encryption in transit.
2. **Cryptographic Provenance at Acquisition:** Every uploaded or collected artifact is hashed with **SHA-256** upon acquisition and re-verified server-side before commitment to the evidence vault.
3. **Append-Only Chain of Custody:** Every view, download, hash re-verification, custodian transfer, and dossier export writes an immutable record linked to the previous entry's SHA-256 digest (`prev_hash -> entry_hash`).
4. **Four-Eyes Dossier Sealing:** Finalizing an official Forensic Investigation Dossier requires independent review and cryptographic sign-off by a second authorized investigator or `SOC_MANAGER` with fresh MFA step-up.
5. **Separation of Evidence from AI Narrative:** AI-assisted timeline synthesis clearly segregates **Verified Artifacts (with SHA-256 references)** from **Analyst/Model Hypotheses** and requires explicit human sign-off prior to export.

---

## 2. Cryptographic Evidence Pipeline

```text
[Volatile Host / Endpoint / Network Capture]
                   │
                   ▼ (Local SHA-256 Digest Computed Before Transfer)
   [Authenticated Upload -> POST /api/v1/forensics/artifacts]
                   │
        ┌──────────┴──────────┐
        ▼                     ▼
 [MinIO S3 Object Lock]  [PostgreSQL Evidence Metadata + WORM Audit Chain]
 (WORM Retention Mode)   (artifact_id, sha256, tenant_id, custodian_uid,
  Versioned, Immutable    storage_key, object_lock_until, prev_hash, entry_hash)
        │                     │
        └──────────┬──────────┘
                   ▼
 [Chronological Timeline Correlation + Media Authenticity Triage]
                   │
                   ▼ (Four-Eyes Reviewer Sign-Off + MFA)
 [Sealed Forensic Dossier Manifest (JSON / Printable Report + Root Hash)]
```

---

## 3. Step-by-Step Forensic Acquisition & Verification

### Step 1: Compute Client-Side Hash Before Upload

Always hash forensic files on the acquisition workstation before uploading so end-to-end transport integrity is provable:

```bash
# Linux / macOS
sha256sum memory_web-prod-04_20261220.lime > memory_web-prod-04.sha256

# Windows PowerShell
Get-FileHash -Algorithm SHA256 .\sysmon_export_20261220.evtx | Format-List
```

### Step 2: Register Artifact & Enforce WORM Retention

Artifacts are registered under a specific `caseId` with explicit classification (`RESTRICTED`, `CONFIDENTIAL`, `SECRET`), acquisition method, and retention window (e.g., 365 days minimum for regulatory or legal holds).

```bash
curl -sS -X POST "https://soc.agency.gov.bd/api/v1/forensics/artifacts" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "caseId": "case_01J9X9M1",
    "filename": "sysmon_export_20261220.evtx",
    "artifactType": "EVENT_LOG",
    "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "sizeBytes": 4829184,
    "acquisitionSource": "web-prod-04 (Windows Passive Collector)",
    "classification": "CONFIDENTIAL",
    "retentionDays": 730
  }'
```

### Step 3: Record Custody Transfers

Whenever an artifact is inspected by a secondary DFIR specialist, exported for external CIRT coordination, or handed over to legal counsel, record the custody event:

- **Custodian From / To:** Verified operator UID and organizational role.
- **Purpose:** Investigation, Malware Reverse Engineering, Legal Discovery, or External Audit.
- **Hash Verification Result:** Server re-validates object digest against the stored SHA-256 record (`MATCH` vs. `TAMPER_ALERT`).

### Step 4: Four-Eyes Dossier Sealing

A forensic dossier combines:
1. Case metadata, affected assets, and incident timeline.
2. Complete manifest of linked artifacts with SHA-256 digests and WORM storage keys.
3. Full chronological Chain of Custody ledger.
4. Analyst findings clearly separated from model-assisted hypotheses.
5. Independent reviewer MFA sign-off and deterministic dossier root hash.

> **Fail-Closed Rule:** If MinIO Object Lock verification fails or the attestation signing key is unavailable in production mode, dossier sealing fails closed (`HTTP 503`) rather than issuing an unsigned or unverified certificate.

---

## 4. Assurance Evidence Vault & External Assessor Grants

In addition to incident DFIR artifacts, **AI Forensic Studio** integrates with the **Assurance Evidence Vault** (`/api/v1/assurance/*`) for ISO/IEC 27001 readiness and VAPT remediation tracking:

| Workflow | Endpoint | Required Role | Audit Control |
| :--- | :--- | :--- | :--- |
| Create Assessment Window | `POST /api/v1/assurance/windows` | `ORG_ADMIN`, `PLATFORM_SUPER_ADMIN` | Window scope + start/end dates logged |
| Upload Control Evidence | `POST /api/v1/assurance/evidence` | `SOC_MANAGER`, `ORG_ADMIN`, `AUDITOR` | SHA-256 digest + control ID mapping |
| Grant External Assessor Read | `POST /api/v1/assurance/assessor-grants` | `ORG_ADMIN`, `PLATFORM_SUPER_ADMIN` (MFA) | Strictly read-only, time-bounded expiry |
| Track VAPT Findings | `POST /api/v1/assurance/vapt-findings` | `SOC_MANAGER`, `ORG_ADMIN` | Severity, CVE/CWE, remediation SLA, retest evidence |

---

## 5. Independent Verification Checklist for Legal / Audit Review

An auditor or court technical expert can independently verify a GovShield AI Forensic Dossier using these steps:

1. Recompute `sha256sum` on every exported evidence file and match against `dossier.artifacts[].sha256`.
2. Recompute the chain of custody hashes sequentially from genesis (`entry[0].prevHash`) to tip (`entry[n].entryHash`).
3. Verify the dossier signature / HMAC attestation against the institutional verification key or Vault Transit public key.
4. Confirm in MinIO / S3 that `ObjectLockMode=COMPLIANCE` and `RetainUntilDate` remain intact and unmodified.
5. Cross-reference the Sealing Approver UID against the Proposer UID to confirm independent Separation of Duties.
