import type { TenantRole } from '../lib/foundationStore';
import type { ConsoleSection } from '../components/console/EnterpriseConsolePortal';
import type { ThemeMode } from '../context/ThemeContext';
import type { PortalId as CanonicalPortalId } from '../shared/portalAccess';

export type PortalId = 'soc' | 'forensics' | 'rules' | 'executive';
export type { CanonicalPortalId };

export interface PortalDefinition {
  id: PortalId;
  nameEn: string;
  nameBn: string;
  shortEn: string;
  shortBn: string;
  missionEn: string;
  missionBn: string;
  defaultTheme: ThemeMode;
  defaultSection: ConsoleSection;
  sections: ConsoleSection[];
  allowedRoles: TenantRole[];
}

export interface ModuleCatalogItem {
  id: ConsoleSection;
  groupId: string;
  portalId: PortalId;
  labelEn: string;
  labelBn: string;
  summaryEn: string;
  summaryBn: string;
  code?: string;
  keywords: string[];
  allowedRoles?: TenantRole[];
  requiresFourEyes?: boolean;
  backingStatus: 'BACKEND_INTEGRATED' | 'API_LIVE_PROBE' | 'GOVERNED_WORKFLOW';
}

export interface NavigationGroupDef {
  id: string;
  number: string;
  titleEn: string;
  titleBn: string;
  portalId: PortalId;
}

export const COMMAND_PORTAL_META = {
  id: 'command' as const,
  nameEn: 'Command Portal',
  nameBn: 'কমান্ড পোর্টাল',
  shortEn: 'Command',
  shortBn: 'কমান্ড',
  missionEn: 'National cybersecurity command, multi-agency coordination, CII oversight, and sovereign platform governance.',
  missionBn: 'জাতীয় সাইবার নিরাপত্তা কমান্ড, সংস্থা সমন্বয়, CII তদারকি ও সার্বভৌম প্ল্যাটফর্ম গভর্নেন্স।',
  route: '/command',
};

export const PRIMARY_PORTALS: PortalDefinition[] = [
  {
    id: 'soc',
    nameEn: 'SOC Analyst Console',
    nameBn: 'এসওসি অ্যানালিস্ট কনসোল',
    shortEn: 'SOC Console',
    shortBn: 'এসওসি',
    missionEn: 'Real-time alert triage, OCSF SIEM ingestion, incident containment, asset & CII monitoring.',
    missionBn: 'রিয়েল-টাইম অ্যালার্ট ট্রায়াজ, OCSF SIEM ইনজেশন, ইনসিডেন্ট কন্টেইনমেন্ট ও CII পর্যবেক্ষণ।',
    defaultTheme: 'dark',
    defaultSection: 'soc_siem',
    sections: [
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
    allowedRoles: ['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER', 'SOC_ANALYST'],
  },
  {
    id: 'forensics',
    nameEn: 'AI Forensic Studio',
    nameBn: 'এআই ফরেনসিক স্টুডিও',
    shortEn: 'Forensic Studio',
    shortBn: 'ফরেনসিক',
    missionEn: 'Immutable WORM evidence acquisition, SHA-256 chain of custody, timeline reconstruction & human-reviewed dossiers.',
    missionBn: 'অপরিবর্তনীয় WORM এভিডেন্স সংগ্রহ, SHA-256 কাস্টডি চেইন, টাইমলাইন বিশ্লেষণ ও মানব-যাচাইকৃত ডজিয়ার।',
    defaultTheme: 'dark',
    defaultSection: 'forensic_custody',
    sections: ['forensic_custody', 'forensic_dossier', 'audit'],
    allowedRoles: ['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER', 'FORENSIC_INVESTIGATOR', 'AUDITOR'],
  },
  {
    id: 'rules',
    nameEn: 'AI Rule Builder',
    nameBn: 'এআই রুল বিল্ডার',
    shortEn: 'Rule Builder',
    shortBn: 'রুল বিল্ডার',
    missionEn: 'Sigma & eBPF detection engineering, positive/negative fixture testing, MITRE ATT&CK mapping & dual-control publishing.',
    missionBn: 'সিগমা ও eBPF ডিটেকশন ইঞ্জিনিয়ারিং, টেস্ট ফিক্সচার যাচাই, MITRE ATT&CK ম্যাপিং ও অনুমোদিত প্রকাশনা।',
    defaultTheme: 'dark',
    defaultSection: 'detection_workbench',
    sections: ['detection_workbench', 'ai_rule_builder', 'rules'],
    allowedRoles: ['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER', 'DETECTION_ENGINEER'],
  },
  {
    id: 'executive',
    nameEn: 'Executive CISO & Governance',
    nameBn: 'এক্সিকিউটিভ সিআইএসও ও গভর্নেন্স',
    shortEn: 'Executive CISO',
    shortBn: 'সিআইএসও',
    missionEn: 'National cybersecurity posture, agency compliance attestation, ISO 27001 readiness, IAM & resilience verification.',
    missionBn: 'জাতীয় সাইবার নিরাপত্তা অবস্থান, সংস্থার কমপ্লায়েন্স অ্যাটাস্টেশন, ISO 27001 ও প্ল্যাটফর্ম গভর্নেন্স।',
    defaultTheme: 'light',
    defaultSection: 'ciso_hub',
    sections: [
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
    allowedRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'CISO_VIEWER', 'AUDITOR'],
  },
];

export const NAVIGATION_GROUPS: NavigationGroupDef[] = [
  { id: 'g01_command', number: '01', titleEn: 'Command Center', titleBn: 'কমান্ড সেন্টার', portalId: 'soc' },
  { id: 'g02_soc', number: '02', titleEn: 'SOC Operations', titleBn: 'এসওসি অপারেশনস', portalId: 'soc' },
  { id: 'g03_intel', number: '03', titleEn: 'Threat Intelligence', titleBn: 'থ্রেট ইন্টেলিজেন্স', portalId: 'soc' },
  { id: 'g04_forensics', number: '04', titleEn: 'AI Forensic Studio', titleBn: 'এআই ফরেনসিক স্টুডিও', portalId: 'forensics' },
  { id: 'g05_rules', number: '05', titleEn: 'AI Rule Builder', titleBn: 'এআই রুল বিল্ডার', portalId: 'rules' },
  { id: 'g06_soar', number: '06', titleEn: 'SOAR & Response', titleBn: 'এসওএআর ও রেসপন্স', portalId: 'soc' },
  { id: 'g07_assets', number: '07', titleEn: 'Asset & Endpoint Management', titleBn: 'অ্যাসেট ও এন্ডপয়েন্ট', portalId: 'soc' },
  { id: 'g08_vuln', number: '08', titleEn: 'Vulnerability & Attack Surface', titleBn: 'ভালনারেবিলিটি ও অ্যাটাক সারফেস', portalId: 'soc' },
  { id: 'g09_infra', number: '09', titleEn: 'Network & Critical Infrastructure', titleBn: 'নেটওয়ার্ক ও ক্রিটিক্যাল ইনফ্রা', portalId: 'soc' },
  { id: 'g10_emerging', number: '10', titleEn: 'Emerging Technology Security', titleBn: 'উদীয়মান প্রযুক্তি নিরাপত্তা', portalId: 'soc' },
  { id: 'g11_agency', number: '11', titleEn: 'Agency & Tenant Management', titleBn: 'সংস্থা ও টেন্যান্ট ব্যবস্থাপনা', portalId: 'executive' },
  { id: 'g12_executive', number: '12', titleEn: 'Executive Governance', titleBn: 'এক্সিকিউটিভ গভর্নেন্স', portalId: 'executive' },
  { id: 'g13_admin', number: '13', titleEn: 'Platform Administration', titleBn: 'প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেশন', portalId: 'executive' },
  { id: 'g14_resilience', number: '14', titleEn: 'Resilience & Verification', titleBn: 'রেজিলিয়েন্স ও ভেরিফিকেশন', portalId: 'executive' },
];

export const MODULE_CATALOG: ModuleCatalogItem[] = [
  // Group 01 — Command Center
  {
    id: 'threat_map',
    groupId: 'g01_command',
    portalId: 'soc',
    labelEn: 'Threat Radar Map',
    labelBn: 'সাইবার থ্রেট র‍্যাডার',
    summaryEn: 'National threat distribution and verified tenant alert telemetry.',
    summaryBn: 'জাতীয় থ্রেট বিতরণ এবং যাচাইকৃত টেন্যান্ট অ্যালার্ট টেলিমেট্রি।',
    keywords: ['radar', 'map', 'command', 'national', 'overview'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'voice_dispatcher',
    groupId: 'g01_command',
    portalId: 'soc',
    labelEn: 'Situation Room Dispatcher',
    labelBn: 'সিচুয়েশন রুম ভয়েস ডিসপ্যাচ',
    summaryEn: 'Operational situation room announcements and bilingual critical escalation briefings.',
    summaryBn: 'অপারেশনাল সিচুয়েশন রুম ঘোষণা ও জরুরি এসক্যালেশন ব্রিফিং।',
    keywords: ['voice', 'dispatch', 'situation room', 'escalation'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 02 — SOC Operations
  {
    id: 'soc_siem',
    groupId: 'g02_soc',
    portalId: 'soc',
    labelEn: 'SOC Core & OCSF SIEM',
    labelBn: 'SOC কোর ও OCSF SIEM',
    summaryEn: 'Connectors, OCSF-1.1 event explorer, correlation alerts, incidents & MITRE ATT&CK coverage.',
    summaryBn: 'কানেক্টর, OCSF-1.1 ইভেন্ট এক্সপ্লোরার, কোরিলেশন অ্যালার্ট, ইনসিডেন্ট ও MITRE কভারেজ।',
    code: 'P3',
    keywords: ['siem', 'ocsf', 'events', 'incidents', 'connectors', 'mitre', 'soc dashboard'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'alerts',
    groupId: 'g02_soc',
    portalId: 'soc',
    labelEn: 'Alert Management Workbench',
    labelBn: 'অ্যালার্ট ম্যানেজমেন্ট ওয়ার্কবেঞ্চ',
    summaryEn: 'Filter, triage, assign, and escalate verified tenant security alerts.',
    summaryBn: 'যাচাইকৃত টেন্যান্ট সিকিউরিটি অ্যালার্ট ফিল্টার, ট্রায়াজ ও এসক্যালেট করুন।',
    keywords: ['alerts', 'triage', 'queue', 'severity', 'soc'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 03 — Threat Intelligence
  {
    id: 'intel_vuln',
    groupId: 'g03_intel',
    portalId: 'soc',
    labelEn: 'Threat Intel & Vulnerability Hub',
    labelBn: 'থ্রেট ইন্টেল ও ভালনারেবিলিটি হাব',
    summaryEn: 'STIX 2.1 IOC feeds, CVE/EPSS vulnerability triage, and TLP-governed threat hunting.',
    summaryBn: 'STIX 2.1 IOC ফিড, CVE/EPSS ভালনারেবিলিটি ট্রায়াজ ও TLP-নিয়ন্ত্রিত থ্রেট হান্টিং।',
    code: 'P6',
    keywords: ['stix', 'ioc', 'cve', 'epss', 'intel', 'vulnerability'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'cirt_feed',
    groupId: 'g03_intel',
    portalId: 'soc',
    labelEn: 'BGD CIRT Threat Hub',
    labelBn: 'BGD CIRT থ্রেট হাব',
    summaryEn: 'National advisories, CIRT threat indicators, and cross-agency IOC watchlists.',
    summaryBn: 'জাতীয় অ্যাডভাইজরি, CIRT থ্রেট ইন্ডিকেটর ও সংস্থাভিত্তিক ওয়াচলিস্ট।',
    keywords: ['cirt', 'bgd', 'advisory', 'national'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'dark_web_intel',
    groupId: 'g03_intel',
    portalId: 'soc',
    labelEn: 'Dark Web & Credential Exposure',
    labelBn: 'ডার্ক ওয়েব ও HIBP অডিট',
    summaryEn: 'k-Anonymity SHA-1 breach checks and leaked credential risk assessment.',
    summaryBn: 'k-Anonymity SHA-1 ব্রিচ যাচাই ও ফাঁস হওয়া ক্রেডেনশিয়াল ঝুঁকি মূল্যায়ন।',
    keywords: ['dark web', 'hibp', 'breach', 'credentials'],
    backingStatus: 'API_LIVE_PROBE',
  },

  // Group 04 — AI Forensic Studio
  {
    id: 'forensic_custody',
    groupId: 'g04_forensics',
    portalId: 'forensics',
    labelEn: 'Forensic Workspace & Custody',
    labelBn: 'ফরেনসিক ওয়ার্কস্পেস ও কাস্টডি',
    summaryEn: 'Case tree, immutable WORM evidence acquisition, SHA-256 verification, timeline & AI synthesis.',
    summaryBn: 'কেস ট্রি, অপরিবর্তনীয় WORM এভিডেন্স সংগ্রহ, SHA-256 যাচাই, টাইমলাইন ও AI বিশ্লেষণ।',
    code: 'P5',
    keywords: ['forensic', 'evidence', 'custody', 'timeline', 'hash', 'worm', 'case'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'forensic_dossier',
    groupId: 'g04_forensics',
    portalId: 'forensics',
    labelEn: 'Forensic Dossier & Court Reports',
    labelBn: 'ডিজিটাল ফরেনসিক ডজিয়ার',
    summaryEn: 'Seal human-approved evidentiary dossiers with verifiable SHA-256 custody provenance.',
    summaryBn: 'মানব-অনুমোদিত ফরেনসিক ডজিয়ার ও যাচাইযোগ্য SHA-256 প্রমাণপত্র প্রস্তুত করুন।',
    requiresFourEyes: true,
    keywords: ['dossier', 'court', 'report', 'export', 'seal'],
    backingStatus: 'GOVERNED_WORKFLOW',
  },

  // Group 05 — AI Rule Builder
  {
    id: 'detection_workbench',
    groupId: 'g05_rules',
    portalId: 'rules',
    labelEn: 'Detection Engineering & Testing Lab',
    labelBn: 'ডিটেকশন ইঞ্জিনিয়ারিং ও টেস্টিং ল্যাব',
    summaryEn: 'Rule library, positive/negative test runs, MITRE ATT&CK mapping, approval & rollback.',
    summaryBn: 'রুল লাইব্রেরি, পজিটিভ/নেগেটিভ টেস্ট রান, MITRE ম্যাপিং, অনুমোদন ও রোলব্যাক।',
    code: 'P4',
    requiresFourEyes: true,
    keywords: ['detection', 'sigma', 'testing', 'false positive', 'mitre', 'approval', 'rollback'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'ai_rule_builder',
    groupId: 'g05_rules',
    portalId: 'rules',
    labelEn: 'AI Sigma Rule Assistant',
    labelBn: 'এআই সিগমা রুল অ্যাসিস্ট্যান্ট',
    summaryEn: 'Governed AI-assisted Sigma rule drafting with human review mandatory before deployment.',
    summaryBn: 'গভর্নড AI-সহায়তায় সিগমা রুল ড্রাফট — প্রকাশের পূর্বে মানব অনুমোদন বাধ্যতামূলক।',
    keywords: ['ai rule', 'sigma', 'draft', 'assistant', 'editor'],
    backingStatus: 'GOVERNED_WORKFLOW',
  },
  {
    id: 'rules',
    groupId: 'g05_rules',
    portalId: 'rules',
    labelEn: 'Detection Rule Library Inspector',
    labelBn: 'সিগমা রুলস ইন্সপেক্টর',
    summaryEn: 'Inspect active, validated, and versioned Sigma detection rules across tenants.',
    summaryBn: 'সক্রিয়, যাচাইকৃত ও ভার্সনকৃত সিগমা ডিটেকশন রুল পরিদর্শন করুন।',
    keywords: ['rules', 'library', 'version', 'inspector'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 06 — SOAR & Response
  {
    id: 'soar_approvals',
    groupId: 'g06_soar',
    portalId: 'soc',
    labelEn: 'SOAR Engine & 4-Eyes Control',
    labelBn: 'SOAR ইঞ্জিন ও ৪-আইজ কন্ট্রোল',
    summaryEn: 'Playbook dry-run simulation, four-eyes human approval queue, execution & rollback audit.',
    summaryBn: 'প্লেবুক ড্রাই-রান সিমুলেশন, ৪-আইজ মানব অনুমোদন কিউ, এক্সিকিউশন ও রোলব্যাক অডিট।',
    code: 'P7',
    requiresFourEyes: true,
    keywords: ['soar', 'playbook', 'approval', '4-eyes', 'response', 'containment'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'soar_playbooks',
    groupId: 'g06_soar',
    portalId: 'soc',
    labelEn: 'Runbook & Playbook Library',
    labelBn: 'এসওএআর রানবুক ও প্লেবুক',
    summaryEn: 'Standardized sovereign response runbooks with passive OT safety interlocks.',
    summaryBn: 'প্যাসিভ OT নিরাপত্তা ইন্টারলকসহ সার্বভৌম রেসপন্স রানবুক।',
    keywords: ['runbook', 'automation', 'soar'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'approvals',
    groupId: 'g06_soar',
    portalId: 'soc',
    labelEn: 'Four-Eyes Approval Queue',
    labelBn: 'ডুয়াল-কন্ট্রোল অনুমোদন কিউ',
    summaryEn: 'Dedicated dual-control sign-off queue for privileged response & publishing actions.',
    summaryBn: 'উচ্চ-প্রভাবশালী রেসপন্স ও প্রকাশনা কাজের জন্য দ্বৈত-নিয়ন্ত্রণ অনুমোদন কিউ।',
    code: '4-Eyes',
    requiresFourEyes: true,
    keywords: ['dual-control', 'four-eyes', 'signoff', 'approval'],
    backingStatus: 'GOVERNED_WORKFLOW',
  },

  // Group 07 — Asset & Endpoint Management
  {
    id: 'asset_registry',
    groupId: 'g07_assets',
    portalId: 'soc',
    labelEn: 'National Asset Registry',
    labelBn: 'জাতীয় অ্যাসেট রেজিস্ট্রি',
    summaryEn: 'Verified agency assets, endpoint agents, criticality tiers, ownership & compliance posture.',
    summaryBn: 'যাচাইকৃত সংস্থার অ্যাসেট, এন্ডপয়েন্ট এজেন্ট, ক্রিটিক্যালিটি ও মালিকানা রেজিস্ট্রি।',
    code: 'P2',
    keywords: ['asset', 'endpoint', 'agent', 'inventory', 'registry', 'ownership'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 08 — Vulnerability & Attack Surface
  {
    id: 'asm_scanner',
    groupId: 'g08_vuln',
    portalId: 'soc',
    labelEn: 'Attack Surface & Live Exposure',
    labelBn: 'লাইভ অ্যাটাক সারফেস ও CVE',
    summaryEn: 'Live TLS, DNS, SPF/DMARC, security header & external exposure inspection.',
    summaryBn: 'লাইভ TLS, DNS, SPF/DMARC, সিকিউরিটি হেডার ও এক্সপোজার পর্যবেক্ষণ।',
    keywords: ['asm', 'attack surface', 'tls', 'exposure', 'domain'],
    backingStatus: 'API_LIVE_PROBE',
  },
  {
    id: 'defacement_sim',
    groupId: 'g08_vuln',
    portalId: 'soc',
    labelEn: 'Web Integrity & FIM Probe',
    labelBn: 'ওয়েব অখণ্ডতা ও FIM প্রোব',
    summaryEn: 'Live HTTP SHA-256 baseline hashing and web defacement integrity monitoring.',
    summaryBn: 'লাইভ HTTP SHA-256 বেসলাইন হ্যাশিং ও ওয়েব ডিফেসমেন্ট মনিটরিং।',
    keywords: ['fim', 'web integrity', 'defacement', 'hash'],
    backingStatus: 'API_LIVE_PROBE',
  },

  // Group 09 — Network & Critical Infrastructure
  {
    id: 'network_topology',
    groupId: 'g09_infra',
    portalId: 'soc',
    labelEn: 'Zero-Trust Network Topology',
    labelBn: 'জিরো-ট্রাস্ট নেটওয়ার্ক টপোলজি',
    summaryEn: 'Trust zone segmentation, internal network boundaries, and verified asset links.',
    summaryBn: 'ট্রাস্ট জোন সেগমেন্টেশন ও যাচাইকৃত অভ্যন্তরীণ নেটওয়ার্ক সীমানা।',
    keywords: ['network', 'topology', 'zero trust', 'segmentation'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'scada_ics_defense',
    groupId: 'g09_infra',
    portalId: 'soc',
    labelEn: 'SCADA / ICS Passive Defense',
    labelBn: 'পাওয়ার গ্রিড ও SCADA ডিফেন্স',
    summaryEn: 'Passive-only OT/ICS telemetry monitoring with hard 403 safety interlock against active writes.',
    summaryBn: 'সক্রিয় কমান্ড রোধে ৪-০-৩ সেফটি ইন্টারলকসহ প্যাসিভ OT/ICS মনিটরিং।',
    code: 'OT',
    keywords: ['scada', 'ics', 'ot', 'power grid', 'passive'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'bgp_dns_sentinel',
    groupId: 'g09_infra',
    portalId: 'soc',
    labelEn: 'BGP & DNS Sentinel',
    labelBn: 'বিজিপি ও ডিএনএস সেন্টিনেল',
    summaryEn: 'Live ASN prefix announcements, DNSSEC/SPF/DMARC routing integrity probes.',
    summaryBn: 'লাইভ ASN প্রিফিক্স ঘোষণা ও DNS রাউটিং অখণ্ডতা যাচাই।',
    keywords: ['bgp', 'dns', 'asn', 'routing'],
    backingStatus: 'API_LIVE_PROBE',
  },
  {
    id: 'satellite_maritime',
    groupId: 'g09_infra',
    portalId: 'soc',
    labelEn: 'Satellite & Maritime Sentinel',
    labelBn: 'স্যাটেলাইট ও বন্দর সেন্টিনেল',
    summaryEn: 'Critical maritime port and satellite telemetry sector monitoring.',
    summaryBn: 'সমুদ্রবন্দর ও স্যাটেলাইট ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার পর্যবেক্ষণ।',
    keywords: ['satellite', 'maritime', 'port', 'cii'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'sector_modules',
    groupId: 'g09_infra',
    portalId: 'soc',
    labelEn: 'Sector CII Modules (Banking · OT · PQC)',
    labelBn: 'সেক্টর CII মডিউল (ব্যাংক · OT · PQC)',
    summaryEn: 'Sector compliance profiles, passive OT observations, and cryptographic inventories.',
    summaryBn: 'সেক্টর কমপ্লায়েন্স প্রোফাইল, প্যাসিভ OT পর্যবেক্ষণ ও ক্রিপ্টোগ্রাফিক ইনভেন্টরি।',
    code: 'P8',
    keywords: ['sector', 'cii', 'banking', 'utility'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 10 — Emerging Technology Security
  {
    id: 'pqc_inventory',
    groupId: 'g10_emerging',
    portalId: 'soc',
    labelEn: 'Post-Quantum Cryptography (PQC)',
    labelBn: 'কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC)',
    summaryEn: 'ML-KEM / ML-DSA cryptographic readiness inventory and TLS migration tracking.',
    summaryBn: 'ML-KEM / ML-DSA পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফিক প্রস্তুতি ও TLS মাইগ্রেশন ট্র্যাকিং।',
    keywords: ['pqc', 'quantum', 'cryptography', 'ml-kem', 'tls'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'supply_chain_sbom',
    groupId: 'g10_emerging',
    portalId: 'soc',
    labelEn: 'Supply Chain & SBOM Security',
    labelBn: 'সাপ্লাই চেইন ও SBOM নিরাপত্তা',
    summaryEn: 'Live CycloneDX / SPDX / package.json OSV vulnerability inspection & digest verification.',
    summaryBn: 'লাইভ CycloneDX / SPDX / package.json OSV ভালনারেবিলিটি স্ক্যান ও ডাইজেস্ট যাচাই।',
    keywords: ['sbom', 'supply chain', 'osv', 'cyclonedx', 'dependencies'],
    backingStatus: 'API_LIVE_PROBE',
  },
  {
    id: 'deepfake_radar',
    groupId: 'g10_emerging',
    portalId: 'soc',
    labelEn: 'Deepfake & Disinformation Radar',
    labelBn: 'ডিপফেক ও গুজব র‍্যাডার',
    summaryEn: 'Governed media forensic triage separating verified signals from AI hypotheses.',
    summaryBn: 'যাচাইকৃত সিগন্যাল ও AI অনুমান পৃথক করে মিডিয়া ফরেনসিক বিশ্লেষণ।',
    keywords: ['deepfake', 'disinformation', 'media', 'forensic'],
    backingStatus: 'GOVERNED_WORKFLOW',
  },

  // Group 11 — Agency Management
  {
    id: 'agency_workspace',
    groupId: 'g11_agency',
    portalId: 'executive',
    labelEn: 'Agency Self-Service Workspace',
    labelBn: 'সংস্থা স্ব-সেবা ওয়ার্কস্পেস',
    summaryEn: 'Agency operational overview, scoped assets/incidents, compliance posture & Level-4 agency AI isolation.',
    summaryBn: 'সংস্থার সার্বিক অবস্থান, অ্যাসেট/ইনসিডেন্ট, কমপ্লায়েন্স ও সংস্থাভিত্তিক AI নিয়ন্ত্রণ।',
    code: 'AGY',
    keywords: ['agency', 'self-service', 'ministry', 'tenant', 'isolation', 'ai policy'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'foundation',
    groupId: 'g11_agency',
    portalId: 'executive',
    labelEn: 'Agency Directory, Tenants & RBAC',
    labelBn: 'সংস্থা ডিরেক্টরি, টেন্যান্ট ও RBAC',
    summaryEn: 'Multi-tenant agency onboarding, role memberships, classification boundaries & AI governance.',
    summaryBn: 'মাল্টি-টেন্যান্ট সংস্থা অনবোর্ডিং, রোল মেম্বারশিপ, শ্রেণিবিন্যাস সীমানা ও AI গভর্নেন্স।',
    code: 'P1',
    keywords: ['agency', 'tenant', 'rbac', 'organization', 'users', 'roles'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 12 — Executive Governance
  {
    id: 'ciso_hub',
    groupId: 'g12_executive',
    portalId: 'executive',
    labelEn: 'Executive CISO Dashboard',
    labelBn: 'এক্সিকিউটিভ সিআইএসও ড্যাশবোর্ড',
    summaryEn: 'Real-data agency risk posture, signed HMAC compliance attestations & executive KPIs.',
    summaryBn: 'বাস্তব-ডেটাভিত্তিক সংস্থার ঝুঁকি অবস্থান, স্বাক্ষরিত HMAC অ্যাটাস্টেশন ও এক্সিকিউটিভ KPI।',
    keywords: ['ciso', 'executive', 'posture', 'risk', 'kpi', 'governance', 'reports'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'compliance',
    groupId: 'g12_executive',
    portalId: 'executive',
    labelEn: 'ISO 27001 & Compliance Attestation',
    labelBn: 'ISO 27001 ও কমপ্লায়েন্স অ্যাটাস্টেশন',
    summaryEn: 'Framework control tracking, signed readiness attestations & offline license verification.',
    summaryBn: 'ফ্রেমওয়ার্ক কন্ট্রোল ট্র্যাকিং, স্বাক্ষরিত প্রস্তুতি অ্যাটাস্টেশন ও লাইসেন্স যাচাই।',
    keywords: ['iso 27001', 'compliance', 'attestation', 'license', 'bb-ict'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 13 — Platform Administration
  {
    id: 'platform_admin',
    groupId: 'g13_admin',
    portalId: 'executive',
    labelEn: 'Platform Admin & AI Kill Switch',
    labelBn: 'প্ল্যাটফর্ম অ্যাডমিন ও AI কিল সুইচ',
    summaryEn: '5-level runtime AI emergency kill switch, dual-control critical action queue, break-glass & global logout.',
    summaryBn: '৫-স্তরের AI ইমার্জেন্সি কিল সুইচ, ডুয়াল-কন্ট্রোল অনুমোদন কিউ, ব্রেক-গ্লাস ও গ্লোবাল লগআউট।',
    code: 'ADM',
    requiresFourEyes: true,
    allowedRoles: ['PLATFORM_SUPER_ADMIN'],
    keywords: ['admin', 'kill switch', 'ai governance', 'dual-control', 'break-glass', 'critical action', 'portal assignment'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'session',
    groupId: 'g13_admin',
    portalId: 'executive',
    labelEn: 'Verified Sessions & Identity IAM',
    labelBn: 'যাচাইকৃত সেশন ও পরিচয় IAM',
    summaryEn: 'Server-verified identity claims, MFA assurance status, and session revocation governance.',
    summaryBn: 'সার্ভার-যাচাইকৃত পরিচয় ক্লেইম, MFA নিশ্চিতকরণ ও সেশন রিভোকেশন গভর্নেন্স।',
    code: 'ID',
    keywords: ['session', 'iam', 'mfa', 'oidc', 'identity', 'revocation'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'audit',
    groupId: 'g13_admin',
    portalId: 'forensics',
    labelEn: 'WORM Cryptographic Audit Ledger',
    labelBn: 'WORM ক্রিপ্টোগ্রাফিক অডিট লেজার',
    summaryEn: 'Verify tamper-evident SHA-256 hash chains and immutable operator activity records.',
    summaryBn: 'অপরিবর্তনীয় SHA-256 হ্যাশ চেইন ও অপারেটর অ্যাক্টিভিটি লেজার যাচাই করুন।',
    code: 'WORM',
    keywords: ['audit', 'worm', 'hash chain', 'ledger', 'logs'],
    backingStatus: 'BACKEND_INTEGRATED',
  },

  // Group 14 — Resilience & Verification
  {
    id: 'pilots',
    groupId: 'g14_resilience',
    portalId: 'executive',
    labelEn: 'Pilot Readiness & Gate G6',
    labelBn: 'পাইলট রেডিনেস ও গেট G6',
    summaryEn: 'Evidence-based pilot qualification tracking and operational gate verification.',
    summaryBn: 'প্রমাণভিত্তিক পাইলট যোগ্যতা ট্র্যাকিং ও অপারেশনাল গেট যাচাইকরণ।',
    code: 'G6',
    keywords: ['pilot', 'readiness', 'g6', 'gates'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
  {
    id: 'cyber_range',
    groupId: 'g14_resilience',
    portalId: 'executive',
    labelEn: 'Cyber Range Verification',
    labelBn: 'সাইবার রেঞ্জ ভেরিফিকেশন',
    summaryEn: 'Controlled adversary emulation validation and detection telemetry drills.',
    summaryBn: 'নিয়ন্ত্রিত অ্যাডভার্সারি ইমুলেশন ও ডিটেকশন টেলিমেট্রি ড্রিল।',
    allowedRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN'],
    keywords: ['cyber range', 'drill', 'verification', 'simulation'],
    backingStatus: 'GOVERNED_WORKFLOW',
  },
  {
    id: 'terminal',
    groupId: 'g14_resilience',
    portalId: 'executive',
    labelEn: 'Sovereign CLI Terminal',
    labelBn: 'সোভেরেইন সিএলআই টার্মিনাল',
    summaryEn: 'Audited operator command console backed by real GovShield inspection endpoints.',
    summaryBn: 'বাস্তব GovShield এন্ডপয়েন্ট-সমর্থিত অডিটেড অপারেটর কমান্ড কনসোল।',
    allowedRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN'],
    keywords: ['cli', 'terminal', 'command', 'shell'],
    backingStatus: 'BACKEND_INTEGRATED',
  },
];

export function resolvePortalForSection(section: ConsoleSection): PortalId {
  const found = MODULE_CATALOG.find((m) => m.id === section);
  return found?.portalId ?? 'soc';
}

export function canRoleAccessPortal(roles: string[], isPlatformAdmin: boolean, portal: PortalDefinition): boolean {
  if (isPlatformAdmin) return true;
  if (!roles || roles.length === 0) return false;
  return roles.some((r) => portal.allowedRoles.includes(r as TenantRole));
}

export function canRoleAccessModule(roles: string[], isPlatformAdmin: boolean, item: ModuleCatalogItem): boolean {
  if (isPlatformAdmin) return true;
  if (!roles || roles.length === 0) return false;
  if (item.allowedRoles && item.allowedRoles.length > 0) {
    return roles.some((r) => item.allowedRoles!.includes(r as TenantRole));
  }
  const portal = PRIMARY_PORTALS.find((p) => p.id === item.portalId);
  return portal ? canRoleAccessPortal(roles, isPlatformAdmin, portal) : false;
}

export function isPortalAssigned(
  assignedPortals: readonly string[] | undefined,
  portalId: CanonicalPortalId,
): boolean {
  if (!assignedPortals || assignedPortals.length === 0) return false;
  return assignedPortals.includes(portalId);
}

export function isAssignmentExpired(
  expiresAtIso?: string | null,
  nowMs: number = Date.now(),
): boolean {
  if (!expiresAtIso) return false;
  const parsed = Date.parse(expiresAtIso);
  if (!Number.isFinite(parsed)) return true;
  return parsed <= nowMs;
}

export function getEarliestAssignmentExpiryMs(
  assignments: readonly { expiresAtIso?: string | null }[] | undefined,
  nowMs: number = Date.now(),
): number | null {
  if (!assignments || assignments.length === 0) return null;
  let earliest: number | null = null;
  for (const item of assignments) {
    if (!item.expiresAtIso) continue;
    const ms = Date.parse(item.expiresAtIso);
    if (!Number.isFinite(ms)) continue;
    if (ms <= nowMs) return nowMs;
    if (earliest === null || ms < earliest) earliest = ms;
  }
  return earliest;
}

export function isModuleAuthorizedForPortal(
  assignedPortals: readonly string[] | undefined,
  authorizedModules: Partial<Record<string, string[]>> | undefined,
  portalId: PortalId,
  moduleId: ConsoleSection,
): boolean {
  if (!isPortalAssigned(assignedPortals, portalId)) return false;
  const allowed = authorizedModules?.[portalId];
  if (!Array.isArray(allowed) || allowed.length === 0) return false;
  return allowed.includes(moduleId);
}

export function resolveDefaultSectionForAssignment(
  assignedPortals: readonly string[] | undefined,
  authorizedModules: Partial<Record<string, string[]>> | undefined,
): ConsoleSection | null {
  if (!assignedPortals || assignedPortals.length === 0) return null;
  for (const portal of PRIMARY_PORTALS) {
    if (!assignedPortals.includes(portal.id)) continue;
    const allowed = authorizedModules?.[portal.id] ?? [];
    if (allowed.includes(portal.defaultSection)) {
      return portal.defaultSection;
    }
    const firstValid = portal.sections.find((sec) => allowed.includes(sec));
    if (firstValid) {
      return firstValid;
    }
  }
  return null;
}

export function formatRoleLabel(role: string, bn: boolean): string {
  const labels: Record<string, { en: string; bn: string }> = {
    PLATFORM_SUPER_ADMIN: { en: 'Platform Administrator', bn: 'প্ল্যাটফর্ম অ্যাডমিনিস্ট্রেটর' },
    ORG_ADMIN: { en: 'Agency Administrator', bn: 'সংস্থা অ্যাডমিনিস্ট্রেটর' },
    SOC_MANAGER: { en: 'SOC Supervisor', bn: 'এসওসি সুপারভাইজার' },
    SOC_ANALYST: { en: 'SOC Analyst', bn: 'এসওসি অ্যানালিস্ট' },
    DETECTION_ENGINEER: { en: 'Detection Engineer', bn: 'ডিটেকশন ইঞ্জিনিয়ার' },
    FORENSIC_INVESTIGATOR: { en: 'Forensic Investigator', bn: 'ফরেনসিক ইনভেস্টিগেটর' },
    AUDITOR: { en: 'Compliance Auditor', bn: 'কমপ্লায়েন্স অডিটর' },
    CISO_VIEWER: { en: 'Executive CISO', bn: 'এক্সিকিউটিভ সিআইএসও' },
    READ_ONLY: { en: 'Read-Only Observer', bn: 'রিড-অনলি পর্যবেক্ষক' },
  };
  const match = labels[role];
  if (!match) return role;
  return bn ? match.bn : match.en;
}
