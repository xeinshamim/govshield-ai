/**
 * GovShield AI — Canonical Shared Portal, Module & 10-Domain Command Policy
 *
 * Single authoritative contract consumed by Express auth/RBAC middleware,
 * Track B React consoles, and Track A Next.js/FastAPI alignment adapters.
 */

export type PortalId = 'soc' | 'forensics' | 'rules' | 'executive' | 'command';

export const ALL_PORTAL_IDS: readonly PortalId[] = [
  'soc',
  'forensics',
  'rules',
  'executive',
  'command',
] as const;

export type CommandDomainId =
  | 'national_cyber_command'
  | 'agency_coordination'
  | 'national_incident_command'
  | 'cii_oversight'
  | 'national_threat_intel'
  | 'national_ops_coordination'
  | 'strategic_governance'
  | 'platform_ops_sre'
  | 'privileged_approvals'
  | 'national_reporting';

export const PORTAL_OWNED_MODULES: Readonly<Record<PortalId, readonly string[]>> = {
  soc: [
    'soc_siem',
    'alerts',
    'threat_map',
    'intel_vuln',
    'cirt_feed',
    'dark_web_intel',
    'soar_approvals',
    'soar_playbooks',
    'approvals',
    'voice_dispatcher',
    'asset_registry',
    'asm_scanner',
    'defacement_sim',
    'network_topology',
    'scada_ics_defense',
    'bgp_dns_sentinel',
    'satellite_maritime',
    'sector_modules',
    'pqc_inventory',
    'supply_chain_sbom',
    'deepfake_radar',
  ],
  forensics: [
    'forensic_custody',
    'forensic_dossier',
    'audit',
  ],
  rules: [
    'detection_workbench',
    'ai_rule_builder',
    'rules',
  ],
  executive: [
    'ciso_hub',
    'compliance',
    'agency_workspace',
    'foundation',
    'platform_admin',
    'session',
    'pilots',
    'cyber_range',
    'terminal',
  ],
  command: [
    'cmd_national_overview',
    'cmd_agency_coordination',
    'cmd_incident_command',
    'cmd_cii_oversight',
    'cmd_threat_intel',
    'cmd_ops_coordination',
    'cmd_strategic_governance',
    'cmd_platform_sre',
    'cmd_privileged_approvals',
    'cmd_national_reporting',
    // Legacy non-duplicate Command operational/governance views mapped into the 10 domains
    'overview',
    'comms',
    'backup',
    'logs',
    'finops',
    'roadmap',
    'phases',
    'gates',
    'finance',
    'risks',
  ],
};

export interface CommandDomainSpec {
  id: CommandDomainId;
  titleEn: string;
  titleBn: string;
  defaultModuleKey: string;
}

export const COMMAND_DOMAIN_SPECS: readonly CommandDomainSpec[] = [
  {
    id: 'national_cyber_command',
    titleEn: 'National Cyber Command Center',
    titleBn: 'জাতীয় সাইবার কমান্ড সেন্টার',
    defaultModuleKey: 'cmd_national_overview',
  },
  {
    id: 'agency_coordination',
    titleEn: 'Agency Coordination Center',
    titleBn: 'এজেন্সি সমন্বয় কেন্দ্র',
    defaultModuleKey: 'comms',
  },
  {
    id: 'national_incident_command',
    titleEn: 'National Incident Command',
    titleBn: 'জাতীয় ইনসিডেন্ট কমান্ড',
    defaultModuleKey: 'cmd_incident_command',
  },
  {
    id: 'cii_oversight',
    titleEn: 'Critical Infrastructure Oversight',
    titleBn: 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার তদারকি',
    defaultModuleKey: 'cmd_cii_oversight',
  },
  {
    id: 'national_threat_intel',
    titleEn: 'National Threat & Risk Intelligence',
    titleBn: 'জাতীয় হুমকি ও ঝুঁকি বুদ্ধিমত্তা',
    defaultModuleKey: 'risks',
  },
  {
    id: 'national_ops_coordination',
    titleEn: 'National Operations & Response Coordination',
    titleBn: 'জাতীয় অপারেশন ও রেসপন্স সমন্বয়',
    defaultModuleKey: 'cmd_ops_coordination',
  },
  {
    id: 'strategic_governance',
    titleEn: 'Strategic Governance & Policy',
    titleBn: 'কৌশলগত গভর্নেন্স ও নীতি',
    defaultModuleKey: 'cmd_strategic_governance',
  },
  {
    id: 'platform_ops_sre',
    titleEn: 'Platform Operations & SRE Command',
    titleBn: 'প্ল্যাটফর্ম অপারেশনস ও এসআরই কমান্ড',
    defaultModuleKey: 'backup',
  },
  {
    id: 'privileged_approvals',
    titleEn: 'Privileged Operations & Approval Center',
    titleBn: 'প্রিভিলেজড অপারেশনস ও অনুমোদন কেন্দ্র',
    defaultModuleKey: 'cmd_privileged_approvals',
  },
  {
    id: 'national_reporting',
    titleEn: 'National Reporting & Strategic Analytics',
    titleBn: 'জাতীয় রিপোর্টিং ও কৌশলগত বিশ্লেষণ',
    defaultModuleKey: 'cmd_national_reporting',
  },
] as const;

export function isValidPortalId(value: unknown): value is PortalId {
  return typeof value === 'string' && (ALL_PORTAL_IDS as readonly string[]).includes(value);
}

export function filterModulesForPortal(portalId: PortalId, requestedModules: readonly string[]): string[] {
  const valid = new Set(PORTAL_OWNED_MODULES[portalId]);
  if (requestedModules.includes('*')) {
    return Array.from(valid);
  }
  return Array.from(new Set(requestedModules.filter((m) => valid.has(m))));
}

export type PortalAssignmentScope = 'STANDARD' | 'TEMPORARY' | 'EMERGENCY';
export type PortalAssignmentStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface PortalAssignment {
  id: string;
  uid: string;
  tenantId: string;
  portalId: PortalId;
  authorizedModules: string[];
  scopeType: PortalAssignmentScope;
  status: PortalAssignmentStatus;
  grantedByUid: string;
  approvedByUid?: string;
  reason: string;
  incidentTicketRef?: string;
  grantedAtIso: string;
  expiresAtIso?: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  revokeReason?: string;
}

export interface ModuleGrant {
  assignmentId: string;
  uid: string;
  tenantId: string;
  portalId: PortalId;
  moduleId: string;
  scopeType: PortalAssignmentScope;
  status: PortalAssignmentStatus;
  grantedAtIso: string;
  expiresAtIso?: string;
}

/**
 * Projects a PortalAssignment into strictly validated per-module grants,
 * stripping foreign modules and reserving `platform_admin` for Platform Super Admins.
 */
export function resolveModuleGrantsForAssignment(
  assignment: Pick<
    PortalAssignment,
    'id' | 'uid' | 'tenantId' | 'portalId' | 'authorizedModules' | 'scopeType' | 'status' | 'grantedAtIso' | 'expiresAtIso'
  >,
  options?: { isPlatformAdmin?: boolean },
): ModuleGrant[] {
  const allowAdminModule = options?.isPlatformAdmin ?? false;
  const validModules = filterModulesForPortal(assignment.portalId, assignment.authorizedModules).filter(
    (mod) => mod !== 'platform_admin' || allowAdminModule,
  );
  return validModules.map((moduleId) => ({
    assignmentId: assignment.id,
    uid: assignment.uid,
    tenantId: assignment.tenantId,
    portalId: assignment.portalId,
    moduleId,
    scopeType: assignment.scopeType,
    status: assignment.status,
    grantedAtIso: assignment.grantedAtIso,
    expiresAtIso: assignment.expiresAtIso,
  }));
}

export function isAssignmentCurrentlyActive(
  assignment: Pick<PortalAssignment, 'status' | 'expiresAtIso'>,
  nowMs: number = Date.now(),
): boolean {
  if (assignment.status !== 'ACTIVE') {
    return false;
  }
  if (assignment.expiresAtIso) {
    const expMs = Date.parse(assignment.expiresAtIso);
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      return false;
    }
  }
  return true;
}

/**
 * Fail-closed deterministic role-to-portal bootstrap mapping used ONLY when a verified
 * operator has existing active role bindings/claims and no explicit portal assignment
 * records have overridden their account yet.
 *
 * Unassigned, empty-role, READ_ONLY, and AUTHENTICATED_OPERATOR identities resolve to [].
 * Command Portal is strictly excluded from non-PLATFORM_SUPER_ADMIN roles unless explicitly assigned.
 */
export function resolveBootstrapPortalModulesForRoles(
  roles: readonly string[],
  isPlatformAdmin: boolean,
): Partial<Record<PortalId, string[]>> {
  const out: Partial<Record<PortalId, Set<string>>> = {};
  const addModules = (portal: PortalId, modules: readonly string[]) => {
    if (!out[portal]) out[portal] = new Set<string>();
    for (const mod of modules) {
      out[portal]!.add(mod);
    }
  };

  if (isPlatformAdmin || roles.includes('PLATFORM_SUPER_ADMIN')) {
    for (const portal of ALL_PORTAL_IDS) {
      addModules(portal, PORTAL_OWNED_MODULES[portal]);
    }
  }

  for (const role of roles) {
    switch (role) {
      case 'SOC_ANALYST':
      case 'SOAR_OPERATOR':
        addModules('soc', PORTAL_OWNED_MODULES.soc);
        break;
      case 'FORENSIC_INVESTIGATOR':
        addModules('forensics', PORTAL_OWNED_MODULES.forensics);
        break;
      case 'DETECTION_ENGINEER':
        addModules('rules', PORTAL_OWNED_MODULES.rules);
        break;
      case 'SOC_MANAGER':
        addModules('soc', PORTAL_OWNED_MODULES.soc);
        addModules('forensics', PORTAL_OWNED_MODULES.forensics);
        addModules('rules', PORTAL_OWNED_MODULES.rules);
        break;
      case 'CISO_VIEWER':
        addModules(
          'executive',
          PORTAL_OWNED_MODULES.executive.filter((m) => m !== 'platform_admin'),
        );
        break;
      case 'AUDITOR':
      case 'SECURITY_AUDITOR':
        addModules('forensics', ['audit']);
        addModules('executive', [
          'ciso_hub',
          'compliance',
          'pilots',
          'foundation',
          'session',
        ]);
        break;
      case 'ORG_ADMIN':
        addModules(
          'executive',
          PORTAL_OWNED_MODULES.executive.filter((m) => m !== 'platform_admin'),
        );
        break;
      case 'READ_ONLY':
      case 'AUTHENTICATED_OPERATOR':
      default:
        // Strict default-deny: empty/unknown/READ_ONLY/default operator gets NO portals unless explicitly assigned
        break;
    }
  }

  const normalized: Partial<Record<PortalId, string[]>> = {};
  for (const portal of ALL_PORTAL_IDS) {
    const mods = out[portal];
    if (mods && mods.size > 0) {
      normalized[portal] = Array.from(mods);
    }
  }
  return normalized;
}
