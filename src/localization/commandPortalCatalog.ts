export type CommandTabKey =
  | 'foundation'
  | 'registry'
  | 'siem'
  | 'detections'
  | 'forensic_custody'
  | 'intel_vuln'
  | 'soar_approvals'
  | 'sector_modules'
  | 'backup'
  | 'logs'
  | 'finops'
  | 'comms'
  | 'roadmap'
  | 'phases'
  | 'risks'
  | 'overview'
  | 'gates'
  | 'finance'
  | 'forensics';

export type CommandGroupId =
  | 'z4_executive'
  | 'z4_operations'
  | 'z4_control_plane';

export interface CommandNavGroupDef {
  id: CommandGroupId;
  titleEn: string;
  titleBn: string;
}

export interface CommandModuleDef {
  key: CommandTabKey;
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

export const COMMAND_THEME_STORAGE_KEY = 'govshield_command_theme_mode';

export const COMMAND_NAV_GROUPS: CommandNavGroupDef[] = [
  {
    id: 'z4_executive',
    titleEn: '1. Executive Command & Programme Governance',
    titleBn: '১. এক্সিকিউটিভ কমান্ড ও প্রোগ্রাম গভর্নেন্স',
  },
  {
    id: 'z4_operations',
    titleEn: '2. Privileged Operations & SRE Resilience',
    titleBn: '২. প্রিভিলেজড অপারেশনস ও এসআরই রেজিলিয়েন্স',
  },
  {
    id: 'z4_control_plane',
    titleEn: '3. Sovereign Control Plane Oversight (P1–P8)',
    titleBn: '৩. সার্বভৌম কন্ট্রোল প্লেন ওভারসাইট (P1–P8)',
  },
];

export const COMMAND_PORTAL_MODULES: CommandModuleDef[] = [
  // Group 1 — Executive Command & Programme Governance (5)
  {
    key: 'overview',
    groupId: 'z4_executive',
    code: 'CMD',
    labelEn: 'Executive Command Overview',
    labelBn: 'এক্সিকিউটিভ কমান্ড ওভারভিউ',
    summaryEn: 'Master programme timeline, stage gate completion, high-risk posture, and executive workstreams.',
    summaryBn: 'মাস্টার প্রোগ্রাম টাইমলাইন, গেট অগ্রগতি, উচ্চ-ঝুঁকি অবস্থান ও এক্সিকিউটিভ কর্মধারা।',
    apiBacking: 'Sovereign Governance Telemetry',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['executive', 'overview', 'gantt', 'programme', 'kpi', 'command'],
  },
  {
    key: 'soar_approvals',
    groupId: 'z4_executive',
    code: '4-EYES',
    labelEn: 'Approval Center & SOAR Control',
    labelBn: 'অনুমোদন কেন্দ্র ও SOAR কন্ট্রোল',
    summaryEn: 'Dual-control four-eyes approval queue, dry-run validation, execution authorization, and rollback audit.',
    summaryBn: '৪-আইজ অনুমোদন কিউ, ড্রাই-রান যাচাই, এক্সিকিউশন অনুমোদন ও রোলব্যাক অডিট।',
    apiBacking: 'Dual-Control SOAR Engine · MFA + 4-Eyes',
    approvalRequirement: 'FOUR_EYES',
    keywords: ['approval', 'four-eyes', 'dual control', 'soar', 'playbook', 'decision'],
  },
  {
    key: 'risks',
    groupId: 'z4_executive',
    code: 'RISK',
    labelEn: 'Enterprise Risk Register',
    labelBn: 'এন্টারপ্রাইজ ঝুঁকি রেজিস্টার',
    summaryEn: 'National and agency programme risk tracking, impact tiers, ownership, and mitigation lifecycle.',
    summaryBn: 'জাতীয় ও সংস্থা-স্তরের ঝুঁকি ট্র্যাকিং, প্রভাব শ্রেণি, মালিকানা ও প্রশমন পরিকল্পনা।',
    apiBacking: 'Enterprise Risk Ledger',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['risk', 'register', 'mitigation', 'compliance', 'governance'],
  },
  {
    key: 'gates',
    groupId: 'z4_executive',
    code: 'GATES',
    labelEn: 'Stage Gates & 30-Day Checklist',
    labelBn: 'স্টেজ গেট ও ৩০ দিনের চেকলিস্ট',
    summaryEn: 'Formal Go/No-Go stage gates (G0–G6), release acceptance criteria, and readiness notes.',
    summaryBn: 'আনুষ্ঠানিক Go/No-Go স্টেজ গেট (G0–G6), রিলিজ মানদণ্ড ও প্রস্তুতি নোট।',
    apiBacking: 'Release Gate Registry',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['gates', 'checklist', 'readiness', 'go/no-go', 'pilot'],
  },
  {
    key: 'finance',
    groupId: 'z4_executive',
    code: 'CAPEX',
    labelEn: 'Programme Budget & Hiring Plan',
    labelBn: 'প্রোগ্রাম বাজেট ও নিয়োগ পরিকল্পনা',
    summaryEn: 'Sovereign programme CapEx/OpEx budget tracking against actuals and specialist staffing milestones.',
    summaryBn: 'সার্বভৌম প্রোগ্রাম বাজেট বনাম প্রকৃত ব্যয় ও বিশেষজ্ঞ নিয়োগ মাইলফলক।',
    apiBacking: 'Programme Finance Ledger',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['finance', 'budget', 'hiring', 'capex', 'staffing'],
  },

  // Group 2 — Privileged Operations & SRE Resilience (7)
  {
    key: 'backup',
    groupId: 'z4_operations',
    code: 'DR-MFA',
    labelEn: 'Sovereign Backup & DR Vault',
    labelBn: 'ব্যাকআপ ও ডিজাস্টার রিকভারি ভল্ট',
    summaryEn: 'Authoritative SHA-256 verified backups and isolated archive restore drills with MFA step-up.',
    summaryBn: 'SHA-256 যাচাইকৃত ব্যাকআপ এবং MFA-সুরক্ষিত বিচ্ছিন্ন রিস্টোর ড্রিল।',
    apiBacking: 'Encrypted DR Vault · MFA Step-Up',
    approvalRequirement: 'MFA_STEP_UP',
    keywords: ['backup', 'disaster recovery', 'dr', 'restore', 'sha-256', 'vault'],
  },
  {
    key: 'logs',
    groupId: 'z4_operations',
    code: 'WORM',
    labelEn: 'Unified Platform Logs & WORM Ledger',
    labelBn: 'ইউনিফাইড সিস্টেম ও WORM অডিট লগ',
    summaryEn: 'Tamper-evident SHA-256 audit ledger verification and cross-service operational telemetry logs.',
    summaryBn: 'অপরিবর্তনীয় SHA-256 অডিট লেজার যাচাই এবং প্ল্যাটফর্ম অপারেশনাল লগ।',
    apiBacking: 'Immutable WORM Audit Ledger',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['logs', 'worm', 'audit', 'ledger', 'hash chain', 'accountability'],
  },
  {
    key: 'finops',
    groupId: 'z4_operations',
    code: 'FINOPS',
    labelEn: 'FinOps & Sovereign Compute Cost',
    labelBn: 'ইনফ্রা ও ক্লাউড ফিনঅপ্স',
    summaryEn: 'Sovereign data center, GPU inference, and WORM storage cost baselines (marked DEMO where unconnected).',
    summaryBn: 'ডেটা সেন্টার, GPU ইনফারেন্স ও WORM স্টোরেজ ব্যয় পর্যালোচনা।',
    apiBacking: 'Sovereign FinOps Baseline',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['finops', 'cost', 'gpu', 'storage', 'compute'],
  },
  {
    key: 'comms',
    groupId: 'z4_operations',
    code: 'COMMS',
    labelEn: 'Situation Room & Team Comms',
    labelBn: 'সিকিউর ওয়ার-রুম ও ডিসপ্যাচ',
    summaryEn: 'Tenant-scoped tactical bulletins with deduplicated operator acknowledgments and escalation tracking.',
    summaryBn: 'টেন্যান্ট-ভিত্তিক ট্যাকটিক্যাল বুলেটিন ও অপারেটর স্বীকৃতি ট্র্যাকিং।',
    apiBacking: 'Tactical Bulletin Service · MFA Step-Up',
    approvalRequirement: 'MFA_STEP_UP',
    keywords: ['comms', 'bulletin', 'war room', 'situation room', 'escalation'],
  },
  {
    key: 'roadmap',
    groupId: 'z4_operations',
    code: 'RELEASE',
    labelEn: 'Continuous Release Roadmap',
    labelBn: 'রিলিজ রোডম্যাপ ও ডিপ্লয়মেন্ট',
    summaryEn: 'Release governance milestones and target SLA/MTTA/MTTR ceilings (tagged DEMO until live feed).',
    summaryBn: 'রিলিজ গভর্নেন্স মাইলফলক এবং লক্ষ্য SLA/MTTA/MTTR সীমা।',
    apiBacking: 'Release Governance Tracker',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['roadmap', 'release', 'sla', 'deployment'],
  },
  {
    key: 'phases',
    groupId: 'z4_operations',
    code: 'ADR',
    labelEn: 'Architecture Decisions (ADR) & CAB',
    labelBn: 'আর্কিটেকচারাল ডিসিশন ও CAB',
    summaryEn: 'Phase deliverables, Architecture Decision Records (ADRs), and Change Advisory Board review notes.',
    summaryBn: 'ফেজ ডেলিভারেবল, আর্কিটেকচারাল ডিসিশন রেকর্ড (ADR) ও CAB রিভিউ নোট।',
    apiBacking: 'ADR & Change Advisory Registry',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['adr', 'cab', 'architecture', 'phases', 'change'],
  },
  {
    key: 'forensics',
    groupId: 'z4_operations',
    code: 'AI-LAB',
    labelEn: 'AI Forensic & Threat Modeling Archive',
    labelBn: 'AI ফরেনসিক ও থ্রেট মডেলিং আর্কাইভ',
    summaryEn: 'Governed AI-assisted threat modeling and archived forensic briefs requiring human verification.',
    summaryBn: 'মানব-যাচাইকৃত AI থ্রেট মডেলিং এবং সংরক্ষিত ফরেনসিক ব্রিফ আর্কাইভ।',
    apiBacking: 'Sovereign AI Gateway · Human Sign-Off',
    approvalRequirement: 'HUMAN_REVIEW',
    keywords: ['forensics', 'stride', 'ai', 'threat modeling', 'archive'],
  },

  // Group 3 — Sovereign Control Plane Oversight (P1–P8, excluding P7 already in Group 1) (7)
  {
    key: 'foundation',
    groupId: 'z4_control_plane',
    code: 'P1',
    labelEn: 'Agency IAM, Tenants & AI Governance',
    labelBn: 'ফেজ ১ সংস্থা IAM, টেন্যান্ট ও AI গভর্নেন্স',
    summaryEn: 'Agency onboarding, RBAC role grants/revocations, break-glass TTL grants, and verified sessions.',
    summaryBn: 'সংস্থা অনবোর্ডিং, RBAC রোল প্রদান/বাতিল, ব্রেক-গ্লাস ও যাচাইকৃত সেশন।',
    apiBacking: 'Authoritative IAM & RBAC Service · MFA',
    approvalRequirement: 'MFA_STEP_UP',
    keywords: ['foundation', 'tenant', 'agency', 'rbac', 'iam', 'break-glass', 'p1'],
  },
  {
    key: 'registry',
    groupId: 'z4_control_plane',
    code: 'P2',
    labelEn: 'National Asset Registry Oversight',
    labelBn: 'ফেজ ২ জাতীয় অ্যাসেট রেজিস্ট্রি',
    summaryEn: 'National critical asset inventory, agency ownership boundaries, and authorization grants.',
    summaryBn: 'জাতীয় ক্রিটিক্যাল অ্যাসেট ইনভেন্টরি, সংস্থার মালিকানা ও অনুমোদন।',
    apiBacking: 'National Asset Registry Core',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['registry', 'assets', 'inventory', 'agency', 'p2'],
  },
  {
    key: 'siem',
    groupId: 'z4_control_plane',
    code: 'P3',
    labelEn: 'SOC Core & OCSF SIEM Oversight',
    labelBn: 'ফেজ ৩ SOC ও SIEM কোর ওভারসাইট',
    summaryEn: 'Connector posture, OCSF telemetry pipeline health, active incidents, and MITRE coverage oversight.',
    summaryBn: 'কানেক্টর অবস্থান, OCSF টেলিমেট্রি হেলথ ও ইনসিডেন্ট ওভারসাইট।',
    apiBacking: 'OCSF SIEM Telemetry Pipeline',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['siem', 'soc', 'ocsf', 'incidents', 'p3'],
  },
  {
    key: 'detections',
    groupId: 'z4_control_plane',
    code: 'P4',
    labelEn: 'Detection Rule Approval Oversight',
    labelBn: 'ফেজ ৪ ডিটেকশন রুল অনুমোদন ওভারসাইট',
    summaryEn: 'Review tested Sigma/eBPF detection rules, approve dual-control releases, or execute rollbacks.',
    summaryBn: 'যাচাইকৃত সিগমা/eBPF রুল পর্যালোচনা, ৪-আইজ অনুমোদন ও রোলব্যাক।',
    apiBacking: 'Detection Governance · Separation of Duties',
    approvalRequirement: 'FOUR_EYES',
    keywords: ['detections', 'sigma', 'rules', 'approval', 'p4'],
  },
  {
    key: 'forensic_custody',
    groupId: 'z4_control_plane',
    code: 'P5',
    labelEn: 'Forensic Custody & WORM Dossiers',
    labelBn: 'ফেজ ৫ ফরেনসিক কাস্টডি ও WORM ডজিয়ার',
    summaryEn: 'Chain-of-custody verification, human sign-off on forensic cases, and court-ready dossier sealing.',
    summaryBn: 'কাস্টডি চেইন যাচাই, ফরেনসিক কেস সাইন-অফ ও WORM ডজিয়ার সিলিং।',
    apiBacking: 'Forensic Custody Vault · WORM + 4-Eyes',
    approvalRequirement: 'FOUR_EYES',
    keywords: ['custody', 'evidence', 'dossier', 'worm', 'p5'],
  },
  {
    key: 'intel_vuln',
    groupId: 'z4_control_plane',
    code: 'P6',
    labelEn: 'Threat Intel & Vulnerability Oversight',
    labelBn: 'ফেজ ৬ থ্রেট ইন্টেল ও ভালনারেবিলিটি',
    summaryEn: 'STIX 2.1 IOC intelligence governance, TLP handling, and national remediation campaigns.',
    summaryBn: 'STIX 2.1 IOC গভর্নেন্স, TLP নীতি ও জাতীয় প্রতিকার ক্যাম্পেইন।',
    apiBacking: 'STIX 2.1 Threat & Vulnerability Core',
    approvalRequirement: 'READ_OR_WORKSPACE',
    keywords: ['intel', 'stix', 'cve', 'vulnerability', 'p6'],
  },
  {
    key: 'sector_modules',
    groupId: 'z4_control_plane',
    code: 'P8',
    labelEn: 'Sector CII, Passive OT & PQC Governance',
    labelBn: 'ফেজ ৮ সেক্টর CII, প্যাসিভ OT ও PQC',
    summaryEn: 'Agency compliance attestations (HMAC signed), passive-only OT/SCADA interlock, and PQC inventory.',
    summaryBn: 'স্বাক্ষরিত সংস্থার কমপ্লায়েন্স অ্যাটাস্টেশন, প্যাসিভ OT ইন্টারলক ও PQC ইনভেন্টরি।',
    apiBacking: 'CII & Passive OT Governance Engine',
    approvalRequirement: 'FOUR_EYES',
    keywords: ['sector', 'cii', 'ot', 'scada', 'pqc', 'attestation', 'p8'],
  },
];

export const VALID_COMMAND_TABS = new Set<string>(COMMAND_PORTAL_MODULES.map((m) => m.key));

export function resolveCommandInitialTab(subpath?: string): CommandTabKey {
  if (!subpath) return 'overview';
  const normalized = subpath.toLowerCase();
  if (VALID_COMMAND_TABS.has(normalized)) {
    return normalized as CommandTabKey;
  }
  return 'overview';
}
