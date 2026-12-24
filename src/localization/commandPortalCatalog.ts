import {
  COMMAND_DOMAIN_SPECS,
  type CommandDomainId,
  type PortalId,
} from '../shared/portalAccess';

export { COMMAND_DOMAIN_SPECS, type CommandDomainId };

export type CommandTabKeyCanonical =
  | 'cmd_national_overview'
  | 'cmd_agency_coordination'
  | 'cmd_incident_command'
  | 'cmd_cii_oversight'
  | 'cmd_threat_intel'
  | 'cmd_ops_coordination'
  | 'cmd_strategic_governance'
  | 'cmd_platform_sre'
  | 'cmd_privileged_approvals'
  | 'cmd_national_reporting'
  | 'overview'
  | 'comms'
  | 'risks'
  | 'roadmap'
  | 'phases'
  | 'gates'
  | 'finance'
  | 'backup'
  | 'logs'
  | 'finops';

export type CommandGroupId = CommandDomainId;

export interface CommandNavGroupDef {
  id: CommandGroupId;
  titleEn: string;
  titleBn: string;
}

export interface CommandModuleDef {
  key: CommandTabKeyCanonical;
  groupId: CommandGroupId;
  code: string;
  labelEn: string;
  labelBn: string;
  summaryEn: string;
  summaryBn: string;
  apiBacking: string;
  approvalRequirement: 'FOUR_EYES' | 'MFA_STEP_UP' | 'HUMAN_REVIEW' | 'READ_OR_WORKSPACE';
  keywords: string[];
}

export interface DuplicateCommandRelocation {
  legacyTab: string;
  authoritativePortal: Exclude<PortalId, 'command'>;
  consoleSubpath: string;
  labelEn: string;
  labelBn: string;
}

export const COMMAND_THEME_STORAGE_KEY = 'govshield_command_theme_mode';

export const COMMAND_NAV_GROUPS: CommandNavGroupDef[] = COMMAND_DOMAIN_SPECS.map((d) => ({
  id: d.id,
  titleEn: d.titleEn,
  titleBn: d.titleBn,
}));

export const REMOVED_DUPLICATE_COMMAND_RELOCATIONS: Record<string, DuplicateCommandRelocation> = {
  foundation: {
    legacyTab: 'foundation',
    authoritativePortal: 'executive',
    consoleSubpath: '/console/foundation',
    labelEn: 'Executive CISO Portal — Platform Foundation',
    labelBn: 'এক্সিকিউটিভ CISO পোর্টাল — প্ল্যাটফর্ম ফাউন্ডেশন',
  },
  registry: {
    legacyTab: 'registry',
    authoritativePortal: 'soc',
    consoleSubpath: '/console/asset_registry',
    labelEn: 'SOC Analyst Console — Asset Registry',
    labelBn: 'এসওসি কনসোল — অ্যাসেট রেজিস্ট্রি',
  },
  siem: {
    legacyTab: 'siem',
    authoritativePortal: 'soc',
    consoleSubpath: '/console/soc_siem',
    labelEn: 'SOC Analyst Console — Core SIEM',
    labelBn: 'এসওসি কনসোল — কোর SIEM',
  },
  detections: {
    legacyTab: 'detections',
    authoritativePortal: 'rules',
    consoleSubpath: '/console/detection_workbench',
    labelEn: 'AI Rule Builder — Detection Workbench',
    labelBn: 'AI রুল বিল্ডার — ডিটেকশন ওয়ার্কবেঞ্চ',
  },
  forensic_custody: {
    legacyTab: 'forensic_custody',
    authoritativePortal: 'forensics',
    consoleSubpath: '/console/forensic_custody',
    labelEn: 'AI Forensic Studio — Chain of Custody',
    labelBn: 'এআই ফরেনসিক স্টুডিও — চেইন অব কাস্টডি',
  },
  forensics: {
    legacyTab: 'forensics',
    authoritativePortal: 'forensics',
    consoleSubpath: '/console/forensic_dossier',
    labelEn: 'AI Forensic Studio — Forensic Dossiers',
    labelBn: 'এআই ফরেনসিক স্টুডিও — ফরেনসিক ডজিয়ার',
  },
  intel_vuln: {
    legacyTab: 'intel_vuln',
    authoritativePortal: 'soc',
    consoleSubpath: '/console/intel_vuln',
    labelEn: 'SOC Analyst Console — Threat Intel & Vuln',
    labelBn: 'এসওসি কনসোল — থ্রেট ইন্টেল ও ভালনারেবিলিটি',
  },
  soar_approvals: {
    legacyTab: 'soar_approvals',
    authoritativePortal: 'soc',
    consoleSubpath: '/console/soar_approvals',
    labelEn: 'SOC Analyst Console — SOAR Playbooks',
    labelBn: 'এসওসি কনসোল — SOAR প্লেবুক',
  },
  sector_modules: {
    legacyTab: 'sector_modules',
    authoritativePortal: 'soc',
    consoleSubpath: '/console/sector_modules',
    labelEn: 'SOC Analyst Console — Sector Telemetry',
    labelBn: 'এসওসি কনসোল — সেক্টর টেলিমেট্রি',
  },
};

export const COMMAND_PORTAL_MODULES: CommandModuleDef[] = [
  // 1. National Cyber Command Center
  {
    key: 'cmd_national_overview',
    groupId: 'national_cyber_command',
    code: 'CMD-01',
    labelEn: 'National Cyber Command Overview',
    labelBn: 'জাতীয় সাইবার কমান্ড ওভারভিউ',
    summaryEn:
      'Live national posture across cross-agency security telemetry, AI kill-switch controls, and sovereign resilience readiness.',
    summaryBn:
      'সংস্থা-বিস্তৃত নিরাপত্তা টেলিমেট্রি, AI কিল-সুইচ নিয়ন্ত্রণ ও সার্বভৌম প্রস্তুতির লাইভ জাতীয় অবস্থান।',
    apiBacking: 'GET /api/v1/command/overview',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['national', 'command', 'posture', 'overview', 'executive'],
  },
  {
    key: 'overview',
    groupId: 'national_cyber_command',
    code: 'PGM',
    labelEn: 'National Programme Timeline',
    labelBn: 'জাতীয় প্রোগ্রাম টাইমলাইন',
    summaryEn:
      'Master sovereign cybersecurity roadmap, stage-gate completion, and national delivery milestones.',
    summaryBn:
      'মাস্টার সার্বভৌম সাইবার নিরাপত্তা রোডম্যাপ, স্টেজ গেট অগ্রগতি ও জাতীয় মাইলফলক।',
    apiBacking: 'Sovereign Programme Governance',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['programme', 'gantt', 'timeline', 'milestones'],
  },

  // 2. Agency Coordination Center
  {
    key: 'cmd_agency_coordination',
    groupId: 'agency_coordination',
    code: 'CMD-02',
    labelEn: 'Multi-Agency Coordination Matrix',
    labelBn: 'বহু-সংস্থা সমন্বয় ম্যাট্রিক্স',
    summaryEn:
      'Tenant isolation posture, cross-agency escalation boundaries, and assigned-portal operational readiness.',
    summaryBn:
      'টেন্যান্ট আইসোলেশন, সংস্থা-সমূহের এসকেলেশন সীমা এবং পোর্টাল-ভিত্তিক অপারেশনাল প্রস্তুতি।',
    apiBacking: 'GET /api/v1/command/overview · Tenant Registry',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['agency', 'coordination', 'tenant', 'boundary'],
  },
  {
    key: 'comms',
    groupId: 'agency_coordination',
    code: 'COMMS',
    labelEn: 'Situation Room & Tactical Comms',
    labelBn: 'সিচুয়েশন রুম ও ট্যাকটিক্যাল বার্তা',
    summaryEn:
      'Tenant-scoped tactical bulletins with deduplicated operator acknowledgments and national directive tracking.',
    summaryBn:
      'টেন্যান্ট-ভিত্তিক ট্যাকটিক্যাল বুলেটিন ও অপারেটর স্বীকৃতি ট্র্যাকিং।',
    apiBacking: 'Tactical Bulletin Service · MFA Step-Up',
    approvalRequirement: 'MFA_STEP_UP',
    keywords: ['comms', 'bulletin', 'war room', 'situation room', 'dispatch'],
  },

  // 3. National Incident Command
  {
    key: 'cmd_incident_command',
    groupId: 'national_incident_command',
    code: 'CMD-03',
    labelEn: 'National Incident Command Desk',
    labelBn: 'জাতীয় ইনসিডেন্ট কমান্ড ডেস্ক',
    summaryEn:
      'Strategic escalation tracking for multi-agency cyber emergencies, active incidents, and containment accountability.',
    summaryBn:
      'বহু-সংস্থা সাইবার জরুরি অবস্থা, সক্রিয় ইনসিডেন্ট ও কন্টেইনমেন্ট জবাবদিহিতা তদারকি।',
    apiBacking: 'GET /api/v1/command/overview',
    approvalRequirement: 'MFA_STEP_UP',
    keywords: ['incident', 'emergency', 'escalation', 'cirt'],
  },

  // 4. Critical Infrastructure Oversight
  {
    key: 'cmd_cii_oversight',
    groupId: 'cii_oversight',
    code: 'CMD-04',
    labelEn: 'CII & Passive OT/SCADA Oversight',
    labelBn: 'CII ও প্যাসিভ OT/SCADA তদারকি',
    summaryEn:
      'National Critical Information Infrastructure oversight, PQC readiness posture, and passive-only OT safety enforcement.',
    summaryBn:
      'জাতীয় CII তদারকি, PQC প্রস্তুতি এবং প্যাসিভ-অনলি OT নিরাপত্তা নীতি পর্যবেক্ষণ।',
    apiBacking: 'GET /api/v1/command/overview · CII Policy',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['cii', 'scada', 'ot', 'pqc', 'infrastructure'],
  },

  // 5. National Threat & Risk Intelligence
  {
    key: 'cmd_threat_intel',
    groupId: 'national_threat_intel',
    code: 'CMD-05',
    labelEn: 'National Threat & Risk Briefs',
    labelBn: 'জাতীয় হুমকি ও ঝুঁকি বিশ্লেষণ',
    summaryEn:
      'Strategic national threat posture, verified advisory alerts, and cross-sector vulnerability campaigns.',
    summaryBn:
      'জাতীয় হুমকি অবস্থান, যাচাইকৃত অ্যাডভাইজরি এবং খাতভিত্তিক ভালনারেবিলিটি ক্যাম্পেইন।',
    apiBacking: 'GET /api/v1/command/overview',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['threat', 'intelligence', 'advisory', 'risk'],
  },
  {
    key: 'risks',
    groupId: 'national_threat_intel',
    code: 'RISK',
    labelEn: 'National Enterprise Risk Register',
    labelBn: 'জাতীয় ঝুঁকি রেজিস্টার',
    summaryEn:
      'National and agency risk register, impact tiers, accountability owners, and mitigation status.',
    summaryBn:
      'জাতীয় ও সংস্থা-স্তরের ঝুঁকি ট্র্যাকিং, প্রভাব শ্রেণি ও প্রশমন পরিকল্পনা।',
    apiBacking: 'Enterprise Risk Ledger',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['risk', 'register', 'mitigation'],
  },

  // 6. National Operations & Response Coordination
  {
    key: 'cmd_ops_coordination',
    groupId: 'national_ops_coordination',
    code: 'CMD-06',
    labelEn: 'Cross-Portal Response Coordination',
    labelBn: 'ক্রস-পোর্টাল রেসপন্স সমন্বয়',
    summaryEn:
      'Coordinate authorized SOC, Forensic Studio, and Detection Engineering workflows across assigned operational teams.',
    summaryBn:
      'নির্ধারিত SOC, ফরেনসিক ও ডিটেকশন টিমের মধ্যে সমন্বিত সাইবার রেসপন্স পরিচালনা।',
    apiBacking: 'GET /api/v1/command/overview',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['coordination', 'operations', 'response', 'soc'],
  },
  {
    key: 'roadmap',
    groupId: 'national_ops_coordination',
    code: 'RELEASE',
    labelEn: 'National Capability Rollout Roadmap',
    labelBn: 'জাতীয় সক্ষমতা রোলআউট রোডম্যাপ',
    summaryEn:
      'Operational rollout milestones, SLA targets, and agency onboarding cadence.',
    summaryBn:
      'অপারেশনাল রোলআউট মাইলফলক, SLA লক্ষ্য ও সংস্থা অনবোর্ডিং অগ্রগতি।',
    apiBacking: 'Release Governance Tracker',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['roadmap', 'release', 'sla', 'onboarding'],
  },

  // 7. Strategic Governance & Policy
  {
    key: 'cmd_strategic_governance',
    groupId: 'strategic_governance',
    code: 'CMD-07',
    labelEn: 'Strategic Policy & AI Governance',
    labelBn: 'কৌশলগত নীতি ও AI গভর্নেন্স',
    summaryEn:
      'Global AI kill-switch controls, sovereign data classification boundaries, and compliance verification status.',
    summaryBn:
      'গ্লোবাল AI কিল-সুইচ নিয়ন্ত্রণ, ডেটা শ্রেণিবিন্যাস সীমা ও কমপ্লায়েন্স যাচাই অবস্থা।',
    apiBacking: 'GET /api/v1/command/overview · AI Kill Switch',
    approvalRequirement: 'MFA_STEP_UP',
    keywords: ['governance', 'policy', 'kill-switch', 'compliance'],
  },
  {
    key: 'phases',
    groupId: 'strategic_governance',
    code: 'ADR',
    labelEn: 'Architecture Decisions (ADR) & CAB',
    labelBn: 'আর্কিটেকচারাল ডিসিশন ও CAB',
    summaryEn:
      'Phase deliverables, Architecture Decision Records (ADRs), and Change Advisory Board review notes.',
    summaryBn:
      'ফেজ ডেলিভারেবল, আর্কিটেকচারাল ডিসিশন রেকর্ড (ADR) ও CAB রিভিউ নোট।',
    apiBacking: 'ADR & Change Advisory Registry',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['adr', 'cab', 'architecture', 'phases'],
  },
  {
    key: 'gates',
    groupId: 'strategic_governance',
    code: 'GATES',
    labelEn: 'Stage Gates (G0–G6) & Readiness',
    labelBn: 'স্টেজ গেট (G0–G6) ও প্রস্তুতি',
    summaryEn:
      'Formal Go/No-Go stage gates (G0–G6), release acceptance criteria, and readiness verification.',
    summaryBn:
      'আনুষ্ঠানিক Go/No-Go স্টেজ গেট (G0–G6), রিলিজ মানদণ্ড ও প্রস্তুতি যাচাই।',
    apiBacking: 'Release Gate Registry',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['gates', 'checklist', 'readiness', 'pilot'],
  },
  {
    key: 'finance',
    groupId: 'strategic_governance',
    code: 'CAPEX',
    labelEn: 'Programme Budget & Staffing Plan',
    labelBn: 'প্রোগ্রাম বাজেট ও জনবল পরিকল্পনা',
    summaryEn:
      'Sovereign cybersecurity CapEx/OpEx budget tracking and specialist staffing milestones.',
    summaryBn:
      'সার্বভৌম সাইবার নিরাপত্তা বাজেট বনাম প্রকৃত ব্যয় ও বিশেষজ্ঞ নিয়োগ মাইলফলক।',
    apiBacking: 'Programme Finance Ledger',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['finance', 'budget', 'hiring', 'capex'],
  },

  // 8. Platform Operations & SRE Command
  {
    key: 'cmd_platform_sre',
    groupId: 'platform_ops_sre',
    code: 'CMD-08',
    labelEn: 'Platform SRE & Availability Posture',
    labelBn: 'প্ল্যাটফর্ম SRE ও অ্যাভেইলেবিলিটি',
    summaryEn:
      'Control plane availability, rate-limiter health, backup readiness, and sovereign compute telemetry.',
    summaryBn:
      'কন্ট্রোল প্লেন অ্যাভেইলেবিলিটি, রেট-লিমিটার স্বাস্থ্য, ব্যাকআপ প্রস্তুতি ও কম্পিউট টেলিমেট্রি।',
    apiBacking: 'GET /api/v1/command/overview · SRE Probes',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['sre', 'uptime', 'rate-limiter', 'health', 'availability'],
  },
  {
    key: 'backup',
    groupId: 'platform_ops_sre',
    code: 'DR-MFA',
    labelEn: 'Sovereign Backup & DR Vault',
    labelBn: 'ব্যাকআপ ও ডিজাস্টার রিকভারি ভল্ট',
    summaryEn:
      'Authoritative SHA-256 verified backups and isolated archive restore drills with MFA step-up.',
    summaryBn:
      'SHA-256 যাচাইকৃত ব্যাকআপ এবং MFA-সুরক্ষিত বিচ্ছিন্ন রিস্টোর ড্রিল।',
    apiBacking: 'Encrypted DR Vault · MFA Step-Up',
    approvalRequirement: 'MFA_STEP_UP',
    keywords: ['backup', 'disaster recovery', 'dr', 'restore', 'sha-256'],
  },
  {
    key: 'logs',
    groupId: 'platform_ops_sre',
    code: 'WORM',
    labelEn: 'Platform Audit & WORM Ledger',
    labelBn: 'প্ল্যাটফর্ম অডিট ও WORM লেজার',
    summaryEn:
      'Tamper-evident SHA-256 audit ledger verification and cross-service operational event logs.',
    summaryBn:
      'অপরিবর্তনীয় SHA-256 অডিট লেজার যাচাই এবং প্ল্যাটফর্ম অপারেশনাল লগ।',
    apiBacking: 'Immutable WORM Audit Ledger',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['logs', 'worm', 'audit', 'ledger', 'hash chain'],
  },
  {
    key: 'finops',
    groupId: 'platform_ops_sre',
    code: 'FINOPS',
    labelEn: 'FinOps & Sovereign Compute Cost',
    labelBn: 'ইনফ্রা ও ক্লাউড ফিনঅপ্স',
    summaryEn:
      'Sovereign data center, GPU inference, and WORM storage cost baselines.',
    summaryBn:
      'ডেটা সেন্টার, GPU ইনফারেন্স ও WORM স্টোরেজ ব্যয় পর্যালোচনা।',
    apiBacking: 'Sovereign FinOps Baseline',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['finops', 'cost', 'gpu', 'storage', 'compute'],
  },

  // 9. Privileged Operations & Approval Center
  {
    key: 'cmd_privileged_approvals',
    groupId: 'privileged_approvals',
    code: 'CMD-09',
    labelEn: 'Privileged Approvals & Portal Access Governance',
    labelBn: 'প্রিভিলেজড অনুমোদন ও পোর্টাল অ্যাক্সেস গভর্নেন্স',
    summaryEn:
      'Assigned-portal access grants, emergency break-glass authorizations, role approvals, and denial audit investigation.',
    summaryBn:
      'পোর্টাল বরাদ্দ অনুমোদন, ব্রেক-গ্লাস জরুরি প্রবেশাধিকার, রোল অনুমোদন ও অ্যাক্সেস ডিনায়াল অডিট।',
    apiBacking: 'POST /api/v1/admin/portal-assignments · MFA + SoD',
    approvalRequirement: 'FOUR_EYES',
    keywords: ['approvals', 'portal assignment', 'break-glass', 'admin', 'rbac', 'four-eyes'],
  },

  // 10. National Reporting & Strategic Analytics
  {
    key: 'cmd_national_reporting',
    groupId: 'national_reporting',
    code: 'CMD-10',
    labelEn: 'National Executive Reporting & Readiness',
    labelBn: 'জাতীয় এক্সিকিউটিভ রিপোর্টিং ও প্রস্তুতি',
    summaryEn:
      'Consolidated national cyber readiness reports, audit denial metrics, and cross-agency posture exports.',
    summaryBn:
      'সমন্বিত জাতীয় সাইবার প্রস্তুতি রিপোর্ট, অডিট ডিনায়াল মেট্রিক্স ও সংস্থা-স্তরের সারসংক্ষেপ।',
    apiBacking: 'GET /api/v1/command/overview',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['reporting', 'analytics', 'readiness', 'executive', 'export'],
  },
];

export const VALID_COMMAND_TABS = new Set<string>(COMMAND_PORTAL_MODULES.map((m) => m.key));

export type CommandTabKey = CommandTabKeyCanonical;

export function resolveCommandInitialTab(subpath?: string): {
  tab: CommandTabKeyCanonical;
  relocatedFrom: DuplicateCommandRelocation | null;
} {
  if (!subpath) {
    return { tab: 'cmd_national_overview', relocatedFrom: null };
  }
  const normalized = subpath.toLowerCase();
  if (REMOVED_DUPLICATE_COMMAND_RELOCATIONS[normalized]) {
    return {
      tab: 'cmd_national_overview',
      relocatedFrom: REMOVED_DUPLICATE_COMMAND_RELOCATIONS[normalized],
    };
  }
  if (VALID_COMMAND_TABS.has(normalized)) {
    return { tab: normalized as CommandTabKeyCanonical, relocatedFrom: null };
  }
  const domainMatch = COMMAND_DOMAIN_SPECS.find((d) => d.id === normalized);
  if (domainMatch && VALID_COMMAND_TABS.has(domainMatch.defaultModuleKey)) {
    return {
      tab: domainMatch.defaultModuleKey as CommandTabKeyCanonical,
      relocatedFrom: null,
    };
  }
  return { tab: 'cmd_national_overview', relocatedFrom: null };
}

export function isCommandModuleAllowed(
  moduleKey: string,
  authorizedCommandModules: readonly string[] | undefined,
): boolean {
  if (!Array.isArray(authorizedCommandModules) || authorizedCommandModules.length === 0) {
    return false;
  }
  return authorizedCommandModules.includes(moduleKey);
}
