# ADR-023: Assigned-Portal-Only Access Control & 10-Domain National Command Architecture

- **Status:** Accepted & Implemented
- **Date:** 2026-12-23
- **Deciders:** GovShield AI Principal Architecture, IAM/Zero-Trust, SOC, and Governance Teams

---

## 1. Context

Previously, operational consoles offered broad portal switchers and a global `"All 14 Groups"` directory, while the Privileged Command Portal (`/command`) duplicated 8 operational console panels (SIEM, Detections, Asset Registry, Forensic Chain of Custody, Threat Intel/Vuln, SOAR Playbooks, Sector Telemetry, and Foundation) alongside Command views.

For a national-scale enterprise cybersecurity platform, this violated strict least-privilege portal isolation and created ambiguous business capability ownership.

---

## 2. Decision

1. **Five-Portal Authoritative Ownership Matrix (`src/shared/portalAccess.ts`, `services/api/app/core/security.py`):**
   - `soc` (**SOC Analyst Console**): Operational alerts, SIEM analytics, threat intel & vulnerabilities, SOAR playbooks/approvals, asset registry, network topology, passive OT/SCADA telemetry, PQC inventory, SBOM/deepfake monitors.
   - `forensics` (**AI Forensic Studio**): Forensic chain-of-custody (`forensic_custody`), forensic dossiers (`forensic_dossier`), WORM audit verification (`audit`).
   - `rules` (**AI Rule Builder**): Detection engineering workbench (`detection_workbench`), AI Sigma rule drafting (`ai_rule_builder`), rule catalog (`rules`).
   - `executive` (**Executive CISO & Governance**): CISO hub (`ciso_hub`), compliance (`compliance`), agency workspace (`agency_workspace`), foundation setup (`foundation`), pilot readiness (`pilots`), cyber range (`cyber_range`), security session (`session`), and Platform Administration (`platform_admin`).
   - `command` (**National Command Portal**): Dedicated exclusively to strategic national coordination and governance across **10 Command Domains**:
     1. `national_cyber_command` (`cmd_national_overview`, `overview`)
     2. `agency_coordination` (`cmd_agency_coordination`, `comms`)
     3. `national_incident_command` (`cmd_incident_command`)
     4. `cii_oversight` (`cmd_cii_oversight`)
     5. `national_threat_intel` (`cmd_threat_intel`, `risks`)
     6. `national_ops_coordination` (`cmd_ops_coordination`, `roadmap`)
     7. `strategic_governance` (`cmd_strategic_governance`, `phases`, `gates`, `finance`)
     8. `platform_ops_sre` (`cmd_platform_sre`, `backup`, `logs`, `finops`)
     9. `privileged_approvals` (`cmd_privileged_approvals`)
     10. `national_reporting` (`cmd_national_reporting`)

2. **Default-Deny Assigned-Portal-Only Access Control:**
   - Unauthenticated requests fail closed with HTTP `401`.
   - Authenticated operators with empty/unknown/`READ_ONLY`/`AUTHENTICATED_OPERATOR` privileges, expired temporary assignments, revoked assignments, or wrong tenant scope resolve to `assignedPortals: []` and fail closed with HTTP `403` and `PORTAL_ACCESS_DENIED` WORM audit records.
   - Explicit per-operator portal assignments support single-portal, multi-portal, granular module subsets, `STANDARD` / `TEMPORARY` (bounded TTL) / `EMERGENCY` (ticket reference + Separation-of-Duties) scopes, and immediate revocation with optional active session invalidation (`revokeActiveSessions`).
   - `Command Portal` is explicitly assignable and excluded from non-superadmin default role bootstraps.

3. **Zero Unassigned Discovery:**
   - Removed `"All 14 Groups"` / `sidebarScope` from `EnterpriseConsolePortal.tsx`.
   - Removed duplicate operational panels from `CommandPortal.tsx` and added relocation notices when navigating to legacy subpaths (`/command/siem` → `/console/soc_siem`, etc.).
   - Portal switchers are omitted when a user holds `<= 1` assigned portal; navigation APIs (`/api/v1/navigation`, `/api/console/navigation`) return only assigned portals and authorized modules.
   - Direct URL entry into an unassigned portal or module renders `PermissionDeniedState` (`403`) without fetching unauthorized telemetry.

4. **Database Schema Persistence (`database/migrations/018_portal_module_assignments.sql`):**
   - Additive tables `soc.portal_assignments` (with `authorized_modules TEXT[]` column) and `soc.portal_assignment_audit_events` enforce tenant-isolated RLS persistence and SHA-256 WORM hash chaining alongside migrations `001–017`.

---

## 3. Consequences

- Every operational and strategic business capability has a single authoritative portal owner.
- Cross-portal privilege escalation via manual URL entry or direct API invocation is blocked server-side across both Track B (Express) and Track A (FastAPI + Next.js BFF).
- Platform Superadmins administer portal/module assignments in `PlatformAdminWorkspace.tsx` and Track A `PlatformAdminView.tsx` under MFA step-up (`X-GovShield-MFA-Assertion`), Separation of Duties, and immutable audit logging.
