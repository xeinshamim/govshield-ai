import type { SiteLocale } from '../lib/i18n';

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
  | 'docs'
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
    bn: 'ডিজিটাল সার্বভৌমত্বের সুরক্ষায়।',
    en: 'Defending Digital Sovereignty.',
  },
  supportingStatement: {
    bn: 'মানব-অনুমোদিত AI। সার্বভৌম ইনফ্রাস্ট্রাকচার। বিশ্বস্ত সাইবার প্রতিরক্ষা।',
    en: 'Human-Authorized Intelligence. Sovereign Infrastructure. Trusted Cyber Defense.',
  },
  email: 'info@govshield.ai',
  securityEmail: 'security@govshield.ai',
  heroImage: '/images/sovereign_ops_center_1798671903632.jpg',
  airgapImage: '/images/sovereign_datacenter_hall_1798671906023.jpg',
  forensicLabImage: '/images/sovereign_forensic_lab_1798782360500.jpg',
  gridInfrastructureImage: '/images/sovereign_grid_infrastructure_1798782361257.jpg',
  vaultHardwareImage: '/images/sovereign_vault_hardware_1798782360696.jpg',
  ogImage: '/images/og-govshield-hero.jpg',
} as const;

export const ROUTE_SEO: Record<SitePageKey, { title: BiText; description: BiText }> = {
  home: {
    title: {
      bn: 'GovShield AI Technologies — ডিজিটাল সার্বভৌমত্বের সুরক্ষায়',
      en: 'GovShield AI Technologies — Defending Digital Sovereignty',
    },
    description: {
      bn: 'ব্যাংক, সরকারি প্রতিষ্ঠান ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য অন-প্রেমিস ও এয়ার-গ্যাপড সার্বভৌম সাইবার প্রতিরক্ষা প্ল্যাটফর্ম।',
      en: 'Sovereign on-premises and air-gapped human-authorized cyber defense platform engineered for banks, government institutions, and critical infrastructure.',
    },
  },
  platform: {
    title: {
      bn: 'প্ল্যাটফর্ম আর্কিটেকচার — GovShield AI Technologies',
      en: 'Platform Architecture — GovShield AI Technologies',
    },
    description: {
      bn: 'GovShield Endpoint, Ingest, Detect ও Intelligence — অন-প্রেমিস ও এয়ার-গ্যাপড প্রতিরক্ষা মডিউলসমূহ।',
      en: 'Explore GovShield Endpoint, Ingest, Detect, and local Intelligence modules built for sovereign infrastructure.',
    },
  },
  solutions: {
    title: {
      bn: 'সলিউশন ও ডিপ্লয়মেন্ট — GovShield AI Technologies',
      en: 'Solutions & Deployment Profiles — GovShield AI Technologies',
    },
    description: {
      bn: 'কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড ডিপ্লয়মেন্ট প্রোফাইল, অনুমোদিত পাইলট ফ্রেমওয়ার্ক এবং এন্টারপ্রাইজ এনগেজমেন্ট।',
      en: 'Dual Connected On-Premises and Air-Gapped deployment profiles, authorized pilot programs, and enterprise engagement.',
    },
  },
  technology: {
    title: {
      bn: 'টেকনোলজি ও ইঞ্জিনিয়ারিং — GovShield AI Technologies',
      en: 'Technology & Engineering — GovShield AI Technologies',
    },
    description: {
      bn: 'Go + eBPF, Python FastAPI, NATS JetStream, PostgreSQL + TimescaleDB, MinIO, Keycloak এবং লোকাল AI ইনফারেন্স আর্কিটেকচার।',
      en: 'Approved engineering stack: Go + eBPF, Python FastAPI, NATS JetStream, PostgreSQL + TimescaleDB, MinIO, Keycloak, and local AI.',
    },
  },
  industries: {
    title: {
      bn: 'ইন্ডাস্ট্রি ও খাতসমূহ — GovShield AI Technologies',
      en: 'Industries Served — GovShield AI Technologies',
    },
    description: {
      bn: 'ব্যাংক ও আর্থিক খাত, সরকারি মন্ত্রণালয় ও ডিজিটাল ইনফ্রাস্ট্রাকচার এবং ক্রিটিক্যাল ন্যাশনাল ইনফ্রাস্ট্রাকচারের সুরক্ষা।',
      en: 'Sovereign cyber defense tailored for commercial and central banks, government ministries, and critical national infrastructure.',
    },
  },
  security: {
    title: {
      bn: 'সিকিউরিটি ও ট্রাস্ট — GovShield AI Technologies',
      en: 'Security & Trust — GovShield AI Technologies',
    },
    description: {
      bn: 'সিকিউর-বাই-ডিজাইন আর্কিটেকচার, mTLS, এয়ার-গ্যাপ ভেরিফিকেশন, প্রম্পট-ইনজেকশন সুরক্ষা, কমপ্লায়েন্স রোডম্যাপ ও রেসপন্সিবল ডিসক্লোজার।',
      en: 'Security-by-design architecture, mTLS, air-gap assurance, AI safety guardrails, compliance roadmap, and responsible disclosure.',
    },
  },
  company: {
    title: {
      bn: 'কোম্পানি ও নেতৃত্ব — GovShield AI Technologies',
      en: 'Company & Leadership — GovShield AI Technologies',
    },
    description: {
      bn: 'বাংলাদেশ থেকে শুরু করে দক্ষিণ এশিয়া ও উপসাগরীয় অঞ্চলে সার্বভৌম সাইবার প্রতিরক্ষা গড়ে তোলার লক্ষ্য ও গভর্নেন্স।',
      en: 'Our mission, sovereign engineering philosophy, founding leadership structure, and 24-month enterprise roadmap.',
    },
  },
  contact: {
    title: {
      bn: 'যোগাযোগ ও এন্টারপ্রাইজ এনগেজমেন্ট — GovShield AI Technologies',
      en: 'Contact & Enterprise Engagement — GovShield AI Technologies',
    },
    description: {
      bn: 'অন-প্রেমিস বা এয়ার-গ্যাপড পাইলট, B2G/B2B লাইসেন্সিং বা টেকনিক্যাল ব্রিফিংয়ের জন্য GovShield AI টিমের সঙ্গে যোগাযোগ করুন।',
      en: 'Contact GovShield AI Technologies to discuss authorized PoC pilots, on-premises licensing, or architecture briefings.',
    },
  },
  privacy: {
    title: {
      bn: 'প্রাইভেসি পলিসি — GovShield AI Technologies',
      en: 'Privacy Policy — GovShield AI Technologies',
    },
    description: {
      bn: 'GovShield AI Technologies-এর ডেটা মিনিমাইজেশন, প্রাইভেসি নীতি ও যোগাযোগ তথ্য প্রক্রিয়াকরণ নীতিমালা।',
      en: 'GovShield AI Technologies Privacy Policy detailing strict data minimization and zero third-party telemetry.',
    },
  },
  terms: {
    title: {
      bn: 'ব্যবহারের শর্তাবলি — GovShield AI Technologies',
      en: 'Terms of Service — GovShield AI Technologies',
    },
    description: {
      bn: 'GovShield AI Technologies কর্পোরেট ওয়েবসাইট ও এন্টারপ্রাইজ তথ্য ব্যবহারের শর্তাবলি।',
      en: 'Terms of Service governing access to the GovShield AI Technologies corporate website and technical documentation.',
    },
  },
  products: {
    title: {
      bn: 'প্রোডাক্ট স্যুট — GovShield AI Technologies',
      en: 'Product Suite — GovShield AI Technologies',
    },
    description: {
      bn: 'SOC Analyst Console, AI Forensic Studio, AI Rule Builder এবং Executive CISO & Governance পোর্টাল স্পেসিফিকেশন।',
      en: 'Explore SOC Analyst Console, AI Forensic Studio, AI Rule Builder, and Executive CISO & Governance workspaces.',
    },
  },
  capabilities: {
    title: {
      bn: 'প্ল্যাটফর্ম সক্ষমতাসমূহ — GovShield AI Technologies',
      en: 'Platform Capabilities — GovShield AI Technologies',
    },
    description: {
      bn: 'SOC, থ্রেট ইন্টেলিজেন্স, ফরেনসিক্স, ডিটেকশন ইঞ্জিনিয়ারিং, ASM/FIM, প্যাসিভ OT/PQC এবং ৫-স্তরের AI কিল সুইচ।',
      en: 'Eight core defense capabilities spanning SOC operations, threat intelligence, forensics, detection engineering, ASM/FIM, PQC, and SOAR.',
    },
  },
  resources: {
    title: {
      bn: 'রিসোর্স ও আর্কিটেকচার ডকুমেন্ট — GovShield AI Technologies',
      en: 'Resources & Technical Briefs — GovShield AI Technologies',
    },
    description: {
      bn: 'ডাউনলোডযোগ্য আর্কিটেকচার হোয়াইটপেপার PDF, ডিপ্লয়মেন্ট তুলনা, Sigma গাইড এবং সিকিউরিটি নীতিমালা।',
      en: 'Downloadable Architecture Whitepaper PDF, deployment profile guides, Sigma lifecycle notes, and governance briefs.',
    },
  },
  docs: {
    title: {
      bn: 'টেকনিক্যাল ডকুমেন্টেশন পোর্টাল — GovShield AI Technologies',
      en: 'Technical Documentation Portal — GovShield AI Technologies',
    },
    description: {
      bn: 'আর্কিটেকচার স্পেসিফিকেশন, অপারেটর পোর্টাল গাইড, AI সেফটি গার্ডরেইল, কমপ্লায়েন্স অ্যাল্যালাইনমেন্ট ও ADR রেফারেন্স।',
      en: 'Repository-backed architecture specs, portal operator guides, AI safety guardrails, compliance mappings, and ADRs.',
    },
  },
  demo: {
    title: {
      bn: 'টেকনিক্যাল ডেমো ও পাইলট অনুরোধ — GovShield AI Technologies',
      en: 'Request a Technical Demo — GovShield AI Technologies',
    },
    description: {
      bn: 'আপনার সিকিউরিটি টিমের জন্য অন-প্রেমিস ও এয়ার-গ্যাপড GovShield AI প্ল্যাটফর্ম ওয়াকথ্রু এবং পাইলট স্কোপিং নির্ধারণ করুন।',
      en: 'Schedule an engineering-led GovShield AI walkthrough and 30–60 day controlled pilot scoping session.',
    },
  },
  'responsible-disclosure': {
    title: {
      bn: 'রেসপন্সিবল ডিসক্লোজার পলিসি — GovShield AI Technologies',
      en: 'Responsible Disclosure Policy — GovShield AI Technologies',
    },
    description: {
      bn: 'স্বাধীন নিরাপত্তা গবেষকদের জন্য সমন্বিত দুর্বলতা রিপোর্টিং, নিরাপদ গবেষণার সীমা এবং প্রতিক্রিয়া প্রোটোকল।',
      en: 'Coordinated vulnerability reporting guidelines, safe-harbor research boundaries, and security contact channels.',
    },
  },
  'sign-in': {
    title: {
      bn: 'সিকিউর পোর্টাল সাইন ইন — GovShield AI Technologies',
      en: 'Secure Platform Sign In — GovShield AI Technologies',
    },
    description: {
      bn: 'পাবলিক ওয়েব থেকে বিচ্ছিন্ন Enterprise Operations Console (Z2) এবং Privileged Command Portal (Z4) গেটওয়ে।',
      en: 'Isolated sign-in gateway for the Enterprise Operations Console (Z2) and Privileged Command Portal (Z4).',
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
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · স্টেজিং গেট পেন্ডিং', en: 'Implemented & Tested · Staging Gate Pending' },
    headline: {
      bn: 'নিরাপদ এন্ডপয়েন্ট টেলিমেট্রি ও এজেন্ট ম্যানেজমেন্ট',
      en: 'Secure Endpoint Telemetry & Agent Management',
    },
    summary: {
      bn: 'লিনাক্স-ফার্স্ট (Ubuntu/RHEL) Go ও eBPF এজেন্ট এবং প্যাসিভ Windows ইভেন্ট কালেক্টর, যা নেটওয়ার্ক বিচ্ছিন্ন হলেও বাউন্ডেড লোকাল রিং বাফারে ইভেন্ট সংরক্ষণ করে।',
      en: 'Linux-first (Ubuntu/RHEL) Go and eBPF endpoint agent paired with a passive Windows event collector, using a bounded local ring-buffer store-and-forward queue during disconnects.',
    },
    capabilities: [
      { bn: 'ফাইল ইন্টিগ্রিটি (FIM), প্রসেস এক্সিকিউশন ও নেটওয়ার্ক মেটাডেটা', en: 'File integrity (FIM), process execution, and network metadata' },
      { bn: 'প্রতি-এজেন্ট mTLS সার্টিফিকেট ও সাইনড কনফিগারেশন', en: 'Per-agent mTLS identity and cryptographically signed configuration' },
      { bn: 'ডিজাইন টার্গেট: CPU < ২% এবং RAM < ১০০ MB', en: 'Design target: <2% CPU and <100 MB RAM budget' },
    ],
    techLine: 'Go · eBPF (Linux) · Passive Windows Collector · mTLS',
  },
  {
    id: 'ingest',
    index: '02',
    name: 'GOVSHIELD INGEST',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · স্টেজিং গেট পেন্ডিং', en: 'Implemented & Tested · Staging Gate Pending' },
    headline: {
      bn: 'নির্ভরযোগ্য ইভেন্ট কালেকশন ও প্রসেসিং পাইপলাইন',
      en: 'Reliable Event Collection & Processing',
    },
    summary: {
      bn: 'NATS JetStream-এর মাধ্যমে কম ফুটপ্রিন্টে প্রতি-টেন্যান্ট সাবজেক্ট আইসোলেশন, স্কিমা ভ্যালিডেশন, ডিডুপ্লিকেশন ও অ্যাসেট এনরিচমেন্ট।',
      en: 'Low-footprint NATS JetStream ingestion with per-tenant subject isolation, strict schema validation, deduplication, and asset enrichment.',
    },
    capabilities: [
      { bn: 'At-least-once ডেলিভারি ও ব্যাকপ্রেশার নিয়ন্ত্রণ', en: 'At-least-once delivery with controlled backpressure' },
      { bn: 'টেন্যান্ট আইসোলেশন ও স্ট্রাকচার্ড অডিট লগিং', en: 'Strict multi-tenant isolation and structured logging' },
      { bn: 'ডিজাইন টার্গেট: ৫,০০০ EPS সাসটেইনড / ১০,০০০ EPS বার্স্ট', en: 'Design target: 5,000 EPS sustained / 10,000 EPS burst' },
    ],
    techLine: 'Go · NATS JetStream · JSON Schema',
  },
  {
    id: 'detect',
    index: '03',
    name: 'GOVSHIELD DETECT',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · স্টেজিং গেট পেন্ডিং', en: 'Implemented & Tested · Staging Gate Pending' },
    headline: {
      bn: 'ডিফেনসিভ থ্রেট ডিটেকশন ও অ্যালার্ট কোরিলেশন',
      en: 'Defensive Threat Detection & Alert Correlation',
    },
    summary: {
      bn: 'Sigma-সামঞ্জস্যপূর্ণ YAML রুল ইঞ্জিন, MITRE ATT&CK ম্যাপিং, ভার্সনিং এবং ফলস-পজিটিভ সাপ্রেশনের মাধ্যমে নির্ভুল অ্যালার্ট প্রায়োরিটাইজেশন।',
      en: 'Sigma-compatible YAML detection engine with MITRE ATT&CK mapping, rule versioning, correlation, and false-positive suppression.',
    },
    capabilities: [
      { bn: 'ভার্সনড YAML রুল, মাল্টি-SIEM ট্রান্সপাইলার ও হাইব্রিড SOC কভারেজ', en: 'Versioned YAML rules, Multi-SIEM transpiler, and hybrid SOC coverage' },
      { bn: 'STIX 2.1 IOC, CVE/EPSS স্কোরিং, BGD CIRT অ্যাডভাইজরি ও HIBP k-Anonymity যাচাই', en: 'STIX 2.1 IOC feeds, CVE/EPSS scoring, BGD CIRT advisories, and HIBP k-Anonymity checks' },
      { bn: 'BGP/DNS সেন্টিনেল, SBOM/OSV স্ক্যান, প্যাসিভ OT (403 ইন্টারলক) ও PQC ইনভেন্টরি', en: 'BGP/DNS sentinel, SBOM/OSV scanning, passive OT (403 interlock), and PQC inventory' },
    ],
    techLine: 'Python · Sigma YAML · Multi-SIEM Transpiler · STIX 2.1 · PQC',
  },
  {
    id: 'intelligence',
    index: '04',
    name: 'GOVSHIELD INTELLIGENCE',
    stage: { bn: 'ইমপ্লিমেন্টেড ও টেস্টেড · স্টেজিং গেট পেন্ডিং', en: 'Implemented & Tested · Staging Gate Pending' },
    headline: {
      bn: 'লোকাল-হোস্টেড AI নিরাপত্তা বিশ্লেষণ ও বাইলিঙ্গুয়াল রিপোর্টিং',
      en: 'Locally Hosted AI-Assisted Security Analysis',
    },
    summary: {
      bn: 'vLLM বা Ollama-এর মাধ্যমে সম্পূর্ণ অন-প্রেমিস ইনফারেন্স—কোনো বাহ্যিক ক্লাউড API কল ছাড়াই প্রমাণ-ভিত্তিক বাংলা ও ইংরেজি ইনসিডেন্ট রিপোর্ট।',
      en: 'Fully local vLLM or Ollama inference generating evidence-grounded Bengali and English incident briefs with deterministic template fallback and zero outbound calls.',
    },
    capabilities: [
      { bn: '৫-স্তরের রানটাইম AI ইমার্জেন্সি কিল সুইচ ও ব্রেক-গ্লাস রিভিউ', en: '5-level runtime AI emergency kill switch with break-glass review' },
      { bn: 'প্রম্পট-ইনজেকশন সুরক্ষা — AI স্বতন্ত্রভাবে কোনো কমান্ড চালায় না', en: 'Prompt-injection guardrails — AI never executes autonomous commands' },
      { bn: 'কমান্ড পোর্টাল, অ্যাশিওরেন্স এভিডেন্স ভল্ট, ফেডারেটেড বেঞ্চমার্কিং ও DR ড্রিল', en: 'Command Portal, Assurance Vault, federated benchmarking, and backup DR drills' },
    ],
    techLine: 'vLLM / Ollama · 5-Level Kill Switch · Local Inference · BN/EN',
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
    name: { bn: 'এন্ডপয়েন্ট ও এজেন্ট লেয়ার', en: 'Endpoint & Agent Layer' },
    components: 'Go · eBPF · Local Ring Buffer · mTLS',
    adr: 'ADR-001',
    description: {
      bn: 'গ্রাহকের লিনাক্স সার্ভারে (Ubuntu/RHEL) চলা লো-ওভারহেড এজেন্ট ফাইল, প্রসেস ও নেটওয়ার্ক টেলিমেট্রি সংগ্রহ করে mTLS চ্যানেলে পাঠায়।',
      en: 'Low-overhead Linux agents collect file integrity, process execution, and network connection telemetry over per-agent mTLS.',
    },
    guarantees: [
      { bn: 'নেটওয়ার্ক বিচ্ছিন্ন অবস্থায় বাউন্ডেড লোকাল রিং-বাফার ও ডিস্ক স্পুলে টেলিমেট্রি সুরক্ষিত', en: 'Resilient local store-and-forward ring buffer & bounded disk spool during disconnects' },
      { bn: 'সাইনড কনফিগ ও ভেরিফায়েড অফলাইন আপডেট', en: 'Cryptographically signed configurations and verified updates' },
    ],
  },
  {
    id: 'layer-ingest',
    step: '02',
    name: { bn: 'ইভেন্ট বাস ও ইনজেস্ট লেয়ার', en: 'Event Bus & Ingest Layer' },
    components: 'Go Ingest · NATS JetStream · Schema Contract v0',
    adr: 'ADR-002',
    description: {
      bn: 'প্রতি-টেন্যান্ট NATS সাবজেক্টে ইভেন্ট ভ্যালিডেশন, ডিডুপ্লিকেশন ও অ্যাসেট এনরিচমেন্ট সম্পন্ন হয়—কম রিসোর্সে উচ্চ নির্ভরযোগ্যতা।',
      en: 'Per-tenant NATS JetStream streams enforce strict schema contracts, deduplication, backpressure, and asset enrichment.',
    },
    guarantees: [
      { bn: 'কোনো ইভেন্ট নীরবে বাদ দেওয়া হয় না (at-least-once)', en: 'No silent event drops with at-least-once stream guarantees' },
      { bn: 'টেন্যান্ট-ভিত্তিক কঠোর আইসোলেশন', en: 'Strict tenant isolation across ingestion subjects' },
    ],
  },
  {
    id: 'layer-detect-ai',
    step: '03',
    name: { bn: 'ডিটেকশন ও লোকাল AI লেয়ার', en: 'Detection & Local AI Layer' },
    components: 'Python FastAPI · Sigma Engine · Local vLLM / Ollama',
    adr: 'ADR-006',
    description: {
      bn: 'Sigma নিয়ম ও MITRE ATT&CK কোরিলেশন অ্যালার্ট তৈরি করে এবং লোকাল LLM প্রাইভেট ইনফ্রাস্ট্রাকচারেই বাংলা ও ইংরেজি বিশ্লেষণ প্রস্তুত করে।',
      en: 'Sigma rules correlate alerts against MITRE ATT&CK while a local LLM drafts bilingual evidence-grounded summaries inside the customer perimeter.',
    },
    guarantees: [
      { bn: 'টাইমআউট বা মডেল অনুপস্থিতিতে ডিটারমিনিস্টিক টেমপ্লেট ফলব্যাক', en: 'Deterministic fallback when local model inference times out' },
      { bn: 'সকল অ্যাকশনে মানব অ্যানালিস্টের অনুমোদন বাধ্যতামূলক', en: 'Strict human approval gate for any consequential action' },
    ],
  },
  {
    id: 'layer-storage',
    step: '04',
    name: { bn: 'সার্বভৌম স্টোরেজ ও অডিট লেয়ার', en: 'Sovereign Storage & Audit Layer' },
    components: 'PostgreSQL (WORM) · TimescaleDB · MinIO',
    adr: 'ADR-003',
    description: {
      bn: 'PostgreSQL-এ ট্যাম্পার-এভিডেন্ট WORM অডিট লগ, TimescaleDB-তে কম্প্রেসড ইভেন্ট রিটেনশন এবং MinIO-তে ফরেনসিক রিপোর্ট ও PCAP সংরক্ষিত থাকে।',
      en: 'Tamper-evident WORM audit logs in PostgreSQL, compressed time-series telemetry in TimescaleDB, and forensic artifacts/PCAPs in MinIO.',
    },
    guarantees: [
      { bn: 'টেলিমেট্রি ও ফরেনসিক আর্টিফ্যাক্ট গ্রাহকের নিজস্ব অন-প্রেমিস ডেটা সেন্টারে থাকে', en: 'Telemetry and forensic artifacts stay inside customer-controlled infrastructure' },
      { bn: 'ব্যাকআপ ও DR ডিজাইন টার্গেট: RPO ≤ ১৫ মিনিট, RTO ≤ ১ ঘণ্টা', en: 'Backup & DR design target: RPO ≤ 15 min, RTO ≤ 1 hour' },
    ],
  },
  {
    id: 'layer-identity',
    step: '05',
    name: { bn: 'আইডেন্টিটি, RBAC ও কমান্ড কনসোল', en: 'Identity, RBAC & Command Console' },
    components: 'Keycloak OIDC · RBAC + ABAC · MFA · Isolated Console',
    adr: 'ADR-004 / ADR-005',
    description: {
      bn: 'পাবলিক কর্পোরেট ওয়েবসাইট থেকে সম্পূর্ণ পৃথক অথেনটিকেটেড এন্টারপ্রাইজ কনসোল—মাল্টি-ফ্যাক্টর OIDC লগইন ও অডিট-লগড মিউটেশনসহ।',
      en: 'Authenticated enterprise console strictly isolated from public web surfaces, governed by Keycloak OIDC, RBAC/ABAC, and MFA.',
    },
    guarantees: [
      { bn: 'প্রতিটি সংবেদনশীল পরিবর্তন অথেনটিকেটেড ও অডিট-লগড', en: 'Every sensitive mutation is authenticated, authorized, and audited' },
      { bn: 'VM/Docker Compose থেকে 3-Node HA Helm/K8s স্কেলিং পথ', en: 'Clean progression from VM/Docker Compose to 3-node HA Helm/K8s' },
    ],
  },
];

export const DEPLOYMENT_PROFILES = {
  connected: {
    tag: { bn: 'প্রোফাইল A', en: 'Profile A' },
    title: { bn: 'কানেক্টেড অন-প্রেমিস ডিপ্লয়মেন্ট', en: 'Connected On-Premises Deployment' },
    subtitle: {
      bn: 'গ্রাহক-নিয়ন্ত্রিত ডেটা সেন্টারে পূর্ণ সার্বভৌমত্বসহ অনুমোদিত আউটবাউন্ড আপডেট ও অপশনাল ইন্টেলিজেন্স।',
      en: 'Customer-controlled infrastructure keeping all databases and AI local while allowing approved outbound updates and optional threat feeds.',
    },
    points: [
      { bn: 'গ্রাহকের নিজস্ব ডেটাবেস ও লোকাল AI ইনফারেন্স', en: 'Customer-hosted PostgreSQL/TimescaleDB and local AI inference' },
      { bn: 'অনুমোদিত প্রক্সি বা ফায়ারওয়াল পথে নিয়ন্ত্রিত সফটওয়্যার আপডেট', en: 'Controlled software updates over approved outbound egress policies' },
      { bn: 'অপশনাল এক্সটার্নাল থ্রেট ইন্টেলিজেন্স ও কনফিগারেবল অপ্ট-ইন টেলিমেট্রি', en: 'Optional external threat intelligence and configurable opt-in telemetry' },
      { bn: 'লোকাল লগিং ও এন্টারপ্রাইজ মনিটরিং ইন্টিগ্রেশন', en: 'Local structured logging and enterprise monitoring integration' },
    ],
  },
  airgapped: {
    tag: { bn: 'প্রোফাইল B', en: 'Profile B' },
    title: { bn: 'এয়ার-গ্যাপড অন-প্রেমিস ডিপ্লয়মেন্ট', en: 'Air-Gapped On-Premises Deployment' },
    subtitle: {
      bn: 'ইন্টারনেট-বিচ্ছিন্ন অতি-সংবেদনশীল নেটওয়ার্কের জন্য একই কোডবেস থেকে সাইনড অফলাইন বান্ডল।',
      en: 'Identical product codebase packaged as cryptographically signed offline bundles for physically isolated classified or core networks.',
    },
    points: [
      { bn: 'কোনো বাধ্যতামূলক ইন্টারনেট সংযোগ বা গোপন আউটবাউন্ড কল নেই', en: 'Zero mandatory internet dependency and zero hidden external connections' },
      { bn: 'cosign সাইনড কন্টেইনার ইমেজ, Syft SBOM ও অফলাইন ইনস্টলার বান্ডল', en: 'cosign-signed container images, Syft SBOM, and offline installer bundles' },
      { bn: 'অফলাইন লাইসেন্স ভেরিফিকেশন, লোকাল AI ও লোকাল ডকুমেন্টেশন', en: 'Offline cryptographic license verification, local AI, and local docs' },
      { bn: 'স্বয়ংক্রিয় এয়ার-গ্যাপ ভ্যালিডেশন টেস্ট ও অফলাইন ব্যাকআপ/রিকভারি', en: 'Automated air-gap egress verification tests and offline DR recovery' },
    ],
  },
} as const;

export const THREAT_LANDSCAPE_ITEMS = [
  {
    index: '01',
    title: { bn: 'সরকারি পোর্টাল ডিফেসমেন্ট ও ওয়েবশেল', en: 'Public Portal Defacement & Webshells' },
    description: {
      bn: 'পাবলিক ডিজিটাল সেবায় অননুমোদিত ফাইল পরিবর্তন, ওয়েবশেল আপলোড এবং দুর্বল অ্যাপ্লিকেশন সার্ভারের অপব্যবহার তাৎক্ষণিক ফাইল ইন্টিগ্রিটি মনিটরিং ছাড়া দীর্ঘ সময় অদৃশ্য থেকে যায়।',
      en: 'Unauthorized webroot modifications and webshell persistence on public portals can remain undetected without continuous kernel-level file integrity monitoring.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: eBPF ফাইল ইন্টিগ্রিটি + প্রসেস প্যারেন্ট-চাইল্ড কোরিলেশন',
      en: 'Defensive design: eBPF file integrity + process lineage correlation',
    },
  },
  {
    index: '02',
    title: { bn: 'ব্যাংকিং র‍্যানসমওয়্যার ও ব্যাকআপ ধ্বংস', en: 'Banking Ransomware & Backup Tampering' },
    description: {
      bn: 'আর্থিক প্রতিষ্ঠানে দ্রুত ফাইল এনক্রিপশন এবং শ্যাডো ব্যাকআপ মুছে ফেলার প্রচেষ্টা প্রতিরোধে সেকেন্ডের মধ্যে শনাক্তকরণ ও বিচ্ছিন্নতা জরুরি।',
      en: 'Rapid encryption bursts paired with shadow-backup deletion require low-latency endpoint telemetry and immutable WORM audit trails.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: উচ্চ-ফ্রিকোয়েন্সি ফাইল অ্যানোমালি Sigma রুল + WORM লগ',
      en: 'Defensive design: High-frequency file anomaly Sigma rules + WORM audit logs',
    },
  },
  {
    index: '03',
    title: { bn: 'ক্রেডেনশিয়াল ব্রুটফোর্স ও ল্যাটারাল মুভমেন্ট', en: 'Credential Bruteforce & Lateral Movement' },
    description: {
      bn: 'DMZ বা ব্যাস্টিয়ন হোস্ট থেকে অভ্যন্তরীণ কোর ডেটাবেস সাবনেটে পিভটিং শনাক্ত করতে এন্ডপয়েন্ট ও নেটওয়ার্ক মেটাডেটার সমন্বিত বিশ্লেষণ প্রয়োজন।',
      en: 'Detecting pivoting from DMZ bastion hosts into internal database subnets requires unified endpoint authentication and network connection telemetry.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: MITRE ATT&CK মাল্টি-স্টেজ অ্যালার্ট কোরিলেশন',
      en: 'Defensive design: Multi-stage MITRE ATT&CK alert correlation',
    },
  },
  {
    index: '04',
    title: { bn: 'ক্লাউড SIEM-এ ডেটা সার্বভৌমত্ব ঝুঁকি', en: 'Data Sovereignty Exposure in External Cloud SIEMs' },
    description: {
      bn: 'সংবেদনশীল সরকারি ও ব্যাংকিং লগ বিদেশি ক্লাউড প্ল্যাটফর্মে পাঠালে নিয়ন্ত্রক কমপ্লায়েন্স, ডেটা রেসিডেন্সি ও গোপনীয়তা ঝুঁকি তৈরি হয়।',
      en: 'Shipping sensitive national or financial telemetry to external cloud SIEMs introduces regulatory, residency, and operational continuity risks.',
    },
    defense: {
      bn: 'প্রতিরক্ষা নকশা: অন-প্রেমিস ও এয়ার-গ্যাপড স্টোরেজ ও লোকাল AI',
      en: 'Defensive design: On-premises & air-gapped storage with governed local AI',
    },
  },
];

export const INDUSTRIES_LIST = [
  {
    id: 'banking',
    index: '01',
    title: { bn: 'ব্যাংক ও আর্থিক প্রতিষ্ঠান', en: 'Banks & Financial Institutions' },
    summary: {
      bn: 'কোর ব্যাংকিং সাবসেট, পেমেন্ট সুইচ এবং অভ্যন্তরীণ নেটওয়ার্কের জন্য কম-ওভারহেড টেলিমেট্রি, অডিট ট্রেইল ও ৩০–৬০ দিনের নিয়ন্ত্রিত ল্যাব-টু-প্রোডাকশন PoC কাঠামো।',
      en: 'Low-overhead telemetry, tamper-evident audit logs, and structured 30–60 day lab-to-non-critical production PoC methodology for financial networks.',
    },
    highlights: [
      { bn: 'গ্রাহকের ডেটা সেন্টারে সম্পূর্ণ ডেটা রেসিডেন্সি', en: 'Full data residency within bank-owned data centers' },
      { bn: 'MTTD, MTTR ও ফলস-পজিটিভ রেটের স্বচ্ছ পরিমাপ', en: 'Transparent PoC measurement of MTTD, MTTR, and false-positive rate' },
      { bn: 'B2B পার-নোড সাবস্ক্রিপশন ও Managed SOC অপশন', en: 'B2B per-node subscriptions and Managed SOC support tiers' },
    ],
  },
  {
    id: 'government',
    index: '02',
    title: { bn: 'সরকারি মন্ত্রণালয়, সংস্থা ও CIRT', en: 'Government Ministries, Agencies & CIRT' },
    summary: {
      bn: 'জাতীয় ডেটা সেন্টার ও সরকারি ডিজিটাল পোর্টালের জন্য লিখিত অনুমোদনভিত্তিক এয়ার-গ্যাপড বা কানেক্টেড অন-প্রেমিস প্রতিরক্ষা এবং যৌথ ইনসিডেন্ট-রেসপন্স ড্রিল।',
      en: 'Authorization-first air-gapped or connected on-premises defense for national data centers and ministries, with bilingual reporting and joint IR drills.',
    },
    highlights: [
      { bn: 'বাংলা ও ইংরেজি ফরেনসিক ও নির্বাহী রিপোর্টিং', en: 'Native Bengali and English forensic & executive reporting' },
      { bn: 'B2G বার্ষিক লাইসেন্সিং ও AMC কাঠামো', en: 'B2G annual licensing and Annual Maintenance Contract (AMC) structure' },
      { bn: 'অফলাইন সাইনড বান্ডল ও শূন্য বাহ্যিক নির্ভরতা', en: 'Signed offline installer bundles with zero external cloud dependency' },
    ],
  },
  {
    id: 'cni',
    index: '03',
    title: { bn: 'ক্রিটিক্যাল ন্যাশনাল ইনফ্রাস্ট্রাকচার', en: 'Critical National Infrastructure' },
    summary: {
      bn: 'জ্বালানি, টেলিকম, বন্দর, পরিবহন ও স্বাস্থ্যসেবা নেটওয়ার্কের জন্য উচ্চ-অ্যাভেইলেবিলিটি ৩-নোড ক্লাস্টার এবং জিরো-ডাউনটাইম আপগ্রেড আর্কিটেকচার।',
      en: 'High-availability 3-node cluster architecture and zero-downtime upgrade paths engineered for energy, telecom, port, and healthcare infrastructure.',
    },
    highlights: [
      { bn: 'নেটওয়ার্ক বিচ্ছিন্ন হলেও রিং-বাফার ইভেন্ট সুরক্ষা', en: 'Ring-buffer resilience across intermittent network segments' },
      { bn: 'এক-ক্লিক রোলব্যাক ও ভার্সনড ডেটাবেস মাইগ্রেশন', en: 'Versioned migrations and one-click upgrade rollback design' },
      { bn: 'বাংলাদেশ থেকে দক্ষিণ এশিয়া ও উপসাগরীয় সম্প্রসারণ মানদণ্ড', en: 'Built in Bangladesh to serve South Asia and Gulf regional standards' },
    ],
  },
];

export const TRUST_PILLARS = [
  {
    index: '01',
    title: { bn: 'স্বচ্ছ ও বাস্তবসম্মত প্রতিশ্রুতি', en: 'Honest Engineering Claims' },
    description: {
      bn: 'আমরা কখনোই অপ্রমাণিত সার্টিফিকেশন, কাল্পনিক গ্রাহক লোগো বা অপরিমাপকৃত পারফরম্যান্স দাবি করি না। প্রতিটি সক্ষমতা পরিমাপযোগ্য গেট ও স্বাধীন যাচাইয়ের মাধ্যমে প্রমাণিত হবে।',
      en: 'We never fabricate certifications, customer logos, or unmeasured benchmarks. Every capability is governed by transparent engineering gates and independent verification.',
    },
  },
  {
    index: '02',
    title: { bn: 'সিকিউর-বাই-ডিজাইন ও সাপ্লাই চেইন অখণ্ডতা', en: 'Secure-by-Design & Supply Chain Integrity' },
    description: {
      bn: 'cosign-সাইনড রিলিজ, Syft SBOM, Trivy স্ক্যান, Vault/SOPS সিক্রেটস এবং STRIDE থ্রেট মডেলিং আমাদের ডেভেলপমেন্ট লাইফসাইকেলের অবিচ্ছেদ্য অংশ।',
      en: 'cosign-signed container releases, Syft SBOMs, Trivy vulnerability scanning, Vault/SOPS secret hygiene, and STRIDE threat modeling are built into our engineering lifecycle.',
    },
  },
  {
    index: '03',
    title: { bn: 'শূন্য বাধ্যতামূলক টেলিমেট্রি ও এয়ার-গ্যাপ প্রমাণ', en: 'Zero Mandatory Telemetry & Air-Gap Proof' },
    description: {
      bn: 'কোনো গোপন ফোন-হোম বা বহিরাগত API কল নেই। এয়ার-গ্যাপড প্রোফাইল স্বয়ংক্রিয় আউটবাউন্ড-ইগ্রেস টেস্টের মাধ্যমে যাচাই করার জন্য ডিজাইন করা হচ্ছে।',
      en: 'No hidden phone-home traffic or mandatory external API calls. Air-gapped profiles are designed for automated zero-egress verification.',
    },
  },
  {
    index: '04',
    title: { bn: 'মানব-নিয়ন্ত্রিত নিরাপদ AI গভর্নেন্স', en: 'Human-Authorized AI Governance' },
    description: {
      bn: 'লগ ও টেলিমেট্রিকে আনট্রাস্টেড ইনপুট হিসেবে বিবেচনা করে প্রম্পট-ইনজেকশন প্রতিরোধ করা হয় এবং মানব অনুমোদন ছাড়া AI কখনোই সিস্টেম পরিবর্তন করে না।',
      en: 'Telemetry is treated as untrusted input against prompt injection, and AI never modifies controls or executes response commands without human authorization.',
    },
  },
];

export const ENGAGEMENT_MODELS = [
  {
    id: 'b2g_license' as const,
    index: '01',
    title: { bn: 'B2G এন্টারপ্রাইজ লাইসেন্স + AMC', en: 'B2G Enterprise License + AMC' },
    audience: { bn: 'মন্ত্রণালয়, অধিদপ্তর ও সরকারি ডেটা সেন্টার', en: 'Ministries, Public Agencies & National Data Centers' },
    description: {
      bn: 'অন-প্রেমিস বা এয়ার-গ্যাপড ডিপ্লয়মেন্টের জন্য বার্ষিক লাইসেন্স, অন-সাইট ইনস্টলেশন সহায়তা এবং বার্ষিক রক্ষণাবেক্ষণ চুক্তি (AMC)।',
      en: 'Annual sovereign licensing for on-premises or air-gapped environments, including controlled installation support and Annual Maintenance Contract (AMC).',
    },
    includes: [
      { bn: 'RFQ/RFP টেকনিক্যাল কমপ্লায়েন্স ও রেফারেন্স আর্কিটেকচার', en: 'RFQ/RFP technical pack and reference architecture' },
      { bn: 'লিখিত অনুমোদন সাপেক্ষে নিয়ন্ত্রিত PoC ও জয়েন্ট ড্রিল', en: 'Authorized controlled PoC and joint IR drill support' },
      { bn: 'Standard / Premium / 24×7 SLA টিয়ার', en: 'Standard, Premium, or 24×7 SLA support tiers' },
    ],
  },
  {
    id: 'b2b_subscription' as const,
    index: '02',
    title: { bn: 'B2B পার-নোড এন্টারপ্রাইজ সাবস্ক্রিপশন', en: 'B2B Per-Node Enterprise Subscription' },
    audience: { bn: 'বাণিজ্যিক ব্যাংক, ফিনটেক ও বৃহৎ এন্টারপ্রাইজ', en: 'Commercial Banks, Financial Institutions & Enterprises' },
    description: {
      bn: 'সার্ভার ও এন্ডপয়েন্ট সংখ্যার ভিত্তিতে স্বচ্ছ সাবস্ক্রিপশন মডেল—৩০ থেকে ৬০ দিনের ল্যাব ও নন-ক্রিটিক্যাল প্রোডাকশন PoC দিয়ে শুরু।',
      en: 'Transparent node-based enterprise subscription starting with a structured 30–60 day lab and non-critical production subset PoC.',
    },
    includes: [
      { bn: 'NDA ও ডেটা প্রসেসিং এগ্রিমেন্ট (DPA) ভিত্তিক মূল্যায়ন', en: 'NDA and Data Processing Agreement (DPA) governance' },
      { bn: 'কানেক্টেড বা এয়ার-গ্যাপড অন-প্রেমিস প্রোফাইল নির্বাচন', en: 'Choice of Connected or Air-Gapped on-premises profile' },
      { bn: 'ডেডিকেটেড অনবোর্ডিং ও টিম ট্রেনিং', en: 'Dedicated onboarding and SOC operator training' },
    ],
  },
  {
    id: 'managed_soc' as const,
    index: '03',
    title: { bn: 'Managed SOC ও অ্যাডভাইজরি রিটেইনার', en: 'Managed SOC & Advisory Retainer' },
    audience: { bn: 'যেসব প্রতিষ্ঠান ২৪×৭ ডেডিকেটেড থ্রেট মনিটরিং চায়', en: 'Organizations Seeking 24×7 Defensive Operations Support' },
    description: {
      bn: 'কাস্টম Sigma ডিটেকশন ইঞ্জিনিয়ারিং, থ্রেট অ্যানালিস্ট ট্রেয়াজ সহায়তা, ইনসিডেন্ট রেসপন্স রানবুক এবং নিয়মিত অডিট প্রস্তুতি।',
      en: 'Custom Sigma detection engineering, threat analyst triage assistance, incident response runbooks, and continuous audit readiness.',
    },
    includes: [
      { bn: 'কাস্টম Sigma রুল ও MITRE ATT&CK কভারেজ টিউনিং', en: 'Custom Sigma rule tuning and MITRE ATT&CK coverage' },
      { bn: 'বাইলিঙ্গুয়াল (বাংলা ও ইংরেজি) নির্বাহী ইনসিডেন্ট রিপোর্ট', en: 'Bilingual (Bengali & English) executive incident reporting' },
      { bn: 'কাস্টম কোটেশন — পরিধি ও SLA অনুযায়ী নির্ধারিত', en: 'Custom quote scoped strictly to environment and SLA' },
    ],
  },
];

export const LEADERSHIP_ROLES = [
  {
    role: { bn: 'ফাউন্ডার ও সিইও (Founder & CEO)', en: 'Founder & Chief Executive Officer' },
    focus: { bn: 'কৌশলগত দিকনির্দেশনা, B2G/ব্যাংকিং পার্টনারশিপ ও কর্পোরেট গভর্নেন্স', en: 'Strategy, B2G & Banking Partnerships, Corporate Governance' },
    summary: {
      bn: 'বাংলাদেশের ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার ও আর্থিক খাতের জন্য সার্বভৌম সাইবার প্রতিরক্ষা ইকোসিস্টেম, আইনি কাঠামো এবং দীর্ঘমেয়াদি বাণিজ্যিকীকরণ নেতৃত্ব দিচ্ছেন।',
      en: 'Leading GovShield AI Technologies strategy, institutional governance, regulatory alignment, and sovereign enterprise commercialization across Bangladesh and South Asia.',
    },
  },
  {
    role: { bn: 'চিফ টেকনোলজি অফিসার (CTO & Chief Architect)', en: 'Chief Technology Officer & Chief Architect' },
    focus: { bn: 'Go/eBPF, NATS JetStream, সিকিউরিটি আর্কিটেকচার ও এয়ার-গ্যাপ সিস্টেম', en: 'Go/eBPF, NATS JetStream, Security Architecture & Air-Gap Systems' },
    summary: {
      bn: 'ADR-001 থেকে ADR-005, STRIDE থ্রেট মডেলিং, লো-ওভারহেড এন্ডপয়েন্ট এজেন্ট এবং লোকাল AI ইনফারেন্স পাইপলাইনের কারিগরি মানদণ্ড পরিচালনা করছেন।',
      en: 'Directing technical architecture across ADR-001 to ADR-005, STRIDE threat modeling, low-overhead endpoint telemetry, and air-gapped local AI pipelines.',
    },
  },
  {
    role: { bn: 'কোর ইঞ্জিনিয়ারিং ও সাইবার থ্রেট স্কোয়াড', en: 'Core Engineering & Cyber Threat Squad' },
    focus: { bn: 'Backend/AI, Frontend/DevOps, Threat Analysis, QA ও Compliance', en: 'Backend/AI, Frontend/DevOps, Threat Analysis, QA & Compliance' },
    summary: {
      bn: 'ডিটেকশন ইঞ্জিনিয়ারিং, সিকিউর ব্যাকএন্ড আর্কিটেকচার, QA অটোমেশন, পাইলট অপারেশনস এবং ISO/IEC 27001 প্রস্তুতিতে নিবেদিত সমন্বিত বিশেষজ্ঞ দল।',
      en: 'Dedicated cross-functional engineering squad spanning detection engineering, secure backend systems, QA automation, pilot operations, and ISO/IEC 27001 readiness.',
    },
  },
];

export const APPROVED_STACK_GROUPS = [
  {
    layer: { bn: 'ফ্রন্টএন্ড ও কনসোল UI', en: 'Frontend & Console UI' },
    stack: 'Next.js App Router · React · TypeScript · Tailwind CSS · Self-Hosted Fonts',
    note: { bn: 'পাবলিক ওয়েব ও এন্টারপ্রাইজ কনসোলের মধ্যে কঠোর বিচ্ছিন্নতা', en: 'Strict separation between public corporate web and authenticated enterprise console' },
  },
  {
    layer: { bn: 'ব্যাকএন্ড ও ডিটেকশন ইঞ্জিন', en: 'Backend & Detection Engine' },
    stack: 'Python · FastAPI · Pydantic · Sigma YAML · MITRE ATT&CK',
    note: { bn: 'মডুলার সার্ভিস আর্কিটেকচার, OpenAPI ৩ ও অডিট-লগড মিউটেশন', en: 'Modular service architecture, OpenAPI 3 contracts, and audited mutations' },
  },
  {
    layer: { bn: 'এন্ডপয়েন্ট এজেন্ট ও ইনজেস্ট', en: 'Endpoint Agent & Ingest' },
    stack: 'Go · eBPF (Linux-first) · NATS JetStream · mTLS',
    note: { bn: 'কম মেমোরি ও CPU ফুটপ্রিন্ট, লোকাল রিং বাফার ও ব্যাকপ্রেশার', en: 'Minimal CPU/RAM footprint, local ring buffer, and per-tenant stream isolation' },
  },
  {
    layer: { bn: 'স্টোরেজ, আইডেন্টিটি ও লোকাল AI', en: 'Storage, Identity & Local AI' },
    stack: 'PostgreSQL · TimescaleDB · MinIO · Keycloak (OIDC/RBAC/ABAC/MFA) · vLLM / Ollama',
    note: { bn: 'WORM অডিট লগ, অন-প্রেমিস AI ইনফারেন্স ও ডিটারমিনিস্টিক ফলব্যাক', en: 'Tamper-evident WORM logs, local inference, and deterministic fallback' },
  },
  {
    layer: { bn: 'ডিপ্লয়মেন্ট ও সাপ্লাই চেইন সিকিউরিটি', en: 'Deployment & Supply Chain Security' },
    stack: 'Docker Compose · Kubernetes · Helm · Trivy · Syft · Cosign · Vault / SOPS',
    note: { bn: 'কানেক্টেড ও এয়ার-গ্যাপড ডুয়াল প্রোফাইল ও সাইনড অফলাইন বান্ডল', en: 'Dual Connected & Air-Gapped deployment profiles with signed offline bundles' },
  },
];

export const PERFORMANCE_TARGETS = [
  { metric: { bn: 'এজেন্ট CPU বাজেট', en: 'Endpoint Agent CPU Budget' }, target: '< 2%' },
  { metric: { bn: 'এজেন্ট RAM বাজেট', en: 'Endpoint Agent Memory Budget' }, target: '< 100 MB' },
  { metric: { bn: 'সাসটেইনড ইনজেশন টার্গেট', en: 'Sustained Ingestion Target' }, target: '5,000 EPS' },
  { metric: { bn: 'বার্স্ট ইনজেশন টার্গেট', en: 'Burst Ingestion Target' }, target: '10,000 EPS' },
  { metric: { bn: 'রিকভারি পয়েন্ট অবজেক্টিভ (RPO)', en: 'Recovery Point Objective (RPO)' }, target: '≤ 15 min' },
  { metric: { bn: 'রিকভারি টাইম অবজেক্টিভ (RTO)', en: 'Recovery Time Objective (RTO)' }, target: '≤ 1 hour' },
];

export const ADR_DECISIONS = [
  {
    id: 'ADR-001',
    title: { bn: 'ডুয়াল রানটাইম: Go এজেন্ট/ইনজেস্ট + Python API/ডিটেকশন', en: 'Dual Runtime: Go Agent/Ingest + Python API/Detection' },
    rationale: {
      bn: 'কার্নেল-লেভেল কম ওভারহেডের জন্য Go + eBPF এবং দ্রুত Sigma/AI ইকোসিস্টেম ইন্টিগ্রেশনের জন্য Python FastAPI।',
      en: 'Go + eBPF for minimal endpoint CPU/RAM footprint paired with Python FastAPI for Sigma detection and local LLM orchestration.',
    },
  },
  {
    id: 'ADR-002',
    title: { bn: 'NATS JetStream ইভেন্ট বাস (Kafka-র পরিবর্তে)', en: 'NATS JetStream Event Bus (Over Heavy Kafka Clusters)' },
    rationale: {
      bn: 'অন-প্রেমিস ও এয়ার-গ্যাপড গ্রাহকদের জন্য কম RAM ফুটপ্রিন্ট, দ্রুত রিকভারি এবং প্রতি-টেন্যান্ট সাবজেক্ট আইসোলেশন।',
      en: 'Low memory footprint, simplified operations in air-gapped data centers, and strict per-tenant subject isolation.',
    },
  },
  {
    id: 'ADR-003',
    title: { bn: 'PostgreSQL + TimescaleDB + MinIO সার্বভৌম স্টোরেজ', en: 'PostgreSQL + TimescaleDB + MinIO Sovereign Storage' },
    rationale: {
      bn: 'WORM অডিট টেবিল, কম্প্রেসড টাইম-সিরিজ ইভেন্ট এবং S3-সামঞ্জস্যপূর্ণ অন-প্রেমিস ফরেনসিক অবজেক্ট স্টোরেজ।',
      en: 'WORM audit tables, compressed time-series telemetry retention, and S3-compatible local forensic evidence storage.',
    },
  },
  {
    id: 'ADR-004',
    title: { bn: 'Keycloak OIDC + RBAC/ABAC + বাধ্যতামূলক MFA', en: 'Keycloak OIDC + RBAC/ABAC + Mandatory MFA' },
    rationale: {
      bn: 'এন্টারপ্রাইজ ও সরকারি ডিরেক্টরির সাথে স্ট্যান্ডার্ড ফেডারেশন এবং কনসোল অ্যাক্সেসে শক্তিশালী মাল্টি-ফ্যাক্টর নিয়ন্ত্রণ।',
      en: 'Standard institutional federation with strict role/attribute access control and MFA across the authenticated enterprise console.',
    },
  },
  {
    id: 'ADR-005',
    title: { bn: 'VM/Docker Compose থেকে 3-Node HA Helm/K8s বিবর্তন', en: 'VM/Docker Compose to 3-Node HA Helm/K8s Evolution' },
    rationale: {
      bn: 'প্রাথমিক PoC-তে দ্রুত অন-প্রেমিস স্থাপনা এবং প্রোডাকশন স্কেলে নির্বিঘ্ন হাই-অ্যাভেইলেবিলিটি উত্তরণ।',
      en: 'Rapid pilot installation on single-VM Docker Compose scaling cleanly to 3-node HA Kubernetes clusters.',
    },
  },
];

export type LocalizedTextGetter = (text: BiText, locale: SiteLocale) => string;
export const pickText: LocalizedTextGetter = (text, locale) => text[locale];
