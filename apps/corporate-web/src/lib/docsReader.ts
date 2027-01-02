import fs from 'node:fs';
import path from 'node:path';

export type PublicDocCategory =
  | 'getting-started'
  | 'architecture'
  | 'guides'
  | 'security'
  | 'ai-governance'
  | 'compliance'
  | 'adr';

export interface PublicDocEntry {
  id: string;
  slug: string;
  relativePath: string;
  category: PublicDocCategory;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  audience: string;
  zoneScope: 'Z1 Public' | 'All-Zones Reference';
}

export interface LoadedPublicDoc extends PublicDocEntry {
  content: string;
  lineCount: number;
  wordCount: number;
  readTimeMin: number;
  sourceMode: 'repository_markdown' | 'summary_fallback';
  headings: Array<{ level: number; text: string; id: string }>;
}

/**
 * Curated Zone Z1 / Public-Safe technical documentation allowlist.
 * Restricted internal SOC playbooks, database migration credentials, and privileged
 * operator runbooks remain exclusively behind authenticated Console/Command portals.
 */
export const PUBLIC_DOCS_CATALOG: readonly PublicDocEntry[] = [
  {
    id: 'readme',
    slug: 'readme',
    relativePath: 'README.md',
    category: 'getting-started',
    titleEn: 'GovShield AI Platform Overview',
    titleBn: 'GovShield AI প্ল্যাটফর্ম ওভারভিউ',
    summaryEn: 'Sovereign national cybersecurity architecture, deployment profiles, canonical application matrix, and engineering principles.',
    summaryBn: 'সার্বভৌম জাতীয় সাইবার প্রতিরক্ষা আর্কিটেকচার, ডিপ্লয়মেন্ট প্রোফাইল এবং ইঞ্জিনিয়ারিং নীতিমালা।',
    audience: 'Architects · Executives · Evaluators',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'architecture',
    slug: 'architecture',
    relativePath: 'ARCHITECTURE.md',
    category: 'architecture',
    titleEn: 'System & Multi-Zone Architecture (Z1–Z4)',
    titleBn: 'সিস্টেম ও মাল্টি-জোন আর্কিটেকচার (Z1–Z4)',
    summaryEn: 'Four-zone trust isolation (Z1–Z4), Go/eBPF telemetry ingestion, NATS JetStream, PostgreSQL RLS, and sovereign AI gateway.',
    summaryBn: 'চার-জোন ট্রাস্ট আইসোলেশন (Z1–Z4), Go/eBPF টেলিমেট্রি, NATS JetStream, PostgreSQL RLS ও লোকাল AI গেটওয়ে।',
    audience: 'Security Architects · Platform Engineers',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'srs-master',
    slug: 'srs-master',
    relativePath: 'docs/SOVEREIGN_ENTERPRISE_SRS_ARCHITECTURE.md',
    category: 'architecture',
    titleEn: 'Sovereign Enterprise SRS & National Architecture',
    titleBn: 'সার্বভৌম এন্টারপ্রাইজ SRS ও ন্যাশনাল আর্কিটেকচার',
    summaryEn: 'Comprehensive national-scale system requirements specification, trust boundaries, and sovereign operational contracts.',
    summaryBn: 'জাতীয় পর্যায়ের সিস্টেম রিকোয়ারমেন্ট স্পেসিফিকেশন, ট্রাস্ট বাউন্ডারি এবং অপারেশনাল কন্ট্র্যাক্ট।',
    audience: 'Enterprise Architects · Government CIOs',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'installation',
    slug: 'installation',
    relativePath: 'docs/INSTALLATION.md',
    category: 'getting-started',
    titleEn: 'Installation & Offline Staging Guide',
    titleBn: 'ইনস্টলেশন ও অফলাইন স্টেজিং গাইড',
    summaryEn: 'Clean-checkout installation, Docker Compose bring-up, Sovereign & Air-Gapped deployment profiles, and offline verification.',
    summaryBn: 'ক্লিন-চেকআউট ইনস্টলেশন, Docker Compose এবং সার্বভৌম ও এয়ার-গ্যাপড স্টেজিং নির্দেশিকা।',
    audience: 'DevSecOps · Infrastructure Engineers',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'deployment',
    slug: 'deployment',
    relativePath: 'DEPLOYMENT.md',
    category: 'getting-started',
    titleEn: 'Production, Docker & Air-Gapped Deployment',
    titleBn: 'প্রোডাকশন, ডকার ও এয়ার-গ্যাপড ডিপ্লয়মেন্ট',
    summaryEn: 'Kubernetes/Helm overlays, zero-egress air-gap network policies, TLS/mTLS requirements, and deployment checklists.',
    summaryBn: 'Kubernetes/Helm ওভারলে, জিরো-ইগ্রেস নেটওয়ার্ক পলিসি এবং TLS/mTLS ডিপ্লয়মেন্ট চেকলিস্ট।',
    audience: 'SRE · DevSecOps Engineers',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'api-docs',
    slug: 'api-docs',
    relativePath: 'docs/API_DOCUMENTATION.md',
    category: 'architecture',
    titleEn: 'Control Plane REST v1 & OCSF 1.1 API Reference',
    titleBn: 'কন্ট্রোল প্লেন REST v1 ও OCSF 1.1 API রেফারেন্স',
    summaryEn: 'Versioned /api/v1 endpoints, Keycloak OIDC bearer validation, RBAC role matrix, governance APIs, and OCSF contracts.',
    summaryBn: 'ভার্সন্ড /api/v1 এন্ডপয়েন্ট, Keycloak OIDC যাচাই, RBAC ম্যাট্রিক্স এবং OCSF 1.1 কন্ট্র্যাক্ট।',
    audience: 'Integrators · Backend Engineers',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'testing',
    slug: 'testing',
    relativePath: 'docs/TESTING.md',
    category: 'getting-started',
    titleEn: 'Automated Security, Fuzzing & QA Testing Guide',
    titleBn: 'অটোমেটেড সিকিউরিটি, ফাজিং ও QA টেস্টিং গাইড',
    summaryEn: 'Automated test suites across TypeScript, Python FastAPI, AI guardrail evaluations, and static security gates.',
    summaryBn: 'TypeScript, Python FastAPI, AI গার্ডরেইল মূল্যায়ন এবং স্ট্যাটিক সিকিউরিটি পরীক্ষার সম্পূর্ণ নির্দেশিকা।',
    audience: 'QA Engineers · Security Auditors',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'design-system',
    slug: 'design-system',
    relativePath: 'docs/design/DESIGN_SYSTEM.md',
    category: 'architecture',
    titleEn: 'Design System v2.0 & Institutional UI Tokens',
    titleBn: 'ডিজাইন সিস্টেম v2.0 ও প্রাতিষ্ঠানিক UI টোকেন',
    summaryEn: 'Self-hosted bilingual typography, WCAG 2.2 AA contrast ratios, zero-CDN enforcement, and semantic CSS token parity.',
    summaryBn: 'সেলফ-হোস্টেড দ্বিভাষিক টাইপোগ্রাফি, WCAG 2.2 AA কনট্রাস্ট এবং জিরো-CDN ডিজাইন টোকেন।',
    audience: 'Frontend Engineers · Accessibility Reviewers',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'vdp-policy',
    slug: 'vdp-policy',
    relativePath: 'docs/security/RESPONSIBLE_DISCLOSURE_AND_VDP.md',
    category: 'security',
    titleEn: 'Responsible Vulnerability Disclosure Policy (VDP)',
    titleBn: 'দায়িত্বশীল নিরাপত্তা দুর্বলতা প্রকাশ নীতিমালা (VDP)',
    summaryEn: 'Coordinated vulnerability reporting channels, safe-harbor boundaries, triage SLAs, and out-of-scope rules.',
    summaryBn: 'সমন্বিত দুর্বলতা রিপোর্টিং চ্যানেল, সেফ-হারবার সীমা এবং ট্রায়াজ SLA নীতিমালা।',
    audience: 'Security Researchers · Public',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'sec-control-matrix',
    slug: 'sec-control-matrix',
    relativePath: 'docs/security/SECURITY_CONTROL_MATRIX.md',
    category: 'security',
    titleEn: 'Enterprise Security Control Matrix',
    titleBn: 'এন্টারপ্রাইজ সিকিউরিটি কন্ট্রোল ম্যাট্রিক্স',
    summaryEn: 'Defense-in-depth controls mapping authentication, RBAC, tenant isolation, WORM audit, and CSP nonces to code.',
    summaryBn: 'অথেনটিকেশন, RBAC, টেন্যান্ট আইসোলেশন, WORM অডিট ও CSP নন্স কন্ট্রোলের যাচাইযোগ্য ম্যাপিং।',
    audience: 'CISO · Security Reviewers',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'sec-container-hardening',
    slug: 'sec-container-hardening',
    relativePath: 'docs/security/CONTAINER_HARDENING_STANDARD.md',
    category: 'security',
    titleEn: 'Container Hardening Standard (CIS / Non-Root)',
    titleBn: 'কনটেইনার হার্ডেনিং স্ট্যান্ডার্ড (CIS / Non-Root)',
    summaryEn: 'Pinned container digests, non-root execution, read-only root filesystems, SBOM generation, and Cosign provenance.',
    summaryBn: 'পিনড ইমেজ ডাইজেস্ট, নন-রুট এক্সিকিউশন, SBOM এবং Cosign সাপ্লাই-চেইন যাচাইকরণ।',
    audience: 'DevSecOps · Platform Security',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'guide-soc-analyst',
    slug: 'guide-soc-analyst',
    relativePath: 'docs/guides/SOC_ANALYST_MANUAL.md',
    category: 'guides',
    titleEn: 'SOC Analyst Operations Manual & Alert Triage',
    titleBn: 'SOC অ্যানালিস্ট অপারেশনাল ম্যানুয়াল ও অ্যালার্ট ট্রায়াজ',
    summaryEn: 'Alert triage workflows, MITRE ATT&CK enrichment, case escalation, and human-authorized AI advisory usage.',
    summaryBn: 'অ্যালার্ট ট্রায়াজ ওয়ার্কফ্লো, MITRE ATT&CK বিশ্লেষণ এবং মানব-অনুমোদিত AI অ্যাডভাইজরি ব্যবহার।',
    audience: 'SOC Analysts · SOC Leads',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'guide-forensics',
    slug: 'guide-forensics',
    relativePath: 'docs/guides/FORENSICS_AND_CUSTODY_GUIDE.md',
    category: 'guides',
    titleEn: 'Digital Forensics & WORM Chain-of-Custody Guide',
    titleBn: 'ডিজিটাল ফরেনসিকস ও WORM চেইন-অব-কাস্টডি গাইড',
    summaryEn: 'SHA-256 chain of custody, WORM S3 Object Lock preservation, Merkle inclusion proofs, and evidence integrity verification.',
    summaryBn: 'SHA-256 চেইন অব কাস্টডি, WORM S3 Object Lock সংরক্ষণ এবং Merkle অন্তর্ভুক্তি প্রমাণ যাচাই।',
    audience: 'DFIR Specialists · Auditors',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'guide-detection-sigma',
    slug: 'guide-detection-sigma',
    relativePath: 'docs/guides/DETECTION_ENGINEERING_AND_SIGMA_GUIDE.md',
    category: 'guides',
    titleEn: 'Detection Engineering, Sigma & Multi-SIEM Transpiler',
    titleBn: 'ডিটেকশন ইঞ্জিনিয়ারিং, Sigma ও মাল্টি-SIEM ট্রান্সপাইলার',
    summaryEn: 'Sigma YAML authoring, replay validation, sandbox testing, four-eyes sign-off, and versioned rule rollout.',
    summaryBn: 'Sigma YAML রুল তৈরি, রিপ্লে ভ্যালিডেশন, ফোর-আইজ অনুমোদন এবং ভার্সন্ড রোলআউট।',
    audience: 'Detection Engineers · SOC Leads',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'guide-agents-ebpf',
    slug: 'guide-agents-ebpf',
    relativePath: 'docs/guides/AGENT_DEPLOYMENT_EBPF_AND_WINDOWS.md',
    category: 'guides',
    titleEn: 'Endpoint Agent Deployment (Linux eBPF & Windows)',
    titleBn: 'এন্ডপয়েন্ট এজেন্ট ডিপ্লয়মেন্ট (Linux eBPF ও Windows)',
    summaryEn: 'Go CO-RE eBPF Linux telemetry sensor and Windows Sysmon forwarding, mTLS enrollment, and overhead budgets.',
    summaryBn: 'Go CO-RE eBPF লিনাক্স সেন্সর, Windows Sysmon ফরোয়ার্ডিং এবং mTLS এনরোলমেন্ট নির্দেশিকা।',
    audience: 'Endpoint Engineers · Sysadmins',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'guide-ciso-command',
    slug: 'guide-ciso-command',
    relativePath: 'docs/guides/CISO_GOVERNANCE_AND_COMMAND_PORTAL.md',
    category: 'guides',
    titleEn: 'CISO Governance, Command Portal & Dual Control',
    titleBn: 'CISO গভর্নেন্স, কমান্ড পোর্টাল ও ডুয়াল কন্ট্রোল',
    summaryEn: 'Zone Z4 privileged governance, four-eyes approvals, Gate G6 readiness tracking, and national command oversight.',
    summaryBn: 'জোন Z4 প্রিভিলেজড গভর্নেন্স, ফোর-আইজ অনুমোদন এবং গেট G6 প্রস্তুতি পর্যবেক্ষণ।',
    audience: 'CISOs · National Command',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'guide-airgap-deploy',
    slug: 'guide-airgap-deploy',
    relativePath: 'docs/guides/AIRGAPPED_SOVEREIGN_DEPLOYMENT_GUIDE.md',
    category: 'guides',
    titleEn: 'Air-Gapped Sovereign Enclave Deployment Guide',
    titleBn: 'এয়ার-গ্যাপড সার্বভৌম এনক্লেভ ডিপ্লয়মেন্ট গাইড',
    summaryEn: 'Zero-egress operations, offline mirror registries, Ed25519 offline licensing, and local LLM hosting.',
    summaryBn: 'জিরো-ইগ্রেস অপারেশন, অফলাইন রেজিস্ট্রি, Ed25519 লাইসেন্সিং এবং লোকাল LLM হোস্টিং।',
    audience: 'Infrastructure · Air-Gap Operators',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'guide-ot-pqc',
    slug: 'guide-ot-pqc',
    relativePath: 'docs/guides/OT_SCADA_AND_PQC_READINESS_GUIDE.md',
    category: 'guides',
    titleEn: 'Passive-Only OT/SCADA & Post-Quantum Readiness',
    titleBn: 'প্যাসিভ-অনলি OT/SCADA ও পোস্ট-কোয়ান্টাম প্রস্তুতি',
    summaryEn: 'Non-intrusive passive industrial telemetry monitoring and cryptographic agility toward NIST PQC standards.',
    summaryBn: 'প্যাসিভ ইন্ডাস্ট্রিয়াল টেলিমেট্রি পর্যবেক্ষণ এবং NIST পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি প্রস্তুতি।',
    audience: 'OT Security · Critical Infrastructure',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'ai-guardrails',
    slug: 'ai-guardrails',
    relativePath: 'docs/ai/AI_SECURITY_AND_PII_GUARDRAILS.md',
    category: 'ai-governance',
    titleEn: 'Bilingual AI Security & PII Redaction Guardrails',
    titleBn: 'দ্বিভাষিক AI সেফটি ও PII রিড্যাকশন গার্ডরেইল',
    summaryEn: 'NFKC normalization, English/Bengali injection defense, untrusted delimiters, PII redaction, and 5-level kill-switch.',
    summaryBn: 'NFKC নরমালাইজেশন, বাংলা ও ইংরেজি ইনজেকশন প্রতিরোধ, PII রিড্যাকশন ও ৫-স্তরের কিল-সুইচ।',
    audience: 'AI Security Engineers · Auditors',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'ai-model-card',
    slug: 'ai-model-card',
    relativePath: 'docs/ai/MODEL_CARD_STANDARD.md',
    category: 'ai-governance',
    titleEn: 'Sovereign AI Model Card & Provenance Standard',
    titleBn: 'সার্বভৌম AI মডেল কার্ড ও প্রোভেন্যান্স স্ট্যান্ডার্ড',
    summaryEn: 'Ed25519-signed model manifests, SHA-256 weight pinning, intended-use disclosures, and safety evaluation criteria.',
    summaryBn: 'Ed25519-স্বাক্ষরিত মডেল ম্যানিফেস্ট, SHA-256 ওয়েট পিনিং এবং সেফটি মূল্যায়ন মানদণ্ড।',
    audience: 'MLOps · Governance Teams',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'ai-output-contracts',
    slug: 'ai-output-contracts',
    relativePath: 'docs/ai/STRUCTURED_OUTPUT_CONTRACTS.md',
    category: 'ai-governance',
    titleEn: 'AI Structured Output Contracts (Facts vs Hypotheses)',
    titleBn: 'AI স্ট্রাকচার্ড আউটপুট কন্ট্র্যাক্ট (তথ্য বনাম অনুমান)',
    summaryEn: 'Strict OCSF-aligned JSON schemas, event citation grounding, uncertainty disclosure, and advisory-only enforcement.',
    summaryBn: 'OCSF-সামঞ্জস্যপূর্ণ JSON স্কিমা, ইভেন্ট সাইটেশন গ্রাউন্ডিং এবং অ্যাডভাইজরি-অনলি নিয়ন্ত্রণ।',
    audience: 'AI Engineers · SOC Leads',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'ai-golden-eval',
    slug: 'ai-golden-eval',
    relativePath: 'docs/ai/GOLDEN_EVALUATION_FRAMEWORK.md',
    category: 'ai-governance',
    titleEn: 'Adversarial AI Golden Evaluation Framework',
    titleBn: 'অ্যাডভারসারিয়াল AI গোল্ডেন ইভ্যালুয়েশন ফ্রেমওয়ার্ক',
    summaryEn: 'Automated bilingual prompt-injection, PII leakage, and citation-grounding regression test harness.',
    summaryBn: 'দ্বিভাষিক প্রম্পট-ইনজেকশন, PII লিকেজ এবং সাইটেশন গ্রাউন্ডিং অটোমেটেড রিগ্রেশন পরীক্ষা।',
    audience: 'AI QA · Red Teams',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'comp-nist-iso',
    slug: 'comp-nist-iso',
    relativePath: 'docs/compliance/NIST_ISO_CONTROL_MAPPING.md',
    category: 'compliance',
    titleEn: 'NIST CSF 2.0 & ISO/IEC 27001 Control Mapping',
    titleBn: 'NIST CSF 2.0 ও ISO/IEC 27001 কন্ট্রোল ম্যাপিং',
    summaryEn: 'Honest readiness alignment mapping platform technical controls to NIST CSF 2.0 and ISO/IEC 27001 Annex A.',
    summaryBn: 'NIST CSF 2.0 ও ISO/IEC 27001 Annex A-এর সাথে প্ল্যাটফর্মের কারিগরি কন্ট্রোলের স্বচ্ছ ম্যাপিং।',
    audience: 'Compliance Officers · Regulators',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'comp-bcp-legal',
    slug: 'comp-bcp-legal',
    relativePath: 'docs/compliance/BCP_DRP_AND_BANGLADESH_LEGAL_ALIGNMENT.md',
    category: 'compliance',
    titleEn: 'BCP/DRP & Sovereign Regulatory Alignment',
    titleBn: 'BCP/DRP ও সার্বভৌম নীতিমালা অ্যাল্যালাইনমেন্ট',
    summaryEn: 'Bangladesh Bank ICT v4.0 alignment, Cyber Protection Ordinance 2025 posture, and sovereign continuity planning.',
    summaryBn: 'বাংলাদেশ ব্যাংক ICT v4.0, সাইবার সুরক্ষা অধ্যাদেশ ২০২৫ এবং বিজনেস কন্টিনিউটি পরিকল্পনা।',
    audience: 'Legal · DPO · Banking CISOs',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'gov-pilot-package',
    slug: 'gov-pilot-package',
    relativePath: 'docs/governance/GOVERNMENT_PILOT_READINESS_PACKAGE.md',
    category: 'compliance',
    titleEn: 'Government & Banking Pilot Readiness Package',
    titleBn: 'সরকারি ও ব্যাংকিং পাইলট প্রস্তুতি প্যাকেজ',
    summaryEn: 'Structured 30–60 day controlled PoC evaluation tracks, Gate G6 criteria, and institutional onboarding checklists.',
    summaryBn: '৩০–৬০ দিনের নিয়ন্ত্রিত PoC পাইলট ট্র্যাক, গেট G6 মানদণ্ড এবং প্রাতিষ্ঠানিক অনবোর্ডিং চেকলিস্ট।',
    audience: 'CISOs · Procurement · Program Leads',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'adr-001',
    slug: 'adr-001',
    relativePath: 'docs/adr/ADR-001-dual-runtime.md',
    category: 'adr',
    titleEn: 'ADR-001: Dual Runtime Architecture (Go + Python)',
    titleBn: 'ADR-001: ডুয়াল রানটাইম আর্কিটেকচার (Go + Python)',
    summaryEn: 'Decision record establishing Go for eBPF/telemetry ingest and Python FastAPI for the Control Plane and AI gateway.',
    summaryBn: 'টেলিমেট্রি ইনজেস্টে Go এবং কন্ট্রোল প্লেন ও AI গেটওয়েতে Python FastAPI নির্বাচনের সিদ্ধান্ত।',
    audience: 'Architects · Reviewers',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'adr-002',
    slug: 'adr-002',
    relativePath: 'docs/adr/ADR-002-nats-jetstream.md',
    category: 'adr',
    titleEn: 'ADR-002: NATS JetStream Durable Event Bus',
    titleBn: 'ADR-002: NATS JetStream ডুরেবল ইভেন্ট বাস',
    summaryEn: 'Selection of NATS JetStream for high-throughput, low-overhead durable security telemetry distribution.',
    summaryBn: 'উচ্চ-থ্রুপুট ও নির্ভরযোগ্য সিকিউরিটি টেলিমেট্রি স্ট্রিমিংয়ের জন্য NATS JetStream নির্বাচন।',
    audience: 'Architects · Data Engineers',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'adr-003',
    slug: 'adr-003',
    relativePath: 'docs/adr/ADR-003-sovereign-storage.md',
    category: 'adr',
    titleEn: 'ADR-003: Sovereign Storage (TimescaleDB + MinIO WORM)',
    titleBn: 'ADR-003: সার্বভৌম স্টোরেজ (TimescaleDB + MinIO WORM)',
    summaryEn: 'PostgreSQL + TimescaleDB RLS transactional/time-series storage paired with MinIO S3 Object Lock WORM evidence vault.',
    summaryBn: 'PostgreSQL + TimescaleDB RLS এবং MinIO S3 Object Lock WORM ফরেনসিক এভিডেন্স ভল্ট।',
    audience: 'Data Architects · DFIR',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'adr-004',
    slug: 'adr-004',
    relativePath: 'docs/adr/ADR-004-identity-keycloak-rbac.md',
    category: 'adr',
    titleEn: 'ADR-004: Sovereign Identity, Keycloak OIDC & RBAC',
    titleBn: 'ADR-004: সার্বভৌম আইডেন্টিটি, Keycloak OIDC ও RBAC',
    summaryEn: 'RS256 JWKS verification, PKCE S256 BFF cookies, hardware MFA enforcement, and 6-role RBAC matrix.',
    summaryBn: 'RS256 JWKS যাচাই, PKCE S256 BFF সেশন, হার্ডওয়্যার MFA এবং ৬-রোল RBAC ম্যাট্রিক্স।',
    audience: 'IAM Architects · Auditors',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'adr-005',
    slug: 'adr-005',
    relativePath: 'docs/adr/ADR-005-dual-deployment-profiles.md',
    category: 'adr',
    titleEn: 'ADR-005: Connected vs Air-Gapped Deployment Profiles',
    titleBn: 'ADR-005: কানেক্টেড বনাম এয়ার-গ্যাপড ডিপ্লয়মেন্ট প্রোফাইল',
    summaryEn: 'Dual institutional deployment model supporting both connected sovereign datacenters and zero-egress air-gapped enclaves.',
    summaryBn: 'কানেক্টেড অন-প্রেমিস এবং সম্পূর্ণ এয়ার-গ্যাপড এনক্লেভ উভয়ের জন্য ডুয়াল ডিপ্লয়মেন্ট মডেল।',
    audience: 'Infrastructure · CISO',
    zoneScope: 'Z1 Public',
  },
  {
    id: 'adr-017',
    slug: 'adr-017',
    relativePath: 'docs/adr/ADR-017-ai-emergency-kill-switch-and-dual-control.md',
    category: 'adr',
    titleEn: 'ADR-017: AI Emergency Kill-Switch & Dual Control',
    titleBn: 'ADR-017: AI ইমার্জেন্সি কিল-সুইচ ও ডুয়াল কন্ট্রোল',
    summaryEn: '5-level fail-closed AI kill-switch state machine with Redis propagation and four-eyes approval controls.',
    summaryBn: 'Redis প্রপাগেশন ও ফোর-আইজ অনুমোদনসহ ৫-স্তরের ফেইল-ক্লোজড AI কিল-সুইচ স্টেট মেশিন।',
    audience: 'AI Governance · SOC Command',
    zoneScope: 'All-Zones Reference',
  },
  {
    id: 'adr-018-licensing',
    slug: 'adr-018-licensing',
    relativePath: 'docs/adr/ADR-018-ed25519-hardware-bound-offline-licensing.md',
    category: 'adr',
    titleEn: 'ADR-018: Ed25519 Hardware-Bound Offline Licensing',
    titleBn: 'ADR-018: Ed25519 হার্ডওয়্যার-বাউন্ড অফলাইন লাইসেন্সিং',
    summaryEn: 'Air-gapped cryptographic entitlement envelopes verified offline using Ed25519 public keys with zero call-home.',
    summaryBn: 'কল-হোম ছাড়াই Ed25519 পাবলিক কী দিয়ে অফলাইনে যাচাইযোগ্য এয়ার-গ্যাপড লাইসেন্স এনভেলপ।',
    audience: 'Procurement · Infrastructure',
    zoneScope: 'Z1 Public',
  },
] as const;

export const PUBLIC_DOC_CATEGORY_LABELS: Record<
  PublicDocCategory,
  { en: string; bn: string }
> = {
  'getting-started': { en: 'Getting Started', bn: 'শুরুর নির্দেশিকা' },
  architecture: { en: 'Architecture & API', bn: 'আর্কিটেকচার ও API' },
  guides: { en: 'Portal & Operator Guides', bn: 'পোর্টাল ও অপারেটর গাইড' },
  security: { en: 'Security & Trust', bn: 'সিকিউরিটি ও ট্রাস্ট' },
  'ai-governance': { en: 'AI Governance', bn: 'AI গভর্নেন্স' },
  compliance: { en: 'Compliance & Sovereignty', bn: 'কমপ্লায়েন্স ও সার্বভৌমত্ব' },
  adr: { en: 'Architecture Decisions (ADR)', bn: 'আর্কিটেকচার সিদ্ধান্ত (ADR)' },
};

const DOC_MAP = new Map<string, PublicDocEntry>(
  PUBLIC_DOCS_CATALOG.map((entry) => [entry.id, entry])
);

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
}

function extractHeadings(markdown: string): Array<{ level: number; text: string; id: string }> {
  const headings: Array<{ level: number; text: string; id: string }> = [];
  let inFence = false;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/\s+#*$/, '').trim();
      headings.push({ level, text, id: slugifyHeading(text) });
    }
  }
  return headings;
}

function resolveDocFileOnDisk(relativePath: string): string | null {
  const candidateRoots = [
    path.resolve(process.cwd(), '../..'),
    path.resolve(process.cwd(), '..'),
    process.cwd(),
  ];

  for (const root of candidateRoots) {
    let realRoot: string;
    try {
      realRoot = fs.realpathSync(root);
    } catch {
      continue;
    }
    const candidate = path.resolve(realRoot, relativePath);
    const rootWithSep = realRoot.endsWith(path.sep) ? realRoot : `${realRoot}${path.sep}`;
    if (!candidate.startsWith(rootWithSep)) {
      continue;
    }
    try {
      const realCandidate = fs.realpathSync(candidate);
      if (realCandidate.startsWith(rootWithSep) && fs.statSync(realCandidate).isFile()) {
        return realCandidate;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export function getPublicDocEntry(docId: string): PublicDocEntry | null {
  return DOC_MAP.get(docId) ?? null;
}

export function loadPublicDocById(docId: string): LoadedPublicDoc | null {
  const entry = DOC_MAP.get(docId);
  if (!entry) return null;

  const resolvedFile = resolveDocFileOnDisk(entry.relativePath);
  let content: string;
  let sourceMode: 'repository_markdown' | 'summary_fallback' = 'repository_markdown';

  if (resolvedFile) {
    content = fs.readFileSync(resolvedFile, 'utf8');
  } else {
    sourceMode = 'summary_fallback';
    content = [
      `# ${entry.titleEn}`,
      '',
      `> **Document Path:** \`${entry.relativePath}\` · **Scope:** ${entry.zoneScope}`,
      '',
      '## Overview',
      '',
      entry.summaryEn,
      '',
      '## সারসংক্ষেপ (বাংলা)',
      '',
      entry.summaryBn,
      '',
      '## Access Note',
      '',
      'The full Markdown source for this document is maintained in the GovShield AI repository at `' +
        entry.relativePath +
        '`. When deploying the standalone Zone Z1 web image without mounting the repository `docs/` directory, contact `info@govshield.ai` or sign in to the authenticated documentation workspace for the complete technical reference bundle.',
    ].join('\n');
  }

  const lines = content.split(/\r?\n/);
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const readTimeMin = Math.max(1, Math.round(wordCount / 220));

  return {
    ...entry,
    content,
    lineCount: lines.length,
    wordCount,
    readTimeMin,
    sourceMode,
    headings: extractHeadings(content),
  };
}
