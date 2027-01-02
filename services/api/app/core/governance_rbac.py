from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

OrgType = Literal["government", "agency", "nsoc", "vendor", "independent", "service"]
ClearanceTier = Literal["PUBLIC", "RESTRICTED", "CONFIDENTIAL", "SECRET", "TOP_SECRET"]

CLEARANCE_RANK: dict[str, int] = {
    "PUBLIC": 0,
    "RESTRICTED": 1,
    "CONFIDENTIAL": 2,
    "SECRET": 3,
    "TOP_SECRET": 4,
}

# Actions strictly prohibited for vendor principals regardless of role mapping (CCR-02 / Doc 1B §8.2)
VENDOR_PROHIBITED_PERMISSIONS: frozenset[str] = frozenset(
    {
        "incidents:declare_sev1",
        "cross_agency:authorize",
        "cross_agency:approve",
        "forensics:legal_hold:lift",
        "forensics:export:seal",
        "governance:policy:publish",
        "governance:risk:accept",
        "assurance:grant:manage",
        "ai:killswitch:global",
        "rules:approve",
    }
)

# Actions strictly prohibited for independent read-only auditors/assessors
INDEPENDENT_PROHIBITED_MUTATIONS: frozenset[str] = frozenset(
    {
        "tenants:manage",
        "agents:enroll",
        "alerts:triage",
        "rules:manage",
        "rules:approve",
        "incidents:declare_sev1",
        "incidents:declare_agency",
        "incidents:transition",
        "cross_agency:authorize",
        "cross_agency:approve",
        "forensics:legal_hold:create",
        "forensics:legal_hold:lift",
        "forensics:export:seal",
        "governance:policy:publish",
        "governance:risk:accept",
        "assurance:grant:manage",
        "ai:killswitch:global",
    }
)


@dataclass(frozen=True)
class GovernanceRoleSpec:
    role_id: str
    slug: str
    display_name: str
    canonical_role: str
    org_type: OrgType
    mfa_mandatory: bool
    default_clearance: ClearanceTier
    extra_permissions: frozenset[str] = frozenset()


# Complete 41-Role National Governance Taxonomy aligned 1:1 with Document 1B (GOVSHIELD-GOV-01B §2)
# Maps hierarchically to the 6 canonical Track A roles for 100% backward compatibility.
GOVERNANCE_ROLE_SPECS: tuple[GovernanceRoleSpec, ...] = (
    # --- Tier 1: National Government Roles (RL-N01 .. RL-N10) ---
    GovernanceRoleSpec(
        "RL-N01", "gov_ncgb_chair", "NCGB Member / Chair",
        "auditor_readonly", "government", True, "SECRET",
        frozenset({"governance:policy:publish", "governance:policy:read", "governance:risk:accept", "assurance:read"}),
    ),
    GovernanceRoleSpec(
        "RL-N02", "gov_nca_commander", "National Command Authority Commander",
        "platform_superadmin", "government", True, "TOP_SECRET",
        frozenset({
            "incidents:declare_sev1", "incidents:declare_agency", "incidents:read", "incidents:transition",
            "cross_agency:authorize", "cross_agency:approve", "cross_agency:read",
            "ai:killswitch:global", "governance:policy:read", "governance:risk:accept", "assurance:read",
        }),
    ),
    GovernanceRoleSpec(
        "RL-N03", "gov_platform_owner", "Government Platform Owner (GPO)",
        "platform_superadmin", "government", True, "SECRET",
        frozenset({
            "governance:policy:publish", "governance:policy:read", "governance:risk:accept",
            "assurance:read", "assurance:grant:manage", "incidents:read", "cross_agency:read",
        }),
    ),
    GovernanceRoleSpec(
        "RL-N04", "gov_system_owner", "Government System Owner (GSO / CAB Chair)",
        "platform_superadmin", "government", True, "SECRET",
        frozenset({
            "governance:policy:read", "assurance:read", "assurance:grant:manage",
            "incidents:read", "cross_agency:read", "itsm:cab:approve",
        }),
    ),
    GovernanceRoleSpec(
        "RL-N05", "gov_giso", "Government Information Security Officer (GISO)",
        "platform_superadmin", "government", True, "TOP_SECRET",
        frozenset({
            "governance:policy:publish", "governance:policy:read", "governance:risk:accept",
            "assurance:read", "assurance:grant:manage", "assurance:vapt:manage",
            "cross_agency:approve", "cross_agency:read", "ai:killswitch:global",
            "rules:approve", "forensics:legal_hold:read", "incidents:read",
        }),
    ),
    GovernanceRoleSpec(
        "RL-N06", "gov_data_governance", "Government Data Governance Authority",
        "auditor_readonly", "government", True, "SECRET",
        frozenset({
            "governance:policy:publish", "governance:policy:read",
            "cross_agency:authorize", "cross_agency:approve", "cross_agency:read",
            "forensics:legal_hold:create", "forensics:legal_hold:lift", "forensics:legal_hold:read",
            "assurance:read",
        }),
    ),
    GovernanceRoleSpec(
        "RL-N07", "gov_procurement_officer", "Government Procurement & Contract Manager",
        "auditor_readonly", "government", True, "RESTRICTED",
        frozenset({"governance:policy:read", "assurance:read"}),
    ),
    GovernanceRoleSpec(
        "RL-N08", "gov_infra_ops", "Government Infrastructure & DC Operator",
        "tenant_admin", "government", True, "CONFIDENTIAL",
        frozenset({"governance:policy:read", "incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-N09", "gov_audit_authority", "Government Audit & Compliance Authority",
        "auditor_readonly", "government", True, "SECRET",
        frozenset({"governance:policy:read", "assurance:read", "assurance:grant:manage", "forensics:legal_hold:read", "cross_agency:read", "incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-N10", "gov_bcdr_authority", "Government Business Continuity & DR Authority",
        "auditor_readonly", "government", True, "CONFIDENTIAL",
        frozenset({"governance:policy:read", "assurance:read", "incidents:read"}),
    ),

    # --- Tier 2: Agency Roles (RL-A01 .. RL-A10) ---
    GovernanceRoleSpec(
        "RL-A01", "agency_head", "Agency Head / Authorized Representative",
        "auditor_readonly", "agency", True, "CONFIDENTIAL",
        frozenset({"governance:policy:read", "governance:risk:accept", "forensics:export:seal", "incidents:read", "assurance:read"}),
    ),
    GovernanceRoleSpec(
        "RL-A02", "agency_ciso", "Agency CISO",
        "tenant_admin", "agency", True, "SECRET",
        frozenset({
            "governance:policy:read", "governance:risk:accept", "assurance:read", "assurance:vapt:manage",
            "incidents:declare_agency", "incidents:read", "incidents:transition",
            "forensics:legal_hold:create", "forensics:legal_hold:read",
        }),
    ),
    GovernanceRoleSpec(
        "RL-A03", "agency_security_officer", "Agency Security Officer",
        "tenant_admin", "agency", True, "CONFIDENTIAL",
        frozenset({"governance:policy:read", "assurance:read", "assurance:vapt:manage", "incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-A04", "agency_admin", "Agency Tenant Administrator",
        "tenant_admin", "agency", True, "CONFIDENTIAL",
        frozenset({"governance:policy:read", "incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-A05", "agency_soc_manager", "Agency SOC Manager",
        "soc_lead", "agency", True, "CONFIDENTIAL",
        frozenset({"incidents:declare_agency", "incidents:read", "incidents:transition", "rules:approve", "governance:policy:read"}),
    ),
    GovernanceRoleSpec(
        "RL-A06", "agency_soc_analyst_l1", "Agency SOC Analyst L1",
        "soc_analyst", "agency", False, "RESTRICTED",
        frozenset({"incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-A07", "agency_soc_analyst_l2", "Agency SOC Analyst L2",
        "soc_analyst", "agency", True, "CONFIDENTIAL",
        frozenset({"incidents:declare_agency", "incidents:read", "incidents:transition"}),
    ),
    GovernanceRoleSpec(
        "RL-A08", "agency_incident_commander", "Agency Incident Commander",
        "soc_lead", "agency", True, "SECRET",
        frozenset({"incidents:declare_agency", "incidents:read", "incidents:transition", "forensics:legal_hold:create", "forensics:legal_hold:read"}),
    ),
    GovernanceRoleSpec(
        "RL-A09", "agency_forensic_investigator", "Agency Forensic Investigator",
        "soc_lead", "agency", True, "SECRET",
        frozenset({"forensics:legal_hold:create", "forensics:legal_hold:read", "incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-A10", "agency_evidence_custodian", "Agency Evidence Custodian & Legal Liaison",
        "auditor_readonly", "agency", True, "SECRET",
        frozenset({"forensics:legal_hold:create", "forensics:legal_hold:lift", "forensics:legal_hold:read", "forensics:export:seal", "incidents:read"}),
    ),

    # --- Tier 3: National SOC Roles (RL-S01 .. RL-S10) ---
    GovernanceRoleSpec(
        "RL-S01", "nsoc_director", "National SOC Director",
        "soc_lead", "nsoc", True, "TOP_SECRET",
        frozenset({
            "incidents:declare_agency", "incidents:read", "incidents:transition",
            "cross_agency:authorize", "cross_agency:read", "ai:killswitch:global",
            "rules:approve", "governance:policy:read", "assurance:read",
        }),
    ),
    GovernanceRoleSpec(
        "RL-S02", "nsoc_manager", "National SOC Manager",
        "soc_lead", "nsoc", True, "SECRET",
        frozenset({"incidents:declare_agency", "incidents:read", "incidents:transition", "rules:approve", "cross_agency:read"}),
    ),
    GovernanceRoleSpec(
        "RL-S03", "nsoc_analyst_l1", "National SOC L1 Analyst",
        "soc_analyst", "nsoc", True, "RESTRICTED",
        frozenset({"incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-S04", "nsoc_analyst_l2", "National SOC L2 Analyst",
        "soc_analyst", "nsoc", True, "CONFIDENTIAL",
        frozenset({"incidents:read", "incidents:transition"}),
    ),
    GovernanceRoleSpec(
        "RL-S05", "nsoc_analyst_l3", "National SOC L3 Threat Hunter",
        "soc_lead", "nsoc", True, "SECRET",
        frozenset({"incidents:read", "incidents:transition", "cross_agency:read", "forensics:legal_hold:read"}),
    ),
    GovernanceRoleSpec(
        "RL-S06", "nsoc_threat_intel", "National Threat Intelligence Analyst",
        "soc_analyst", "nsoc", True, "CONFIDENTIAL",
        frozenset({"incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-S07", "nsoc_incident_coordinator", "National Incident Coordinator",
        "soc_analyst", "nsoc", True, "CONFIDENTIAL",
        frozenset({"incidents:read", "incidents:transition"}),
    ),
    GovernanceRoleSpec(
        "RL-S08", "nsoc_incident_commander", "National Incident Commander",
        "soc_lead", "nsoc", True, "TOP_SECRET",
        frozenset({
            "incidents:declare_agency", "incidents:read", "incidents:transition",
            "cross_agency:authorize", "cross_agency:read", "forensics:legal_hold:create", "forensics:legal_hold:read",
        }),
    ),
    GovernanceRoleSpec(
        "RL-S09", "nsoc_detection_lead", "National Detection Engineering Lead",
        "soc_lead", "nsoc", True, "CONFIDENTIAL",
        frozenset({"incidents:read"}),
    ),
    GovernanceRoleSpec(
        "RL-S10", "nsoc_platform_operator", "National SOC Platform Operator",
        "soc_analyst", "nsoc", True, "RESTRICTED",
        frozenset({"incidents:read"}),
    ),

    # --- Tier 4: Vendor Contracted Roles (RL-V01 .. RL-V08) — Zero Standing Prod Admin ---
    GovernanceRoleSpec("RL-V01", "vendor_exec_sponsor", "Vendor Executive Sponsor", "auditor_readonly", "vendor", True, "PUBLIC", frozenset()),
    GovernanceRoleSpec("RL-V02", "vendor_sdm", "Vendor Service Delivery Manager", "auditor_readonly", "vendor", True, "RESTRICTED", frozenset()),
    GovernanceRoleSpec("RL-V03", "vendor_devsecops", "Vendor DevSecOps Engineer (JIT)", "soc_analyst", "vendor", True, "RESTRICTED", frozenset()),
    GovernanceRoleSpec("RL-V04", "vendor_app_engineer", "Vendor Application Engineer (Non-Prod/JIT)", "soc_analyst", "vendor", True, "RESTRICTED", frozenset()),
    GovernanceRoleSpec("RL-V05", "vendor_db_infra_engineer", "Vendor DB/Infra Engineer (JIT)", "soc_analyst", "vendor", True, "RESTRICTED", frozenset()),
    GovernanceRoleSpec("RL-V06", "vendor_security_engineer", "Vendor Security Engineer", "auditor_readonly", "vendor", True, "RESTRICTED", frozenset({"assurance:read"})),
    GovernanceRoleSpec("RL-V07", "vendor_soc_surge_engineer", "Vendor SOC/IR Surge Engineer (Scoped)", "soc_analyst", "vendor", True, "RESTRICTED", frozenset({"incidents:read"})),
    GovernanceRoleSpec("RL-V08", "vendor_release_manager", "Vendor Release Manager", "auditor_readonly", "vendor", True, "RESTRICTED", frozenset()),

    # --- Tier 5: Independent Assurance Roles (RL-I01 .. RL-I03) — Strictly Read-Only ---
    GovernanceRoleSpec(
        "RL-I01", "ind_vapt_assessor", "Independent Accredited VAPT Assessor",
        "auditor_readonly", "independent", True, "CONFIDENTIAL",
        frozenset({"assurance:read", "governance:policy:read"}),
    ),
    GovernanceRoleSpec(
        "RL-I02", "ind_security_auditor", "Independent Security & ISO 27001 Auditor",
        "auditor_readonly", "independent", True, "SECRET",
        frozenset({"assurance:read", "governance:policy:read", "forensics:legal_hold:read", "cross_agency:read"}),
    ),
    GovernanceRoleSpec(
        "RL-I03", "ind_dr_witness", "Independent DR & Compliance Witness",
        "auditor_readonly", "independent", True, "CONFIDENTIAL",
        frozenset({"assurance:read", "governance:policy:read"}),
    ),
)

# Indexes for O(1) lookup by RL-* ID or lowercase slug
GOVERNANCE_ROLE_BY_ID: dict[str, GovernanceRoleSpec] = {spec.role_id: spec for spec in GOVERNANCE_ROLE_SPECS}
GOVERNANCE_ROLE_BY_SLUG: dict[str, GovernanceRoleSpec] = {spec.slug: spec for spec in GOVERNANCE_ROLE_SPECS}

ALL_GOVERNANCE_ROLE_IDENTIFIERS: frozenset[str] = frozenset(
    set(GOVERNANCE_ROLE_BY_ID.keys()) | set(GOVERNANCE_ROLE_BY_SLUG.keys())
)


def resolve_governance_role(raw_role: str | None) -> GovernanceRoleSpec | None:
    if not raw_role or not isinstance(raw_role, str):
        return None
    cleaned = raw_role.strip()
    if cleaned in GOVERNANCE_ROLE_BY_ID:
        return GOVERNANCE_ROLE_BY_ID[cleaned]
    lower = cleaned.lower()
    if lower in GOVERNANCE_ROLE_BY_SLUG:
        return GOVERNANCE_ROLE_BY_SLUG[lower]
    upper = cleaned.upper()
    if upper in GOVERNANCE_ROLE_BY_ID:
        return GOVERNANCE_ROLE_BY_ID[upper]
    return None


def is_clearance_sufficient(actor_clearance: str | None, required_clearance: str | None) -> bool:
    if not required_clearance:
        return True
    req_rank = CLEARANCE_RANK.get(required_clearance.strip().upper())
    if req_rank is None:
        return False
    actor_rank = CLEARANCE_RANK.get((actor_clearance or "PUBLIC").strip().upper(), 0)
    return actor_rank >= req_rank


def normalize_org_type(raw_org_type: str | None, gov_spec: GovernanceRoleSpec | None = None) -> OrgType:
    if isinstance(raw_org_type, str):
        clean = raw_org_type.strip().lower()
        if clean in ("government", "agency", "nsoc", "vendor", "independent", "service"):
            return clean  # type: ignore[return-value]
    if gov_spec is not None:
        return gov_spec.org_type
    return "government"


def normalize_clearance_tier(
    raw_clearance: str | None,
    gov_spec: GovernanceRoleSpec | None = None,
) -> ClearanceTier:
    if isinstance(raw_clearance, str):
        clean = raw_clearance.strip().upper()
        if clean in CLEARANCE_RANK:
            return clean  # type: ignore[return-value]
    if gov_spec is not None:
        return gov_spec.default_clearance
    return "RESTRICTED"
