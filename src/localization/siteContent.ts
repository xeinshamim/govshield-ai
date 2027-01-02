export type SiteLocale = 'bn' | 'en';

export type SitePageKey =
  | 'home'
  | 'platform'
  | 'solutions'
  | 'products'
  | 'capabilities'
  | 'technology'
  | 'industries'
  | 'security'
  | 'resources'
  | 'company'
  | 'contact'
  | 'demo'
  | 'privacy'
  | 'terms'
  | 'responsible-disclosure'
  | 'sign-in';

export interface BiText {
  bn: string;
  en: string;
}

export const SITE_BRAND = {
  name: 'GovShield AI Technologies',
  wordmark: 'GovShield AI',
  tagline: {
    bn: 'জাতীয় ও ক্রিটিক্যাল অবকাঠামোর জন্য সার্বভৌম সাইবার প্রতিরক্ষা।',
    en: 'Sovereign Cyber Defense for National & Critical Infrastructure.',
  },
  supportingStatement: {
    bn: 'থ্রেট ইন্টেলিজেন্স, সিকিউরিটি অপারেশনস, ডিজিটাল ফরেনসিক্স এবং সাইবার রেজিলিয়েন্সের জন্য একটি সমন্বিত এন্টারপ্রাইজ সাইবারসিকিউরিটি প্ল্যাটফর্ম।',
    en: 'A unified cybersecurity platform for threat intelligence, security operations, digital forensics and cyber resilience.',
  },
  email: 'info@govshield.ai',
  securityEmail: 'security@govshield.ai',
  heroImage: '/src/assets/images/sovereign_ops_center_1798671903632.jpg',
  sovereignCenterImage: '/src/assets/images/sovereign_ops_center_1798671903632.jpg',
  airgapImage: '/src/assets/images/sovereign_datacenter_hall_1798671906023.jpg',
  forensicLabImage: '/src/assets/images/sovereign_forensic_lab_1798782360500.jpg',
  gridInfrastructureImage: '/src/assets/images/sovereign_grid_infrastructure_1798782361257.jpg',
  vaultHardwareImage: '/src/assets/images/sovereign_vault_hardware_1798782360696.jpg',
  ogImage: '/assets/og-govshield-hero.jpg',
};

export const ROUTE_SEO: Record<SitePageKey, { title: BiText; description: BiText }> = {
  home: {
    title: {
      bn: 'GovShield AI — এন্টারপ্রাইজ সাইবার প্রতিরক্ষা প্ল্যাটফর্ম',
      en: 'GovShield AI — Intelligent Enterprise Cyber Defense Platform',
    },
    description: {
      bn: 'থ্রেট ইন্টেলিজেন্স, সিকিউরিটি অপারেশনস, ডিজিটাল ফরেনসিক্স ও সাইবার রেজিলিয়েন্সের জন্য সমন্বিত অন-প্রেমিস ও এয়ার-গ্যাপড সাইবারসিকিউরিটি প্ল্যাটফর্ম।',
      en: 'A unified cybersecurity platform for threat intelligence, security operations, digital forensics, detection engineering, and cyber resilience.',
    },
  },
  platform: {
    title: {
      bn: 'প্ল্যাটফর্ম ওভারভিউ — GovShield AI',
      en: 'Platform Overview — GovShield AI',
    },
    description: {
      bn: 'এন্ডপয়েন্ট টেলিমেট্রি, OCSF 1.1 ইনজেশন, সিগমা ডিটেকশন, ডুয়াল-কন্ট্রোল SOAR এবং WORM অডিট আর্কিটেকচার সম্পর্কে জানুন।',
      en: 'Explore the GovShield AI unified architecture across endpoint telemetry, OCSF 1.1 ingestion, Sigma detection, dual-control SOAR, and WORM auditing.',
    },
  },
  solutions: {
    title: {
      bn: 'সলিউশন ও ডিপ্লয়মেন্ট — GovShield AI',
      en: 'Solutions & Deployment Profiles — GovShield AI',
    },
    description: {
      bn: 'কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড ডিপ্লয়মেন্ট প্রোফাইল, নিয়ন্ত্রিত পাইলট কাঠামো এবং এন্টারপ্রাইজ এনগেজমেন্ট মডেল।',
      en: 'Explore Connected On-Premises and Air-Gapped deployment profiles, structured pilot evaluations, and enterprise security solutions.',
    },
  },
  products: {
    title: {
      bn: 'প্রোডাক্ট স্যুট — GovShield AI',
      en: 'Products Suite — GovShield AI',
    },
    description: {
      bn: 'SOC Analyst Console, AI Forensic Studio, AI Rule Builder এবং Executive CISO & Governance পোর্টালের বিস্তারিত সক্ষমতা।',
      en: 'Explore SOC Analyst Console, AI Forensic Studio, AI Rule Builder, and Executive CISO & Governance with verified and planned capabilities.',
    },
  },
  capabilities: {
    title: {
      bn: 'প্ল্যাটফর্ম সক্ষমতাসমূহ — GovShield AI',
      en: 'Platform Capabilities — GovShield AI',
    },
    description: {
      bn: 'সিকিউরিটি অপারেশনস, থ্রেট ইন্টেলিজেন্স, ডিজিটাল ফরেনসিক্স, ডিটেকশন ইঞ্জিনিয়ারিং, ভলনারেবিলিটি ম্যানেজমেন্ট ও সাইবার রেজিলিয়েন্স।',
      en: 'Core cybersecurity capabilities spanning security operations, threat intelligence, digital forensics, detection engineering, and cyber resilience.',
    },
  },
  technology: {
    title: {
      bn: 'টেকনোলজি ও আর্কিটেকচার — GovShield AI',
      en: 'Technology & Engineering Architecture — GovShield AI',
    },
    description: {
      bn: 'Go + eBPF, Python FastAPI, NATS JetStream, PostgreSQL + TimescaleDB, MinIO, Keycloak এবং লোকাল AI ইনফারেন্স স্ট্যাক।',
      en: 'Review the GovShield AI engineering stack, Architecture Decision Records (ADRs), and formal performance engineering targets.',
    },
  },
  industries: {
    title: {
      bn: 'ইন্ডাস্ট্রি ও খাতসমূহ — GovShield AI',
      en: 'Industries — GovShield AI',
    },
    description: {
      bn: 'সরকারি প্রতিষ্ঠান, আর্থিক সেবা, টেলিকমিউনিকেশনস, জ্বালানি, ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার এবং এন্টারপ্রাইজের জন্য সাইবার প্রতিরক্ষা।',
      en: 'Cybersecurity defense architecture tailored for Government, Financial Services, Telecommunications, Energy, Critical Infrastructure, and Enterprise.',
    },
  },
  security: {
    title: {
      bn: 'সিকিউরিটি ও ট্রাস্ট — GovShield AI',
      en: 'Security & Trust — GovShield AI',
    },
    description: {
      bn: 'যাচাইযোগ্য সিকিউরিটি কন্ট্রোল, টেন্যান্ট আইসোলেশন, হিউম্যান-ইন-দ্য-লুপ AI গভর্নেন্স, স্বচ্ছ কমপ্লায়েন্স রোডম্যাপ ও সাপ্লাই চেইন নিরাপত্তা।',
      en: 'Learn about GovShield AI verified security controls, tenant isolation, human-authorized AI governance, and our honest compliance roadmap.',
    },
  },
  resources: {
    title: {
      bn: 'রিসোর্স ও টেকনিক্যাল ব্রিফ — GovShield AI',
      en: 'Resources & Technical Briefs — GovShield AI',
    },
    description: {
      bn: 'আর্কিটেকচার ডকুমেন্ট, এয়ার-গ্যাপ ডিপ্লয়মেন্ট গাইড, সিগমা ডিটেকশন রেফারেন্স এবং পাইলট প্রস্তুতি চেকলিস্ট।',
      en: 'Access GovShield AI architecture briefs, air-gap deployment guides, Sigma detection references, and technical documentation.',
    },
  },
  company: {
    title: {
      bn: 'আমাদের সম্পর্কে — GovShield AI Technologies',
      en: 'About Us — GovShield AI Technologies',
    },
    description: {
      bn: 'GovShield AI Technologies-এর মিশন, সার্বভৌম ইঞ্জিনিয়ারিং নীতি, নেতৃত্ব কাঠামো এবং দীর্ঘমেয়াদি সাইবার রেজিলিয়েন্স দৃষ্টিভঙ্গি।',
      en: 'Learn about GovShield AI Technologies, our engineering leadership, sovereign cybersecurity mission, and governance principles.',
    },
  },
  contact: {
    title: {
      bn: 'যোগাযোগ — GovShield AI Technologies',
      en: 'Contact Us — GovShield AI Technologies',
    },
    description: {
      bn: 'এন্টারপ্রাইজ অনুসন্ধান, আর্কিটেকচার ব্রিফিং, পার্টনারশিপ বা প্রযুক্তিগত আলোচনার জন্য GovShield AI টিমের সঙ্গে যোগাযোগ করুন।',
      en: 'Contact the GovShield AI team for enterprise inquiries, architecture briefings, deployment scoping, or partnership discussions.',
    },
  },
  demo: {
    title: {
      bn: 'ডেমো অনুরোধ করুন — GovShield AI',
      en: 'Request a Demo — GovShield AI',
    },
    description: {
      bn: 'আপনার পরিবেশের জন্য GovShield AI-এর কাস্টমাইজড টেকনিক্যাল ডেমো ও পাইলট মূল্যায়ন সেশন নির্ধারণ করুন।',
      en: 'Schedule a tailored technical demonstration and controlled pilot evaluation of the GovShield AI cybersecurity platform.',
    },
  },
  privacy: {
    title: {
      bn: 'প্রাইভেসি পলিসি — GovShield AI Technologies',
      en: 'Privacy Policy — GovShield AI Technologies',
    },
    description: {
      bn: 'GovShield AI কর্পোরেট ওয়েবসাইটের ডেটা মিনিমাইজেশন, ফর্ম সুরক্ষা ও প্রাইভেসি নীতিমালা।',
      en: 'GovShield AI Technologies Privacy Policy detailing strict data minimization, zero third-party ad tracking, and inquiry handling.',
    },
  },
  terms: {
    title: {
      bn: 'ব্যবহারের শর্তাবলি — GovShield AI Technologies',
      en: 'Terms of Service — GovShield AI Technologies',
    },
    description: {
      bn: 'GovShield AI কর্পোরেট ওয়েবসাইট এবং কারিগরি ডকুমেন্টেশন ব্যবহারের শর্তাবলি।',
      en: 'Terms of Service governing access to the GovShield AI corporate website and public technical documentation.',
    },
  },
  'responsible-disclosure': {
    title: {
      bn: 'রেসপন্সিবল ডিসক্লোজার — GovShield AI',
      en: 'Responsible Disclosure Policy — GovShield AI',
    },
    description: {
      bn: 'GovShield AI-এ সম্ভাব্য নিরাপত্তা দুর্বলতা নিরাপদ ও দায়িত্বশীলভাবে রিপোর্ট করার নীতিমালা ও প্রক্রিয়া।',
      en: 'Guidelines, authorized scope, and intake process for responsibly reporting potential security vulnerabilities to GovShield AI.',
    },
  },
  'sign-in': {
    title: {
      bn: 'সাইন ইন — GovShield AI সিকিউর পোর্টাল',
      en: 'Sign In — GovShield AI Secure Platform',
    },
    description: {
      bn: 'অনুমোদিত অপারেটর, অ্যানালিস্ট ও গভর্নেন্স ব্যবহারকারীদের জন্য পৃথক GovShield AI অ্যাপ্লিকেশন পোর্টালে প্রবেশের পথ।',
      en: 'Authorized access gateway routing operators to the isolated GovShield AI Enterprise Console and Privileged Command Portal.',
    },
  },
};

export interface CoreModuleSpec {
  id: string;
  index: string;
  name: string;
  stage: BiText;
  headline: BiText;
  summary: BiText;
  capabilities: BiText[];
  techLine: string;
}

export const CORE_MODULES: CoreModuleSpec[] = [
  {
    id: 'endpoint',
    index: '01',
    name: 'GOVSHIELD ENDPOINT',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · এন্ডপয়েন্ট এজেন্ট', en: 'Implemented & Tested · Endpoint Agent' },
    headline: {
      bn: 'নিরাপদ এন্ডপয়েন্ট টেলিমেট্রি ও eBPF কার্নেল এজেন্ট',
      en: 'Secure Endpoint Telemetry & eBPF Kernel Agent',
    },
    summary: {
      bn: 'লিনাক্স-ফার্স্ট (Ubuntu/RHEL) Go ও eBPF এজেন্ট এবং প্যাসিভ Windows ইভেন্ট কালেক্টর, যেখানে নেটওয়ার্ক বিচ্ছিন্ন অবস্থায় বাউন্ডেড লোকাল রিং বাফারে ইভেন্ট সংরক্ষিত থাকে।',
      en: 'Linux-first (Ubuntu/RHEL) Go and eBPF endpoint agent paired with a passive Windows event collector, using a bounded local ring-buffer store-and-forward queue for intermittent network resilience.',
    },
    capabilities: [
      { bn: 'ফাইল ইন্টিগ্রিটি মনিটরিং (FIM), প্রসেস এক্সিকিউশন ও সকেট মেটাডেটা', en: 'File integrity monitoring (FIM), process execution, and socket metadata' },
      { bn: 'প্রতি-এজেন্ট mTLS ক্রিপ্টোগ্রাফিক আইডেন্টিটি ও সাইনড কনফিগারেশন', en: 'Per-agent mTLS cryptographic identity and signed configuration handling' },
      { bn: 'ইঞ্জিনিয়ারিং রিসোর্স টার্গেট: CPU < ২% এবং RAM < ১০০ MB', en: 'Engineering resource target: <2% CPU and <100 MB RAM budget' },
    ],
    techLine: 'Go · eBPF (Linux) · Passive Windows Collector · mTLS',
  },
  {
    id: 'ingest',
    index: '02',
    name: 'GOVSHIELD INGEST & OCSF 1.1',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · ইভেন্ট পাইপলাইন', en: 'Implemented & Tested · Event Pipeline' },
    headline: {
      bn: 'OCSF 1.1 স্ট্যান্ডার্ডাইজড ইভেন্ট পাইপলাইন ও NATS JetStream',
      en: 'OCSF 1.1 Normalized Event Pipeline & NATS JetStream',
    },
    summary: {
      bn: 'Open Cybersecurity Schema Framework (OCSF 1.1) ফরম্যাটে ইভেন্ট নরমালাইজেশন, NATS JetStream-এ টেন্যান্ট আইসোলেশন ও স্কিমা ভ্যালিডেশন।',
      en: 'Event normalization aligned with Open Cybersecurity Schema Framework (OCSF 1.1) over NATS JetStream with tenant isolation and schema validation.',
    },
    capabilities: [
      { bn: 'OCSF 1.1 স্কিমা ক্লাসিফিকেশন (System, Network, Security Finding)', en: 'OCSF 1.1 schema normalization (System, Network, Security Finding)' },
      { bn: 'At-least-once ডেলিভারি ও ব্যাকপ্রেশার নিয়ন্ত্রণ কাঠামো', en: 'At-least-once stream delivery with backpressure safeguards' },
      { bn: 'শূন্য বাধ্যতামূলক বাহ্যিক ক্লাউড ইগ্রেস ডিজাইন', en: 'Zero mandatory external cloud egress architecture' },
    ],
    techLine: 'Go · NATS JetStream · OCSF 1.1 · JSON Schema',
  },
  {
    id: 'detect',
    index: '03',
    name: 'GOVSHIELD DETECT & SIEM',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · ডিটেকশন কোর', en: 'Implemented & Tested · Detection Core' },
    headline: {
      bn: 'সিগমা রুল ইঞ্জিন, MITRE ATT&CK ম্যাপিং ও কোরিলেশন',
      en: 'Sigma Detection Engine, MITRE ATT&CK Mapping & Correlation',
    },
    summary: {
      bn: 'Sigma-সামঞ্জস্যপূর্ণ YAML রুল অথরিং, MITRE ATT&CK টেকনিক ম্যাপিং, ভার্সন নিয়ন্ত্রণ এবং স্ট্রাকচার্ড অ্যালার্ট কোরিলেশন।',
      en: 'Sigma-compatible YAML rule authoring, MITRE ATT&CK technique mapping, rule versioning, and structured alert correlation.',
    },
    capabilities: [
      { bn: 'ভার্সনড YAML রুল লাইফসাইকেল, পিয়ার রিভিউ ও মাল্টি-SIEM ট্রান্সপাইলার আর্টিফ্যাক্ট', en: 'Versioned YAML rule lifecycle, peer review, and Multi-SIEM transpiler artifacts' },
      { bn: 'STIX 2.1 IOC, CVE/EPSS স্কোরিং, BGD CIRT অ্যাডভাইজরি ও HIBP k-Anonymity যাচাই', en: 'STIX 2.1 IOC feeds, CVE/EPSS scoring, BGD CIRT advisories, and HIBP k-Anonymity checks' },
      { bn: 'অ্যালার্ট সিভিয়ারিটি স্কোরিং, হাইব্রিড SOC কভারেজ ও ইনসিডেন্ট টাইমলাইন', en: 'Alert prioritization, hybrid SOC coverage, and investigation timelines' },
    ],
    techLine: 'Python · Sigma YAML · Multi-SIEM Transpiler · STIX 2.1 · TimescaleDB',
  },
  {
    id: 'intelligence',
    index: '04',
    name: 'GOVSHIELD INTELLIGENCE',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · গভার্নড AI', en: 'Implemented & Tested · Governed AI' },
    headline: {
      bn: 'লোকাল AI ইনফারেন্স (vLLM/Ollama) ও প্রম্পট-গার্ডরেল',
      en: 'Locally Hosted AI Inference & Prompt Guardrails',
    },
    summary: {
      bn: 'অন-প্রেমিস AI গেটওয়ে আর্কিটেকচার যা টেলিমেট্রিকে আনট্রাস্টেড ইনপুট হিসেবে স্যানিটাইজ করে এবং বাংলা ও ইংরেজিতে অ্যানালিস্ট সহায়ক সারাংশ তৈরি করে।',
      en: 'On-premises AI gateway architecture sanitizing untrusted telemetry inputs and assisting analysts with bilingual incident summaries and deterministic fallback.',
    },
    capabilities: [
      { bn: '৫-স্তরের রানটাইম AI ইমার্জেন্সি কিল সুইচ (Global · Egress · Model · Agency · Feature)', en: '5-level runtime AI emergency kill switch (Global · Egress · Model · Agency · Feature)' },
      { bn: 'আনট্রাস্টেড লগ স্যানিটাইজেশন, প্রম্পট-ইনজেকশন সুরক্ষা ও মানব অনুমোদন বাধ্যতামূলক', en: 'Prompt-injection guardrails treating telemetry as untrusted input with mandatory human review' },
      { bn: 'অডিট-লগড AI রিকোয়েস্ট, মিডিয়া অথেনটিসিটি ট্রেয়াজ ও ডিটারমিনিস্টিক ফলব্যাক', en: 'Audited AI request logs, media authenticity triage, and deterministic fallback' },
    ],
    techLine: 'Local vLLM / Ollama · 5-Level Kill Switch · BN/EN · Human Review',
  },
  {
    id: 'soar',
    index: '05',
    name: 'GOVSHIELD DUAL-CONTROL SOAR',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · ডুয়াল-কন্ট্রোল', en: 'Implemented & Tested · Dual-Control' },
    headline: {
      bn: '৪-আইস অনুমোদন কাঠামো ও নিয়ন্ত্রিত অর্কেস্ট্রেশন',
      en: 'Four-Eyes Approval Workflow & Controlled Orchestration',
    },
    summary: {
      bn: 'উচ্চ-প্রভাব প্রতিক্রিয়া প্লেবুক ও কনটেইনমেন্ট পদক্ষেপে পৃথক অনুমোদনকারীর (Separation of Duties) অনুমোদন ও সম্পূর্ণ অডিট রেকর্ড বাধ্যতামূলক; বাহ্যিক কানেক্টর সংযুক্ত না থাকলে অনুমোদিত প্ল্যান অডিট লেজারে (PLAN_APPROVED_NO_CONNECTOR) সংরক্ষিত হয়।',
      en: 'Separation-of-duties (four-eyes) approval barriers for high-impact response playbooks with immutable audit records; when no external firewall/EDR connector is attached, approved plans log truthfully as PLAN_APPROVED_NO_CONNECTOR.',
    },
    capabilities: [
      { bn: '৪-আইস ডুয়াল কন্ট্রোল — একক অপারেটর বা AI দ্বারা অননুমোদিত অ্যাকশন প্রতিরোধ', en: 'Four-eyes approval gate preventing unilateral or autonomous execution' },
      { bn: 'স্ট্রাকচার্ড প্লেবুক অনুমোদন কিউ ও স্ট্যাটাস ট্র্যাকিং (কানেক্টর-মুক্ত পরিবেশে গভর্ন্যান্স রেকর্ড)', en: 'Structured playbook approval queues (logs PLAN_APPROVED_NO_CONNECTOR without attached connectors)' },
      { bn: 'অ্যাকশন ইন্টিগ্রিটি রেকর্ড ও রোলব্যাক পরিকল্পনা সহায়তা', en: 'Cryptographic action logging with documented rollback procedures' },
    ],
    techLine: 'Four-Eyes Approval · RBAC · SOAR · Audit Trail',
  },
  {
    id: 'infrastructure_grid',
    index: '06',
    name: 'GOVSHIELD OT & INFRASTRUCTURE',
    stage: { bn: 'প্যাসিভ-ডিফল্ট আর্কিটেকচার', en: 'Passive-Default Architecture' },
    headline: {
      bn: 'প্যাসিভ OT/SCADA মনিটরিং ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার সুরক্ষা',
      en: 'Passive OT/SCADA Monitoring & Critical Infrastructure Visibility',
    },
    summary: {
      bn: 'বিদ্যুৎ, জ্বালানি, টেলিকম ও পরিবহন নেটওয়ার্কে ইন্ডাস্ট্রিয়াল সিস্টেমের নিরাপত্তা নিশ্চিত করতে প্যাসিভ-ডিফল্ট মনিটরিং নীতিমালা অনুসরণ করা হয়।',
      en: 'Passive-by-default monitoring architecture designed for energy, telecom, and utility networks so industrial operations are never disrupted by active probing.',
    },
    capabilities: [
      { bn: 'প্যাসিভ-ডিফল্ট SCADA/ICS নীতি — সক্রিয় OT রাইটে সার্ভার-সাইড HTTP 403 ব্লক', en: 'Passive-default SCADA/ICS policy with server-side HTTP 403 active-write interlock' },
      { bn: 'BGP/DNS সেন্টিনেল, স্যাটেলাইট/মেরিটাইম CII ও লাইভ SBOM/OSV সাপ্লাই চেইন স্ক্যান', en: 'BGP/DNS sentinel, satellite/maritime CII, and live SBOM/OSV supply-chain checks' },
      { bn: 'NIST FIPS 203/204/205 পোস্ট-কোয়ান্টাম (PQC) ইনভেন্টরি ও HNDL ঝুঁকি মূল্যায়ন', en: 'NIST FIPS 203/204/205 post-quantum (PQC) readiness inventory and HNDL tracking' },
    ],
    techLine: 'Passive OT (403) · BGP/DNS · SBOM/OSV · PQC (ML-KEM/ML-DSA)',
  },
  {
    id: 'worm_ledger',
    index: '07',
    name: 'GOVSHIELD WORM AUDIT & EVIDENCE VAULT',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · ফরেনসিক কাস্টডি', en: 'Implemented & Tested · Forensic Custody' },
    headline: {
      bn: 'SHA-256 মারকেল WORM অডিট লেজার ও চেইন অব কাস্টডি',
      en: 'SHA-256 Merkle WORM Audit Ledger & Chain of Custody',
    },
    summary: {
      bn: 'Write-Once-Read-Many (WORM) অডিট ও ফরেনসিক এভিডেন্স ভল্ট যেখানে প্রতিটি প্রমাণ ক্রিপ্টোগ্রাফিক হ্যাশ ও কাস্টডি লগে সংরক্ষিত হয়।',
      en: 'Write-Once-Read-Many (WORM) audit ledger and forensic evidence vault preserving artifact hashes, provenance, and chronological chain of custody.',
    },
    capabilities: [
      { bn: 'SHA-256 হ্যাশ-চেইন, মারকেল প্রুফ ও ৪-আইস সিলড ফরেনসিক ডজিয়ার', en: 'SHA-256 hash chaining, Merkle proofs, and four-eyes sealed forensic dossiers' },
      { bn: 'অ্যাশিওরেন্স এভিডেন্স ভল্ট, VAPT ফাইন্ডিং ট্র্যাকিং ও সময়সীমাবদ্ধ অ্যাসেসর গ্র্যান্ট', en: 'Assurance Evidence Vault, VAPT finding tracker, and time-bounded assessor grants' },
      { bn: 'অবজেক্ট স্টোরেজ (MinIO/S3) ভিত্তিক প্রমাণ সংরক্ষণ ও কাস্টডি ট্র্যাকিং', en: 'Object-storage (MinIO/S3) artifact retention with full custody tracking' },
    ],
    techLine: 'WORM Ledger · SHA-256 · Assurance Vault · VAPT · Custody',
  },
  {
    id: 'sovereign_sre',
    index: '08',
    name: 'GOVSHIELD RESILIENCE & SRE',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · ব্যাকআপ ও রেজিলিয়েন্স', en: 'Implemented & Tested · Backup & Resilience' },
    headline: {
      bn: 'অন-প্রেমিস ব্যাকআপ ম্যানিফেস্ট, রেজিলিয়েন্স ও অপারেশনাল গভর্নেন্স',
      en: 'On-Premises Backup Manifests, Resilience & Operational Governance',
    },
    summary: {
      bn: 'অফলাইন ব্যাকআপ ম্যানিফেস্ট, রোল-ভিত্তিক প্রিভিলেজড অপারেশনস, প্রমিথিউস মেট্রিক্স ও নির্ধারিত রিকভারি টার্গেটের ভিত্তিতে পরিচালিত।',
      en: 'Cryptographically tracked backup manifests, MFA-gated privileged operations, Prometheus metrics instrumentation, and formal recovery design targets.',
    },
    capabilities: [
      { bn: 'পৃথক ন্যাশনাল কমান্ড পোর্টাল (/command), এজেন্সি স্ব-সেবা ও ডিভাইস রেজিস্ট্রি', en: 'Isolated National Command Portal (/command), Agency Self-Service, and Device Registry' },
      { bn: 'সম্মতিভিত্তিক ফেডারেটেড ক্রস-এজেন্সি বেঞ্চমার্কিং ও ব্যাকআপ DR ড্রিল অডিট', en: 'Consent-gated federated cross-agency benchmarking and backup DR drill audits' },
      { bn: 'টিম বুলেটিন, গ্লোবাল সেশন রিভোকেশন, ব্রেক-গ্লাস রিভিউ ও Prometheus মেট্রিক্স', en: 'Secure team bulletins, global session revocation, break-glass review, and Prometheus metrics' },
    ],
    techLine: 'Command Portal · Backup DR Drills · Federated Benchmarks · MFA',
  },
];

export interface ArchitectureLayer {
  id: string;
  step: string;
  name: BiText;
  components: string;
  adr: string;
  description: BiText;
  guarantees: BiText[];
}

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    id: 'layer-endpoint',
    step: '01',
    name: { bn: 'এন্ডপয়েন্ট ও টেলিমেট্রি সংগ্রহ', en: 'Endpoint & Telemetry Collection' },
    components: 'Go · eBPF · Local Ring Buffer · mTLS',
    adr: 'ADR-001',
    description: {
      bn: 'লিনাক্স সার্ভারে (Ubuntu/RHEL) চলা লো-ওভারহেড এজেন্ট ফাইল, প্রসেস ও নেটওয়ার্ক টেলিমেট্রি সংগ্রহ করে mTLS চ্যানেলে প্রেরণ করে।',
      en: 'Low-overhead Linux agents collect file integrity, process execution, and network metadata over per-agent mTLS channels.',
    },
    guarantees: [
      { bn: 'নেটওয়ার্ক বিচ্ছিন্ন অবস্থায় লোকাল রিং বাফারে ইভেন্ট সুরক্ষিত থাকে', en: 'Local store-and-forward ring buffer preserves telemetry during disconnects' },
      { bn: 'সাইনড কনফিগারেশন ও নিয়ন্ত্রিত আপডেট প্যাকেজ', en: 'Signed configuration profiles and controlled update verification' },
    ],
  },
  {
    id: 'layer-ingest',
    step: '02',
    name: { bn: 'ইভেন্ট বাস ও OCSF নরমালাইজেশন', en: 'Event Bus & OCSF Normalization' },
    components: 'Go Ingest · NATS JetStream · OCSF 1.1',
    adr: 'ADR-002',
    description: {
      bn: 'টেন্যান্ট-ভিত্তিক NATS JetStream স্ট্রিমে ইভেন্ট ভ্যালিডেশন, ডিডুপ্লিকেশন ও OCSF 1.1 নরমালাইজেশন সম্পন্ন হয়।',
      en: 'Per-tenant NATS JetStream streams enforce OCSF 1.1 schema contracts, deduplication, backpressure, and asset enrichment.',
    },
    guarantees: [
      { bn: 'At-least-once ডেলিভারি ও স্ট্রাকচার্ড এরর হ্যান্ডলিং', en: 'At-least-once delivery semantics with structured error handling' },
      { bn: 'কঠোর মাল্টি-টেন্যান্ট আইসোলেশন বাউন্ডারি', en: 'Strict multi-tenant isolation boundaries across event streams' },
    ],
  },
  {
    id: 'layer-detect-ai',
    step: '03',
    name: { bn: 'ডিটেকশন ইঞ্জিন ও গভার্নড লোকাল AI', en: 'Detection Engine & Governed Local AI' },
    components: 'Python FastAPI · Sigma YAML · Local vLLM / Ollama',
    adr: 'ADR-006',
    description: {
      bn: 'Sigma নিয়ম ও MITRE ATT&CK কোরিলেশন অ্যালার্ট শনাক্ত করে এবং লোকাল AI অ্যানালিস্টদের জন্য বাংলা ও ইংরেজি বিশ্লেষণ সহায়তা প্রস্তুত করে।',
      en: 'Sigma rules correlate events against MITRE ATT&CK while governed local AI drafts bilingual analyst summaries inside customer boundaries.',
    },
    guarantees: [
      { bn: 'মডেল অনুপস্থিত বা টাইমআউট হলে ডিটারমিনিস্টিক টেমপ্লেট ফলব্যাক', en: 'Deterministic fallback whenever local AI inference is unavailable' },
      { bn: 'উচ্চ-প্রভাব প্রতিটি অ্যাকশনে মানব অনুমোদন বাধ্যতামূলক', en: 'Mandatory human approval barrier for every consequential response action' },
    ],
  },
  {
    id: 'layer-storage',
    step: '04',
    name: { bn: 'স্টোরেজ, ফরেনসিক ভল্ট ও WORM অডিট', en: 'Storage, Forensic Vault & WORM Audit' },
    components: 'PostgreSQL (RLS/WORM) · TimescaleDB · MinIO',
    adr: 'ADR-003',
    description: {
      bn: 'PostgreSQL-এ ট্যাম্পার-এভিডেন্ট WORM অডিট লগ, TimescaleDB-তে টাইম-সিরিজ টেলিমেট্রি এবং MinIO-তে ফরেনসিক প্রমাণ সংরক্ষিত থাকে।',
      en: 'Tamper-evident WORM audit trails in PostgreSQL, time-series telemetry in TimescaleDB, and forensic evidence artifacts in MinIO object storage.',
    },
    guarantees: [
      { bn: 'টেলিমেট্রি ও ফরেনসিক প্রমাণ গ্রাহক-নিয়ন্ত্রিত অন-প্রেমিস অবকাঠামোতেই সংরক্ষিত', en: 'Telemetry and forensic evidence remain inside customer-controlled infrastructure' },
      { bn: 'ব্যাকআপ ও রিকভারি ডিজাইন টার্গেট: RPO ≤ ১৫ মি., RTO ≤ ১ ঘণ্টা', en: 'Backup and recovery design targets: RPO ≤ 15 min, RTO ≤ 1 hour' },
    ],
  },
  {
    id: 'layer-identity',
    step: '05',
    name: { bn: 'আইডেন্টিটি, RBAC/MFA ও বিচ্ছিন্ন পোর্টাল', en: 'Identity, RBAC/MFA & Isolated Portals' },
    components: 'Keycloak OIDC · RBAC + ABAC · MFA Step-Up · Isolated UI',
    adr: 'ADR-004 / ADR-005',
    description: {
      bn: 'পাবলিক কর্পোরেট ওয়েবসাইট থেকে সম্পূর্ণ বিচ্ছিন্ন অথেনটিকেটেড কনসোল ও প্রিভিলেজড কমান্ড পোর্টাল—সার্ভার-সাইড RBAC ও MFA দ্বারা সুরক্ষিত।',
      en: 'Authenticated operational console and privileged command portal strictly separated from public web surfaces, protected by OIDC, RBAC/ABAC, and MFA.',
    },
    guarantees: [
      { bn: 'সকল প্রিভিলেজড মিউটেশনে সার্ভার-সাইড অথরাইজেশন ও অডিট লগ', en: 'Server-side authorization and immutable audit logging on privileged mutations' },
      { bn: 'Docker Compose থেকে Kubernetes/Helm ডিপ্লয়মেন্ট কাঠামো', en: 'Structured progression from Docker Compose to Kubernetes/Helm deployments' },
    ],
  },
];

export const DEPLOYMENT_PROFILES = {
  connected: {
    tag: { bn: 'প্রোফাইল A', en: 'Profile A' },
    title: { bn: 'কানেক্টেড অন-প্রেমিস ডিপ্লয়মেন্ট', en: 'Connected On-Premises Deployment' },
    subtitle: {
      bn: 'গ্রাহক-নিয়ন্ত্রিত ডেটা সেন্টারে ডেটা রেসিডেন্সি বজায় রেখে অনুমোদিত আউটবাউন্ড আপডেট ও অপশনাল থ্রেট ফিড।',
      en: 'Customer-controlled infrastructure keeping all databases and AI local while permitting approved outbound updates and optional threat feeds.',
    },
    points: [
      { bn: 'গ্রাহকের নিজস্ব PostgreSQL/TimescaleDB ও লোকাল AI ইনফারেন্স', en: 'Customer-hosted PostgreSQL/TimescaleDB and local AI inference' },
      { bn: 'অনুমোদিত প্রক্সি বা ফায়ারওয়াল পথে নিয়ন্ত্রিত সফটওয়্যার আপডেট', en: 'Controlled software updates via approved outbound egress policies' },
      { bn: 'অপশনাল এক্সটার্নাল থ্রেট ইন্টেলিজেন্স ও অপ্ট-ইন ফিড ইন্টিগ্রেশন', en: 'Optional external threat intelligence with explicit opt-in controls' },
      { bn: 'স্ট্রাকচার্ড লগিং ও এন্টারপ্রাইজ মনিটরিং ইন্টিগ্রেশন', en: 'Structured observability and Prometheus/OpenMetrics monitoring' },
    ],
  },
  airgapped: {
    tag: { bn: 'প্রোফাইল B', en: 'Profile B' },
    title: { bn: 'এয়ার-গ্যাপড অন-প্রেমিস ডিপ্লয়মেন্ট', en: 'Air-Gapped On-Premises Deployment' },
    subtitle: {
      bn: 'ইন্টারনেট-বিচ্ছিন্ন উচ্চ-নিরাপত্তা নেটওয়ার্কের জন্য একই কোডবেস থেকে সাইনড অফলাইন ডিপ্লয়মেন্ট বান্ডল।',
      en: 'Identical platform codebase packaged for physically isolated networks requiring cryptographically verified offline release bundles.',
    },
    points: [
      { bn: 'কোনো বাধ্যতামূলক ইন্টারনেট সংযোগ বা গোপন আউটবাউন্ড কল নেই', en: 'Zero mandatory internet dependency and zero hidden external telemetry' },
      { bn: 'cosign সাইনড কন্টেইনার আর্টিফ্যাক্ট, Syft SBOM ও অফলাইন ইনস্টলার', en: 'cosign-signed container artifacts, Syft SBOM, and offline deployment kits' },
      { bn: 'অফলাইন লাইসেন্স যাচাই, লোকাল AI এবং অভ্যন্তরীণ ডকুমেন্টেশন', en: 'Offline cryptographic license verification, local AI, and local docs' },
      { bn: 'অফলাইন ব্যাকআপ ম্যানিফেস্ট ও নিয়ন্ত্রিত রিকভারি রানবুক', en: 'Offline backup manifests and structured disaster recovery runbooks' },
    ],
  },
};

export const THREAT_LANDSCAPE_ITEMS = [
  {
    index: '01',
    title: { bn: 'পাবলিক পোর্টাল ডিফেসমেন্ট ও ওয়েবশেল', en: 'Public Portal Defacement & Webshells' },
    description: {
      bn: 'ওয়েব সার্ভারে অননুমোদিত ফাইল পরিবর্তন এবং ওয়েবশেল পারসিস্টেন্স নিরবচ্ছিন্ন ফাইল ইন্টিগ্রিটি ও প্রসেস মনিটরিং ছাড়া দীর্ঘ সময় অদৃশ্য থেকে যায়।',
      en: 'Unauthorized webroot modifications and webshell persistence can evade periodic scans without continuous file integrity and process lineage visibility.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: eBPF ফাইল ইন্টিগ্রিটি + প্রসেস লিনিয়েজ কোরিলেশন',
      en: 'Defensive design: eBPF file integrity + process lineage correlation',
    },
  },
  {
    index: '02',
    title: { bn: 'র‍্যানসমওয়্যার ও ব্যাকআপ ধ্বংসের প্রচেষ্টা', en: 'Ransomware & Backup Tampering' },
    description: {
      bn: 'দ্রুত ফাইল এনক্রিপশন ও শ্যাডো ব্যাকআপ মুছে ফেলার প্রচেষ্টা মোকাবিলায় তাৎক্ষণিক এন্ডপয়েন্ট শনাক্তকরণ এবং অপরিবর্তনীয় অডিট লেজার অপরিহার্য।',
      en: 'Rapid encryption bursts paired with backup deletion demand low-latency endpoint telemetry and immutable WORM audit records.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: ফাইল অ্যানোমালি Sigma রুল + WORM এভিডেন্স লেজার',
      en: 'Defensive design: File anomaly Sigma rules + WORM audit ledger',
    },
  },
  {
    index: '03',
    title: { bn: 'ক্রেডেনশিয়াল অপব্যবহার ও ল্যাটারাল মুভমেন্ট', en: 'Credential Abuse & Lateral Movement' },
    description: {
      bn: 'এজ সার্ভার থেকে অভ্যন্তরীণ কোর ডেটাবেস সেগমেন্টে পিভটিং শনাক্ত করতে এন্ডপয়েন্ট অথেনটিকেশন ও নেটওয়ার্ক টেলিমেট্রির সমন্বিত বিশ্লেষণ প্রয়োজন।',
      en: 'Detecting pivoting from perimeter hosts into internal database zones requires correlated identity, endpoint, and network telemetry.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: MITRE ATT&CK মাল্টি-স্টেজ কোরিলেশন ও RBAC অডিট',
      en: 'Defensive design: Multi-stage MITRE ATT&CK correlation & RBAC audit',
    },
  },
  {
    index: '04',
    title: { bn: 'বাহ্যিক ক্লাউডে ডেটা সার্বভৌমত্ব ঝুঁকি', en: 'Data Sovereignty Exposure in External Clouds' },
    description: {
      bn: 'সংবেদনশীল নিরাপত্তা লগ ও ফরেনসিক প্রমাণ বহিরাগত ক্লাউডে স্থানান্তর করলে নিয়ন্ত্রক কমপ্লায়েন্স ও ডেটা রেসিডেন্সি ঝুঁকি তৈরি হয়।',
      en: 'Shipping sensitive operational logs and forensic evidence to external third-party clouds introduces regulatory and data-residency risks.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: অন-প্রেমিস ও এয়ার-গ্যাপড স্টোরেজ ও লোকাল AI',
      en: 'Defensive design: On-premises & air-gapped storage with governed local AI',
    },
  },
];

export const INDUSTRIES_LIST = [
  {
    id: 'government',
    index: '01',
    title: { bn: 'সরকারি প্রতিষ্ঠান ও পাবলিক সেক্টর', en: 'Government & Public Sector' },
    summary: {
      bn: 'মন্ত্রণালয়, অধিদপ্তর ও পাবলিক ডিজিটাল অবকাঠামোর জন্য লিখিত অনুমোদনভিত্তিক অন-প্রেমিস ও এয়ার-গ্যাপড সাইবার প্রতিরক্ষা এবং বাংলা ও ইংরেজি গভর্নেন্স রিপোর্টিং।',
      en: 'On-premises and air-gapped cybersecurity operations engineered for ministries, public agencies, and civil digital infrastructure with bilingual reporting.',
    },
    highlights: [
      { bn: 'কঠোর ডেটা রেসিডেন্সি ও অফলাইন ডিপ্লয়মেন্ট প্রোফাইল', en: 'Strict data residency and offline deployment profile support' },
      { bn: 'বাংলা ও ইংরেজি ফরেনসিক ও নির্বাহী ব্রিফিং', en: 'Native Bengali and English forensic and executive reporting' },
      { bn: 'টেন্যান্ট-বিচ্ছিন্ন মাল্টি-এজেন্সি গভর্নেন্স কাঠামো', en: 'Tenant-isolated multi-agency governance architecture' },
    ],
  },
  {
    id: 'financial',
    index: '02',
    title: { bn: 'আর্থিক সেবা ও ব্যাংকিং', en: 'Financial Services & Banking' },
    summary: {
      bn: 'বাণিজ্যিক ব্যাংক, পেমেন্ট নেটওয়ার্ক ও আর্থিক প্রতিষ্ঠানের জন্য কম-ওভারহেড টেলিমেট্রি, WORM অডিট ট্রেইল এবং নিয়ন্ত্রিত ল্যাব-টু-পাইলট মূল্যায়ন কাঠামো।',
      en: 'Low-overhead telemetry, tamper-evident WORM audit trails, and structured lab-to-pilot evaluation frameworks for banks and payment networks.',
    },
    highlights: [
      { bn: 'গ্রাহক ডেটা সেন্টারে সম্পূর্ণ লগ ও প্রমাণ সংরক্ষণ', en: 'Full telemetry and forensic retention inside institution data centers' },
      { bn: '৪-আইস ডুয়াল-কন্ট্রোল অনুমোদন ও সেপারেশন অব ডিউটিজ', en: 'Four-eyes dual-control approval and separation of duties' },
      { bn: 'অডিট-প্রস্তুত ক্রিপ্টোগ্রাফিক চেইন অব কাস্টডি', en: 'Audit-ready cryptographic chain of custody for investigations' },
    ],
  },
  {
    id: 'telecom',
    index: '03',
    title: { bn: 'টেলিকমিউনিকেশনস', en: 'Telecommunications' },
    summary: {
      bn: 'কোর নেটওয়ার্ক অপারেশনস, ইন্টারকানেক্ট গেটওয়ে এবং উচ্চ-ভলিউম টেলিমেট্রি পরিবেশের জন্য স্কিমা-নরমালাইজড ইনজেশন ও কোরিলেশন।',
      en: 'Schema-normalized telemetry ingestion, identity monitoring, and rapid incident triage built for carrier infrastructure and core network operations.',
    },
    highlights: [
      { bn: 'OCSF 1.1 ইভেন্ট নরমালাইজেশন ও ব্যাকপ্রেশার নিয়ন্ত্রণ', en: 'OCSF 1.1 event normalization with stream backpressure control' },
      { bn: 'ল্যাটারাল মুভমেন্ট ও ক্রেডেনশিয়াল অ্যানোমালি ডিটেকশন', en: 'Lateral movement and privileged credential anomaly detection' },
      { bn: 'এক্সটার্নাল অ্যাটাক সারফেস ও ভলনারেবিলিটি দৃশ্যমানতা', en: 'External attack surface and vulnerability posture tracking' },
    ],
  },
  {
    id: 'energy',
    index: '04',
    title: { bn: 'জ্বালানি ও বিদ্যুৎ খাত', en: 'Energy & Utilities' },
    summary: {
      bn: 'বিদ্যুৎ উৎপাদন, ট্রান্সমিশন ও জ্বালানি অবকাঠামোতে আইটি-ওটি বাউন্ডারি পর্যবেক্ষণের জন্য প্যাসিভ-ডিফল্ট টেলিমেট্রি ও সেগমেন্টেড আর্কিটেকচার।',
      en: 'Passive-by-default IT/OT boundary monitoring and segmented defense architecture built to preserve operational safety across energy and utility assets.',
    },
    highlights: [
      { bn: 'প্যাসিভ-ডিফল্ট OT/SCADA পর্যবেক্ষণ নীতি', en: 'Passive-by-default OT/SCADA monitoring posture' },
      { bn: 'ইন্ডাস্ট্রিয়াল কন্ট্রোলে মানব ও সেফটি অনুমোদন বাধ্যতামূলক', en: 'Explicit human and safety authorization required for OT actions' },
      { bn: 'বিচ্ছিন্ন সাইটের জন্য লোকাল রিং-বাফার ও অফলাইন আপডেট', en: 'Local ring-buffer resilience and offline update packaging' },
    ],
  },
  {
    id: 'cni',
    index: '05',
    title: { bn: 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার', en: 'Critical Infrastructure' },
    summary: {
      bn: 'বন্দর, পরিবহন, স্বাস্থ্যসেবা ও জাতীয় লজিস্টিক নেটওয়ার্কের জন্য উচ্চ-রেজিলিয়েন্স ডিপ্লয়মেন্ট, ফরেনসিক প্রস্তুতি এবং নিরবচ্ছিন্ন অডিট।',
      en: 'Resilient on-premises security operations, forensic readiness, and continuous auditability for ports, transport, healthcare, and national utilities.',
    },
    highlights: [
      { bn: '৩-নোড হাই-অ্যাভেইলেবিলিটি Kubernetes/Helm ডিপ্লয়মেন্ট নকশা', en: 'High-availability Kubernetes/Helm deployment blueprint' },
      { bn: 'ব্যাকআপ ম্যানিফেস্ট ভেরিফিকেশন ও রোলব্যাক পদ্ধতি', en: 'Backup manifest verification and controlled rollback procedures' },
      { bn: 'অবজেক্ট-লকড ফরেনসিক এভিডেন্স সংরক্ষণ', en: 'Tamper-evident forensic evidence preservation' },
    ],
  },
  {
    id: 'enterprise',
    index: '06',
    title: { bn: 'বৃহৎ এন্টারপ্রাইজ', en: 'Enterprise Organizations' },
    summary: {
      bn: 'নিয়ন্ত্রিত কর্পোরেট গ্রুপ, ম্যানুফ্যাকচারিং ও প্রযুক্তি প্রতিষ্ঠানের জন্য ইউনিফাইড SOC, সিগমা রুল ইঞ্জিনিয়ারিং এবং নির্বাহী ঝুঁকি ড্যাশবোর্ড।',
      en: 'Unified security operations, Sigma detection engineering, forensic investigation, and executive risk governance for regulated enterprise groups.',
    },
    highlights: [
      { bn: 'একই প্ল্যাটফর্মে SOC, ফরেনসিক্স, রুল বিল্ডার ও CISO গভর্নেন্স', en: 'Unified SOC, Forensics, Rule Builder, and Executive CISO portals' },
      { bn: 'মাল্টি-সাবসিডিয়ারি টেন্যান্ট আইসোলেশন ও RBAC', en: 'Multi-subsidiary tenant isolation and granular RBAC' },
      { bn: 'স্বচ্ছ পাইলট মূল্যায়ন ও এন্টারপ্রাইজ সাপোর্ট কাঠামো', en: 'Transparent pilot scoping and structured enterprise onboarding' },
    ],
  },
];

export const TRUST_PILLARS = [
  {
    index: '01',
    title: { bn: 'স্বচ্ছ ও যাচাইযোগ্য প্রকৌশল দাবি', en: 'Verifiable & Honest Claims' },
    description: {
      bn: 'আমরা কখনোই অপ্রমাণিত সার্টিফিকেশন, কাল্পনিক গ্রাহক লোগো বা অপরিমাপকৃত মেট্রিক দাবি করি না। বিদ্যমান যাচাইকৃত সক্ষমতা ও পরিকল্পিত মাইলস্টোন স্পষ্টভাবে পৃথক রাখা হয়।',
      en: 'We never claim unverified certifications, fabricated customer partnerships, or unmeasured metrics. Verified capabilities are always distinguished from planned milestones.',
    },
  },
  {
    index: '02',
    title: { bn: 'সিকিউর-বাই-ডিজাইন ও সাপ্লাই চেইন অখণ্ডতা', en: 'Secure-by-Design & Supply Chain Integrity' },
    description: {
      bn: 'সাইনড কন্টেইনার ওয়ার্কফ্লো, Syft SBOM, Trivy স্ক্যানিং, সার্ভার-সাইড সিক্রেট আইসোলেশন এবং STRIDE থ্রেট মডেলিং আমাদের প্রকৌশল প্রক্রিয়ার অংশ।',
      en: 'Signed container workflows, Syft SBOM generation, Trivy scanning, server-side secret isolation, and STRIDE threat modeling guide our engineering lifecycle.',
    },
  },
  {
    index: '03',
    title: { bn: 'পাবলিক ও প্রিভিলেজড বাউন্ডারি বিচ্ছিন্নতা', en: 'Strict Public & Privileged Boundary Isolation' },
    description: {
      bn: 'কর্পোরেট ওয়েবসাইট সম্পূর্ণভাবে সিকিউর অপারেশনাল কনসোল, প্রিভিলেজড কমান্ড পোর্টাল এবং অভ্যন্তরীণ API থেকে বিচ্ছিন্ন রাখা হয়।',
      en: 'Public web surfaces are strictly isolated from authenticated SOC workspaces, privileged command operations, tenant records, and forensic vaults.',
    },
  },
  {
    index: '04',
    title: { bn: 'মানব-নিয়ন্ত্রিত নিরাপদ AI গভর্নেন্স', en: 'Human-Authorized AI Governance' },
    description: {
      bn: 'টেলিমেট্রিকে আনট্রাস্টেড ইনপুট হিসেবে স্যানিটাইজ করা হয় এবং মানব অনুমোদন ও ৪-আইস যাচাই ছাড়া AI কখনোই উচ্চ-প্রভাব প্রতিক্রিয়া চালায় না।',
      en: 'Telemetry is sanitized as untrusted input against prompt injection, and AI never independently executes privileged response actions without human authorization.',
    },
  },
];

export const ENGAGEMENT_MODELS = [
  {
    id: 'b2g_license' as const,
    index: '01',
    title: { bn: 'অন-প্রেমিস ও পাবলিক সেক্টর লাইসেন্স + AMC', en: 'On-Premises & Public Sector License + AMC' },
    audience: { bn: 'সরকারি সংস্থা, মন্ত্রণালয় ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার', en: 'Public Agencies, Ministries & Critical Infrastructure' },
    description: {
      bn: 'কানেক্টেড অন-প্রেমিস বা এয়ার-গ্যাপড পরিবেশের জন্য বার্ষিক সফটওয়্যার লাইসেন্স, অন-সাইট ইনস্টলেশন সহায়তা এবং বার্ষিক রক্ষণাবেক্ষণ চুক্তি (AMC)।',
      en: 'Annual software licensing for connected on-premises or air-gapped environments, including controlled deployment guidance and Annual Maintenance Contract (AMC).',
    },
    includes: [
      { bn: 'টেকনিক্যাল আর্কিটেকচার ও কমপ্লায়েন্স ডকুমেন্টেশন প্যাক', en: 'Technical architecture and procurement compliance documentation pack' },
      { bn: 'লিখিত অনুমোদন সাপেক্ষে নিয়ন্ত্রিত পাইলট ও ইন্টিগ্রেশন রিভিউ', en: 'Authorized controlled pilot scoping and integration review' },
      { bn: 'পরিধি অনুযায়ী নির্ধারিত SLA সাপোর্ট টিয়ার', en: 'Scoped SLA support tiers matched to operational criticality' },
    ],
  },
  {
    id: 'b2b_subscription' as const,
    index: '02',
    title: { bn: 'এন্টারপ্রাইজ পার-নোড সাবস্ক্রিপশন', en: 'Enterprise Per-Node Subscription' },
    audience: { bn: 'ব্যাংক, আর্থিক প্রতিষ্ঠান, টেলিকম ও এন্টারপ্রাইজ', en: 'Banks, Financial Institutions, Telecom & Enterprises' },
    description: {
      bn: 'এন্ডপয়েন্ট ও সার্ভার পরিধির ভিত্তিতে স্বচ্ছ এন্টারপ্রাইজ সাবস্ক্রিপশন—আইসোলেটেড ল্যাব ও নিয়ন্ত্রিত পাইলট মূল্যায়ন দিয়ে শুরু।',
      en: 'Transparent node-scoped enterprise licensing beginning with an isolated lab and controlled pilot evaluation under mutual NDA.',
    },
    includes: [
      { bn: 'NDA ও ডেটা গভর্নেন্স চুক্তির আওতায় মূল্যায়ন', en: 'Evaluation governed by mutual NDA and data governance agreements' },
      { bn: 'কানেক্টেড বা এয়ার-গ্যাপড অন-প্রেমিস প্রোফাইল নির্বাচন', en: 'Choice of Connected or Air-Gapped on-premises deployment profile' },
      { bn: 'অপারেটর অনবোর্ডিং, রুল ওয়ার্কশপ ও ডকুমেন্টেশন', en: 'Operator onboarding, Sigma rule workshops, and technical enablement' },
    ],
  },
  {
    id: 'managed_soc' as const,
    index: '03',
    title: { bn: 'অ্যাডভাইজরি ও ডিটেকশন ইঞ্জিনিয়ারিং রিটেইনার', en: 'Advisory & Detection Engineering Retainer' },
    audience: { bn: 'যেসব টিম কাস্টম রুল ও SOC প্রস্তুতি সহায়তা চায়', en: 'Teams Seeking Custom Detection & SOC Enablement Support' },
    description: {
      bn: 'কাস্টম Sigma ডিটেকশন ইঞ্জিনিয়ারিং, ইনসিডেন্ট রেসপন্স প্লেবুক ডিজাইন, ফরেনসিক রানবুক এবং অডিট প্রস্তুতি সহায়তা।',
      en: 'Custom Sigma detection authoring, incident response playbook engineering, forensic readiness runbooks, and compliance audit preparation.',
    },
    includes: [
      { bn: 'কাস্টম Sigma রুল ও MITRE ATT&CK কভারেজ টিউনিং', en: 'Custom Sigma rule tuning and MITRE ATT&CK coverage alignment' },
      { bn: 'বাংলা ও ইংরেজি নির্বাহী ও কারিগরি রিপোর্ট টেমপ্লেট', en: 'Bilingual (Bengali & English) executive and technical reporting workflows' },
      { bn: 'প্রতিষ্ঠানের পরিধি ও SLA অনুযায়ী কাস্টম কোটেশন', en: 'Custom engagement scope aligned strictly to organizational SLA' },
    ],
  },
];

export const LEADERSHIP_ROLES = [
  {
    role: { bn: 'ফাউন্ডিং লিডারশিপ ও গভর্নেন্স', en: 'Founding Leadership & Governance' },
    focus: { bn: 'কৌশলগত দিকনির্দেশনা, এন্টারপ্রাইজ গভর্নেন্স ও ডেটা সার্বভৌমত্ব', en: 'Strategy, Institutional Governance & Data Sovereignty' },
    summary: {
      bn: 'আর্থিক, সরকারি ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার খাতের জন্য দীর্ঘমেয়াদি সার্বভৌম সাইবার প্রতিরক্ষা দৃষ্টিভঙ্গি এবং স্বচ্ছ কমপ্লায়েন্স মানদণ্ড পরিচালনা করছে।',
      en: 'Guiding GovShield AI Technologies with a disciplined focus on sovereign cybersecurity architecture, transparent governance, and long-term institutional trust.',
    },
  },
  {
    role: { bn: 'আর্কিটেকচার ও সিকিউরিটি ইঞ্জিনিয়ারিং', en: 'Architecture & Security Engineering' },
    focus: { bn: 'Go/eBPF, NATS JetStream, OCSF 1.1, WORM অডিট ও এয়ার-গ্যাপ সিস্টেম', en: 'Go/eBPF, NATS JetStream, OCSF 1.1, WORM Audit & Air-Gap Systems' },
    summary: {
      bn: 'ADR-001 থেকে ADR-005, STRIDE থ্রেট মডেলিং, মাল্টি-টেন্যান্ট আইসোলেশন এবং মানব-নিয়ন্ত্রিত লোকাল AI গেটওয়ের কারিগরি মানদণ্ড নিশ্চিত করছে।',
      en: 'Directing technical architecture across ADR-001 to ADR-005, STRIDE threat modeling, strict tenant isolation, and human-governed local AI pipelines.',
    },
  },
  {
    role: { bn: 'ডিটেকশন, ফরেনসিক্স ও রেজিলিয়েন্স টিম', en: 'Detection, Forensics & Resilience Engineering' },
    focus: { bn: 'Sigma রুলস, ডিজিটাল ফরেনসিক্স, QA অটোমেশন ও SRE রিলিজ গেট', en: 'Sigma Rules, Digital Forensics, QA Automation & SRE Release Gates' },
    summary: {
      bn: 'স্বয়ংক্রিয় টেস্ট স্যুট, সিগমা ভ্যালিডেশন, ফরেনসিক কাস্টডি ওয়ার্কফ্লো এবং পাইলট প্রস্তুতি যাচাইয়ের মাধ্যমে প্রতিটি রিলিজ নিয়ন্ত্রণ করছে।',
      en: 'Maintaining automated verification suites, Sigma rule validation, forensic custody workflows, and disciplined pilot readiness release gates.',
    },
  },
];

export const APPROVED_STACK_GROUPS = [
  {
    layer: { bn: 'ফ্রন্টএন্ড ও আইসোলেটেড পোর্টাল UI', en: 'Frontend & Isolated Portal UI' },
    stack: 'React · TypeScript · Tailwind CSS · Self-Hosted Typography · Bilingual EN/BN',
    note: { bn: 'পাবলিক কর্পোরেট ওয়েব, অপারেশনাল কনসোল ও প্রিভিলেজড কমান্ড পোর্টালের কঠোর বিচ্ছিন্নতা', en: 'Strict separation across public corporate web, operational console, and privileged command portal' },
  },
  {
    layer: { bn: 'ব্যাকএন্ড API ও ডিটেকশন ইঞ্জিন', en: 'Backend APIs & Detection Engine' },
    stack: 'Express / TypeScript · Python FastAPI · Zod / Pydantic · Sigma YAML · MITRE ATT&CK',
    note: { bn: 'কঠোর ইনপুট ভ্যালিডেশন, OpenAPI চুক্তি, RBAC ও অডিট-লগড মিউটেশন', en: 'Strict input validation, OpenAPI contracts, server-side RBAC, and audited mutations' },
  },
  {
    layer: { bn: 'এন্ডপয়েন্ট এজেন্ট ও ইভেন্ট ইনজেশন', en: 'Endpoint Agent & Event Ingestion' },
    stack: 'Go · eBPF (Linux-first) · NATS JetStream · OCSF 1.1 · mTLS',
    note: { bn: 'কম ফুটপ্রিন্ট টেলিমেট্রি, লোকাল রিং বাফার ও টেন্যান্ট-বিচ্ছিন্ন স্ট্রিম', en: 'Low-footprint telemetry, local ring buffer, and tenant-isolated streams' },
  },
  {
    layer: { bn: 'স্টোরেজ, আইডেন্টিটি ও গভার্নড AI', en: 'Storage, Identity & Governed AI' },
    stack: 'PostgreSQL (RLS) · TimescaleDB · MinIO (WORM) · Keycloak OIDC/MFA · vLLM / Ollama',
    note: { bn: 'ট্যাম্পার-এভিডেন্ট WORM লগ, অন-প্রেমিস AI ইনফারেন্স ও ডিটারমিনিস্টিক ফলব্যাক', en: 'Tamper-evident WORM logs, local AI inference, and deterministic fallback' },
  },
  {
    layer: { bn: 'ডিপ্লয়মেন্ট ও সাপ্লাই চেইন সিকিউরিটি', en: 'Deployment & Supply Chain Security' },
    stack: 'Docker Compose · Kubernetes · Helm · Trivy · Syft · Cosign · Prometheus',
    note: { bn: 'কানেক্টেড ও এয়ার-গ্যাপড ডিপ্লয়মেন্ট প্রোফাইল এবং সাইনড রিলিজ পাইপলাইন', en: 'Connected and air-gapped deployment profiles with signed artifact pipelines' },
  },
];

export const PERFORMANCE_TARGETS = [
  { metric: { bn: 'এজেন্ট CPU টার্গেট', en: 'Endpoint Agent CPU Target' }, target: '< 2%' },
  { metric: { bn: 'এজেন্ট RAM টার্গেট', en: 'Endpoint Agent Memory Target' }, target: '< 100 MB' },
  { metric: { bn: 'সাসটেইনড ইনজেশন টার্গেট', en: 'Sustained Ingestion Target' }, target: '5,000 EPS' },
  { metric: { bn: 'বার্স্ট ইনজেশন টার্গেট', en: 'Burst Ingestion Target' }, target: '10,000 EPS' },
  { metric: { bn: 'রিকভারি পয়েন্ট অবজেক্টিভ (RPO টার্গেট)', en: 'Recovery Point Objective (Target)' }, target: '≤ 15 min' },
  { metric: { bn: 'রিকভারি টাইম অবজেক্টিভ (RTO টার্গেট)', en: 'Recovery Time Objective (Target)' }, target: '≤ 1 hour' },
];
