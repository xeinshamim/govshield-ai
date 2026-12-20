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

    const upper = trimmed.toUpperCase();
    if (KNOWN_TRACK_B.has(upper)) {
      out.add(upper as TrackBRole);
    }
  }
  return Array.from(out);
}

/**
 * Normalizes a mixed list of Track A and Track B role strings into
 * deduplicated canonical Track A (Keycloak/FastAPI) roles.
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

export function isPrivilegedUnifiedRole(role: string): boolean {
  const trimmed = role.trim();
  return (
    PRIVILEGED_UNIFIED_ROLES.has(trimmed) ||
    PRIVILEGED_UNIFIED_ROLES.has(trimmed.toLowerCase()) ||
    PRIVILEGED_UNIFIED_ROLES.has(trimmed.toUpperCase())
  );
}
