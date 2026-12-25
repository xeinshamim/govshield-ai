import { BiText } from './siteContent';

export type ProductSlug =
  | 'soc-analyst-console'
  | 'ai-forensic-studio'
  | 'ai-rule-builder'
  | 'executive-ciso';

export interface ProductSpec {
  slug: ProductSlug;
  index: string;
  consolePath: string;
  themeStyle: 'dark' | 'light';
  name: BiText;
  category: BiText;
  tagline: BiText;
  summary: BiText;
  audience: BiText;
  verifiedCapabilities: BiText[];
  plannedCapabilities: BiText[];
  previewModules: { label: BiText; detail: BiText; tag: string }[];
  apiSurfaceNote: BiText;
}

export const CORPORATE_PRODUCTS: ProductSpec[] = [
  {
    slug: 'soc-analyst-console',
    index: '01',
    consolePath: '/console/soc',
    themeStyle: 'dark',
    name: { bn: 'SOC Analyst Console', en: 'SOC Analyst Console' },
    category: { bn: 'সিকিউরিটি অপারেশনস ও ট্রেয়াজ', en: 'Security Operations & Triage' },
    tagline: {
      bn: 'অ্যালার্ট ম্যানেজমেন্ট, থ্রেট মনিটরিং, ইনসিডেন্ট ট্রেয়াজ এবং অপারেশনাল ভিজিবিলিটি।',
      en: 'Security monitoring, alert triage, incident management, and real-time operational visibility.',
    },
    summary: {
      bn: 'সিকিউরিটি অপারেশনস টিমের জন্য নির্মিত ডার্ক-মোড ওয়ার্কস্পেস—যেখানে OCSF 1.1 ইভেন্ট, অ্যালার্ট কিউ, ইনসিডেন্ট কেস, ভলনারেবিলিটি ও থ্রেট ইন্টেলিজেন্স একত্রে পরিচালিত হয়।',
      en: 'A purpose-built operational workspace for SOC analysts uniting OCSF 1.1 telemetry streams, alert queues, incident cases, threat intelligence, and controlled SOAR playbooks.',
    },
    audience: { bn: 'SOC অ্যানালিস্ট (L1–L3), ইনসিডেন্ট রেসপন্ডার', en: 'SOC Analysts (L1–L3), Incident Responders' },
    verifiedCapabilities: [
      { bn: 'টেন্যান্ট-আইসোলেটেড অ্যালার্ট কিউ, সিভিয়ারিটি ফিল্টারিং এবং স্ট্যাটাস ট্রানজিশন', en: 'Tenant-isolated alert queues, severity filtering, and audited status transitions' },
      { bn: 'ইনসিডেন্ট কেস ম্যানেজমেন্ট, অ্যাসাইনমেন্ট ও ট্রেয়াজ নোটস', en: 'Structured incident case management, assignments, and triage timelines' },
      { bn: 'STIX 2.1 IOC, CVE/EPSS রিস্ক স্কোরিং, BGD CIRT অ্যাডভাইজরি ও HIBP k-Anonymity যাচাই', en: 'STIX 2.1 IOC feeds, CVE/EPSS risk scoring, BGD CIRT advisories, and HIBP k-Anonymity checks' },
      { bn: 'লাইভ অ্যাটাক সারফেস (TLS/DNS/SPF/DMARC), ওয়েব অখণ্ডতা (FIM), BGP/DNS সেন্টিনেল ও SBOM/OSV স্ক্যানিং', en: 'Live attack surface (TLS/DNS/SPF/DMARC), web integrity (FIM), BGP/DNS sentinel, and SBOM/OSV scanning' },
      { bn: 'প্যাসিভ SCADA/ICS (HTTP 403 ইন্টারলক), স্যাটেলাইট/মেরিটাইম CII, PQC (ML-KEM/ML-DSA) ও মিডিয়া অথেনটিসিটি ট্রেয়াজ', en: 'Passive SCADA/ICS (HTTP 403 interlock), satellite/maritime CII, PQC (ML-KEM/ML-DSA) inventory, and media authenticity triage' },
      { bn: '৪-আইস অনুমোদনভিত্তিক SOAR প্লেবুক গভর্ন্যান্স ও অডিট লগ (কানেক্টর ছাড়া PLAN_APPROVED_NO_CONNECTOR)', en: 'Four-eyes SOAR approval workflow (records PLAN_APPROVED_NO_CONNECTOR when connectors are not attached)' },
    ],
    plannedCapabilities: [
      { bn: 'স্টেজিং এনভায়রনমেন্টে ৫,০০০–১০,০০০ EPS লোড ও এন্ডুরেন্স ভ্যালিডেশন', en: 'Live staging endurance benchmarking at 5,000–10,000 EPS throughput' },
      { bn: 'বৃহৎ এন্টারপ্রাইজ টিকিটিং ও ITSM বাই-ডাইরেকশনাল কানেক্টর সম্প্রসারণ', en: 'Expanded bi-directional enterprise ITSM and external ticketing connectors' },
    ],
    previewModules: [
      { label: { bn: 'অ্যালার্ট ও ট্রেয়াজ কিউ', en: 'Alert & Triage Queue' }, detail: { bn: 'OCSF 1.1 নরমালাইজড অ্যালার্ট, MITRE ম্যাপিং ও দ্রুত অ্যাসাইনমেন্ট', en: 'OCSF 1.1 normalized alerts, MITRE mapping, and rapid assignment' }, tag: 'SIEM / Alerts' },
      { label: { bn: 'ইনসিডেন্ট কেস ওয়ার্কফ্লো', en: 'Incident Case Workflow' }, detail: { bn: 'অ্যাক্টিভ ইনসিডেন্ট ট্র্যাকিং, এভিডেন্স লিংকিং ও এসকালেশন', en: 'Active incident tracking, linked evidence, and team escalation' }, tag: 'Cases' },
      { label: { bn: '৪-আইস SOAR অনুমোদন', en: 'Four-Eyes SOAR Queue' }, detail: { bn: 'মানব অনুমোদন ছাড়া কোনো কনটেইনমেন্ট প্ল্যান অনুমোদিত হয় না; কানেক্টর ছাড়া অডিট লেজারে রেকর্ড থাকে', en: 'Dual-operator review gate (logs PLAN_APPROVED_NO_CONNECTOR without attached connectors)' }, tag: 'SOAR' },
    ],
    apiSurfaceNote: {
      bn: 'সার্ভার-যাচাইকৃত RBAC ও টেন্যান্ট-বিচ্ছিন্ন অপারেশনাল API দ্বারা পরিচালিত।',
      en: 'Backed by server-verified RBAC and tenant-isolated operational APIs inside the authenticated workspace.',
    },
  },
  {
    slug: 'ai-forensic-studio',
    index: '02',
    consolePath: '/console/forensics',
    themeStyle: 'dark',
    name: { bn: 'AI Forensic Studio', en: 'AI Forensic Studio' },
    category: { bn: 'ডিজিটাল ফরেনসিক্স ও এভিডেন্স কাস্টডি', en: 'Digital Forensics & Chain of Custody' },
    tagline: {
      bn: 'প্রমাণ সংগ্রহ, ক্রিপ্টোগ্রাফিক চেইন অব কাস্টডি, টাইমলাইন রিকনস্ট্রাকশন এবং ইনভেস্টিগেশন রিপোর্টিং।',
      en: 'Evidence acquisition, cryptographic chain of custody, timeline reconstruction, and investigation reporting.',
    },
    summary: {
      bn: 'ডিজিটাল ফরেনসিক তদন্তকারীদের জন্য ডেডিকেটেড স্টুডিও—যেখানে প্রতিটি আর্টিফ্যাক্টের SHA-256 হ্যাশ, কাস্টডি ট্রান্সফার এবং প্রমাণ-ভিত্তিক বাংলা ও ইংরেজি রিপোর্ট তৈরি হয়।',
      en: 'A dedicated investigation workspace preserving SHA-256 artifact provenance, WORM object-storage integrity, chronological event reconstruction, and analyst-reviewed reports.',
    },
    audience: { bn: 'ডিজিটাল ফরেনসিক ইনভেস্টিগেটর, DFIR লিড', en: 'Digital Forensic Investigators, DFIR Leads' },
    verifiedCapabilities: [
      { bn: 'WORM অবজেক্ট স্টোরেজ (MinIO/S3) ও SHA-256 আর্টিফ্যাক্ট ইন্টিগ্রিটি যাচাই', en: 'WORM object-storage artifact registration with SHA-256 integrity verification' },
      { bn: 'ক্রমানুসারী চেইন অব কাস্টডি লগ ও কাস্টডিয়ান ট্রান্সফার রেকর্ড', en: 'Chronological chain of custody ledger recording every access and transfer' },
      { bn: 'ফরেনসিক ডজিয়ার সিলিং, ৪-আইস সাইন-অফ এবং ইভেন্ট টাইমলাইন রিকনস্ট্রাকশন', en: 'Four-eyes forensic dossier sealing, timeline reconstruction, and SHA-256 verification' },
      { bn: 'অ্যাশিওরেন্স এভিডেন্স ভল্ট, VAPT ফাইন্ডিং ট্র্যাকিং ও সময়সীমাবদ্ধ অ্যাসেসর গ্র্যান্ট', en: 'Assurance Evidence Vault, VAPT finding tracking, and time-bounded assessor grants' },
      { bn: 'অ্যানালিস্ট-নিয়ন্ত্রিত AI সারাংশ সহায়তা (তথ্য ও অনুমানের স্পষ্ট পার্থক্যসহ)', en: 'Analyst-reviewed AI narrative drafting separating verified evidence from hypotheses' },
    ],
    plannedCapabilities: [
      { bn: 'স্বয়ংক্রিয় লাইভ মেমরি ডাম্প (Volatility/eBPF) কালেক্টর এক্সটেনশন', en: 'Automated live memory image collection extensions across additional OS kernels' },
      { bn: 'কোর্ট-সাবমিশন ডিজিটাল সিগনেচার ও PKI টাইমস্ট্যাম্পিং ইন্টিগ্রেশন', en: 'External PKI timestamping authority integration for formal legal submissions' },
    ],
    previewModules: [
      { label: { bn: 'এভিডেন্স কাস্টডি ভল্ট', en: 'Evidence Custody Vault' }, detail: { bn: 'SHA-256 হ্যাশ-ভেরিফায়েড আর্টিফ্যাক্ট ও অপরিবর্তনীয় WORM স্টোরেজ', en: 'SHA-256 hash-verified artifacts anchored in immutable WORM storage' }, tag: 'WORM Vault' },
      { label: { bn: 'টাইমলাইন রিকনস্ট্রাকশন', en: 'Timeline Reconstruction' }, detail: { bn: 'প্রসেস, ফাইল ও নেটওয়ার্ক ইভেন্টের কালানুক্রমিক বিশ্লেষণ', en: 'Chronological correlation of process, file, and network activity' }, tag: 'Timeline' },
      { label: { bn: 'ফরেনসিক রিপোর্ট বিল্ডার', en: 'Forensic Report Builder' }, detail: { bn: 'প্রমাণ-সমর্থিত ফলাফল ও অ্যানালিস্ট স্বাক্ষরিত ইনভেস্টিগেশন রিপোর্ট', en: 'Evidence-grounded findings prepared for human review and export' }, tag: 'Reporting' },
    ],
    apiSurfaceNote: {
      bn: 'অথেনটিকেটেড ফরেনসিক রোল ও WORM অবজেক্ট স্টোরের মাধ্যমে প্রমাণ অখণ্ডতা সুরক্ষিত।',
      en: 'Protected by dedicated forensic role authorization and tamper-evident WORM storage controls.',
    },
  },
  {
    slug: 'ai-rule-builder',
    index: '03',
    consolePath: '/console/rules',
    themeStyle: 'dark',
    name: { bn: 'AI Rule Builder', en: 'AI Rule Builder' },
    category: { bn: 'ডিটেকশন ইঞ্জিনিয়ারিং ও সিগমা', en: 'Detection Engineering & Sigma' },
    tagline: {
      bn: 'সিগমা রুল অথরিং, সিনট্যাক্স ও রিগ্রেশন ভ্যালিডেশন, পিয়ার রিভিউ এবং নিয়ন্ত্রিত পাবলিশিং।',
      en: 'Detection authoring, Sigma validation, peer review, versioning, and controlled deployment.',
    },
    summary: {
      bn: 'ডিটেকশন ইঞ্জিনিয়ারদের জন্য স্ট্রাকচার্ড রুল ডেভেলপমেন্ট পরিবেশ—যেখানে AI-সহায়ক সিগমা ড্রাফটিং, অটোমেটেড টেস্ট ভ্যালিডেশন এবং ডুয়াল-রিভিউ অনুমোদনের পরই রুল প্রোডাকশনে প্রকাশিত হয়।',
      en: 'A disciplined detection engineering workspace combining Sigma YAML authoring, test replay validation, version history, and mandatory peer approval before rule activation.',
    },
    audience: { bn: 'ডিটেকশন ইঞ্জিনিয়ার, থ্রেট হান্টার', en: 'Detection Engineers, Threat Hunters' },
    verifiedCapabilities: [
      { bn: 'Sigma YAML রুল এডিটর ও MITRE ATT&CK ট্যাকটিক/টেকনিক ট্যাগিং', en: 'Sigma YAML rule editor with MITRE ATT&CK tactic and technique mapping' },
      { bn: 'রুলের ভার্সন হিস্ট্রি, ড্রাফট → রিভিউ → অনুমোদিত → পাবলিশড স্টেট মেশিন', en: 'Versioned rule lifecycle enforcing Draft → Review → Approved → Published states' },
      { bn: 'মাল্টি-SIEM ট্রান্সপাইলার ও হাইব্রিড SOC কভারেজ (রিভিউ, আর্টিফ্যাক্ট ও ডিপ্লয় গেটসহ)', en: 'Multi-SIEM transpilation engine and hybrid SOC coverage with review and deployment gates' },
      { bn: 'অনুমোদিত টেলিমেট্রি রিপ্লে ইভেন্টে প্রি-পাবলিশ টেস্ট ভ্যালিডেশন', en: 'Pre-deployment rule validation against captured agency telemetry replay payloads' },
      { bn: 'সেপারেশন অব ডিউটিজ — লেখক নিজের রুল এককভাবে পাবলিশ করতে পারেন না', en: 'Separation of duties preventing authors from self-approving production rules' },
    ],
    plannedCapabilities: [
      { bn: 'অতিরিক্ত বাণিজ্যিক ও লিগ্যাসি SIEM ভেন্ডর টার্গেট সম্প্রসারণ', en: 'Additional commercial and legacy SIEM vendor transpilation targets' },
      { bn: 'স্বয়ংক্রিয় বৃহৎ-স্কেল হিস্টোরিক্যাল ব্যাকটেস্টিং ও ফলস-পজিটিভ রেট বিশ্লেষণ', en: 'Large-scale historical backtesting and automated tuning analytics' },
    ],
    previewModules: [
      { label: { bn: 'Sigma YAML ওয়ার্কবেঞ্চ', en: 'Sigma YAML Workbench' }, detail: { bn: 'স্ট্রাকচার্ড সিলেকশন লজিক, ফিল্ড স্কিমা চেক ও MITRE ট্যাগ', en: 'Structured selection logic, schema linting, and MITRE ATT&CK tags' }, tag: 'Sigma YAML' },
      { label: { bn: 'ডিটেকশন টেস্ট রানার', en: 'Detection Test Runner' }, detail: { bn: 'পজিটিভ ও নেগেটিভ টেস্ট কেস যাচাইয়ের মাধ্যমে নির্ভুলতা নিশ্চিতকরণ', en: 'Positive and negative fixture checks before review submission' }, tag: 'Validation' },
      { label: { bn: 'পিয়ার রিভিউ ও রোলব্যাক', en: 'Peer Review & Rollback' }, detail: { bn: 'দ্বিতীয় ইঞ্জিনিয়ারের অনুমোদন ও তাৎক্ষণিক ভার্সন রোলব্যাক', en: 'Second-engineer approval gate with versioned rollback history' }, tag: 'Governance' },
    ],
    apiSurfaceNote: {
      bn: 'AI-সহায়ক রুল ড্রাফট সর্বদা মানব যাচাই, টেস্ট ও অনুমোদনের মধ্য দিয়ে পাবলিশ হয়।',
      en: 'AI-assisted rule drafts always pass schema validation, testing, and human approval before activation.',
    },
  },
  {
    slug: 'executive-ciso',
    index: '04',
    consolePath: '/console/executive',
    themeStyle: 'light',
    name: { bn: 'Executive CISO & Governance', en: 'Executive CISO & Governance' },
    category: { bn: 'ঝুঁকি, কমপ্লায়েন্স ও নির্বাহী তদারকি', en: 'Risk, Compliance & Executive Oversight' },
    tagline: {
      bn: 'প্রতিষ্ঠানব্যাপী ঝুঁকি পসচার, কমপ্লায়েন্স ট্র্যাকিং, অডিট জবাবদিহি এবং বোর্ড-স্তরের রিপোর্টিং।',
      en: 'Enterprise risk posture, compliance governance, audit accountability, and executive oversight.',
    },
    summary: {
      bn: 'সিআইএসও, সিকিউরিটি ডিরেক্টর ও অডিটরদের জন্য নির্মিত লাইট-মোড গভর্নেন্স পোর্টাল—যেখানে ঝুঁকি রেজিস্টার, কন্ট্রোল অ্যাটাস্টেশন এবং WORM অডিট জবাবদিহি এক নজরে দেখা যায়।',
      en: 'A high-clarity light-mode governance portal designed for CISOs, risk officers, and auditors covering agency risk registers, control attestations, and verifiable audit trails.',
    },
    audience: { bn: 'CISO, রিস্ক অফিসার, কমপ্লায়েন্স অডিটর', en: 'CISOs, Risk Officers, Compliance Auditors' },
    verifiedCapabilities: [
      { bn: 'পৃথক ন্যাশনাল সাইবার কমান্ড পোর্টাল (/command), এজেন্সি স্ব-সেবা ওয়ার্কস্পেস ও ডিভাইস রেজিস্ট্রি', en: 'Isolated National Cyber Command Portal (/command), Agency Self-Service Workspace, and Device Registry' },
      { bn: '৫-স্তরের AI ইমার্জেন্সি কিল সুইচ, ডুয়াল-কন্ট্রোল ক্রিটিক্যাল অ্যাকশন ও ব্রেক-গ্লাস রিভিউ', en: '5-level runtime AI emergency kill switch, dual-control critical action proposals, and break-glass review' },
      { bn: 'সময়সীমাবদ্ধ পোর্টাল অ্যাসাইনমেন্ট, MFA স্টেপ-আপ ও গ্লোবাল সেশন রিভোকেশন', en: 'Time-bounded portal assignments, MFA step-up verification, and global session revocation' },
      { bn: 'সম্মতিভিত্তিক ফেডারেটেড ক্রস-এজেন্সি বেঞ্চমার্কিং ও সভরিন ব্যাকআপ/DR ড্রিল কনসোল', en: 'Consent-gated federated cross-agency benchmarking and sovereign backup/DR drill console' },
      { bn: 'HMAC-স্বাক্ষরিত কমপ্লায়েন্স অ্যাটাস্টেশন, WORM অডিট ভেরিফিকেশন ও বাংলা/ইংরেজি ব্রিফিং', en: 'HMAC-signed compliance attestations, WORM audit verification, and bilingual governance views' },
    ],
    plannedCapabilities: [
      { bn: 'স্বাধীন থার্ড-পার্টি ISO 27001 এবং SOC 2 Type II অডিট এভিডেন্স প্যাক', en: 'Independent ISO 27001 and SOC 2 Type II external audit evidence packs' },
      { bn: 'মাল্টি-অর্গানাইজেশন ফেডারেটেড বেঞ্চমার্কিং অ্যানালিটিক্স', en: 'Cross-agency federated risk benchmarking for multi-tenant deployments' },
    ],
    previewModules: [
      { label: { bn: 'এক্সিকিউটিভ রিস্ক ওভারভিউ', en: 'Executive Risk Overview' }, detail: { bn: 'সক্রিয় ঝুঁকি, ওপেন ইনসিডেন্ট ও কন্ট্রোল স্ট্যাটাসের একীভূত চিত্র', en: 'Consolidated posture across active risks, incidents, and control status' }, tag: 'Risk Posture' },
      { label: { bn: 'কমপ্লায়েন্স ও অ্যাটাস্টেশন', en: 'Compliance & Attestations' }, detail: { bn: 'নিয়ন্ত্রক মানদণ্ডের বিপরীতে কন্ট্রোল ম্যাপিং ও অনুমোদন ইতিহাস', en: 'Control mapping and signed attestation records against frameworks' }, tag: 'Compliance' },
      { label: { bn: 'অডিট ও জবাবদিহি', en: 'Audit & Accountability' }, detail: { bn: 'ক্রিপ্টোগ্রাফিকভাবে যাচাইযোগ্য WORM অ্যাক্টিভিটি লেজার', en: 'Cryptographically verifiable WORM activity ledger for auditors' }, tag: 'WORM Audit' },
    ],
    apiSurfaceNote: {
      bn: 'পৃথক কমপ্লায়েন্স ও CISO রোল দ্বারা নিয়ন্ত্রিত; পাবলিক ওয়েবসাইটে কোনো অভ্যন্তরীণ ডেটা প্রদর্শিত হয় না।',
      en: 'Restricted to authorized executive and auditor roles; zero internal agency metrics are exposed publicly.',
    },
  },
];

export interface PlatformCapabilityItem {
  index: string;
  id: string;
  title: BiText;
  summary: BiText;
  highlights: BiText[];
  relatedProduct: ProductSlug;
}

export const PLATFORM_CAPABILITIES: PlatformCapabilityItem[] = [
  {
    index: '01',
    id: 'security-operations',
    title: { bn: 'সিকিউরিটি অপারেশনস (SOC)', en: 'Security Operations' },
    summary: {
      bn: 'অ্যালার্ট ইনজেশন, কোরিলেশন, ট্রেয়াজ ও ইনসিডেন্ট কেস ম্যানেজমেন্টের জন্য একীভূত অপারেশনাল ওয়ার্কফ্লো।',
      en: 'Unified operational workflows for alert ingestion, correlation, analyst triage, and end-to-end incident case management.',
    },
    highlights: [
      { bn: 'OCSF 1.1 স্ট্যান্ডার্ডাইজড টেলিমেট্রি পাইপলাইন', en: 'OCSF 1.1 standardized telemetry normalization' },
      { bn: 'টেন্যান্ট-বিচ্ছিন্ন অ্যালার্ট ও কেস কিউ', en: 'Tenant-isolated alert and case queues' },
    ],
    relatedProduct: 'soc-analyst-console',
  },
  {
    index: '02',
    id: 'threat-intelligence',
    title: { bn: 'থ্রেট ইন্টেলিজেন্স ও অ্যাটাক সারফেস', en: 'Threat Intelligence & ASM' },
    summary: {
      bn: 'STIX 2.1 IOC, BGD CIRT অ্যাডভাইজরি, HIBP k-Anonymity ব্রিচ যাচাই, লাইভ TLS/DNS/BGP সেন্টিনেল ও SBOM/OSV স্ক্যানিং।',
      en: 'STIX 2.1 IOC feeds, BGD CIRT advisories, HIBP k-Anonymity breach checks, live TLS/DNS/BGP sentinel, and SBOM/OSV scanning.',
    },
    highlights: [
      { bn: 'অ্যালার্ট IOC এনরিচমেন্ট ও k-Anonymity ক্রেডেনশিয়াল ঝুঁকি যাচাই', en: 'Contextual IOC enrichment and k-Anonymity exposure checks' },
      { bn: 'CycloneDX/SPDX SBOM OSV স্ক্যান ও BGP/ASN রাউটিং প্রোব', en: 'CycloneDX/SPDX SBOM OSV scans and live BGP/ASN probes' },
    ],
    relatedProduct: 'soc-analyst-console',
  },
  {
    index: '03',
    id: 'digital-forensics',
    title: { bn: 'ডিজিটাল ফরেনসিক্স ও অ্যাশিওরেন্স ভল্ট', en: 'Digital Forensics & Assurance' },
    summary: {
      bn: 'SHA-256 হ্যাশিং, WORM এভিডেন্স ভল্ট, ৪-আইস ডজিয়ার সিলিং, VAPT ফাইন্ডিং ও অ্যাসেসর গ্র্যান্ট ব্যবস্থাপনা।',
      en: 'SHA-256 hashing, WORM evidence vaults, four-eyes dossier sealing, VAPT findings, and time-bounded assessor grants.',
    },
    highlights: [
      { bn: 'SHA-256 আর্টিফ্যাক্ট ইন্টিগ্রিটি, কাস্টডি চেইন ও মারকেল অডিট যাচাই', en: 'SHA-256 provenance, custody chain, and Merkle audit verification' },
      { bn: 'মিডিয়া অথেনটিসিটি ট্রেয়াজ ও এক্সটার্নাল অডিট এভিডেন্স এক্সপোর্ট', en: 'Media authenticity triage and audit-ready evidence exports' },
    ],
    relatedProduct: 'ai-forensic-studio',
  },
  {
    index: '04',
    id: 'detection-engineering',
    title: { bn: 'ডিটেকশন ইঞ্জিনিয়ারিং ও ট্রান্সপাইলার', en: 'Detection & Multi-SIEM Transpiler' },
    summary: {
      bn: 'ভার্সনড Sigma YAML অথরিং, প্রি-ডিপ্লয়মেন্ট টেস্ট রান, সেপারেশন অব ডিউটিজ এবং মাল্টি-SIEM ট্রান্সপাইলেশন।',
      en: 'Versioned Sigma YAML authoring, pre-deployment fixture testing, peer approval, and multi-SIEM transpilation.',
    },
    highlights: [
      { bn: 'ড্রাফট, টেস্ট, পিয়ার রিভিউ, পাবলিশিং ও রোলব্যাক গেট', en: 'Structured draft, test, peer review, publish, and rollback gates' },
      { bn: 'মাল্টি-SIEM আর্টিফ্যাক্ট ট্রান্সপাইলার ও হাইব্রিড SOC কভারেজ', en: 'Multi-SIEM artifact transpiler and hybrid SOC coverage' },
    ],
    relatedProduct: 'ai-rule-builder',
  },
  {
    index: '05',
    id: 'vulnerability-management',
    title: { bn: 'ভলনারেবিলিটি, ASM ও ওয়েব অখণ্ডতা', en: 'Vulnerability, ASM & FIM' },
    summary: {
      bn: 'CVE/EPSS ঝুঁকি স্কোরিং, লাইভ এক্সটার্নাল অ্যাটাক সারফেস ইনস্পেকশন এবং HTTP SHA-256 ওয়েব ডিফেসমেন্ট মনিটরিং।',
      en: 'CVE/EPSS risk scoring, live external attack surface inspection, and HTTP SHA-256 web integrity monitoring.',
    },
    highlights: [
      { bn: 'অ্যাসেট রেজিস্ট্রি ও ডিভাইস এনরোলমেন্ট/রিভোকেশন ইন্টিগ্রেশন', en: 'Integrated asset registry and device enrollment/revocation' },
      { bn: 'লাইভ TLS/SPF/DMARC ও ওয়েব বেসলাইন হ্যাশ যাচাই', en: 'Live TLS/SPF/DMARC and web baseline hash verification' },
    ],
    relatedProduct: 'soc-analyst-console',
  },
  {
    index: '06',
    id: 'critical-infrastructure',
    title: { bn: 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার ও PQC', en: 'Critical Infrastructure & PQC' },
    summary: {
      bn: 'প্যাসিভ-ডিফল্ট OT/SCADA (HTTP 403 ইন্টারলক), স্যাটেলাইট/মেরিটাইম CII ও NIST FIPS 203/204/205 PQC প্রস্তুতি।',
      en: 'Passive-default OT/SCADA (HTTP 403 write interlock), satellite/maritime CII visibility, and NIST FIPS 203/204/205 PQC inventory.',
    },
    highlights: [
      { bn: 'প্যাসিভ টেলিমেট্রি নীতি ও সক্রিয় OT রাইটে সার্ভার-সাইড 403 ব্লক', en: 'Passive telemetry policy with HTTP 403 server-side write interlock' },
      { bn: 'ML-KEM / ML-DSA ক্রিপ্টোগ্রাফিক অ্যাসেট ও HNDL ঝুঁকি ট্র্যাকিং', en: 'ML-KEM / ML-DSA cryptographic inventory and HNDL tracking' },
    ],
    relatedProduct: 'executive-ciso',
  },
  {
    index: '07',
    id: 'security-automation',
    title: { bn: 'SOAR, AI কিল সুইচ ও ৪-আইস কন্ট্রোল', en: 'SOAR & 5-Level AI Kill Switch' },
    summary: {
      bn: 'নিয়ন্ত্রিত রেসপন্স প্লেবুক (কানেক্টর ছাড়া PLAN_APPROVED_NO_CONNECTOR) এবং ৫-স্তরের রানটাইম AI ইমার্জেন্সি কিল সুইচ।',
      en: 'Four-eyes SOAR playbooks (logging PLAN_APPROVED_NO_CONNECTOR without attached connectors) and a 5-level runtime AI kill switch.',
    },
    highlights: [
      { bn: 'Global/Egress/Model/Agency/Feature কিল সুইচ ও ব্রেক-গ্লাস রিভিউ', en: 'Global/Egress/Model/Agency/Feature kill switch with break-glass review' },
      { bn: 'ডুয়াল-কন্ট্রোল ক্রিটিক্যাল অ্যাকশন প্রপোজাল ও রোলব্যাক পরিকল্পনা', en: 'Dual-control critical action proposals and rollback plans' },
    ],
    relatedProduct: 'soc-analyst-console',
  },
  {
    index: '08',
    id: 'cyber-resilience',
    title: { bn: 'কমান্ড পোর্টাল, বেঞ্চমার্ক ও DR ড্রিল', en: 'Command, Benchmarking & DR' },
    summary: {
      bn: 'ন্যাশনাল সাইবার কমান্ড (/command), এজেন্সি স্ব-সেবা, সম্মতিভিত্তিক ফেডারেটেড বেঞ্চমার্কিং, ব্যাকআপ DR ড্রিল ও টিম বুলেটিন।',
      en: 'National Cyber Command (/command), Agency Self-Service, consent-gated federated benchmarking, backup DR drills, and team bulletins.',
    },
    highlights: [
      { bn: 'RPO ≤ ১৫ মি., RTO ≤ ১ ঘণ্টা টার্গেট ও ব্যাকআপ ড্রিল অডিট', en: 'RPO ≤ 15 min, RTO ≤ 1 hour targets with backup drill audits' },
      { bn: 'গ্লোবাল সেশন রিভোকেশন ও সময়সীমাবদ্ধ পোর্টাল অ্যাসাইনমেন্ট', en: 'Global session revocation and time-bounded portal assignments' },
    ],
    relatedProduct: 'executive-ciso',
  },
];

export type ResourceCategory = 'all' | 'architecture' | 'deployment' | 'governance' | 'detection';

export interface ResourceDocument {
  id: string;
  category: Exclude<ResourceCategory, 'all'>;
  categoryLabel: BiText;
  format: string;
  updated: string;
  title: BiText;
  summary: BiText;
  targetPath: string;
  downloadFilename?: string;
  ctaLabel: BiText;
}

export const RESOURCE_LIBRARY: ResourceDocument[] = [
  {
    id: 'res-architecture-whitepaper-pdf',
    category: 'architecture',
    categoryLabel: { bn: 'আর্কিটেকচার হোয়াইটপেপার', en: 'Architecture Whitepaper' },
    format: 'PDF · 6 Pages · v2.0',
    updated: 'Dec 2026',
    title: {
      bn: 'GovShield AI সার্বভৌম আর্কিটেকচার হোয়াইটপেপার (ডাউনলোডযোগ্য PDF)',
      en: 'GovShield AI Sovereign Architecture Whitepaper (Downloadable PDF)',
    },
    summary: {
      bn: 'Z1–Z4 ট্রাস্ট জোন, eBPF/Windows কালেক্টর, PostgreSQL RLS, RFC 6962 WORM, প্যাসিভ OT ইন্টারলক, PQC রেডিনেস ও কমপ্লায়েন্স রোডম্যাপসহ পূর্ণাঙ্গ কারিগরি নথি।',
      en: 'Complete technical reference covering Z1–Z4 trust zones, eBPF & passive Windows collectors, PostgreSQL RLS, RFC 6962 WORM, passive OT HTTP 403 interlocks, PQC posture, and Gate 3 roadmap.',
    },
    targetPath: '/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf',
    downloadFilename: 'GovShield-AI-Architecture-Whitepaper.pdf',
    ctaLabel: { bn: 'হোয়াইটপেপার PDF ডাউনলোড করুন', en: 'Download Whitepaper PDF' },
  },
  {
    id: 'res-arch-overview',
    category: 'architecture',
    categoryLabel: { bn: 'আর্কিটেকচার ব্রিফ', en: 'Architecture Brief' },
    format: 'ADR-001 – ADR-005',
    updated: '2026',
    title: {
      bn: 'সার্বভৌম অন-প্রেমিস ও এয়ার-গ্যাপড সাইবার ডিফেন্স রেফারেন্স আর্কিটেকচার',
      en: 'On-Premises & Air-Gapped Cyber Defense Reference Architecture',
    },
    summary: {
      bn: 'এন্ডপয়েন্ট এজেন্ট, NATS JetStream, OCSF 1.1 ইনজেশন, TimescaleDB এবং WORM স্টোরেজের পাঁচ-স্তরীয় আর্কিটেকচার ও ট্রাস্ট জোন।',
      en: 'Detailed five-layer specification spanning Linux eBPF agents, NATS JetStream, OCSF 1.1 ingestion, TimescaleDB, MinIO WORM storage, and trust-zone isolation.',
    },
    targetPath: '/technology',
    ctaLabel: { bn: 'আর্কিটেকচার ও ADR পড়ুন', en: 'Read Architecture & ADRs' },
  },
  {
    id: 'res-dual-deploy',
    category: 'deployment',
    categoryLabel: { bn: 'ডিপ্লয়মেন্ট গাইড', en: 'Deployment Guide' },
    format: 'Profile A & B',
    updated: '2026',
    title: {
      bn: 'কানেক্টেড অন-প্রেমিস বনাম এয়ার-গ্যাপড ডিপ্লয়মেন্ট তুলনা ও পাইলট কাঠামো',
      en: 'Connected On-Premises vs. Air-Gapped Deployment & Pilot Guide',
    },
    summary: {
      bn: 'একই কোডবেসে দুটি ডিপ্লয়মেন্ট প্রোফাইল, সাইনড অফলাইন বান্ডল, ব্যাকআপ ম্যানিফেস্ট এবং ৩০–৬০ দিনের নিয়ন্ত্রিত পাইলট মূল্যায়ন পদ্ধতি।',
      en: 'Comparison of Connected and Air-Gapped deployment profiles, signed offline release artifacts, backup manifests, and structured 30–60 day pilot scoping.',
    },
    targetPath: '/solutions',
    ctaLabel: { bn: 'ডিপ্লয়মেন্ট প্রোফাইল দেখুন', en: 'View Deployment Profiles' },
  },
  {
    id: 'res-sigma-guide',
    category: 'detection',
    categoryLabel: { bn: 'ডিটেকশন ইঞ্জিনিয়ারিং', en: 'Detection Engineering' },
    format: 'Sigma / MITRE',
    updated: '2026',
    title: {
      bn: 'সিগমা রুল লাইফসাইকেল, রিগ্রেশন টেস্টিং ও ডুয়াল-রিভিউ পাবলিশিং',
      en: 'Sigma Rule Lifecycle, Regression Testing & Peer-Reviewed Publishing',
    },
    summary: {
      bn: 'কীভাবে AI-সহায়ক সিগমা রুল ড্রাফটগুলো সিনট্যাক্স চেক, টেস্ট ফিক্সচার এবং সেপারেশন অব ডিউটিজ অনুমোদনের মাধ্যমে নিরাপদে প্রকাশিত হয়।',
      en: 'How detection rules move safely from Sigma YAML authoring through automated fixture validation and peer approval before production activation.',
    },
    targetPath: '/products/ai-rule-builder',
    ctaLabel: { bn: 'AI Rule Builder দেখুন', en: 'Explore AI Rule Builder' },
  },
  {
    id: 'res-ai-governance',
    category: 'governance',
    categoryLabel: { bn: 'সিকিউরিটি ও AI গভর্নেন্স', en: 'Security & AI Governance' },
    format: 'Policy Brief',
    updated: '2026',
    title: {
      bn: 'প্রম্পট-ইনজেকশন প্রতিরক্ষা, মানব অনুমোদন এবং স্বচ্ছ কমপ্লায়েন্স রোডম্যাপ',
      en: 'Prompt-Injection Defenses, Human-in-the-Loop Controls & Compliance Roadmap',
    },
    summary: {
      bn: 'আনট্রাস্টেড টেলিমেট্রি স্যানিটাইজেশন, ৪-আইস SOAR অনুমোদন, প্যাসিভ-ডিফল্ট OT নীতি এবং স্বাধীন VAPT/ISO 27001 প্রস্তুতি পরিকল্পনা।',
      en: 'How GovShield AI governs local LLM inference, enforces human accountability for response actions, and distinguishes verified controls from planned audits.',
    },
    targetPath: '/security',
    ctaLabel: { bn: 'সিকিউরিটি ও ট্রাস্ট পড়ুন', en: 'Read Security & Trust' },
  },
  {
    id: 'res-user-manual',
    category: 'deployment',
    categoryLabel: { bn: 'ডকুমেন্টেশন পোর্টাল', en: 'Documentation Portal' },
    format: 'Interactive Docs',
    updated: '2026',
    title: {
      bn: 'GovShield AI অপারেটর ও অ্যাডমিনিস্ট্রেটর ইউজার ম্যানুয়াল',
      en: 'GovShield AI Operator & Administrator User Manual',
    },
    summary: {
      bn: 'SOC অ্যানালিস্ট, ফরেনসিক ইনভেস্টিগেটর, ডিটেকশন ইঞ্জিনিয়ার এবং CISO ব্যবহারকারীদের জন্য পূর্ণাঙ্গ বাংলা ও ইংরেজি হেল্প সেন্টার।',
      en: 'Bilingual operator guides covering SOC triage, forensic chain of custody, Sigma rule authoring, and governance administration.',
    },
    targetPath: '/docs',
    ctaLabel: { bn: 'ডকুমেন্টেশন খুলুন', en: 'Open Documentation' },
  },
  {
    id: 'res-disclosure',
    category: 'governance',
    categoryLabel: { bn: 'ভলনারেবিলিটি পলিসি', en: 'Disclosure Policy' },
    format: 'Security Policy',
    updated: '2026',
    title: {
      bn: 'রেসপন্সিবল ডিসক্লোজার ও সিকিউরিটি রিপোর্টিং প্রোটোকল',
      en: 'Responsible Disclosure & Vulnerability Reporting Protocol',
    },
    summary: {
      bn: 'নিরাপত্তা গবেষকদের জন্য অনুমোদিত স্কোপ, নিরাপদ রিপোর্টিং চ্যানেল এবং প্রতিক্রিয়া সময়সীমা।',
      en: 'Authorized testing boundaries, encrypted reporting guidelines, and coordinated remediation timelines for security researchers.',
    },
    targetPath: '/responsible-disclosure',
    ctaLabel: { bn: 'ডিসক্লোজার নীতি পড়ুন', en: 'Read Disclosure Policy' },
  },
  {
    id: 'res-killswitch-transpiler-docs',
    category: 'governance',
    categoryLabel: { bn: 'প্ল্যাটফর্ম গভর্ন্যান্স ও ট্রান্সপাইলার', en: 'Governance & Transpiler' },
    format: 'Operator Guide',
    updated: 'Dec 2026',
    title: {
      bn: '৫-স্তরের AI কিল সুইচ, মাল্টি-SIEM ট্রান্সপাইলার ও কমান্ড পোর্টাল গাইড',
      en: '5-Level AI Kill Switch, Multi-SIEM Transpiler & Command Portal Guide',
    },
    summary: {
      bn: 'রানটাইম AI জরুরি শাটডাউন, ডুয়াল-কন্ট্রোল ক্রিটিক্যাল অ্যাকশন, মাল্টি-SIEM রুল ট্রান্সপাইলেশন ও কমান্ড পোর্টাল অ্যাক্সেস গভর্ন্যান্স।',
      en: 'Authenticated API workflows for runtime AI kill switches, dual-control actions, Multi-SIEM transpilation, and Command Portal assignments.',
    },
    targetPath: '/docs?cat=platform_governance',
    ctaLabel: { bn: 'গভর্ন্যান্স ডক্স খুলুন', en: 'Open Governance Docs' },
  },
  {
    id: 'res-assurance-benchmark-docs',
    category: 'deployment',
    categoryLabel: { bn: 'অ্যাশিওরেন্স, বেঞ্চমার্ক ও ব্যাকআপ', en: 'Assurance, Benchmarks & DR' },
    format: 'Operator Guide',
    updated: 'Dec 2026',
    title: {
      bn: 'অ্যাশিওরেন্স এভিডেন্স ভল্ট, ফেডারেটেড বেঞ্চমার্কিং ও ব্যাকআপ DR ড্রিল গাইড',
      en: 'Assurance Evidence Vault, Federated Benchmarking & Backup DR Drills',
    },
    summary: {
      bn: 'VAPT ফাইন্ডিং ট্র্যাকিং, সময়সীমাবদ্ধ অ্যাসেসর গ্র্যান্ট, সম্মতিভিত্তিক বেঞ্চমার্কিং, ব্যাকআপ DR ড্রিল ও ডিভাইস রেজিস্ট্রি নির্দেশিকা।',
      en: 'Operational guides for VAPT tracking, assessor grants, consent-gated benchmarking, sovereign backup DR drills, and device registration.',
    },
    targetPath: '/docs?cat=assurance_resilience',
    ctaLabel: { bn: 'রেজিলিয়েন্স ডক্স খুলুন', en: 'Open Resilience Docs' },
  },
];
