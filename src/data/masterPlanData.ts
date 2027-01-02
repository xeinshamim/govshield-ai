export type Language = 'bn' | 'en';
export type TaskStatus = 'not_started' | 'in_progress' | 'done';
export type GateStatus = 'pending' | 'in_review' | 'cleared';
export type HiringStatus = 'planned' | 'interviewing' | 'hired';
export type RiskImpact = 'very_high' | 'high' | 'medium' | 'low';
export type RiskStatus = 'open' | 'mitigating' | 'controlled';

export interface BilingualText {
  bn: string;
  en: string;
}

export interface SnapshotRow {
  id: string;
  topic: BilingualText;
  decision: BilingualText;
}

export interface PhaseTask {
  id: string;
  title: BilingualText;
  subModule?: BilingualText;
  defaultStatus?: TaskStatus;
}

export interface AdrItem {
  id: string;
  code: string;
  title: BilingualText;
  decision: BilingualText;
  rationale: BilingualText;
}

export interface HardeningItem {
  id: string;
  domain: BilingualText;
  deliverable: BilingualText;
}

export interface PhaseDefinition {
  id: string;
  code: string;
  title: BilingualText;
  timeframe: BilingualText;
  startMonth: number;
  endMonth: number;
  summary: BilingualText;
  gate: BilingualText;
  tasks: PhaseTask[];
}

export interface KpiGate {
  id: string;
  code: string;
  targetMonth: BilingualText;
  monthIndex: number;
  criteria: BilingualText;
  linkedPhase: string;
}

export interface Day30Item {
  id: string;
  order: number;
  title: BilingualText;
  owner: BilingualText;
  category: BilingualText;
}

export interface HiringStage {
  id: string;
  timeframe: BilingualText;
  role: BilingualText;
  count: number;
  note?: BilingualText;
}

export interface BudgetLine {
  id: string;
  category: BilingualText;
  year1MinLakh: number;
  year1MaxLakh: number;
  year2MinLakh: number;
  year2MaxLakh: number;
  year1Display: BilingualText;
  year2Display: BilingualText;
}

export interface RiskItem {
  id: string;
  title: BilingualText;
  impact: RiskImpact;
  mitigation: BilingualText;
  ownerRole: string;
}

export interface AttackScenarioPreset {
  key: string;
  mode: 'forensic_report' | 'stride_assessment' | 'gate_audit';
  label: BilingualText;
  subtitle: BilingualText;
  promptBn: string;
  promptEn: string;
}

export const PLAN_META = {
  company: 'GovShield AI Technologies',
  tagline: {
    bn: 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য সার্বভৌম, মানব-অনুমোদিত সাইবার প্রতিরক্ষা',
    en: 'Sovereign, Human-Authorized Cyber Defense for Critical Infrastructure',
  },
  version: { bn: 'সংস্করণ ১.০ · ১২ ডিসেম্বর ২০২৬', en: 'Version 1.0 · 12 December 2026' },
  scope: { bn: 'ধাপ ০ → ধাপ ৮ (২৪ মাস)', en: 'Phase 0 → Phase 8 (24 Months)' },
};

export const SNAPSHOT_ROWS: SnapshotRow[] = [
  {
    id: 'company',
    topic: { bn: 'কোম্পানি', en: 'Company' },
    decision: { bn: 'GovShield AI Technologies', en: 'GovShield AI Technologies' },
  },
  {
    id: 'model',
    topic: { bn: 'মডেল', en: 'Business Model' },
    decision: {
      bn: 'On-prem / air-gapped B2G + B2B সাবস্ক্রিপশন + Managed SOC',
      en: 'On-prem / air-gapped B2G + B2B Subscription + Managed SOC',
    },
  },
  {
    id: 'stack',
    topic: { bn: 'কোর স্ট্যাক', en: 'Core Stack' },
    decision: {
      bn: 'Go (agent, ingest) + Python (API, rule engine, AI) + Next.js (UI)',
      en: 'Go (agent, ingest) + Python (API, rule engine, AI) + Next.js (UI)',
    },
  },
  {
    id: 'deployment',
    topic: { bn: 'ডিপ্লয়মেন্ট', en: 'Deployment' },
    decision: {
      bn: 'ফেজ ১: VM/Docker Compose → ফেজ ২: Helm/K8s',
      en: 'Phase 1: VM/Docker Compose → Phase 2: Helm/K8s',
    },
  },
  {
    id: 'website',
    topic: { bn: 'ওয়েবসাইট', en: 'Corporate Site' },
    decision: {
      bn: 'বাইলিঙ্গুয়াল (/bn ডিফল্ট, /en), লাইট ও ডার্ক সার্বভৌম থিম, self-host',
      en: 'Bilingual (/bn default, /en), dual light/dark sovereign theme, self-hosted',
    },
  },
  {
    id: 'pilots',
    topic: { bn: 'পাইলট', en: 'Pilots' },
    decision: {
      bn: 'ব্যাংক (রেভিনিউ) + সরকারি (রেফারেন্স) সমান্তরাল',
      en: 'Banking (Revenue) + Government (Reference) in parallel',
    },
  },
  {
    id: 'team',
    topic: { bn: 'টিম', en: 'Team Size' },
    decision: { bn: '৫ জন থেকে শুরু → ৮ জন (মাস ১২)', en: 'Start with 5 → Scale to 8 (Month 12)' },
  },
  {
    id: 'target',
    topic: { bn: 'টার্গেট', en: 'Commercial Target' },
    decision: {
      bn: 'মাস ১২-এ প্রথম পেইড কন্ট্রাক্ট, মাস ২৪-এ আঞ্চলিক উপস্থিতি',
      en: 'First paid contract by Month 12, regional footprint by Month 24',
    },
  },
];

export const ADRS: AdrItem[] = [
  {
    id: 'ADR-001',
    code: 'ADR 001',
    title: { bn: 'ভাষা বিভাজন (Language Split)', en: 'Polyglot Runtime Split' },
    decision: {
      bn: 'Go (agent/ingest) + Python (API/rule engine/AI)',
      en: 'Go (agent/ingest) + Python (API/rule engine/AI)',
    },
    rationale: {
      bn: 'Go-তে কম মেমোরি ও eBPF দক্ষতা (টার্গেট: <২% CPU, <১০০MB RAM); Python-এ দ্রুত Sigma রুল ও লোকাল LLM ইন্টিগ্রেশন।',
      en: 'Go delivers low-footprint eBPF & high-EPS ingestion (<2% CPU, <100MB RAM target); Python accelerates Sigma rule evaluation and local LLM integration.',
    },
  },
  {
    id: 'ADR-002',
    code: 'ADR 002',
    title: { bn: 'ইভেন্ট বাস (Event Bus)', en: 'Event Streaming Bus' },
    decision: {
      bn: 'NATS JetStream (Kafka-এর বিকল্প, কম ফুটপ্রিন্ট)',
      en: 'NATS JetStream (lightweight alternative to Kafka)',
    },
    rationale: {
      bn: 'এয়ার-গ্যাপড ও অন-প্রেম VM-এ সহজ অপারেশন, per-tenant সাবজেক্ট আইসোলেশন ও ব্যাকপ্রেশার সাপোর্ট।',
      en: 'Minimal operational footprint in air-gapped on-prem VMs with per-tenant subject isolation, at-least-once delivery, and backpressure.',
    },
  },
  {
    id: 'ADR-003',
    code: 'ADR 003',
    title: { bn: 'স্টোরেজ আর্কিটেকচার (Storage)', en: 'Polyglot Storage Layer' },
    decision: {
      bn: 'PostgreSQL + TimescaleDB + MinIO',
      en: 'PostgreSQL + TimescaleDB + MinIO',
    },
    rationale: {
      bn: 'PostgreSQL-এ কনফিগ ও WORM অডিট লগ, TimescaleDB-তে টাইম-সিরিজ ইভেন্ট কম্প্রেশন এবং MinIO-তে PCAP ও ফরেনসিক আর্টিফ্যাক্ট।',
      en: 'PostgreSQL for RBAC & WORM audit logs, TimescaleDB for compressed telemetry retention, and MinIO for raw reports, PCAPs, and artifacts.',
    },
  },
  {
    id: 'ADR-004',
    code: 'ADR 004',
    title: { bn: 'আইডেন্টিটি ও অ্যাক্সেস (Identity)', en: 'Identity & Access Control' },
    decision: {
      bn: 'Keycloak (OIDC), RBAC + ABAC, 2FA',
      en: 'Keycloak (OIDC), RBAC + ABAC, 2FA',
    },
    rationale: {
      bn: 'সরকারি ও ব্যাংকিং SSO কমপ্লায়েন্স, মাল্টি-টেন্যান্ট আইসোলেশন এবং সব মিউটেশনে অডিট লগ।',
      en: 'Sovereign on-prem OIDC/SSO with strict role/attribute access control, 2FA enforcement, and immutable mutation auditing.',
    },
  },
  {
    id: 'ADR-005',
    code: 'ADR 005',
    title: { bn: 'ডিপ্লয়মেন্ট ও এয়ার-গ্যাপ', en: 'Deployment & Air-Gap Packaging' },
    decision: {
      bn: 'VM/Compose → Helm/K8s; সাইনড এয়ার-গ্যাপ বান্ডল',
      en: 'VM/Compose → Helm/K8s; signed air-gap installer bundle',
    },
    rationale: {
      bn: 'ফেজ ১ পাইলটে দ্রুত ডিপ্লয়মেন্ট এবং এন্টারপ্রাইজ স্কেলে ৩-নোড HA ক্লাস্টার ও অফলাইন লাইসেন্সিং।',
      en: 'Fast Phase 1 pilot rollouts transitioning cleanly to 3-node HA Helm clusters with cosign-verified offline bundles.',
    },
  },
];

export const HARDENING_ITEMS: HardeningItem[] = [
  {
    id: 'h-ha',
    domain: { bn: 'HA (হাই অ্যাভেইলেবিলিটি)', en: 'High Availability' },
    deliverable: {
      bn: '৩-নোড ক্লাস্টার, NATS/Postgres রেপ্লিকেশন, লোড ব্যালেন্সিং',
      en: '3-node cluster, NATS/Postgres replication, load balancing',
    },
  },
  {
    id: 'h-dr',
    domain: { bn: 'ব্যাকআপ ও DR', en: 'Backup & DR' },
    deliverable: {
      bn: 'স্বয়ংক্রিয় ব্যাকআপ, RPO ≤ ১৫ মিনিট, RTO ≤ ১ ঘণ্টা, DR ড্রিল',
      en: 'Automated backups, RPO ≤ 15 min, RTO ≤ 1 hour, live DR drill',
    },
  },
  {
    id: 'h-upg',
    domain: { bn: 'আপগ্রেড', en: 'Upgrades' },
    deliverable: {
      bn: 'জিরো-ডাউনটাইম, ভার্সনড মাইগ্রেশন, এক-ক্লিক রোলব্যাক',
      en: 'Zero-downtime upgrades, versioned migrations, one-click rollback',
    },
  },
  {
    id: 'h-sc',
    domain: { bn: 'সাপ্লাই চেইন', en: 'Supply Chain' },
    deliverable: {
      bn: 'cosign সাইনড ইমেজ, SBOM (Syft), Trivy স্ক্যান, reproducible build',
      en: 'cosign-signed images, Syft SBOM, Trivy scans, reproducible builds',
    },
  },
  {
    id: 'h-ag',
    domain: { bn: 'এয়ার-গ্যাপ', en: 'Air-Gap Delivery' },
    deliverable: {
      bn: 'অফলাইন ইনস্টলার বান্ডল, সাইনড অফলাইন লাইসেন্স, telemetry opt-in',
      en: 'Offline installer bundle, signed offline license, opt-in telemetry',
    },
  },
  {
    id: 'h-perf',
    domain: { bn: 'পারফরম্যান্স', en: 'Performance' },
    deliverable: {
      bn: '৫k EPS সাসটেইনড, ১০k EPS বার্স্ট (টার্গেট), লোড রিপোর্ট',
      en: '5k EPS sustained, 10k EPS burst target, formal load test report',
    },
  },
  {
    id: 'h-sec',
    domain: { bn: 'সিকিউরিটি', en: 'Security Hardening' },
    deliverable: {
      bn: 'SAST/DAST, secrets (Vault/SOPS), CIS হার্ডেনিং',
      en: 'SAST/DAST pipelines, Vault/SOPS secrets, CIS benchmark hardening',
    },
  },
];

export const PHASES: PhaseDefinition[] = [
  {
    id: 'P0',
    code: 'P0',
    title: { bn: 'ধাপ ০ — কোম্পানি ও আইনি ভিত্তি', en: 'Phase 0 — Company & Legal Foundation' },
    timeframe: { bn: 'মাস ০–১', en: 'Months 0–1' },
    startMonth: 0,
    endMonth: 1,
    summary: {
      bn: 'কোম্পানি নিবন্ধন, ব্র্যান্ডিং, ব্যাংকিং, আইপি অ্যাসাইনমেন্ট ও গ্রান্ট প্রস্তুতি।',
      en: 'Corporate incorporation, branding, banking, IP assignment, and startup grant alignment.',
    },
    gate: {
      bn: 'গেট: RJSC সার্টিফিকেট, TIN/BIN, কর্পোরেট ব্যাংক অ্যাকাউন্ট সচল।',
      en: 'Gate: RJSC certificate, TIN/BIN, and operational corporate bank account.',
    },
    tasks: [
      {
        id: 'p0-brand',
        title: {
          bn: 'ব্র্যান্ড ফাইনাল: নাম, লোগো, ডোমেইন (govshield.ai / .com.bd), info@ ইমেইল',
          en: 'Finalize brand: name, logo, domains (govshield.ai / .com.bd), info@ email',
        },
      },
      {
        id: 'p0-rjsc',
        title: {
          bn: 'RJSC Private Limited Company নিবন্ধন — নাম ছাড়পত্র, MOA/AOA, TIN, BIN',
          en: 'RJSC Private Limited registration — name clearance, MOA/AOA, TIN, BIN',
        },
      },
      {
        id: 'p0-bank',
        title: {
          bn: 'কর্পোরেট ব্যাংক অ্যাকাউন্ট ও অ্যাকাউন্টিং সেটআপ',
          en: 'Corporate bank account and accounting setup',
        },
      },
      {
        id: 'p0-basis',
        title: { bn: 'BASIS সদস্যপদ আবেদন', en: 'BASIS membership application' },
      },
      {
        id: 'p0-tm',
        title: {
          bn: 'ট্রেডমার্ক নিবন্ধন (DPDT) — নাম ও লোগো',
          en: 'Trademark registration (DPDT) — brand name and logo',
        },
      },
      {
        id: 'p0-legal',
        title: {
          bn: 'প্রাইভেসি পলিসি, ToS, NDA ও রেসপন্সিবল ডিসক্লোজার পলিসি',
          en: 'Privacy Policy, ToS, NDA, and Responsible Disclosure Policy',
        },
      },
      {
        id: 'p0-ip',
        title: {
          bn: 'ফাউন্ডার এগ্রিমেন্ট + IP অ্যাসাইনমেন্ট (ভবিষ্যৎ হোল্ডিং কোম্পানির জন্য জরুরি)',
          en: 'Founder agreement + IP assignment (essential for future holding structure)',
        },
      },
      {
        id: 'p0-grant',
        title: {
          bn: 'ICT Division Startup Grant / Startup Bangladesh-এর চলতি সাইকেল ও ডেডলাইন যাচাই',
          en: 'Verify ICT Division Startup Grant / Startup Bangladesh active cycle & deadlines',
        },
      },
    ],
  },
  {
    id: 'P1',
    code: 'P1',
    title: { bn: 'ধাপ ১ — কর্পোরেট ওয়েবসাইট', en: 'Phase 1 — Corporate Website' },
    timeframe: { bn: 'মাস ১', en: 'Month 1' },
    startMonth: 1,
    endMonth: 2,
    summary: {
      bn: 'বাইলিঙ্গুয়াল (/bn ও /en), ডার্ক সিকিউরিটি থিম, শূন্য-CDN সেলফ-হোস্টেড কর্পোরেট ওয়েবসাইট।',
      en: 'Bilingual (/bn default & /en), dark security theme, zero-CDN self-hosted corporate website.',
    },
    gate: {
      bn: 'গেট: লাইভ URL, Lighthouse Performance/Accessibility ≥ ৯০, মোবাইল-ফার্স্ট যাচাই।',
      en: 'Gate: Live URL, Lighthouse Performance/Accessibility ≥ 90, mobile-first verified.',
    },
    tasks: [
      {
        id: 'p1-routes',
        title: {
          bn: 'Next.js + Tailwind, TypeScript; /bn (ডিফল্ট) ও /en রুট, হেডার টগল',
          en: 'Next.js + Tailwind, TypeScript; /bn (default) & /en routes with header toggle',
        },
      },
      {
        id: 'p1-sections',
        title: {
          bn: 'সেকশন: Hero → ট্রাস্ট ব্যাজ → Threat Landscape → ৪ মডিউল → Air-gapped আর্কিটেকচার → Who We Serve → Pricing → Trust Pillars → Team → Contact → Footer',
          en: 'Sections: Hero → Trust Badges → Threat Landscape → 4 Modules → Air-gapped Arch → Who We Serve → Pricing → Trust Pillars → Team → Contact → Footer',
        },
      },
      {
        id: 'p1-contact',
        title: {
          bn: 'আসল কন্টাক্ট ফর্ম: zod ভ্যালিডেশন + honeypot + রেট লিমিট + SMTP',
          en: 'Production contact form: zod validation + honeypot + rate limiting + SMTP',
        },
      },
      {
        id: 'p1-fonts',
        title: {
          bn: 'শূন্য-CDN ফন্ট স্ট্যাক (Hind Siliguri / Plus Jakarta Sans / JetBrains Mono); air-gapped .woff2 ফাইল বান্ডলিং প্রক্রিয়াধীন',
          en: 'Zero-CDN CSS font stack (Hind Siliguri / Plus Jakarta Sans / JetBrains Mono); self-hosted .woff2 binary bundling pending',
        },
      },
      {
        id: 'p1-seo',
        title: {
          bn: 'SEO: hreflang, Organization JSON-LD, sitemap, robots, OG ইমেজ; WCAG AA; reduced-motion',
          en: 'SEO: hreflang, Organization JSON-LD, sitemap, robots, OG images; WCAG AA; reduced-motion',
        },
      },
      {
        id: 'p1-legal',
        title: {
          bn: 'আইনি পেজ: /privacy ও /terms প্রকাশ',
          en: 'Publish legal pages: /privacy and /terms',
        },
      },
    ],
  },
  {
    id: 'P2',
    code: 'P2',
    title: { bn: 'ধাপ ২ — এন্টারপ্রাইজ আর্কিটেকচার ও ফাউন্ডেশন', en: 'Phase 2 — Enterprise Architecture & Foundation' },
    timeframe: { bn: 'মাস ১–২', en: 'Months 1–2' },
    startMonth: 1,
    endMonth: 3,
    summary: {
      bn: 'ADR ০০১–০০৫, STRIDE থ্রেট মডেল, ইভেন্ট স্কিমা v0, RBAC ম্যাট্রিক্স, মনোরিপো ও ডেভ Compose।',
      en: 'ADR 001–005, STRIDE threat model, Event Schema v0, RBAC matrix, monorepo, and Dev Compose.',
    },
    gate: {
      bn: 'গেট: আর্কিটেকচার রিভিউ পাস, থ্রেট মডেল সাইন-অফ, docker compose up-এ সব সার্ভিস সচল।',
      en: 'Gate: Architecture review passed, threat model signed off, all services live via docker compose up.',
    },
    tasks: [
      {
        id: 'p2-adrs',
        title: {
          bn: 'ADR 001–005 চূড়ান্ত অনুমোদন (Go/Python, NATS, Postgres+Timescale+MinIO, Keycloak, Air-gap)',
          en: 'Approve ADRs 001–005 (Go/Python, NATS, Postgres+Timescale+MinIO, Keycloak, Air-gap)',
        },
      },
      {
        id: 'p2-stride',
        title: {
          bn: 'STRIDE থ্রেট মডেল — agent, ingest, engine, API, UI, AI সার্ভিস',
          en: 'STRIDE threat model — agent, ingest, rule engine, API, UI, and AI service',
        },
      },
      {
        id: 'p2-schema',
        title: {
          bn: 'ইভেন্ট স্কিমা v0 (JSON Schema) — সব সার্ভিসের একক চুক্তি; পরে Protobuf',
          en: 'Event Schema v0 (JSON Schema) — unified service contract; future Protobuf migration',
        },
      },
      {
        id: 'p2-rbac',
        title: {
          bn: 'ডেটা মডেল ও RBAC ম্যাট্রিক্স (role × resource × action)',
          en: 'Data model & RBAC matrix (role × resource × action)',
        },
      },
      {
        id: 'p2-monorepo',
        title: {
          bn: 'মনোরিপো স্ক্যাফোল্ড ও ডেভ Compose (Postgres+Timescale, NATS, Keycloak, MinIO)',
          en: 'Monorepo scaffold & Dev Compose (Postgres+Timescale, NATS, Keycloak, MinIO)',
        },
      },
      {
        id: 'p2-ci',
        title: {
          bn: 'CI পাইপলাইন: lint, unit test, build, container scan; কোড স্ট্যান্ডার্ড ও ব্রাঞ্চ নীতি',
          en: 'CI pipeline: lint, unit tests, build, container scan; coding standards & branch policies',
        },
      },
    ],
  },
  {
    id: 'P3',
    code: 'P3',
    title: { bn: 'ধাপ ৩ — কোর প্ল্যাটফর্ম', en: 'Phase 3 — Core Platform (3.1–3.7)' },
    timeframe: { bn: 'মাস ২–৫', en: 'Months 2–5' },
    startMonth: 2,
    endMonth: 6,
    summary: {
      bn: 'Endpoint Agent (Go+eBPF), Ingest (NATS), Sigma Rule Engine, Storage, FastAPI, SOC Dashboard ও লোকাল AI সার্ভিস।',
      en: 'Endpoint Agent (Go+eBPF), Ingest (NATS), Sigma Rule Engine, Storage, FastAPI, SOC Dashboard, and Local AI Service.',
    },
    gate: {
      bn: 'গেট: E2E টেস্ট পাস, ১৫টি রুল ভ্যালিডেটেড, ৩টি অ্যাটাক সিনারিও ডেমো (ডিফেসমেন্ট / র‍্যানসমওয়্যার / ব্রুটফোর্স→ল্যাটারাল)।',
      en: 'Gate: E2E tests passing, 15 Sigma rules validated, 3 live attack scenario demos (Defacement / Ransomware / Bruteforce→Lateral).',
    },
    tasks: [
      {
        id: 'p3-agent',
        subModule: { bn: '৩.১ Endpoint Agent (Go + eBPF)', en: '3.1 Endpoint Agent (Go + eBPF)' },
        title: {
          bn: 'ফাইল ইন্টিগ্রিটি, প্রসেস এক্সিকিউশন, নেটওয়ার্ক কালেক্টর, রিং বাফার, mTLS, CPU <২%, RAM <১০০MB (Ubuntu/RHEL আগে)',
          en: 'FIM, process & network collectors, local ring buffer store-and-forward, mTLS, signed auto-update, CPU <2%, RAM <100MB',
        },
      },
      {
        id: 'p3-ingest',
        subModule: { bn: '৩.২ Ingest (Go + NATS)', en: '3.2 Ingest (Go + NATS)' },
        title: {
          bn: 'per-tenant subject, at-least-once, backpressure, স্কিমা ভ্যালিডেশন, অ্যাসেট ম্যাপিং, IOC ম্যাচ, ডিডুপ্লিকেশন',
          en: 'Per-tenant subjects, at-least-once delivery, backpressure, schema validation, asset mapping, IOC matching, deduplication',
        },
      },
      {
        id: 'p3-rules',
        subModule: { bn: '৩.৩ Rule Engine (Python)', en: '3.3 Rule Engine (Python)' },
        title: {
          bn: 'Sigma-সামঞ্জস্যপূর্ণ নিয়ম, ১৫+ ডিটেকশন, MITRE ATT&CK ম্যাপিং, কোরিলেশন, সাপ্রেশন, YAML এডিটর + ভার্সনিং',
          en: 'Sigma-compatible engine, 15+ detections, MITRE ATT&CK mapping, correlation, suppression, severity scoring, YAML editor + versioning',
        },
      },
      {
        id: 'p3-storage',
        subModule: { bn: '৩.৪ Storage', en: '3.4 Storage' },
        title: {
          bn: 'PostgreSQL (কনফিগ/RBAC/WORM অডিট লগ), TimescaleDB (কম্প্রেশন ও রিটেনশন), MinIO (রিপোর্ট, PCAP, আর্টিফ্যাক্ট)',
          en: 'PostgreSQL (config, RBAC, WORM audit logs), TimescaleDB (compression & retention), MinIO (reports, PCAP, artifacts)',
        },
      },
      {
        id: 'p3-api',
        subModule: { bn: '৩.৫ API (FastAPI)', en: '3.5 API (FastAPI)' },
        title: {
          bn: 'OIDC/SSO, RBAC/ABAC, OpenAPI ৩, রেট লিমিট, প্রতি-টেন্যান্ট আইসোলেশন, সব মিউটেশন অডিট-লগড',
          en: 'OIDC/SSO, RBAC/ABAC, OpenAPI 3, rate limiting, per-tenant isolation, all mutations audit-logged',
        },
      },
      {
        id: 'p3-dashboard',
        subModule: { bn: '৩.৬ Dashboard (Next.js)', en: '3.6 Dashboard (Next.js)' },
        title: {
          bn: 'Overview/War Room · Assets · Alerts · Incident Detail · ATT&CK Matrix · Reports · Admin/RBAC · Settings (bn/en)',
          en: 'War Room · Assets · Alerts · Incident Timeline · ATT&CK Matrix · Reports · Admin/RBAC · Settings (bn/en toggle)',
        },
      },
      {
        id: 'p3-ai',
        subModule: { bn: '৩.৭ AI সার্ভিস', en: '3.7 AI Service' },
        title: {
          bn: 'লোকাল inference (vLLM/Ollama), শূন্য আউটবাউন্ড কল, টেমপ্লেট ফলব্যাক, বাইলিঙ্গুয়াল ফরেনসিক রিপোর্ট ও অডিট',
          en: 'Local inference (vLLM/Ollama), zero outbound calls, template fallback on timeout, bilingual forensic reports & audit',
        },
      },
    ],
  },
  {
    id: 'P4',
    code: 'P4',
    title: { bn: 'ধাপ ৪ — হার্ডেনিং ও এন্টারপ্রাইজ রেডিনেস', en: 'Phase 4 — Hardening & Enterprise Readiness' },
    timeframe: { bn: 'মাস ৫–৭', en: 'Months 5–7' },
    startMonth: 5,
    endMonth: 7,
    summary: {
      bn: '৩-নোড HA ক্লাস্টার, RPO ≤ ১৫মি / RTO ≤ ১ঘ DR, cosign SBOM, অফলাইন এয়ার-গ্যাপ বান্ডল ও ৫k–১০k EPS লোড টেস্ট।',
      en: '3-node HA clusters, RPO ≤ 15m / RTO ≤ 1h DR, cosign SBOM, air-gap offline bundles, and 5k–10k EPS load validation.',
    },
    gate: {
      bn: 'গেট: লোড টেস্ট রিপোর্ট, পেন-টেস্ট ফিক্স, রিলিজ চেকলিস্ট পাস।',
      en: 'Gate: Load test report verified, pen-test findings remediated, release checklist passed.',
    },
    tasks: [
      {
        id: 'p4-ha',
        title: {
          bn: 'HA: ৩-নোড ক্লাস্টার, NATS/Postgres রেপ্লিকেশন ও লোড ব্যালেন্সিং',
          en: 'HA: 3-node cluster, NATS/Postgres replication, and load balancing',
        },
      },
      {
        id: 'p4-dr',
        title: {
          bn: 'ব্যাকআপ/DR: স্বয়ংক্রিয় ব্যাকআপ, RPO ≤ ১৫ মিনিট, RTO ≤ ১ ঘণ্টা, DR ড্রিল',
          en: 'Backup/DR: Automated backups, RPO ≤ 15 min, RTO ≤ 1 hour, DR drill completed',
        },
      },
      {
        id: 'p4-upgrade',
        title: {
          bn: 'আপগ্রেড: জিরো-ডাউনটাইম, ভার্সনড মাইগ্রেশন, এক-ক্লিক রোলব্যাক',
          en: 'Upgrades: Zero-downtime deployment, versioned migrations, one-click rollback',
        },
      },
      {
        id: 'p4-supply',
        title: {
          bn: 'সাপ্লাই চেইন: cosign সাইনড ইমেজ, SBOM (Syft), Trivy স্ক্যান, reproducible build',
          en: 'Supply chain: cosign-signed images, Syft SBOM, Trivy scans, reproducible builds',
        },
      },
      {
        id: 'p4-airgap',
        title: {
          bn: 'এয়ার-গ্যাপ: অফলাইন ইনস্টলার বান্ডল, সাইনড অফলাইন লাইসেন্স, telemetry opt-in',
          en: 'Air-gap: Offline installer bundle, signed offline license, opt-in telemetry',
        },
      },
      {
        id: 'p4-perf',
        title: {
          bn: 'পারফরম্যান্স ও সিকিউরিটি: ৫k EPS সাসটেইনড / ১০k বার্স্ট, SAST/DAST, Vault/SOPS, CIS হার্ডেনিং',
          en: 'Performance & Security: 5k sustained / 10k burst EPS report, SAST/DAST, Vault/SOPS, CIS hardening',
        },
      },
    ],
  },
  {
    id: 'P5',
    code: 'P5',
    title: { bn: 'ধাপ ৫ — কমপ্লায়েন্স ও সার্টিফিকেশন', en: 'Phase 5 — Compliance & Certification' },
    timeframe: { bn: 'মাস ৭–৯', en: 'Months 7–9' },
    startMonth: 7,
    endMonth: 9,
    summary: {
      bn: 'ISO/IEC 27001 ISMS অডিট (Stage 1 ও Stage 2), থার্ড-পার্টি VAPT এবং ডেটা রেসিডেন্সি অ্যাটেস্টেশন।',
      en: 'ISO/IEC 27001 ISMS certification (Stage 1 & 2), third-party VAPT clearance, and data residency attestation.',
    },
    gate: {
      bn: 'গেট: ISO 27001 সার্টিফিকেট + VAPT ক্লিয়ারেন্স রিপোর্ট।',
      en: 'Gate: ISO 27001 certificate awarded + third-party VAPT clearance report.',
    },
    tasks: [
      {
        id: 'p5-iso',
        title: {
          bn: 'ISO/IEC 27001 ISMS: স্কোপ, রিস্ক রেজিস্টার, পলিসি সেট, ইন্টারনাল অডিট, Stage 1 ও Stage 2 অডিট',
          en: 'ISO/IEC 27001 ISMS: scope, risk register, policy suite, internal audit, Stage 1 & Stage 2 certification audits',
        },
      },
      {
        id: 'p5-vapt',
        title: {
          bn: 'থার্ড-পার্টি VAPT — ফিক্স ও রিটেস্ট, পাবলিক সার্টিফিকেট',
          en: 'Third-party VAPT — remediation, retest, and public clearance certificate',
        },
      },
      {
        id: 'p5-attest',
        title: {
          bn: 'Data residency ও air-gap অ্যাটেস্টেশন ডকুমেন্ট',
          en: 'Data residency and air-gap attestation documentation',
        },
      },
      {
        id: 'p5-runbook',
        title: {
          bn: 'ইনসিডেন্ট রেসপন্স রানবুক ও BC/DR পলিসি',
          en: 'Incident Response runbooks and BC/DR policy documentation',
        },
      },
    ],
  },
  {
    id: 'P6',
    code: 'P6',
    title: { bn: 'ধাপ ৬ — পাইলট ডিপ্লয়মেন্ট', en: 'Phase 6 — Parallel Pilot Deployments' },
    timeframe: { bn: 'মাস ৮–১২', en: 'Months 8–12' },
    startMonth: 8,
    endMonth: 12,
    summary: {
      bn: 'ব্যাংক পাইলট (রেভিনিউ ট্র্যাক) এবং সরকারি পাইলট (BDCCL / BGD e-GOV CIRT রেফারেন্স ট্র্যাক) সমান্তরাল বাস্তবায়ন।',
      en: 'Parallel Bank Pilot (revenue track) and Government Pilot (BDCCL / BGD e-GOV CIRT reference track).',
    },
    gate: {
      bn: 'গেট: সাইনড পাইলট সাকসেস রিপোর্ট + কেস স্টাডি।',
      en: 'Gate: Signed pilot success report + publishable case study.',
    },
    tasks: [
      {
        id: 'p6-bank-poc',
        subModule: { bn: 'ব্যাংক পাইলট (রেভিনিউ)', en: 'Bank Pilot (Revenue)' },
        title: {
          bn: 'ল্যাব → নন-ক্রিটিক্যাল প্রোডাকশন সাবসেট; ৩০–৬০ দিনের PoC, NDA ও ডেটা প্রসেসিং চুক্তি',
          en: 'Lab → non-critical production subset; 30–60 day PoC with NDA & DPA',
        },
      },
      {
        id: 'p6-bank-kpi',
        subModule: { bn: 'ব্যাংক পাইলট (রেভিনিউ)', en: 'Bank Pilot (Revenue)' },
        title: {
          bn: 'সাকসেস মেট্রিক প্রমাণ: MTTD, MTTR, ফলস-পজিটিভ রেট, কভারেজ',
          en: 'Validate success metrics: MTTD, MTTR, false-positive rate, and endpoint coverage',
        },
      },
      {
        id: 'p6-gov-poc',
        subModule: { bn: 'সরকারি পাইলট (রেফারেন্স)', en: 'Government Pilot (Reference)' },
        title: {
          bn: 'BDCCL / BGD e-GOV CIRT-এর সঙ্গে PoC, সিকিউরিটি ক্লিয়ারেন্স ও অন-সাইট ইনস্টলেশন',
          en: 'PoC with BDCCL / BGD e-GOV CIRT, security clearance, and on-site installation',
        },
      },
      {
        id: 'p6-gov-drill',
        subModule: { bn: 'সরকারি পাইলট (রেফারেন্স)', en: 'Government Pilot (Reference)' },
        title: {
          bn: 'জয়েন্ট ইনসিডেন্ট-রেসপন্স ড্রিল ও সাইনড সাকসেস রিপোর্ট',
          en: 'Joint incident-response drill and signed pilot success report',
        },
      },
    ],
  },
  {
    id: 'P7',
    code: 'P7',
    title: { bn: 'ধাপ ৭ — বাণিজ্যিকিকরণ', en: 'Phase 7 — Commercialization' },
    timeframe: { bn: 'মাস ১০–১৫', en: 'Months 10–15' },
    startMonth: 10,
    endMonth: 15,
    summary: {
      bn: 'B2G/B2B প্রাইসিং, টেন্ডার প্যাক, ২৪×৭ SLA সাপোর্ট টিয়ার এবং পার্টনার/রিসেলার ইকোসিস্টেম।',
      en: 'B2G/B2B licensing & Managed SOC pricing, tender pack, 24×7 SLAs, and partner ecosystem.',
    },
    gate: {
      bn: 'গেট: প্রথম পেইড কন্ট্রাক্ট সাইনড।',
      en: 'Gate: First paid commercial contract signed.',
    },
    tasks: [
      {
        id: 'p7-pricing',
        title: {
          bn: 'প্রাইসিং মডেল: B2G বার্ষিক লাইসেন্স + AMC · per-node সাবস্ক্রিপশন · Managed SOC রিটেইনার',
          en: 'Pricing: B2G annual license + AMC · per-node subscription · Managed SOC retainer',
        },
      },
      {
        id: 'p7-tender',
        title: {
          bn: 'চুক্তি ও টেন্ডার প্যাক: RFQ টেমপ্লেট, ক্যাপাবিলিটি স্টেটমেন্ট, রেফারেন্স আর্কিটেকচার, ROI ক্যালকুলেটর',
          en: 'Contract & tender pack: RFQ template, capability statement, reference architecture, ROI calculator',
        },
      },
      {
        id: 'p7-sla',
        title: {
          bn: 'সাপোর্ট টিয়ার (Standard / Premium / 24×7) ও SLA কাঠামো',
          en: 'Support tiers (Standard / Premium / 24×7) and SLA commitments',
        },
      },
      {
        id: 'p7-partner',
        title: {
          bn: 'পার্টনার/রিসেলার মডেল, ট্রেনিং ও সার্টিফিকেশন প্রোগ্রাম',
          en: 'Partner/reseller model, customer training, and certification program',
        },
      },
    ],
  },
  {
    id: 'P8',
    code: 'P8',
    title: { bn: 'ধাপ ৮ — স্কেল ও গ্লোবাল', en: 'Phase 8 — Scale & Global Expansion' },
    timeframe: { bn: 'মাস ১৫–২৪', en: 'Months 15–24' },
    startMonth: 15,
    endMonth: 24,
    summary: {
      bn: 'আন্তর্জাতিক হোল্ডিং স্ট্রাকচার, GovShield Recon ও LLM-Guard, SOC 2 Type II, আঞ্চলিক বিস্তার ও Seed রাউন্ড।',
      en: 'Global holding entity, GovShield Recon & LLM-Guard modules, SOC 2 Type II, regional channels, and Seed round.',
    },
    gate: {
      bn: 'গেট: ARR টার্গেট অর্জন, দ্বিতীয় সার্টিফিকেশন সম্পন্ন।',
      en: 'Gate: ARR target achieved and second international certification completed.',
    },
    tasks: [
      {
        id: 'p8-holding',
        title: {
          bn: 'হোল্ডিং স্ট্রাকচার: সিঙ্গাপুর বা Delaware C-Corp, IP অ্যাসাইনমেন্ট, ট্রান্সফার প্রাইসিং',
          en: 'Holding structure: Singapore or Delaware C-Corp, IP assignment, transfer pricing',
        },
      },
      {
        id: 'p8-modules',
        title: {
          bn: 'বাকি মডিউল লঞ্চ: GovShield Recon (ASM) ও LLM-Guard',
          en: 'Launch expansion modules: GovShield Recon (ASM) and LLM-Guard',
        },
      },
      {
        id: 'p8-soc2',
        title: {
          bn: 'SOC 2 Type II ও আঞ্চলিক কমপ্লায়েন্স সার্টিফিকেশন',
          en: 'SOC 2 Type II and regional regulatory compliance',
        },
      },
      {
        id: 'p8-region',
        title: {
          bn: 'আঞ্চলিক সম্প্রসারণ: নেপাল, শ্রীলঙ্কা, উপসাগরীয় অঞ্চল — চ্যানেল পার্টনার',
          en: 'Regional expansion: Nepal, Sri Lanka, Gulf region via channel partners',
        },
      },
      {
        id: 'p8-seed',
        title: {
          bn: 'ইনভেস্টর রাউন্ড (Seed) ও কর্পোরেট গভর্নেন্স',
          en: 'Seed investor round and institutional board governance',
        },
      },
    ],
  },
];

export const KPI_GATES: KpiGate[] = [
  {
    id: 'G1',
    code: 'G1',
    targetMonth: { bn: 'মাস ১', en: 'Month 1' },
    monthIndex: 1,
    criteria: { bn: 'RJSC নিবন্ধন + কর্পোরেট ওয়েবসাইট লাইভ', en: 'RJSC incorporated + Corporate Website live' },
    linkedPhase: 'P0 / P1',
  },
  {
    id: 'G2',
    code: 'G2',
    targetMonth: { bn: 'মাস ২', en: 'Month 2' },
    monthIndex: 2,
    criteria: { bn: 'আর্কিটেকচার রিভিউ + STRIDE থ্রেট মডেল সাইন-অফ', en: 'Architecture review + STRIDE threat model sign-off' },
    linkedPhase: 'P2',
  },
  {
    id: 'G3',
    code: 'G3',
    targetMonth: { bn: 'মাস ৫', en: 'Month 5' },
    monthIndex: 5,
    criteria: { bn: '১৫টি Sigma রুল + ৩টি অ্যাটাক সিনারিও E2E পাস', en: '15 Sigma rules + 3 attack scenarios E2E verified' },
    linkedPhase: 'P3',
  },
  {
    id: 'G4',
    code: 'G4',
    targetMonth: { bn: 'মাস ৭', en: 'Month 7' },
    monthIndex: 7,
    criteria: { bn: '৫k–১০k EPS লোড টেস্ট + VAPT ফিক্স সম্পন্ন', en: '5k–10k EPS load test + VAPT remediation complete' },
    linkedPhase: 'P4',
  },
  {
    id: 'G5',
    code: 'G5',
    targetMonth: { bn: 'মাস ৯', en: 'Month 9' },
    monthIndex: 9,
    criteria: { bn: 'ISO/IEC 27001 সার্টিফিকেট অর্জন', en: 'ISO/IEC 27001 certificate awarded' },
    linkedPhase: 'P5',
  },
  {
    id: 'G6',
    code: 'G6',
    targetMonth: { bn: 'মাস ১২', en: 'Month 12' },
    monthIndex: 12,
    criteria: { bn: 'সাইনড পাইলট সাকসেস রিপোর্ট + প্রথম পেইড কন্ট্রাক্ট', en: 'Signed pilot report + First paid contract' },
    linkedPhase: 'P6 / P7',
  },
  {
    id: 'G7',
    code: 'G7',
    targetMonth: { bn: 'মাস ২৪', en: 'Month 24' },
    monthIndex: 24,
    criteria: { bn: 'ARR টার্গেট অর্জন + আঞ্চলিক চ্যানেল পার্টনার', en: 'ARR target achieved + Regional channel partners' },
    linkedPhase: 'P8',
  },
];

export const DAY30_CHECKLIST: Day30Item[] = [
  {
    id: 'd30-1',
    order: 1,
    title: { bn: 'ডোমেইন, ইমেইল, লোগো ফাইনাল', en: 'Finalize domain (govshield.ai / .com.bd), email & logo' },
    owner: { bn: 'CEO / Founder', en: 'CEO / Founder' },
    category: { bn: 'ব্র্যান্ড ও আইনি', en: 'Brand & Legal' },
  },
  {
    id: 'd30-2',
    order: 2,
    title: { bn: 'RJSC নাম ছাড়পত্র ও আবেদন দাখিল', en: 'Submit RJSC name clearance & incorporation filing' },
    owner: { bn: 'CEO / Founder', en: 'CEO / Founder' },
    category: { bn: 'আইনি ভিত্তি', en: 'Legal' },
  },
  {
    id: 'd30-3',
    order: 3,
    title: { bn: 'CTO নিয়োগ/চুক্তি নিশ্চিত', en: 'Confirm CTO appointment & founder IP agreement' },
    owner: { bn: 'CEO / Founder', en: 'CEO / Founder' },
    category: { bn: 'টিম', en: 'Team' },
  },
  {
    id: 'd30-4',
    order: 4,
    title: { bn: 'ওয়েবসাইট ডেভ শুরু (ধাপ ১)', en: 'Kick off bilingual corporate website build (Phase 1)' },
    owner: { bn: 'Frontend / DevOps', en: 'Frontend / DevOps' },
    category: { bn: 'ধাপ ১', en: 'Phase 1' },
  },
  {
    id: 'd30-5',
    order: 5,
    title: { bn: 'ADR ০০১–০০৫ খসড়া প্রস্তুত', en: 'Draft Architecture Decision Records (ADR 001–005)' },
    owner: { bn: 'CTO', en: 'CTO' },
    category: { bn: 'আর্কিটেকচার', en: 'Architecture' },
  },
  {
    id: 'd30-6',
    order: 6,
    title: { bn: 'STRIDE থ্রেট মডেল প্রথম সংস্করণ', en: 'Complete STRIDE Threat Model v1.0' },
    owner: { bn: 'CTO', en: 'CTO' },
    category: { bn: 'সিকিউরিটি', en: 'Security' },
  },
  {
    id: 'd30-7',
    order: 7,
    title: { bn: 'ডেভ এনভায়রনমেন্ট (Docker Compose) চালু', en: 'Bring up Dev Environment (Compose: Postgres, NATS, Keycloak, MinIO)' },
    owner: { bn: 'Backend / DevOps', en: 'Backend / DevOps' },
    category: { bn: 'ইনফ্রা', en: 'Infrastructure' },
  },
  {
    id: 'd30-8',
    order: 8,
    title: { bn: '৩টি ডিটেকশন রুল প্রোটোটাইপ', en: 'Prototype first 3 Sigma detection rules' },
    owner: { bn: 'Backend / AI', en: 'Backend / AI' },
    category: { bn: 'কোর ইঞ্জিন', en: 'Core Engine' },
  },
  {
    id: 'd30-9',
    order: 9,
    title: { bn: '২টি ব্যাংকের CISO-র সঙ্গে প্রাথমিক মিটিং', en: 'Conduct discovery meetings with 2 Bank CISOs' },
    owner: { bn: 'CEO / CTO', en: 'CEO / CTO' },
    category: { bn: 'পাইলট পাইপলাইন', en: 'Pilot Pipeline' },
  },
  {
    id: 'd30-10',
    order: 10,
    title: { bn: 'ICT Division / Startup Bangladesh-এর চলতি সাইকেল যাচাই', en: 'Verify ICT Division / Startup Bangladesh grant deadlines' },
    owner: { bn: 'CEO / Founder', en: 'CEO / Founder' },
    category: { bn: 'ফান্ডিং', en: 'Funding' },
  },
];

export const HIRING_STAGES: HiringStage[] = [
  {
    id: 'hire-m0',
    timeframe: { bn: 'মাস ০', en: 'Month 0' },
    role: { bn: 'CEO/Founder, CTO', en: 'CEO/Founder, CTO' },
    count: 2,
    note: { bn: 'ফাউন্ডিং নেতৃত্ব', en: 'Founding leadership' },
  },
  {
    id: 'hire-m1',
    timeframe: { bn: 'মাস ১–২', en: 'Months 1–2' },
    role: { bn: 'Backend/AI Engineer, Frontend/DevOps', en: 'Backend/AI Engineer, Frontend/DevOps' },
    count: 3,
    note: { bn: 'কোর ইঞ্জিনিয়ারিং স্কোয়াড (মোট ৫ জন)', en: 'Core engineering squad (reaches 5)' },
  },
  {
    id: 'hire-m3',
    timeframe: { bn: 'মাস ৩', en: 'Month 3' },
    role: { bn: 'Cyber Threat Analyst', en: 'Cyber Threat Analyst' },
    count: 1,
    note: { bn: 'Sigma রুল ও MITRE ATT&CK', en: 'Sigma rules & MITRE ATT&CK' },
  },
  {
    id: 'hire-m6',
    timeframe: { bn: 'মাস ৬', en: 'Month 6' },
    role: { bn: 'QA + Support Engineer', en: 'QA + Support Engineer' },
    count: 1,
    note: { bn: 'লোড টেস্ট, E2E ও পাইলট সাপোর্ট', en: 'Load testing, E2E & pilot support' },
  },
  {
    id: 'hire-m9',
    timeframe: { bn: 'মাস ৯', en: 'Month 9' },
    role: { bn: 'Sales/BD Manager', en: 'Sales / BD Manager' },
    count: 1,
    note: { bn: 'ব্যাংক ও B2G কন্ট্রাক্ট (মোট ৮ জন)', en: 'Bank & B2G commercial deals (reaches 8)' },
  },
  {
    id: 'hire-m12',
    timeframe: { bn: 'মাস ১২', en: 'Month 12' },
    role: { bn: 'Compliance Officer (পার্ট-টাইম)', en: 'Compliance Officer (Part-time)' },
    count: 1,
    note: { bn: 'ISO 27001 ও SOC 2 গভর্নেন্স', en: 'ISO 27001 & SOC 2 governance' },
  },
];

export const BUDGET_LINES: BudgetLine[] = [
  {
    id: 'b-payroll',
    category: { bn: 'পে-রোল (৫→৮ জন)', en: 'Payroll (5 → 8 team)' },
    year1MinLakh: 70,
    year1MaxLakh: 90,
    year2MinLakh: 120,
    year2MaxLakh: 160,
    year1Display: { bn: '৭০–৯০ লাখ ৳', en: '70–90 Lakh BDT' },
    year2Display: { bn: '১.২–১.৬ কোটি ৳', en: '1.2–1.6 Crore BDT' },
  },
  {
    id: 'b-infra',
    category: { bn: 'ল্যাব ও ইনফ্রা', en: 'Lab & Infrastructure' },
    year1MinLakh: 8,
    year1MaxLakh: 12,
    year2MinLakh: 15,
    year2MaxLakh: 20,
    year1Display: { bn: '৮–১২ লাখ ৳', en: '8–12 Lakh BDT' },
    year2Display: { bn: '১৫–২০ লাখ ৳', en: '15–20 Lakh BDT' },
  },
  {
    id: 'b-iso',
    category: { bn: 'ISO 27001 + VAPT', en: 'ISO 27001 + VAPT' },
    year1MinLakh: 15,
    year1MaxLakh: 25,
    year2MinLakh: 8,
    year2MaxLakh: 12,
    year1Display: { bn: '১৫–২৫ লাখ ৳', en: '15–25 Lakh BDT' },
    year2Display: { bn: '৮–১২ লাখ ৳', en: '8–12 Lakh BDT' },
  },
  {
    id: 'b-legal',
    category: { bn: 'আইনি, IP, কমপ্লায়েন্স', en: 'Legal, IP & Compliance' },
    year1MinLakh: 3,
    year1MaxLakh: 5,
    year2MinLakh: 5,
    year2MaxLakh: 8,
    year1Display: { bn: '৩–৫ লাখ ৳', en: '3–5 Lakh BDT' },
    year2Display: { bn: '৫–৮ লাখ ৳', en: '5–8 Lakh BDT' },
  },
  {
    id: 'b-sales',
    category: { bn: 'মার্কেটিং ও সেলস', en: 'Marketing & Sales' },
    year1MinLakh: 10,
    year1MaxLakh: 15,
    year2MinLakh: 25,
    year2MaxLakh: 40,
    year1Display: { bn: '১০–১৫ লাখ ৳', en: '10–15 Lakh BDT' },
    year2Display: { bn: '২৫–৪০ লাখ ৳', en: '25–40 Lakh BDT' },
  },
  {
    id: 'b-contingency',
    category: { bn: 'কন্টিনজেন্সি (১০%)', en: 'Contingency (10%)' },
    year1MinLakh: 10,
    year1MaxLakh: 15,
    year2MinLakh: 18,
    year2MaxLakh: 25,
    year1Display: { bn: '~১০–১৫ লাখ ৳', en: '~10–15 Lakh BDT' },
    year2Display: { bn: '~১৮–২৫ লাখ ৳', en: '~18–25 Lakh BDT' },
  },
];

export const BASELINE_RISKS: RiskItem[] = [
  {
    id: 'r-keyperson',
    title: { bn: 'কী-পার্সন নির্ভরতা', en: 'Key-Person Dependency' },
    impact: 'high',
    mitigation: {
      bn: 'ডকুমেন্টেশন, কোড রিভিউ, কাঠামোবদ্ধ জ্ঞান হস্তান্তর',
      en: 'Rigorous documentation, peer code reviews, structured knowledge transfer',
    },
    ownerRole: 'CTO',
  },
  {
    id: 'r-procurement',
    title: { bn: 'সরকারি প্রসিডিউরমেন্ট বিলম্ব', en: 'Government Procurement Delays' },
    impact: 'high',
    mitigation: {
      bn: 'ব্যাংক ট্র্যাক সমান্তরালে চালানো ও ব্রিজ কন্ট্রাক্ট',
      en: 'Run banking revenue track in parallel alongside bridge contracts',
    },
    ownerRole: 'CEO / BD',
  },
  {
    id: 'r-iso',
    title: { bn: 'ISO / VAPT সময়স্লিপ', en: 'ISO / VAPT Timeline Slip' },
    impact: 'medium',
    mitigation: {
      bn: 'মাস ৫ থেকেই ISMS ডকুমেন্টেশন ও ইন্টারনাল গ্যাপ অ্যাসেসমেন্ট শুরু',
      en: 'Initiate ISMS documentation and internal readiness checks from Month 5',
    },
    ownerRole: 'Compliance / CTO',
  },
  {
    id: 'r-incident',
    title: { bn: 'সিকিউরিটি ইনসিডেন্ট', en: 'Critical Security Incident' },
    impact: 'very_high',
    mitigation: {
      bn: 'STRIDE থ্রেট মডেল, থার্ড-পার্টি পেন-টেস্ট, রেসপন্স রানবুক ও সাইবার বীমা',
      en: 'STRIDE threat modeling, third-party pen-testing, IR runbooks, and cyber insurance',
    },
    ownerRole: 'CTO / Threat Analyst',
  },
  {
    id: 'r-cashflow',
    title: { bn: 'ক্যাশ ফ্লো চাপ', en: 'Cash Flow Pressure' },
    impact: 'high',
    mitigation: {
      bn: 'সরকারি/স্টার্টআপ গ্রান্ট + ব্যাংক পাইলট রেভিনিউ + ন্যূনতম ৬ মাসের রানওয়ে',
      en: 'ICT/Startup grants + bank pilot revenue + 6-month minimum runway discipline',
    },
    ownerRole: 'CEO',
  },
  {
    id: 'r-talent',
    title: { bn: 'সিকিউরিটি ট্যালেন্ট স্বল্পতা', en: 'Specialized Talent Scarcity' },
    impact: 'medium',
    mitigation: {
      bn: 'বিশ্ববিদ্যালয় ইন্টার্নশিপ পাইপলাইন ও রিমোট হায়ারিং',
      en: 'University internship pipeline and flexible remote engineering hiring',
    },
    ownerRole: 'CEO / CTO',
  },
];

export const ATTACK_SCENARIO_PRESETS: AttackScenarioPreset[] = [
  {
    key: 'defacement',
    mode: 'forensic_report',
    label: { bn: 'সিনারিও ১: ওয়েব ডিফেসমেন্ট', en: 'Scenario 1: Web Defacement' },
    subtitle: {
      bn: 'ধাপ ৩.৭ ডেমো · সরকারি পোর্টালে FIM অ্যালার্ট ও Nginx ওয়েবরুট পরিবর্তন',
      en: 'Phase 3.7 Demo · FIM alert & unauthorized Nginx webroot overwrite on govt portal',
    },
    promptBn:
      'GovShield eBPF Agent (Ubuntu 22.04, BGD-Portal-Node-02) থেকে হাই-সিভিয়ারিটি FIM অ্যালার্ট পাওয়া গেছে: /var/www/html/index.html ফাইলটি www-data প্রসেস (PID 4812, parent php-fpm) দ্বারা রাত ০২:১৪ BDT-এ পরিবর্তিত হয়েছে। একই সময়ে বহিরাগত IP 185.220.101.45 থেকে /uploads/shell.php-তে POST রিকোয়েস্ট শনাক্ত হয়েছে।',
    promptEn:
      'GovShield eBPF Agent (Ubuntu 22.04, BGD-Portal-Node-02) triggered a high-severity FIM alert: /var/www/html/index.html was modified at 02:14 BDT by process www-data (PID 4812, parent php-fpm). Concurrently, outbound reverse-shell probe and POST requests to /uploads/shell.php were correlated from external IP 185.220.101.45.',
  },
  {
    key: 'ransomware',
    mode: 'forensic_report',
    label: { bn: 'সিনারিও ২: র‍্যানসমওয়্যার এনক্রিপশন', en: 'Scenario 2: Ransomware Encryption' },
    subtitle: {
      bn: 'ধাপ ৩.৭ ডেমো · কোর ব্যাংকিং ল্যাবে দ্রুত ফাইল রিনেম ও ভলিউম শ্যাডো ডিলিশন',
      en: 'Phase 3.7 Demo · Rapid entropy spike & shadow backup wipe in banking lab',
    },
    promptBn:
      'ব্যাংক পাইলট সাবসেট (Core-App-RHEL-04)-এ eBPF প্রসেস ও ফাইল কালেক্টর ১২০ সেকেন্ডে ৮৪০টি ফাইল .locked এক্সটেনশনে রিনেম হতে দেখেছে। /tmp/.kworker বাইনারি থেকে `rm -rf /var/backups/pg_dump/*` কমান্ড চালানোর চেষ্টা ও উচ্চ ডিস্ক I/O বার্স্ট শনাক্ত হয়েছে।',
    promptEn:
      'Inside the Bank Pilot non-critical production subset (Core-App-RHEL-04), the GovShield eBPF collector observed 840 file renames to .locked within 120 seconds, launched by hidden binary /tmp/.kworker attempting `rm -rf /var/backups/pg_dump/*` with high-entropy writes.',
  },
  {
    key: 'bruteforce_lateral',
    mode: 'forensic_report',
    label: { bn: 'সিনারিও ৩: ব্রুটফোর্স → ল্যাটারাল মুভমেন্ট', en: 'Scenario 3: Bruteforce → Lateral Movement' },
    subtitle: {
      bn: 'ধাপ ৩.৭ ডেমো · SSH ব্রুটফোর্সের পর অভ্যন্তরীণ সাবনেটে পিভটিং ও ক্রেডেনশিয়াল ডাম্প',
      en: 'Phase 3.7 Demo · SSH credential stuffing followed by internal subnet pivoting',
    },
    promptBn:
      'DMZ Bastion হোস্টে ১২ মিনিটে ৪২০টি ব্যর্থ SSH লগইনের পর svc_backup অ্যাকাউন্টে সফল লগইন হয়েছে। এরপর ৩ মিনিটের মধ্যে ওই হোস্ট থেকে অভ্যন্তরীণ PostgreSQL সার্ভার (10.20.4.18:5432) ও MinIO পোর্ট (9000)-এ অস্বাভাবিক পোর্ট স্ক্যান ও SSH কী কপি শনাক্ত হয়েছে।',
    promptEn:
      'Following 420 failed SSH logins in 12 minutes on DMZ Bastion, account svc_backup authenticated successfully. Within 3 minutes, GovShield Network & Process collectors flagged anomalous internal subnet scanning toward PostgreSQL (10.20.4.18:5432) and MinIO (9000) alongside /home/svc_backup/.ssh/id_rsa exfiltration.',
  },
  {
    key: 'stride_agent_ingest',
    mode: 'stride_assessment',
    label: { bn: 'ধাপ ২ STRIDE: Agent ↔ NATS Ingest', en: 'Phase 2 STRIDE: Agent ↔ NATS Ingest' },
    subtitle: {
      bn: 'mTLS প্রতি-এজেন্ট সার্টিফিকেট, অফলাইন রিং বাফার ও মাল্টি-টেন্যান্ট সাবজেক্ট আইসোলেশন অডিট',
      en: 'Audit per-agent mTLS, local ring buffer tampering, and multi-tenant NATS isolation',
    },
    promptBn:
      'GovShield Endpoint Agent (Go + eBPF) এবং NATS JetStream Ingest লেয়ারের মধ্যে ডেটা প্রবাহের STRIDE থ্রেট মডেল তৈরি করুন। বিবেচ্য বিষয়: প্রতি-এজেন্ট mTLS সার্টিফিকেট রোটেশন, এয়ার-গ্যাপ নেটওয়ার্ক বিচ্ছিন্ন অবস্থায় লোকাল রিং বাফার সুরক্ষা, signed auto-update চেইন এবং per-tenant NATS সাবজেক্ট আইসোলেশন।',
    promptEn:
      'Perform a STRIDE threat model between the GovShield Endpoint Agent (Go + eBPF) and the NATS JetStream Ingest layer. Cover per-agent mTLS certificate rotation, local ring buffer tamper protection during air-gap disconnects, signed auto-update verification, and per-tenant NATS subject isolation.',
  },
  {
    key: 'gate_readiness',
    mode: 'gate_audit',
    label: { bn: 'KPI গেট অডিট (G1–G6 রেডিনেস)', en: 'KPI Gate Audit (G1–G6 Readiness)' },
    subtitle: {
      bn: 'মাস ১২ প্রথম পেইড কন্ট্রাক্ট ও ISO 27001 / ব্যাংক পাইলট প্রস্তুতি যাচাই',
      en: 'Evaluate readiness toward ISO 27001, parallel pilots, and Month 12 first paid contract',
    },
    promptBn:
      'GovShield AI Technologies-এর বর্তমান অগ্রগতি স্ন্যাপশট বিশ্লেষণ করে G1 (RJSC+ওয়েবসাইট) থেকে G6 (পাইলট+প্রথম পেইড কন্ট্রাক্ট) পর্যন্ত প্রধান বটলনেক, ৫k–১০k EPS লোড টেস্ট ও ISO 27001 ISMS প্রস্তুতির অগ্রাধিকার তালিকা তৈরি করুন।',
    promptEn:
      'Audit the current GovShield AI Technologies execution progress snapshot from Gate G1 (RJSC + Website) through Gate G6 (Signed Pilot + First Paid Contract). Identify critical-path bottlenecks for 5k–10k EPS load testing, ISO 27001 ISMS readiness, and BDCCL/Bank pilot sequencing.',
  },
];
