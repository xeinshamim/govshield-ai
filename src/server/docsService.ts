import fs from 'fs';
import path from 'path';
import type { GovShieldRole } from './identityGovernanceService.ts';

export interface DocCatalogEntry {
  docId: string;
  filePath: string;
  titleEn: string;
  titleBn: string;
  category: 'architecture' | 'operations' | 'security' | 'database' | 'adr' | 'verification';
  trustZone: 'Z1-Public' | 'Z2-SOC' | 'Z3-Ingest' | 'Z4-Command' | 'All-Zones';
  restricted: boolean;
}

export interface LoadedDocumentResult {
  entry: DocCatalogEntry;
  content: string;
  byteLength: number;
  lineCount: number;
  lastModifiedIso: string;
}

export interface RestrictedRunbookBrief {
  id: string;
  category: string;
  titleBn: string;
  titleEn: string;
  commandReference: string;
  noteBn: string;
  noteEn: string;
  requiredRoles: GovShieldRole[];
}

const WORKSPACE_ROOT = process.cwd();

const MASTER_DOCS_CATALOG: readonly DocCatalogEntry[] = [
  // --- Core Platform Foundation & Architecture ---
  {
    docId: 'readme',
    filePath: 'README.md',
    titleEn: 'Platform Overview & Canonical Application Matrix',
    titleBn: 'প্ল্যাটফর্ম সারসংক্ষেপ ও অ্যাপ্লিকেশন ম্যাট্রিক্স',
    category: 'architecture',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'architecture',
    filePath: 'ARCHITECTURE.md',
    titleEn: 'System Architecture, Z1–Z4 Trust Zoning & Boundaries',
    titleBn: 'সিস্টেম আর্কিটেকচার ও Z1–Z4 ট্রাস্ট জোনিং',
    category: 'architecture',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'srs-master',
    filePath: 'docs/SOVEREIGN_ENTERPRISE_SRS_ARCHITECTURE.md',
    titleEn: 'Sovereign Enterprise SRS & National Architecture Master Spec',
    titleBn: 'সভরেন এন্টারপ্রাইজ SRS ও ন্যাশনাল আর্কিটেকচার স্পেক',
    category: 'architecture',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'repo-structure',
    filePath: 'docs/REPOSITORY_STRUCTURE.md',
    titleEn: 'Repository Structure & Lockfile Boundaries',
    titleBn: 'রিপোজিটরি কাঠামো ও মডিউল সীমানা',
    category: 'architecture',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'design-system',
    filePath: 'docs/design/DESIGN_SYSTEM.md',
    titleEn: 'Design System v2.0 & Institutional UI Token Constitution',
    titleBn: 'ডিজাইন সিস্টেম v2.0 ও প্রাতিষ্ঠানিক UI টোকেন গাইড',
    category: 'architecture',
    trustZone: 'Z1-Public',
    restricted: false,
  },

  // --- Comprehensive Operator, Analyst & Engineering Guides ---
  {
    docId: 'guide-soc-analyst',
    filePath: 'docs/guides/SOC_ANALYST_MANUAL.md',
    titleEn: 'SOC Analyst Operations Manual & Alert Triage Handbook',
    titleBn: 'SOC অ্যানালিস্ট অপারেশনাল ম্যানুয়াল ও অ্যালার্ট ট্রায়াজ',
    category: 'operations',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'guide-forensics',
    filePath: 'docs/guides/FORENSICS_AND_CUSTODY_GUIDE.md',
    titleEn: 'Digital Forensics & WORM Chain-of-Custody Guide',
    titleBn: 'ডিজিটাল ফরেনসিকস ও WORM চেইন-অব-কাস্টডি গাইড',
    category: 'security',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'guide-detection-sigma',
    filePath: 'docs/guides/DETECTION_ENGINEERING_AND_SIGMA_GUIDE.md',
    titleEn: 'Detection Engineering, Sigma Lifecycle & Multi-SIEM Transpiler',
    titleBn: 'ডিটেকশন ইঞ্জিনিয়ারিং, Sigma ও মাল্টি-SIEM ট্রান্সপাইলার',
    category: 'operations',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'guide-agents-ebpf',
    filePath: 'docs/guides/AGENT_DEPLOYMENT_EBPF_AND_WINDOWS.md',
    titleEn: 'Endpoint Agent Deployment (Linux CO-RE eBPF & Windows Sysmon)',
    titleBn: 'এন্ডপয়েন্ট এজেন্ট ডেপ্লয়মেন্ট (Linux eBPF ও Windows Sysmon)',
    category: 'operations',
    trustZone: 'Z3-Ingest',
    restricted: false,
  },
  {
    docId: 'guide-ciso-command',
    filePath: 'docs/guides/CISO_GOVERNANCE_AND_COMMAND_PORTAL.md',
    titleEn: 'CISO Governance, Multi-Agency Command & Dual-Control Guide',
    titleBn: 'CISO গভর্নেন্স, কমান্ড পোর্টাল ও ডুয়াল-কন্ট্রোল গাইড',
    category: 'architecture',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'guide-airgap-deploy',
    filePath: 'docs/guides/AIRGAPPED_SOVEREIGN_DEPLOYMENT_GUIDE.md',
    titleEn: 'Air-Gapped Sovereign Deployment & Zero-Egress Enclave Guide',
    titleBn: 'এয়ার-গ্যাপড সভরেন ডেপ্লয়মেন্ট ও জিরো-ইগ্রেস এনক্লেভ গাইড',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'guide-ot-pqc',
    filePath: 'docs/guides/OT_SCADA_AND_PQC_READINESS_GUIDE.md',
    titleEn: 'Passive-Only OT/SCADA Defense & Post-Quantum (PQC) Readiness',
    titleBn: 'প্যাসিভ-অনলি OT/SCADA প্রতিরক্ষা ও PQC প্রস্তুতি গাইড',
    category: 'security',
    trustZone: 'Z3-Ingest',
    restricted: false,
  },
  {
    docId: 'vdp-policy',
    filePath: 'docs/security/RESPONSIBLE_DISCLOSURE_AND_VDP.md',
    titleEn: 'Responsible Vulnerability Disclosure Policy (VDP)',
    titleBn: 'দায়িত্বশীল নিরাপত্তা দুর্বলতা প্রকাশ নীতিমালা (VDP)',
    category: 'security',
    trustZone: 'Z1-Public',
    restricted: false,
  },

  // --- Installation, Development, API & Deployment ---
  {
    docId: 'deployment',
    filePath: 'DEPLOYMENT.md',
    titleEn: 'Production, Docker & Air-Gapped Deployment Guide',
    titleBn: 'প্রোডাকশন, ডকার ও এয়ার-গ্যাপড ডেপ্লয়মেন্ট গাইড',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'installation',
    filePath: 'docs/INSTALLATION.md',
    titleEn: 'Clean-Checkout Installation & Offline Staging',
    titleBn: 'ইনস্টলেশন ও এয়ার-গ্যাপড স্টেজিং গাইড',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'development',
    filePath: 'docs/DEVELOPMENT.md',
    titleEn: 'Engineering Workflow & Strict TypeScript Standards',
    titleBn: 'ডেভেলপমেন্ট ওয়ার্কফ্লো ও কোডিং স্ট্যান্ডার্ড',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'api-docs',
    filePath: 'docs/API_DOCUMENTATION.md',
    titleEn: 'REST v1, Governance, Backup & OCSF 1.1 Contracts',
    titleBn: 'REST v1 এপিআই, গভর্নেন্স ও OCSF কন্ট্র্যাক্ট',
    category: 'operations',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'deploy-container-release',
    filePath: 'docs/deployment/CONTAINER_AND_RELEASE_GUIDE.md',
    titleEn: 'Container Hardening & Signed Supply-Chain Release Guide',
    titleBn: 'কনটেইনার হার্ডেনিং ও সাইনড সাপ্লাই-চেইন রিলিজ গাইড',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'release-rollback',
    filePath: 'docs/RELEASE_ROLLBACK_GOVERNANCE.md',
    titleEn: 'Milestone Versioning, CI/CD & Production Rollback Governance',
    titleBn: 'মাইলস্টোন ভার্সনিং, CI/CD ও রোলব্যাক গভর্নেন্স',
    category: 'operations',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'env-vars',
    filePath: 'docs/ENVIRONMENT_VARIABLES.md',
    titleEn: 'Environment Variable & Secret Configuration Reference',
    titleBn: 'এনভায়রনমেন্ট ভেরিয়েবল ও সিক্রেট রেফারেন্স',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: true,
  },

  // --- Sovereign AI Governance, Guardrails & Reliability ---
  {
    docId: 'ai-guardrails',
    filePath: 'docs/ai/AI_SECURITY_AND_PII_GUARDRAILS.md',
    titleEn: 'AI Security, Bilingual Prompt-Injection & PII Redaction Guardrails',
    titleBn: 'এআই নিরাপত্তা, প্রম্পট-ইনজেকশন ও PII রিড্যাকশন গার্ডরেলস',
    category: 'security',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'ai-model-card',
    filePath: 'docs/ai/MODEL_CARD_STANDARD.md',
    titleEn: 'Sovereign AI Model Card & Provenance Standard',
    titleBn: 'সভরেন এআই মডেল কার্ড ও প্রোভেন্যান্স স্ট্যান্ডার্ড',
    category: 'architecture',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'ai-backpressure',
    filePath: 'docs/ai/INFERENCE_RELIABILITY_AND_BACKPRESSURE.md',
    titleEn: 'AI Inference Reliability, Backpressure & Deterministic Fallback',
    titleBn: 'এআই ইনফারেন্স নির্ভরযোগ্যতা, ব্যাকপ্রেশার ও ফলব্যাক',
    category: 'operations',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'ai-rollout',
    filePath: 'docs/ai/MODEL_ROLLOUT_AND_ROLLBACK.md',
    titleEn: 'AI Model Canary Rollout, Shadow Evaluation & Instant Rollback',
    titleBn: 'এআই মডেল ক্যানারি রোলআউট ও তাৎক্ষণিক রোলব্যাক',
    category: 'operations',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'ai-output-contracts',
    filePath: 'docs/ai/STRUCTURED_OUTPUT_CONTRACTS.md',
    titleEn: 'AI Structured Output Contracts (Facts vs. Hypotheses)',
    titleBn: 'এআই স্ট্রাকচার্ড আউটপুট কন্ট্র্যাক্ট (তথ্য বনাম অনুমান)',
    category: 'architecture',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'ai-golden-eval',
    filePath: 'docs/ai/GOLDEN_EVALUATION_FRAMEWORK.md',
    titleEn: 'Adversarial AI Golden Evaluation Framework (100% CI Gate)',
    titleBn: 'অ্যাডভারসারিয়াল এআই গোল্ডেন ইভ্যালুয়েশন ফ্রেমওয়ার্ক',
    category: 'verification',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'gov-ai-security',
    filePath: 'docs/governance/AI_AND_SECURITY_GOVERNANCE.md',
    titleEn: 'AI & National Cybersecurity Governance Framework',
    titleBn: 'এআই ও জাতীয় সাইবার নিরাপত্তা গভর্নেন্স ফ্রেমওয়ার্ক',
    category: 'security',
    trustZone: 'Z4-Command',
    restricted: false,
  },

  // --- Security Policies, Hardening & IP Protection ---
  {
    docId: 'security',
    filePath: 'SECURITY.md',
    titleEn: 'Zero-Trust IAM Policy & Security Controls',
    titleBn: 'জিরো-ট্রাস্ট আইএএম পলিসি ও নিরাপত্তা নীতিমালা',
    category: 'security',
    trustZone: 'All-Zones',
    restricted: true,
  },
  {
    docId: 'sec-control-matrix',
    filePath: 'docs/security/SECURITY_CONTROL_MATRIX.md',
    titleEn: 'Enterprise Security Control Matrix & Verification Mapping',
    titleBn: 'এন্টারপ্রাইজ সিকিউরিটি কন্ট্রোল ম্যাট্রিক্স',
    category: 'security',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'sec-container-hardening',
    filePath: 'docs/security/CONTAINER_HARDENING_STANDARD.md',
    titleEn: 'Container Hardening Standard (CIS / PodSecurity Restricted)',
    titleBn: 'কনটেইনার হার্ডেনিং স্ট্যান্ডার্ড (CIS / Non-Root)',
    category: 'security',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'sec-license-ops',
    filePath: 'docs/security/CRYPTOGRAPHIC_LICENSE_OPERATIONS.md',
    titleEn: 'Offline Cryptographic License Operations & Key Lifecycle',
    titleBn: 'অফলাইন ক্রিপ্টোগ্রাফিক লাইসেন্স অপারেশনস ও কী লাইফসাইকেল',
    category: 'security',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'sec-model-protection',
    filePath: 'docs/security/MODEL_ARTIFACT_PROTECTION.md',
    titleEn: 'Sovereign Model Artifact Protection & Envelope Encryption',
    titleBn: 'মডেল আর্টিফ্যাক্ট সুরক্ষা ও এনভেলপ এনক্রিপশন',
    category: 'security',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'sec-ip-protection',
    filePath: 'docs/security/ENTERPRISE_IP_PROTECTION_ARCHITECTURE.md',
    titleEn: 'Enterprise IP Protection & Sovereign Supply-Chain Architecture',
    titleBn: 'এন্টারপ্রাইজ আইপি সুরক্ষা ও সভরেন সাপ্লাই-চেইন',
    category: 'security',
    trustZone: 'Z4-Command',
    restricted: true,
  },

  // --- Restricted Operations & Emergency Runbooks ---
  {
    docId: 'runbooks',
    filePath: 'docs/OPERATIONAL_RUNBOOKS.md',
    titleEn: 'SOC Triage, 4-Eyes Approval & Key Rotation Runbooks',
    titleBn: 'এসওসি অপারেশনাল রানবুক ও এসওপি',
    category: 'operations',
    trustZone: 'Z2-SOC',
    restricted: true,
  },
  {
    docId: 'ops-handbook',
    filePath: 'docs/operations/OPERATIONS_HANDBOOK.md',
    titleEn: 'Day-2 Platform SRE Operations Handbook & Health Matrix',
    titleBn: 'ডে-২ প্ল্যাটফর্ম SRE অপারেশনস হ্যান্ডবুক',
    category: 'operations',
    trustZone: 'Z2-SOC',
    restricted: true,
  },
  {
    docId: 'ops-ir-playbooks',
    filePath: 'docs/operations/INCIDENT_RESPONSE_PLAYBOOKS.md',
    titleEn: 'Incident Response Playbooks (IR-01 through IR-05)',
    titleBn: 'ইনসিডেন্ট রেসপন্স প্লেবুক (IR-01 থেকে IR-05)',
    category: 'operations',
    trustZone: 'Z2-SOC',
    restricted: true,
  },
  {
    docId: 'runbook-ai-kill-switch',
    filePath: 'docs/runbooks/INCIDENT_RESPONSE_AND_AI_KILL_SWITCH_RUNBOOK.md',
    titleEn: 'AI Emergency Kill Switch & Compromised Session Runbook',
    titleBn: 'এআই জরুরি কিল সুইচ ও সেশন রিভোকেশন রানবুক',
    category: 'operations',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'runbook-worm-drill',
    filePath: 'docs/runbooks/WORM_FORENSIC_CHAIN_OF_CUSTODY_DRILL.md',
    titleEn: 'WORM Digital Forensics & Chain-of-Custody Verification Drill',
    titleBn: 'WORM ডিজিটাল ফরেনসিক ও কাস্টডি যাচাইকরণ ড্রিল',
    category: 'security',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'runbook-slo-observability',
    filePath: 'docs/runbooks/SLO_ALERTING_AND_OBSERVABILITY_RUNBOOK.md',
    titleEn: 'SLO Alerting, Error Budgets & Sovereign Observability Runbook',
    titleBn: 'SLO অ্যালার্টিং ও সভরেন অবজারভেবিলিটি রানবুক',
    category: 'operations',
    trustZone: 'Z3-Ingest',
    restricted: true,
  },
  {
    docId: 'ops-backup-dr',
    filePath: 'docs/operations/BACKUP_AND_DR_RUNBOOK.md',
    titleEn: 'Sovereign Encrypted Backup & Disaster Recovery Runbook',
    titleBn: 'সভরেন এনক্রিপ্টেড ব্যাকআপ ও ডিজাস্টার রিকভারি রানবুক',
    category: 'operations',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'ops-ai-runbook',
    filePath: 'docs/operations/AI_MODEL_PLATFORM_RUNBOOK.md',
    titleEn: 'AI Model Platform Operations & Canary Incident Runbook',
    titleBn: 'এআই মডেল প্ল্যাটফর্ম অপারেশনস রানবুক',
    category: 'operations',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'ops-ai-finops',
    filePath: 'docs/operations/AI_FINOPS_METERING.md',
    titleEn: 'AI FinOps Idempotent Metering & Tenant Cost Reconciliation',
    titleBn: 'এআই ফিনঅপস মিটারিং ও টেন্যান্ট ব্যয় সমন্বয়',
    category: 'operations',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'troubleshooting',
    filePath: 'docs/TROUBLESHOOTING.md',
    titleEn: 'Runtime, OIDC, Database & Rate Limit Troubleshooting',
    titleBn: 'ট্রাবলশুটিং ও ডায়াগনস্টিক গাইড',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: true,
  },

  // --- Database, Migrations & RLS Isolation ---
  {
    docId: 'db-schema',
    filePath: 'docs/DATABASE_SCHEMA.md',
    titleEn: 'PostgreSQL + TimescaleDB RLS & WORM Ledger Schema',
    titleBn: 'ডাটাবেজ স্কিমা, RLS ও WORM লেজার মডেল',
    category: 'database',
    trustZone: 'Z2-SOC',
    restricted: true,
  },
  {
    docId: 'migrations',
    filePath: 'docs/MIGRATIONS.md',
    titleEn: 'PostgreSQL Migrations & Safe Rollback Guide',
    titleBn: 'ডাটাবেজ মাইগ্রেশন ও রোলব্যাক গাইড',
    category: 'database',
    trustZone: 'Z4-Command',
    restricted: true,
  },
  {
    docId: 'db-rls-validation',
    filePath: 'docs/database/MIGRATION_AND_RLS_VALIDATION.md',
    titleEn: 'Migration Checksum & NOBYPASSRLS Tenant Isolation Validation',
    titleBn: 'মাইগ্রেশন চেকসাম ও NOBYPASSRLS টেন্যান্ট আইসোলেশন যাচাই',
    category: 'database',
    trustZone: 'Z4-Command',
    restricted: true,
  },

  // --- Verification, Compliance, Pilot & Readiness ---
  {
    docId: 'testing',
    filePath: 'docs/TESTING.md',
    titleEn: 'Automated Security, Fuzzing & QA Testing Guide',
    titleBn: 'অটোমেটেড সিকিউরিটি, ফাজিং ও QA টেস্টিং গাইড',
    category: 'verification',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'prod-readiness-gates',
    filePath: 'docs/production/PRODUCTION_READINESS_GATES.md',
    titleEn: 'Production Readiness Gates (G-01 through G-09 Evidence Matrix)',
    titleBn: 'প্রোডাকশন রেডিনেস গেটস (G-01 থেকে G-09 ম্যাট্রিক্স)',
    category: 'verification',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'phase8-commercial-iso',
    filePath: 'docs/PHASE8_COMMERCIAL_ISO27001_GUIDE.md',
    titleEn: 'ISO/IEC 27001 Operational Readiness & Regional Helm Overlays',
    titleBn: 'ISO/IEC 27001 প্রস্তুতি ও আঞ্চলিক Helm ওভারলে গাইড',
    category: 'verification',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'gov-pilot-package',
    filePath: 'docs/governance/GOVERNMENT_PILOT_READINESS_PACKAGE.md',
    titleEn: 'Government & Banking Pilot Readiness Package',
    titleBn: 'সরকারি ও ব্যাংকিং পাইলট প্রস্তুতি প্যাকেজ',
    category: 'verification',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'comp-nist-iso',
    filePath: 'docs/compliance/NIST_ISO_CONTROL_MAPPING.md',
    titleEn: 'NIST CSF 2.0 & ISO/IEC 27001 Annex A Control Mapping',
    titleBn: 'NIST CSF 2.0 ও ISO/IEC 27001 কন্ট্রোল ম্যাপিং',
    category: 'verification',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'comp-bcp-legal',
    filePath: 'docs/compliance/BCP_DRP_AND_BANGLADESH_LEGAL_ALIGNMENT.md',
    titleEn: 'BCP/DRP Continuity & Sovereign Regulatory Alignment',
    titleBn: 'BCP/DRP কন্টিনিউটি ও সভরেন নীতিমালা সামঞ্জস্য',
    category: 'verification',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'project-status',
    filePath: 'PROJECT_STATUS.md',
    titleEn: 'Evidence-Linked Gate & Verification Status Ledger',
    titleBn: 'প্রমাণ-ভিত্তিক স্ট্যাটাস ও গেট ভেরিফিকেশন লেজার',
    category: 'verification',
    trustZone: 'All-Zones',
    restricted: true,
  },
  {
    docId: 'walkthrough',
    filePath: 'walkthrough.md',
    titleEn: 'Security Audit Remediation Walkthrough & PoC',
    titleBn: 'নিরাপত্তা অডিট সংশোধন ও পিওসি যাচাইকরণ',
    category: 'verification',
    trustZone: 'All-Zones',
    restricted: true,
  },

  // --- Architecture Decision Records (ADRs) ---
  {
    docId: 'adr-001',
    filePath: 'docs/adr/ADR-001-dual-runtime.md',
    titleEn: 'ADR-001: Dual Runtime Architecture (Go + Python)',
    titleBn: 'ADR-001: ডুয়াল রানটাইম আর্কিটেকচার (Go + Python)',
    category: 'adr',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'adr-002',
    filePath: 'docs/adr/ADR-002-nats-jetstream.md',
    titleEn: 'ADR-002: NATS JetStream Durable Event Bus',
    titleBn: 'ADR-002: NATS JetStream ডুরেবল ইভেন্ট বাস',
    category: 'adr',
    trustZone: 'Z3-Ingest',
    restricted: false,
  },
  {
    docId: 'adr-003',
    filePath: 'docs/adr/ADR-003-sovereign-storage.md',
    titleEn: 'ADR-003: Sovereign Storage (TimescaleDB + MinIO WORM)',
    titleBn: 'ADR-003: সভরেন স্টোরেজ (TimescaleDB + MinIO WORM)',
    category: 'adr',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'adr-004',
    filePath: 'docs/adr/ADR-004-identity-keycloak-rbac.md',
    titleEn: 'ADR-004: Sovereign Identity, Keycloak OIDC & RBAC',
    titleBn: 'ADR-004: আইডেন্টিটি, Keycloak OIDC ও RBAC',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'adr-005',
    filePath: 'docs/adr/ADR-005-dual-deployment-profiles.md',
    titleEn: 'ADR-005: Connected vs Air-Gapped Deployment Profiles',
    titleBn: 'ADR-005: কানেক্টেড বনাম এয়ার-গ্যাপড ডেপ্লয়মেন্ট',
    category: 'adr',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'adr-006',
    filePath: 'docs/adr/ADR-006-local-ai-intelligence.md',
    titleEn: 'ADR-006: Sovereign Local AI Intelligence & Guardrails',
    titleBn: 'ADR-006: লোকাল সভরেন এআই ও গার্ডরেলস',
    category: 'adr',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'adr-008',
    filePath: 'docs/adr/ADR-008-canonical-sovereign-production-control-plane.md',
    titleEn: 'ADR-008: Canonical Sovereign Production Control Plane (Track A)',
    titleBn: 'ADR-008: ক্যানোনিকাল প্রোডাকশন কন্ট্রোল প্লেন (Track A)',
    category: 'adr',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'adr-009',
    filePath: 'docs/adr/ADR-009-national-scale-multidc-and-windows-telemetry-strategy.md',
    titleEn: 'ADR-009: National-Scale Multi-DC & Windows Telemetry Strategy',
    titleBn: 'ADR-009: ন্যাশনাল-স্কেল মাল্টি-ডিসি ও উইন্ডোজ টেলিমেট্রি',
    category: 'adr',
    trustZone: 'Z3-Ingest',
    restricted: false,
  },
  {
    docId: 'adr-013',
    filePath: 'docs/architecture/adrs/ADR-013-repository-layout-and-physical-database-baseline.md',
    titleEn: 'ADR-013: Repository Layout & Physical Database Baseline',
    titleBn: 'ADR-013: রিপোজিটরি লেআউট ও ফিজিক্যাল ডাটাবেজ বেসলাইন',
    category: 'adr',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'adr-015',
    filePath: 'docs/adr/ADR-015-sovereign-track-convergence-and-rbac-unification.md',
    titleEn: 'ADR-015: Sovereign Track Convergence & RBAC Unification',
    titleBn: 'ADR-015: সভরেন ট্র্যাক কনভার্জেন্স ও RBAC ইউনিফিকেশন',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'adr-016',
    filePath: 'docs/adr/ADR-016-cross-platform-clients-and-native-pkce.md',
    titleEn: 'ADR-016: Cross-Platform Clients & Native OIDC PKCE',
    titleBn: 'ADR-016: ক্রস-প্ল্যাটফর্ম ক্লায়েন্ট ও নেটিভ OIDC PKCE',
    category: 'adr',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'adr-017',
    filePath: 'docs/adr/ADR-017-ai-emergency-kill-switch-and-dual-control.md',
    titleEn: 'ADR-017: AI Emergency Kill-Switch & Dual-Control Governance',
    titleBn: 'ADR-017: এআই ইমার্জেন্সি কিল-সুইচ ও ডুয়াল-কন্ট্রোল গভর্নেন্স',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'adr-018',
    filePath: 'docs/adr/ADR-018-canonical-track-a-boundary-and-zero-trust-hardening.md',
    titleEn: 'ADR-018: Canonical Track A Boundary & Zero-Trust Helm Posture',
    titleBn: 'ADR-018: Track A সীমানা ও জিরো-ট্রাস্ট Helm হার্ডেনিং',
    category: 'adr',
    trustZone: 'All-Zones',
    restricted: false,
  },
  {
    docId: 'adr-018-licensing',
    filePath: 'docs/adr/ADR-018-ed25519-hardware-bound-offline-licensing.md',
    titleEn: 'ADR-018 (Licensing): Ed25519 Hardware-Bound Offline Licensing (GS2)',
    titleBn: 'ADR-018 (লাইসেন্সিং): Ed25519 হার্ডওয়্যার-বাউন্ড অফলাইন লাইসেন্সিং',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'adr-019',
    filePath: 'docs/adr/ADR-019-signed-model-manifests-and-envelope-encryption.md',
    titleEn: 'ADR-019: Signed AI Model Manifests & Envelope Encryption',
    titleBn: 'ADR-019: স্বাক্ষরিত এআই মডেল ম্যানিফেস্ট ও এনভেলপ এনক্রিপশন',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'adr-020',
    filePath: 'docs/adr/ADR-020-unified-bilingual-ai-guardrails-cache-and-backpressure.md',
    titleEn: 'ADR-020: Unified Bilingual AI Guardrails, Cache & Backpressure',
    titleBn: 'ADR-020: একীভূত দ্বিভাষিক এআই গার্ডরেল, ক্যাশ ও ব্যাকপ্রেশার',
    category: 'adr',
    trustZone: 'Z2-SOC',
    restricted: false,
  },
  {
    docId: 'adr-021',
    filePath: 'docs/adr/ADR-021-additive-migration-017-model-governance-audit-finops.md',
    titleEn: 'ADR-021: Additive Migration 017 (Model Governance, Audit & FinOps)',
    titleBn: 'ADR-021: অ্যাডিটিভ মাইগ্রেশন ০১৭ (মডেল গভর্নেন্স, অডিট ও ফিনঅপস)',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'adr-022',
    filePath: 'docs/adr/ADR-022-timescaledb-rls-and-soc-guc-migration-remediation.md',
    titleEn: 'ADR-022: TimescaleDB RLS & SOC GUC Migration Remediation',
    titleBn: 'ADR-022: TimescaleDB RLS ও SOC GUC মাইগ্রেশন সংশোধন',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'adr-023',
    filePath: 'docs/adr/ADR-023-assigned-portal-access-and-command-architecture.md',
    titleEn: 'ADR-023: Assigned Portal Access & National Command Architecture',
    titleBn: 'ADR-023: অ্যাসাইন্ড পোর্টাল অ্যাক্সেস ও কমান্ড আর্কিটেকচার',
    category: 'adr',
    trustZone: 'Z4-Command',
    restricted: false,
  },
  {
    docId: 'human-engineering-handover',
    filePath: 'docs/governance/HUMAN_ENGINEERING_HANDOVER_AND_PROVENANCE_POLICY.md',
    titleEn: 'Human Engineering Handover, Signed Provenance & Live Verification Policy',
    titleBn: 'হিউম্যান ইঞ্জিনিয়ারিং হ্যান্ডওভার, সাইন্ড প্রোভেন্যান্স ও লাইভ ভেরিফিকেশন নীতি',
    category: 'security',
    trustZone: 'Z4-Command',
    restricted: true,
  },
];

const DOCS_BY_ID = new Map<string, DocCatalogEntry>(
  MASTER_DOCS_CATALOG.map((entry) => [entry.docId, entry]),
);

const RESTRICTED_RUNBOOKS: readonly RestrictedRunbookBrief[] = [
  {
    id: 'runbook-identity-governance',
    category: 'rbac_matrix',
    titleBn: 'সার্ভার-নিয়ন্ত্রিত রোল অনুমোদন ও ইমার্জেন্সি ব্রেক-গ্লাস প্রটোকল (F-01)',
    titleEn: 'Server-Governed Role Grants & Emergency Break-Glass Protocol (F-01)',
    commandReference: 'POST /api/v1/admin/roles/grant · POST /api/v1/admin/break-glass',
    noteBn:
      'অ্যাডমিন ক্ষমতা কোনো ইমেইল লিটারেল থেকে আসে না। প্রতিটি গ্রান্ট, রিভোক এবং ১৫–২৪০ মিনিটের ব্রেক-গ্লাস সেশন MFA স্টেপ-আপ এবং সেপারেশন-অব-ডিউটিজ রিভিউ সাপেক্ষে SHA-256 অডিট চেইনে সংরক্ষিত হয়।',
    noteEn:
      'Administrative privilege never binds to email literals. Every grant, revocation, and 15–240 minute break-glass elevation requires MFA step-up and separation-of-duties review, committed to a SHA-256 tamper-chained audit log.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'SOC_ANALYST', 'AUDITOR'],
  },
  {
    id: 'runbook-vault-restore-drill',
    category: 'ciso_forensics',
    titleBn: 'সভরেন ব্যাকআপ ভল্ট ও আইসোলেটেড রিস্টোর ড্রিল ভেরিফিকেশন (F-02 / F-03)',
    titleEn: 'Sovereign Backup Vault & Isolated Restore Drill Verification (F-02 / F-03)',
    commandReference: 'POST /api/v1/operations/backups · POST /api/v1/operations/backups/:id/drill',
    noteBn:
      'ব্যাকআপ স্ট্যাটাস কেবল সার্ভারের ডিস্ক-রিডব্যাক SHA-256 যাচাইকরণ (CHECKSUM_VERIFIED) এবং অস্থায়ী আইসোলেটেড ডিরেক্টরিতে ইনভেরিয়েন্ট পরীক্ষার (RESTORE_TESTED) মাধ্যমে নির্ধারিত হয়। ক্লায়েন্ট-প্রদত্ত VERIFIED দাবি HTTP 400 দ্বারা প্রত্যাখ্যাত হয়।',
    noteEn:
      'Backup verification transitions strictly via server disk-readback SHA-256 validation (CHECKSUM_VERIFIED) and isolated disposable directory restoration checks (RESTORE_TESTED). Client-asserted VERIFIED fields are rejected with HTTP 400.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'SOC_ANALYST', 'AUDITOR'],
  },
  {
    id: 'runbook-rate-limit-failclosed',
    category: 'soc_manual',
    titleBn: 'ডিস্ট্রিবিউটেড Redis রেট লিমিটিং ও ফেইল-ক্লোজড রেসপন্স (F-04)',
    titleEn: 'Distributed Redis Rate Limiting & Fail-Closed Protection (F-04)',
    commandReference: 'GET /api/health · GET /api/v1/platform/readiness',
    noteBn:
      'একাধিক রেপ্লিকায় সমন্বিত কোটা রক্ষায় ioredis + অ্যাটমিক Lua স্ক্রিপ্ট ব্যবহার করা হয়। প্রোডাকশনে Redis সংযোগ বিচ্ছিন্ন হলে সংবেদনশীল AI/SIEM/Ops রুট বাইপাস না করে HTTP 503 প্রদান করে।',
    noteEn:
      'Multi-replica quotas coordinate atomically via Redis Lua scripts keyed by routeClass, tenantId, and operator UID. Under strict fail-closed policy, Redis unavailability returns HTTP 503 rather than bypassing limits.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'SOC_ANALYST', 'AUDITOR'],
  },
  {
    id: 'runbook-ai-killswitch-ops',
    category: 'platform_governance',
    titleBn: '৫-স্তরের এআই কিল সুইচ ও গ্লোবাল ব্রেক-গ্লাস রিভিউ (ADR-017)',
    titleEn: '5-Level AI Kill Switch & Global Break-Glass Review (ADR-017)',
    commandReference: 'POST /api/v1/ai/kill-switch/activate · GET /api/v1/ai/kill-switch/status',
    noteBn:
      'GLOBAL, EXTERNAL_EGRESS, MODEL, FEATURE বা AGENCY স্তরে এআই স্থগিত করলে ইন-ফ্লাইট কাজ বন্ধ হয় এবং সিস্টেম নিরাপদ ডিটারমিনিস্টিক Sigma ফলব্যাকে স্থানান্তরিত হয়। GLOBAL পুনঃচালুর জন্য স্বাধীন ফোর-আইজ অনুমোদন বাধ্যতামূলক।',
    noteEn:
      'Activating any of the five kill-switch scopes aborts in-flight inference and transitions analysts to deterministic Sigma rule fallback. Global reactivation always requires an independent four-eyes MFA approval.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'AUDITOR'],
  },
  {
    id: 'runbook-dual-control-approvals',
    category: 'approvals_cli',
    titleBn: 'ফোর-আইজ ডুয়াল-কন্ট্রোল অনুমোদন ও সিঙ্গল-ইউজ টোকেন (SOP)',
    titleEn: 'Four-Eyes Dual-Control Approvals & Single-Use Execution (SOP)',
    commandReference: 'POST /api/v1/approvals/requests · POST /api/v1/approvals/:id/decide',
    noteBn:
      'প্রস্তাবক ও অনুমোদনকারীর UID ভিন্ন হওয়া সার্ভার-সাইডে বাধ্যতামূলক। প্রতিটি সিদ্ধান্তে ফ্রেশ MFA ক্লেইম যাচাই হয় এবং WORM অডিট চেইনে অপরিবর্তনীয় এন্ট্রি যুক্ত হয়।',
    noteEn:
      'Requester and approver identities are strictly separated server-side. Every decision validates fresh MFA claims and commits an immutable entry into the SHA-256 WORM audit ledger.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'SOC_ANALYST', 'AUDITOR'],
  },
  {
    id: 'runbook-soar-connector-boundary',
    category: 'soar_range',
    titleBn: 'SOAR এনফোর্সমেন্ট কানেক্টর সীমানা ও রোলব্যাক চেকলিস্ট',
    titleEn: 'SOAR Enforcement Connector Boundary & Rollback Checklist',
    commandReference: 'POST /api/v1/soar/playbooks/:id/dry-run · POST /api/v1/soar/playbooks/:id/execute',
    noteBn:
      'লাইভ এক্সটার্নাল ফায়ারওয়াল বা EDR কানেক্টর কনফিগার করা না থাকলে অনুমোদিত প্লেবুক PLAN_APPROVED_NO_CONNECTOR স্ট্যাটাস ফেরত দেয় এবং কখনোই মিথ্যা ব্লক-সাকসেস দেখায় না।',
    noteEn:
      'When no live external firewall or EDR connector is provisioned, approved playbooks return PLAN_APPROVED_NO_CONNECTOR with operator handoff instructions instead of simulating remote enforcement.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'SOC_ANALYST'],
  },
  {
    id: 'runbook-ot-passive-interlock',
    category: 'pqc_critical_infra',
    titleBn: 'OT/SCADA প্যাসিভ-অনলি ইন্টারলক ও PQC মাইগ্রেশন অডিট',
    titleEn: 'OT/SCADA Passive-Only Interlock & PQC Migration Audit',
    commandReference: 'GET /api/v1/sector/ot-telemetry · GET /api/v1/governance/pqc-inventory',
    noteBn:
      'ইন্ডাস্ট্রিয়াল কন্ট্রোল নেটওয়ার্কে যেকোনো অ্যাক্টিভ রাইট বা স্ক্যান কমান্ড ব্যাকএন্ড ইন্টারলক দ্বারা HTTP 403-এ ব্লক হয়। মনিটরিং কেবল SPAN/TAP বা ডেটা-ডায়োডের মাধ্যমে প্যাসিভলি পরিচালিত হয়।',
    noteEn:
      'Any active write or scan request targeting OT/ICS networks is rejected with HTTP 403 by backend safety interlocks. Industrial telemetry remains strictly passive over SPAN/TAP or unidirectional data diodes.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'AUDITOR'],
  },
  {
    id: 'runbook-assurance-dr-resilience',
    category: 'assurance_resilience',
    titleBn: 'অ্যাশিওরেন্স ভল্ট, এক্সটার্নাল অ্যাসেসর গ্র্যান্ট ও এনক্রিপ্টেড DR ড্রিল',
    titleEn: 'Assurance Vault, External Assessor Grants & Encrypted DR Drills',
    commandReference: 'GET /api/v1/assurance/evidence · bash infrastructure/dr/restore-sovereign-state.sh',
    noteBn:
      'বাহ্যিক VAPT বা ISO অ্যাসেসরদের কেবল সময়-সীমাবদ্ধ রিড-অনলি গ্র্যান্ট দেওয়া হয়। প্রতিটি রিস্টোর ড্রিল শেষে verify_audit_worm_chain() শূন্য ত্রুটি যাচাই বাধ্যতামূলক।',
    noteEn:
      'External VAPT or ISO assessors receive strictly time-bound read-only grants. Every DR restore drill validates zero broken links via verify_audit_worm_chain() before sign-off.',
    requiredRoles: ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'AUDITOR'],
  },
];

export type PublicDocCatalogEntry = Omit<DocCatalogEntry, 'filePath'> & { filePath?: string };

export function listMasterDocsCatalog(): readonly DocCatalogEntry[] {
  return MASTER_DOCS_CATALOG;
}

export function listPublicMasterDocsCatalog(): PublicDocCatalogEntry[] {
  return MASTER_DOCS_CATALOG.map((entry) => {
    if (entry.restricted) {
      const { filePath: _hiddenPath, ...publicMeta } = entry;
      return publicMeta;
    }
    return entry;
  });
}

export function loadAllowlistedDocument(docId: string): LoadedDocumentResult | null {
  return loadCatalogDocumentInternal(docId, false);
}

export function loadRestrictedDocument(docId: string): LoadedDocumentResult | null {
  return loadCatalogDocumentInternal(docId, true);
}

function loadCatalogDocumentInternal(
  docId: string,
  includeRestricted: boolean,
): LoadedDocumentResult | null {
  const entry = DOCS_BY_ID.get(docId);
  if (!entry || (!includeRestricted && entry.restricted)) {
    return null;
  }

  const resolvedPath = path.resolve(WORKSPACE_ROOT, entry.filePath);
  // Strict canonical workspace boundary check even though entry comes from static allowlist
  if (!resolvedPath.startsWith(`${WORKSPACE_ROOT}${path.sep}`)) {
    return null;
  }
  if (!fs.existsSync(resolvedPath)) {
    return null;
  }

  const content = fs.readFileSync(resolvedPath, 'utf8');
  const stats = fs.statSync(resolvedPath);
  return {
    entry,
    content,
    byteLength: stats.size,
    lineCount: content.split(/\r?\n/).length,
    lastModifiedIso: stats.mtime.toISOString(),
  };
}

export function getRestrictedRunbooksForRoles(roles: readonly GovShieldRole[]): RestrictedRunbookBrief[] {
  const roleSet = new Set<GovShieldRole>(roles);
  return RESTRICTED_RUNBOOKS.filter((item) =>
    item.requiredRoles.some((r) => roleSet.has(r)),
  );
}
