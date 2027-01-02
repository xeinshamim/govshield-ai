/**
 * GovShield AI — Unified RBAC Taxonomy Adapter (ADR-015)
 *
 * Bridges Track A canonical Keycloak/FastAPI lowercase realm roles with
 * Track B Express BFF / Firestore uppercase platform roles so federated
 * tokens and cross-track authorization checks resolve consistently.
 */

export type TrackARole =
  | 'platform_superadmin'
  | 'tenant_admin'
  | 'soc_lead'
  | 'soc_analyst'
  | 'auditor_readonly'
  | 'agent_ingestor';

export type TrackBRole =
  | 'PLATFORM_SUPER_ADMIN'
  | 'ORG_ADMIN'
  | 'SOC_MANAGER'
  | 'SOC_ANALYST'
  | 'FORENSIC_INVESTIGATOR'
  | 'DETECTION_ENGINEER'
  | 'AUDITOR'
  | 'SECURITY_AUDITOR'
  | 'SOAR_OPERATOR'
  | 'AUTHENTICATED_OPERATOR'
  | 'SERVICE_INGESTOR';

export const TRACK_A_TO_TRACK_B_ROLES: Readonly<Record<TrackARole, readonly TrackBRole[]>> = {
  platform_superadmin: ['PLATFORM_SUPER_ADMIN'],
  tenant_admin: ['ORG_ADMIN'],
  soc_lead: ['SOC_MANAGER', 'DETECTION_ENGINEER'],
  soc_analyst: ['SOC_ANALYST'],
  auditor_readonly: ['AUDITOR', 'SECURITY_AUDITOR'],
  agent_ingestor: ['SERVICE_INGESTOR'],
};

export const TRACK_B_TO_TRACK_A_ROLES: Readonly<Record<TrackBRole, readonly TrackARole[]>> = {
  PLATFORM_SUPER_ADMIN: ['platform_superadmin'],
  ORG_ADMIN: ['tenant_admin'],
  SOC_MANAGER: ['soc_lead'],
  SOC_ANALYST: ['soc_analyst'],
  FORENSIC_INVESTIGATOR: ['soc_analyst'],
  DETECTION_ENGINEER: ['soc_lead'],
  AUDITOR: ['auditor_readonly'],
  SECURITY_AUDITOR: ['auditor_readonly'],
  SOAR_OPERATOR: ['soc_analyst'],
  AUTHENTICATED_OPERATOR: [],
  SERVICE_INGESTOR: ['agent_ingestor'],
};

export const NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A: Readonly<Record<string, TrackARole>> = {
  // Tier 1: National Government (RL-N01..RL-N10)
  gov_ncgb_chair: 'auditor_readonly', 'rl-n01': 'auditor_readonly',
  gov_nca_commander: 'platform_superadmin', 'rl-n02': 'platform_superadmin',
  gov_platform_owner: 'platform_superadmin', 'rl-n03': 'platform_superadmin',
  gov_system_owner: 'platform_superadmin', 'rl-n04': 'platform_superadmin',
  gov_giso: 'platform_superadmin', 'rl-n05': 'platform_superadmin',
  gov_data_governance: 'auditor_readonly', 'rl-n06': 'auditor_readonly',
  gov_procurement_officer: 'auditor_readonly', 'rl-n07': 'auditor_readonly',
  gov_infra_ops: 'tenant_admin', 'rl-n08': 'tenant_admin',
  gov_audit_authority: 'auditor_readonly', 'rl-n09': 'auditor_readonly',
  gov_bcdr_authority: 'auditor_readonly', 'rl-n10': 'auditor_readonly',
  // Tier 2: Agency (RL-A01..RL-A10)
  agency_head: 'auditor_readonly', 'rl-a01': 'auditor_readonly',
  agency_ciso: 'tenant_admin', 'rl-a02': 'tenant_admin',
  agency_security_officer: 'tenant_admin', 'rl-a03': 'tenant_admin',
  agency_admin: 'tenant_admin', 'rl-a04': 'tenant_admin',
  agency_soc_manager: 'soc_lead', 'rl-a05': 'soc_lead',
  agency_soc_analyst_l1: 'soc_analyst', 'rl-a06': 'soc_analyst',
  agency_soc_analyst_l2: 'soc_analyst', 'rl-a07': 'soc_analyst',
  agency_incident_commander: 'soc_lead', 'rl-a08': 'soc_lead',
  agency_forensic_investigator: 'soc_lead', 'rl-a09': 'soc_lead',
  agency_evidence_custodian: 'auditor_readonly', 'rl-a10': 'auditor_readonly',
  // Tier 3: National SOC (RL-S01..RL-S10)
  nsoc_director: 'soc_lead', 'rl-s01': 'soc_lead',
  nsoc_manager: 'soc_lead', 'rl-s02': 'soc_lead',
  nsoc_analyst_l1: 'soc_analyst', 'rl-s03': 'soc_analyst',
  nsoc_analyst_l2: 'soc_analyst', 'rl-s04': 'soc_analyst',
  nsoc_analyst_l3: 'soc_lead', 'rl-s05': 'soc_lead',
  nsoc_threat_intel: 'soc_analyst', 'rl-s06': 'soc_analyst',
  nsoc_incident_coordinator: 'soc_analyst', 'rl-s07': 'soc_analyst',
  nsoc_incident_commander: 'soc_lead', 'rl-s08': 'soc_lead',
  nsoc_detection_lead: 'soc_lead', 'rl-s09': 'soc_lead',
  nsoc_platform_operator: 'soc_analyst', 'rl-s10': 'soc_analyst',
  // Tier 4: Vendor Contracted (RL-V01..RL-V08 — zero standing platform_superadmin)
  vendor_exec_sponsor: 'auditor_readonly', 'rl-v01': 'auditor_readonly',
  vendor_sdm: 'auditor_readonly', 'rl-v02': 'auditor_readonly',
  vendor_devsecops: 'soc_analyst', 'rl-v03': 'soc_analyst',
  vendor_app_engineer: 'soc_analyst', 'rl-v04': 'soc_analyst',
  vendor_db_infra_engineer: 'soc_analyst', 'rl-v05': 'soc_analyst',
  vendor_security_engineer: 'auditor_readonly', 'rl-v06': 'auditor_readonly',
  vendor_soc_surge_engineer: 'soc_analyst', 'rl-v07': 'soc_analyst',
  vendor_release_manager: 'auditor_readonly', 'rl-v08': 'auditor_readonly',
  // Tier 5: Independent Assurance (RL-I01..RL-I03 — strictly read-only)
  ind_vapt_assessor: 'auditor_readonly', 'rl-i01': 'auditor_readonly',
  ind_security_auditor: 'auditor_readonly', 'rl-i02': 'auditor_readonly',
  ind_dr_witness: 'auditor_readonly', 'rl-i03': 'auditor_readonly',
};

const KNOWN_TRACK_A = new Set<string>(Object.keys(TRACK_A_TO_TRACK_B_ROLES));
const KNOWN_TRACK_B = new Set<string>(Object.keys(TRACK_B_TO_TRACK_A_ROLES));

const PRIVILEGED_UNIFIED_ROLES = new Set<string>([
  'platform_superadmin',
  'tenant_admin',
  'soc_lead',
  'auditor_readonly',
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
  'FORENSIC_INVESTIGATOR',
  'DETECTION_ENGINEER',
  'AUDITOR',
  'SECURITY_AUDITOR',
]);

/**
 * Normalizes a mixed list of Track A (Keycloak lowercase) and Track B (uppercase)
 * role strings into deduplicated canonical Track B roles.
 */
export function normalizeToTrackBRoles(roles: readonly string[]): TrackBRole[] {
  const out = new Set<TrackBRole>();
  for (const raw of roles) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (KNOWN_TRACK_B.has(trimmed)) {
      out.add(trimmed as TrackBRole);
      continue;
    }

    const lower = trimmed.toLowerCase();
    if (KNOWN_TRACK_A.has(lower)) {
      for (const mapped of TRACK_A_TO_TRACK_B_ROLES[lower as TrackARole]) {
        out.add(mapped);
      }
      continue;
    }

    const govMappedA = NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A[lower];
    if (govMappedA) {
      for (const mapped of TRACK_A_TO_TRACK_B_ROLES[govMappedA]) {
        out.add(mapped);
      }
      continue;
    }

    const upper = trimmed.toUpperCase();
    if (KNOWN_TRACK_B.has(upper)) {
      out.add(upper as TrackBRole);
    }
  }
  return Array.from(out);
}

/**
 * Normalizes a mixed list of Track A, Track B, and 41-role National Governance strings
 * into deduplicated canonical Track A (Keycloak/FastAPI) roles.
 */
export function normalizeToTrackARoles(roles: readonly string[]): TrackARole[] {
  const out = new Set<TrackARole>();
  for (const raw of roles) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const lower = trimmed.toLowerCase();
    if (KNOWN_TRACK_A.has(lower)) {
      out.add(lower as TrackARole);
      continue;
    }

    const govMappedA = NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A[lower];
    if (govMappedA) {
      out.add(govMappedA);
      continue;
    }

    const upper = trimmed.toUpperCase();
    if (KNOWN_TRACK_B.has(upper)) {
      for (const mapped of TRACK_B_TO_TRACK_A_ROLES[upper as TrackBRole]) {
        out.add(mapped);
      }
    }
  }
  return Array.from(out);
}

/**
 * Extracts roles from either Firebase custom claims (`roles`, `role`) or
 * Keycloak OIDC JWT claims (`realm_access.roles`, `resource_access['govshield-api'].roles`).
 */
export function extractUnifiedRolesFromClaims(claims: Record<string, unknown>): {
  trackBRoles: TrackBRole[];
  trackARoles: TrackARole[];
} {
  const collected: string[] = [];

  if (typeof claims.role === 'string') {
    collected.push(claims.role);
  }
  if (Array.isArray(claims.roles)) {
    for (const item of claims.roles) {
      if (typeof item === 'string') collected.push(item);
    }
  }

  const realmAccess = claims.realm_access;
  if (realmAccess && typeof realmAccess === 'object' && Array.isArray((realmAccess as { roles?: unknown }).roles)) {
    for (const item of (realmAccess as { roles: unknown[] }).roles) {
      if (typeof item === 'string') collected.push(item);
    }
  }

  const resourceAccess = claims.resource_access;
  if (resourceAccess && typeof resourceAccess === 'object') {
    const apiAccess = (resourceAccess as Record<string, unknown>)['govshield-api'];
    if (apiAccess && typeof apiAccess === 'object' && Array.isArray((apiAccess as { roles?: unknown }).roles)) {
      for (const item of (apiAccess as { roles: unknown[] }).roles) {
        if (typeof item === 'string') collected.push(item);
      }
    }
  }

  return {
    trackBRoles: normalizeToTrackBRoles(collected),
    trackARoles: normalizeToTrackARoles(collected),
  };
}

export interface AbacClaimsContext {
  governanceRole: string | null;
  orgType: 'government' | 'agency' | 'nsoc' | 'vendor' | 'independent' | 'service';
  clearanceTier: 'PUBLIC' | 'RESTRICTED' | 'CONFIDENTIAL' | 'SECRET' | 'TOP_SECRET';
  sovereignEnclave: string;
}

const VALID_ORG_TYPES = new Set(['government', 'agency', 'nsoc', 'vendor', 'independent', 'service']);
const VALID_CLEARANCES = new Set(['PUBLIC', 'RESTRICTED', 'CONFIDENTIAL', 'SECRET', 'TOP_SECRET']);

export function extractAbacClaims(claims: Record<string, unknown>): AbacClaimsContext {
  const governanceRole =
    typeof claims.governance_role === 'string' && claims.governance_role.trim()
      ? claims.governance_role.trim()
      : null;
  const rawOrg = typeof claims.org_type === 'string' ? claims.org_type.trim().toLowerCase() : 'government';
  const orgType = (VALID_ORG_TYPES.has(rawOrg) ? rawOrg : 'government') as AbacClaimsContext['orgType'];
  const rawClearance =
    typeof claims.clearance_tier === 'string' ? claims.clearance_tier.trim().toUpperCase() : 'RESTRICTED';
  const clearanceTier = (
    VALID_CLEARANCES.has(rawClearance) ? rawClearance : 'RESTRICTED'
  ) as AbacClaimsContext['clearanceTier'];
  const sovereignEnclave =
    typeof claims.sovereign_enclave === 'string' && claims.sovereign_enclave.trim()
      ? claims.sovereign_enclave.trim()
      : 'bd-sovereign-primary';
  return { governanceRole, orgType, clearanceTier, sovereignEnclave };
}

export function isPrivilegedUnifiedRole(role: string): boolean {
  const trimmed = role.trim();
  return (
    PRIVILEGED_UNIFIED_ROLES.has(trimmed) ||
    PRIVILEGED_UNIFIED_ROLES.has(trimmed.toLowerCase()) ||
    PRIVILEGED_UNIFIED_ROLES.has(trimmed.toUpperCase())
  );
}
