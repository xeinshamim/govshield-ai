# GovShield AI — Responsible Disclosure & Vulnerability Disclosure Policy (RFC 9116)

> **Policy Identifier:** `GS-SEC-VDP-01`  
> **Machine-Readable Endpoint:** `/.well-known/security.txt` (RFC 9116 compliant)  
> **Primary Security Contact:** `security@govshield.ai`  
> **Preferred Languages:** English (`en`), Bengali (`bn`)

---

## 1. Commitment to Coordinated Vulnerability Disclosure

GovShield AI Technologies treats security as a foundational engineering mandate. We welcome responsible, good-faith vulnerability reports from independent security researchers, national CIRTs, institutional operators, and partners.

When you report a vulnerability under this policy, we commit to:

- Acknowledge receipt of your report within **2 business days**.
- Provide an initial severity triage and reproduction status within **5 business days**.
- Maintain transparent communication during remediation and verification retesting.
- Refrain from initiating legal action against researchers who follow the good-faith boundaries below.

---

## 2. In-Scope Assets

| Category | In-Scope Targets |
| :--- | :--- |
| **Public Web Properties** | GovShield AI corporate web frontends, API health/public endpoints, documentation portals |
| **Core Platform Software** | Authenticated portal APIs (`/api/v1/*`), RBAC/ABAC boundaries, tenant isolation (RLS), authentication/OIDC flows |
| **Endpoint Collectors & Ingest** | Linux eBPF agent (`agents/linux-ebpf`), Windows passive collector (`agents/windows-passive`), Go ingest parser (`services/ingest`) |
| **Cryptographic & Forensic Controls** | WORM audit hash chaining, S3 Object Lock enforcement, Ed25519 offline licensing, AI prompt-injection/PII guardrails |

---

## 3. Good-Faith Research Boundaries (Safe Harbor)

To remain protected under this policy, researchers must:

1. **Protect Data Privacy:** Never access, download, modify, or destroy customer, government agency, or other users' data. If a vulnerability inadvertently exposes sensitive data, stop immediately, capture the minimum non-sensitive proof (e.g., HTTP status and redacted headers), and report it.
2. **Avoid Service Disruption:** Do not run volumetric denial-of-service (DoS/DDoS) attacks, automated credential stuffing, brute-force floods, or spam campaigns.
3. **No Social Engineering or Physical Intrusion:** Phishing employees, impersonating agency officials, or attempting physical intrusion into facilities is strictly out of scope.
4. **No Active OT/ICS Probing:** Never attempt to transmit active control writes or probes toward industrial control (SCADA/PLC) infrastructure.
5. **Coordinated Disclosure Window:** Allow reasonable remediation time (standard **90 days** for non-actively exploited issues; expedited for critical active risks) before public disclosure.

---

## 4. How to Submit a Report

Submit reports via **either**:

- **Email:** `security@govshield.ai` (include `[VDP]` in the subject line), or
- **Web Form:** `/en/responsible-disclosure` or `/bn/responsible-disclosure` (validated submission routed directly to security triage).

### Recommended Report Contents

1. **Affected Component / Endpoint:** Exact URL, API path, container image tag, or source file path.
2. **Vulnerability Class:** e.g., Cross-Tenant Authorization Bypass, SSRF, SQL Injection, Prompt-Injection Guardrail Bypass, Cryptographic Weakness.
3. **Step-by-Step Reproduction:** Minimal deterministic PoC (`curl` request, input payload, or test case) with expected vs. actual security outcome.
4. **Impact Assessment:** What an attacker could achieve under realistic threat assumptions.
5. **Suggested Mitigation (Optional):** Any recommended patch or configuration hardening.

---

## 5. Target Triage & Remediation Timelines

| CVSS v3.1 Severity | Acknowledgement | Triage Confirmation | Target Patch Window |
| :--- | :---: | :---: | :---: |
| **Critical (9.0–10.0)** | ≤ 24 hours | ≤ 48 hours | ≤ 7 days (emergency release) |
| **High (7.0–8.9)** | ≤ 2 business days | ≤ 5 business days | ≤ 30 days |
| **Medium (4.0–6.9)** | ≤ 2 business days | ≤ 5 business days | ≤ 60 days |
| **Low (0.1–3.9)** | ≤ 2 business days | ≤ 10 business days | Next scheduled maintenance release |

---

## 6. Out-of-Scope Findings

The following generally do not qualify as actionable security vulnerabilities unless paired with a demonstrable exploit chain:

- Missing non-security HTTP headers or subjective best-practice banners without security impact.
- Self-XSS requiring unrealistic user cooperation.
- Rate-limiting reports on public informational GET pages that do not expose sensitive data or incur backend cost.
- Reports from unverified automated scanners without manual validation and proof of impact.
- Publicly disclosed vulnerabilities in third-party dependencies that are already tracked and unreachable in our deployment profile.
