# GovShield AI — Cryptographic Offline License Operations (Ed25519)

> **Standard ID:** `GS-SEC-LIC-02`  
> **Related ADR:** `ADR-018` (Ed25519 Hardware-Bound Offline Licensing)  
> **Purpose:** Enable commercial and B2G sovereign deployments in 100% air-gapped environments without phone-home telemetry or cloud license servers.

---

## 1. Zero Phone-Home Architecture

Government ministries, central banks, and defense enclaves prohibit external internet calls for license validation. GovShield AI uses **offline asymmetric Ed25519 digital signatures** verified locally against a pinned institutional public key compiled into the runtime verification service.

- **No External License Server Required:** Verification succeeds inside physically isolated dark-site vaults.
- **No Sensitive Data Transmitted:** Hardware binding uses an irreversible SHA-256 cluster fingerprint (never raw MAC addresses or hostnames leaked externally).
- **Tamper-Evident Entitlements:** Modifying seat limits, expiration dates, enabled modules, or deployment tier invalidates the Ed25519 signature immediately.

---

## 2. Canonical License Envelope Structure

```json
{
  "schemaVersion": "1.0",
  "licenseId": "GS-LIC-2026-BD-0042",
  "issuer": "GovShield AI Technologies Licensing Authority",
  "customerOrganization": "National Clearing & Settlement Agency",
  "deploymentProfile": "airgapped",
  "clusterFingerprintSha256": "7d9c4b1e...3f02a9",
  "entitlements": {
    "maxTenants": 12,
    "maxEndpoints": 5000,
    "modules": ["soc", "forensics", "rules", "executive", "command", "multi_siem_transpiler", "pqc_inventory"]
  },
  "issuedAt": "2026-12-01T00:00:00Z",
  "expiresAt": "2027-12-01T00:00:00Z",
  "gracePeriodDays": 30,
  "signatureAlg": "Ed25519",
  "signatureBase64": "<detached-ed25519-signature-over-canonical-json>"
}
```

---

## 3. Operational Lifecycle & Renewal Workflow

### Step 1: Generate Enclave Cluster Fingerprint (Offline)
Inside the customer cluster, the administrator computes the deterministic cluster fingerprint derived from the Kubernetes `kube-system` namespace UID (or static sovereign hardware token ID) hashed with SHA-256.

### Step 2: Issue Signed License (Offline HSM Signing Ceremony)
The Licensing Authority signs the canonical JSON payload using an air-gapped Ed25519 private key stored inside a FIPS 140-3 Level 3 HSM / offline YubiHSM. Private signing keys never touch CI/CD runners or cloud VMs.

### Step 3: Mount & Verify License in Enclave
Mount the signed license file as a Kubernetes Secret (`govshield-license`) at `/etc/govshield/license.json` (`0400`). On startup and every 6 hours, the runtime verifies:
1. Valid Ed25519 signature against the pinned public key.
2. `clusterFingerprintSha256` matches local enclave fingerprint.
3. Clock monotonicity check (rejects backward clock tampering past `issuedAt`).
4. Entitlement enforcement (seat/module gating).

---

## 4. Expiration, Grace Period & Safety-First Degradation

**Critical Operational Safety Guarantee:** An expired license MUST NEVER blind an active national SOC during a live cyberattack.

| License Window | Platform Behavior |
| :--- | :--- |
| **Active (`now <= expiresAt`)** | Full entitled functionality across all modules. |
| **Renewal Warning (`expiresAt - 30d`)** | Non-blocking banner in `/command` and Prometheus metric `govshield_license_days_remaining` triggers Ops alert. |
| **Grace Period (`expiresAt` to `+30d`)** | All active monitoring, alerting, forensic custody, and incident response remain **100% operational**. New tenant onboarding is paused with prominent renewal notice. |
| **Post-Grace Expired (`> +30d`)** | Read-only forensic evidence access, WORM audit export, and active alert viewing remain accessible for legal/operational continuity; new configuration mutations require valid license renewal. |
| **Invalid / Tampered Signature** | Immediate `CRITICAL` integrity alert in startup logs; production API refuses untrusted entitlements. |
