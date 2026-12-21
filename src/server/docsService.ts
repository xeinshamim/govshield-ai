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
    docId: 'security',
    filePath: 'SECURITY.md',
    titleEn: 'Zero-Trust IAM Policy & Security Controls',
    titleBn: 'জিরো-ট্রাস্ট আইএএম পলিসি ও নিরাপত্তা নীতিমালা',
    category: 'security',
    trustZone: 'All-Zones',
    restricted: true,
  },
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
    docId: 'env-vars',
    filePath: 'docs/ENVIRONMENT_VARIABLES.md',
    titleEn: 'Environment Variable & Secret Configuration Reference',
    titleBn: 'এনভায়রনমেন্ট ভেরিয়েবল ও সিক্রেট রেফারেন্স',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: true,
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
    docId: 'testing',
    filePath: 'docs/TESTING.md',
    titleEn: 'Automated Security & Unit Testing Guide',
    titleBn: 'অটোমেটেড সিকিউরিটি ও ইউনিট টেস্টিং গাইড',
    category: 'verification',
    trustZone: 'All-Zones',
    restricted: false,
  },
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
    docId: 'troubleshooting',
    filePath: 'docs/TROUBLESHOOTING.md',
    titleEn: 'Runtime, OIDC, Database & Rate Limit Troubleshooting',
    titleBn: 'ট্রাবলশুটিং ও ডায়াগনস্টিক গাইড',
    category: 'operations',
    trustZone: 'All-Zones',
    restricted: true,
  },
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
    docId: 'adr-013',
    filePath: 'docs/architecture/adrs/ADR-013-repository-layout-and-physical-database-baseline.md',
    titleEn: 'ADR-013: Repository Layout & Physical Database Baseline',
    titleBn: 'ADR-013: রিপোজিটরি লেআউট ও ফিজিক্যাল ডাটাবেজ বেসলাইন',
    category: 'adr',
    trustZone: 'All-Zones',
    restricted: false,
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
