/**
 * GovShield AI — Centrally Managed Governance Policy Register, Data Classification
 * (L1–L5), Retention Matrix, and Cybersecurity Risk Register Service (Phases 1, 6, 7).
 *
 * Implements Master Engineering Document §4.6 and §17.1–17.6:
 *   - 24 sovereign cybersecurity policies with versioning, ownership, and review dates
 *   - L1–L5 logical data classification matrix with handling & retention rules
 *   - Agency-scoped Cybersecurity Risk Register with inherent/residual scoring and
 *     formal CISO / Platform Super Admin risk acceptance
 *   - Tamper-evident SHA-256 hash-chained governance audit ledger
 *   - Explicit non-certification notice: checklist completion never implies legal certification
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DomainStateRepository,
  WriteThroughPersistenceAdapter,
} from './db/repositories/index.ts';

export type DataClassificationLevel =
  | 'L1_PUBLIC'
  | 'L2_INTERNAL'
  | 'L3_CONFIDENTIAL'
  | 'L4_RESTRICTED'
  | 'L5_HIGHLY_RESTRICTED';

export interface DataClassificationPolicy {
  level: DataClassificationLevel;
  code: 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
  labelEn: string;
  labelBn: string;
  handlingEn: string;
  minimumRetentionDays: number;
  legalHoldEligible: boolean;
  externalAiAllowed: boolean;
  mfaRequiredForExport: boolean;
}

export interface SovereignPolicyRecord {
  id: string;
  code: string;
  name: string;
  purpose: string;
  scope: string;
  owner: string;
  approvingAuthority: string;
  version: string;
  status: 'ACTIVE' | 'UNDER_REVIEW' | 'DRAFT';
  effectiveDateIso: string;
  reviewDateIso: string;
  enforcementMechanism: string;
  relatedStandards: string[];
  updatedByUid: string;
  updatedAtIso: string;
}

export type RiskLikelihood = 1 | 2 | 3 | 4 | 5;
export type RiskImpact = 1 | 2 | 3 | 4 | 5;
export type RiskStatus = 'OPEN' | 'MITIGATING' | 'ACCEPTED' | 'CLOSED';

export interface CybersecurityRiskRecord {
  id: string;
  tenantId: string;
  title: string;
  description: string;
  affectedSystem: string;
  classification: DataClassificationLevel;
  likelihood: RiskLikelihood;
  impact: RiskImpact;
  inherentScore: number;
  residualLikelihood: RiskLikelihood;
  residualImpact: RiskImpact;
  residualScore: number;
  existingControls: string;
  treatmentPlan: string;
  ownerUid: string;
  targetDateIso: string;
  status: RiskStatus;
  acceptedByUid?: string;
  acceptedAtIso?: string;
  acceptanceJustification?: string;
  createdByUid: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface GovernanceAuditRecord {
  id: string;
  timestampIso: string;
  tenantId: string;
  actorUid: string;
  eventType:
    | 'POLICY_UPSERTED'
    | 'RISK_CREATED'
    | 'RISK_UPDATED'
    | 'RISK_ACCEPTED';
  targetId: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

interface GovernancePolicyStoreState {
  version: number;
  policies: SovereignPolicyRecord[];
  risks: CybersecurityRiskRecord[];
  auditLog: GovernanceAuditRecord[];
}

export const DATA_CLASSIFICATION_MATRIX: readonly DataClassificationPolicy[] = [
  {
    level: 'L1_PUBLIC',
    code: 'L1',
    labelEn: 'Public',
    labelBn: 'পাবলিক (L1)',
    handlingEn: 'Approved public institutional distribution; zero internal telemetry.',
    minimumRetentionDays: 365,
    legalHoldEligible: false,
    externalAiAllowed: true,
    mfaRequiredForExport: false,
  },
  {
    level: 'L2_INTERNAL',
    code: 'L2',
    labelEn: 'Internal',
    labelBn: 'অভ্যন্তরীণ (L2)',
    handlingEn: 'Authorized organizational operational use; tenant-scoped access.',
    minimumRetentionDays: 365,
    legalHoldEligible: true,
    externalAiAllowed: false,
    mfaRequiredForExport: false,
  },
  {
    level: 'L3_CONFIDENTIAL',
    code: 'L3',
    labelEn: 'Confidential',
    labelBn: 'গোপনীয় (L3)',
    handlingEn: 'Restricted access, encrypted at rest/in transit, controlled sharing only.',
    minimumRetentionDays: 1095,
    legalHoldEligible: true,
    externalAiAllowed: false,
    mfaRequiredForExport: true,
  },
  {
    level: 'L4_RESTRICTED',
    code: 'L4',
    labelEn: 'Restricted',
    labelBn: 'সংরক্ষিত (L4)',
    handlingEn: 'Strong RBAC/ABAC, mandatory MFA, immutable audit logging, sovereign-only AI.',
    minimumRetentionDays: 1825,
    legalHoldEligible: true,
    externalAiAllowed: false,
    mfaRequiredForExport: true,
  },
  {
    level: 'L5_HIGHLY_RESTRICTED',
    code: 'L5',
    labelEn: 'Highly Restricted',
    labelBn: 'অতি সংরক্ষিত (L5)',
    handlingEn: 'Explicit dual-control authorization, strict WORM custody, zero external egress.',
    minimumRetentionDays: 2555,
    legalHoldEligible: true,
    externalAiAllowed: false,
    mfaRequiredForExport: true,
  },
] as const;

const BASELINE_24_POLICIES: ReadonlyArray<{
  code: string;
  name: string;
  purpose: string;
  enforcementMechanism: string;
  standards: string[];
}> = [
  { code: 'GS-POL-01', name: 'Information Security Policy', purpose: 'Establishes overarching national cyber defense governance and accountability.', enforcementMechanism: 'Platform RBAC, CISO review cadence, and audit ledger', standards: ['ISO/IEC 27001', 'NIST CSF 2.0'] },
  { code: 'GS-POL-02', name: 'Access Control Policy', purpose: 'Enforces least-privilege RBAC/ABAC across all portals and APIs.', enforcementMechanism: 'Server-side RBAC middleware and PostgreSQL RLS', standards: ['OWASP ASVS', 'NIST CSF 2.0'] },
  { code: 'GS-POL-03', name: 'Identity and Authentication Policy', purpose: 'Mandates OIDC/PKCE S256, MFA, and short-lived revocable sessions.', enforcementMechanism: 'Keycloak realm policy, Firebase Auth verifier, distributed revocation', standards: ['OWASP ASVS', 'NIST SP 800-63B'] },
  { code: 'GS-POL-04', name: 'Privileged Access Policy', purpose: 'Requires step-up MFA, dual-control approval, and time-bound break-glass.', enforcementMechanism: 'CriticalActionAuthService and four-eyes workflow', standards: ['ISO/IEC 27001', 'NIST CSF 2.0'] },
  { code: 'GS-POL-05', name: 'Multi-Tenant Isolation Policy', purpose: 'Prevents cross-agency data exposure at API, cache, and database layers.', enforcementMechanism: 'PostgreSQL FORCE RLS with WITH CHECK and tenant middleware', standards: ['ISO/IEC 27017', 'OWASP API Top 10'] },
  { code: 'GS-POL-06', name: 'Data Classification Policy', purpose: 'Classifies all institutional records across L1 Public through L5 Highly Restricted.', enforcementMechanism: 'Classification metadata tags and export authorization gates', standards: ['ISO/IEC 27001', 'BD e-GOV CIRT'] },
  { code: 'GS-POL-07', name: 'Encryption and Key Management Policy', purpose: 'Mandates TLS 1.3 in transit and AES-256-GCM at rest with Vault/KMS custody.', enforcementMechanism: 'ExternalSecrets, NATS TLS, AES-256-GCM vault service', standards: ['ISO/IEC 27001', 'NIST SP 800-57'] },
  { code: 'GS-POL-08', name: 'Audit Logging Policy', purpose: 'Requires tamper-evident SHA-256 hash-chained WORM audit logs for all sensitive actions.', enforcementMechanism: 'PostgreSQL immutability triggers (Migration 014) and Merkle anchoring', standards: ['NIST CSF 2.0', 'ISO/IEC 27001'] },
  { code: 'GS-POL-09', name: 'Evidence Handling Policy', purpose: 'Preserves original digital forensic artifacts with cryptographic chain of custody.', enforcementMechanism: 'WORM object storage, SHA-256 verification, read-only originals', standards: ['ISO/IEC 27037', 'NIST SP 800-86'] },
  { code: 'GS-POL-10', name: 'Data Retention Policy', purpose: 'Governs approved retention periods, legal hold freezes, and authorized disposal.', enforcementMechanism: 'TimescaleDB retention policies and legal hold flags', standards: ['ISO/IEC 27001', 'ISO/IEC 27018'] },
  { code: 'GS-POL-11', name: 'Secure Software Development Policy', purpose: 'Enforces peer review, strict typing, SAST, secret scanning, and reproducible builds.', enforcementMechanism: 'CI/CD quality gates and pinned container digests', standards: ['OWASP ASVS', 'NIST SSDF'] },
  { code: 'GS-POL-12', name: 'Vulnerability Management Policy', purpose: 'Tracks CVEs, CVSS/EPSS prioritization, and SLA-bound remediation.', enforcementMechanism: 'Vulnerability management service and Trivy CI scanning', standards: ['CISA Playbooks', 'NIST CSF 2.0'] },
  { code: 'GS-POL-13', name: 'Incident Response Policy', purpose: 'Defines structured alert triage, incident escalation, containment, and post-mortem review.', enforcementMechanism: 'SOC Console backend state machine and SOAR approval gates', standards: ['NIST SP 800-61 Rev. 3', 'CISA Playbooks'] },
  { code: 'GS-POL-14', name: 'Business Continuity Policy', purpose: 'Maintains deterministic SOC and forensic operations during AI or subsystem outages.', enforcementMechanism: 'Deterministic fallback mode and multi-replica Helm deployments', standards: ['NIST SP 800-34 Rev. 1', 'ISO 22301'] },
  { code: 'GS-POL-15', name: 'Disaster Recovery Policy', purpose: 'Establishes dependency-ordered recovery, RPO/RTO verification, and DR exercises.', enforcementMechanism: 'Encrypted backup CronJob and DR verification runbooks', standards: ['NIST SP 800-34 Rev. 1', 'NIST SP 800-184'] },
  { code: 'GS-POL-16', name: 'Network Security Policy', purpose: 'Enforces zero-trust ingress/egress segmentation and mTLS for sensor telemetry.', enforcementMechanism: 'Kubernetes NetworkPolicies and dedicated :9091 admin listener', standards: ['NIST SP 800-207', 'ISO/IEC 27001'] },
  { code: 'GS-POL-17', name: 'Endpoint Security Policy', purpose: 'Mandates passive telemetry defaults, mTLS agent identity, and human-approved response.', enforcementMechanism: 'Linux eBPF / Windows passive sensors and SOAR four-eyes gate', standards: ['NIST CSF 2.0', 'BD e-GOV CIRT'] },
  { code: 'GS-POL-18', name: 'Third-Party Risk Policy', purpose: 'Evaluates external connectors, data residency, and supply-chain provenance.', enforcementMechanism: 'Connector allowlists, CycloneDX SBOM, and Cosign signing', standards: ['ISO/IEC 27001', 'NIST CSF 2.0'] },
  { code: 'GS-POL-19', name: 'AI Governance Policy', purpose: 'Restricts AI to supervised assistance with prompt-injection defense and 5-level kill switch.', enforcementMechanism: 'SovereignAiGateway, AiKillSwitchService, human approval enforcement', standards: ['NIST AI RMF', 'NIST AI 600-1'] },
  { code: 'GS-POL-20', name: 'Privacy and Data Protection Policy', purpose: 'Minimizes personal data exposure and prohibits unapproved external AI PII egress.', enforcementMechanism: 'Prompt redaction, L1–L5 classification controls, egress kill switch', standards: ['ISO/IEC 27018', 'Applicable National Privacy Law'] },
  { code: 'GS-POL-21', name: 'Change Management Policy', purpose: 'Requires ADRs, expand-and-contract migrations, and peer review for production changes.', enforcementMechanism: 'Protected migrations 001–015, ADR register, dual-control proposals', standards: ['ISO/IEC 27001', 'ITIL'] },
  { code: 'GS-POL-22', name: 'Backup and Restoration Policy', purpose: 'Protects encrypted backups with separate credentials and mandatory SHA-256 restore drills.', enforcementMechanism: 'Backup lifecycle verification and independent restore testing', standards: ['NIST SP 800-34 Rev. 1'] },
  { code: 'GS-POL-23', name: 'Cloud and Infrastructure Security Policy', purpose: 'Hardens containers, pins @sha256 digests, and isolates air-gapped environments.', enforcementMechanism: 'verify-production-release.sh and hardened Helm overlays', standards: ['CIS Kubernetes Benchmark', 'ISO/IEC 27017'] },
  { code: 'GS-POL-24', name: 'Release Management Policy', purpose: 'Requires all 12 release gates and formal authority sign-off prior to Go-Live.', enforcementMechanism: 'Phase 12 Release Acceptance Plan and signed release artifacts', standards: ['NIST SSDF', 'ISO/IEC 27001'] },
];

export class GovernancePolicyService {
  private readonly storePath: string;
  private readonly persistence: WriteThroughPersistenceAdapter<GovernancePolicyStoreState>;
  private state: GovernancePolicyStoreState;

  constructor(
    baseDir?: string,
    opts?: {
      repository?: DomainStateRepository;
      isLocalFallbackAllowed?: () => boolean;
    },
  ) {
    const resolvedDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(resolvedDir, { recursive: true });
    this.storePath = path.join(resolvedDir, 'governance-policy-register.json');
    this.persistence = new WriteThroughPersistenceAdapter<GovernancePolicyStoreState>({
      domainName: 'governance_policy_risk',
      tenantKey: 'platform_global',
      localFilePath: this.storePath,
      repository: opts?.repository,
      isLocalFallbackAllowed: opts?.isLocalFallbackAllowed,
    });
    this.state = this.loadState();
  }

  private buildInitialPolicies(): SovereignPolicyRecord[] {
    const effective = '2026-12-01T00:00:00.000Z';
    const review = '2027-06-01T00:00:00.000Z';
    return BASELINE_24_POLICIES.map((p) => ({
      id: p.code.toLowerCase(),
      code: p.code,
      name: p.name,
      purpose: p.purpose,
      scope: 'All GovShield AI Portals, Services, Agencies, and Cross-Platform Clients',
      owner: 'National Cyber Governance Office',
      approvingAuthority: 'National CISO & Platform Authority',
      version: '1.0.0',
      status: 'ACTIVE',
      effectiveDateIso: effective,
      reviewDateIso: review,
      enforcementMechanism: p.enforcementMechanism,
      relatedStandards: [...p.standards],
      updatedByUid: 'system-baseline',
      updatedAtIso: effective,
    }));
  }

  private loadState(): GovernancePolicyStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const parsed = JSON.parse(
          fs.readFileSync(this.storePath, 'utf8'),
        ) as Partial<GovernancePolicyStoreState>;
        return {
          version: 1,
          policies:
            Array.isArray(parsed.policies) && parsed.policies.length >= 24
              ? parsed.policies
              : this.buildInitialPolicies(),
          risks: Array.isArray(parsed.risks) ? parsed.risks : [],
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
        };
      }
    } catch {
      // Fall back to baseline policies on corrupted file
    }
    const fresh: GovernancePolicyStoreState = {
      version: 1,
      policies: this.buildInitialPolicies(),
      risks: [],
      auditLog: [],
    };
    this.persistence.seedLocalIfAllowed(fresh);
    return fresh;
  }

  private persistState(
    next: GovernancePolicyStoreState = this.state,
    updatedByUid = 'governance-policy-service',
  ): void {
    this.persistence.persist(next, updatedByUid);
  }

  public async hydrateFromPostgres(): Promise<boolean> {
    const remote = await this.persistence.hydrateFromPostgres();
    if (!remote) return false;
    this.state = {
      version: 1,
      policies:
        Array.isArray(remote.policies) && remote.policies.length >= 24
          ? remote.policies
          : this.buildInitialPolicies(),
      risks: Array.isArray(remote.risks) ? remote.risks : [],
      auditLog: Array.isArray(remote.auditLog) ? remote.auditLog : [],
    };
    return true;
  }

  public async flushPostgresWrites(): Promise<void> {
    await this.persistence.flushPendingWrites();
  }

  public getPersistenceStats() {
    return this.persistence.getStats();
  }

  private appendAudit(params: {
    tenantId: string;
    actorUid: string;
    eventType: GovernanceAuditRecord['eventType'];
    targetId: string;
    detail: string;
  }): GovernanceAuditRecord {
    const prev = this.state.auditLog[this.state.auditLog.length - 1];
    const prevHash = prev ? prev.entryHash : '0'.repeat(64);
    const id = `gov-${crypto.randomUUID().slice(0, 12)}`;
    const timestampIso = new Date().toISOString();
    const canonical = JSON.stringify({
      id,
      timestampIso,
      tenantId: params.tenantId,
      actorUid: params.actorUid,
      eventType: params.eventType,
      targetId: params.targetId,
      detail: params.detail,
      prevHash,
    });
    const entryHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
    const record: GovernanceAuditRecord = {
      id,
      timestampIso,
      tenantId: params.tenantId,
      actorUid: params.actorUid,
      eventType: params.eventType,
      targetId: params.targetId,
      detail: params.detail,
      prevHash,
      entryHash,
    };
    this.state.auditLog.push(record);
    if (this.state.auditLog.length > 2000) {
      this.state.auditLog = this.state.auditLog.slice(-1500);
    }
    return record;
  }

  public verifyAuditChain(): { valid: boolean; totalEvents: number; brokenAtId?: string } {
    if (this.state.auditLog.length === 0) return { valid: true, totalEvents: 0 };
    let expectedPrev = this.state.auditLog[0].prevHash;
    for (const entry of this.state.auditLog) {
      if (entry.prevHash !== expectedPrev) {
        return { valid: false, totalEvents: this.state.auditLog.length, brokenAtId: entry.id };
      }
      const canonical = JSON.stringify({
        id: entry.id,
        timestampIso: entry.timestampIso,
        tenantId: entry.tenantId,
        actorUid: entry.actorUid,
        eventType: entry.eventType,
        targetId: entry.targetId,
        detail: entry.detail,
        prevHash: entry.prevHash,
      });
      const expected = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
      if (expected !== entry.entryHash) {
        return { valid: false, totalEvents: this.state.auditLog.length, brokenAtId: entry.id };
      }
      expectedPrev = entry.entryHash;
    }
    return { valid: true, totalEvents: this.state.auditLog.length };
  }

  public listPolicies(): {
    policies: SovereignPolicyRecord[];
    certificationNotice: string;
  } {
    return {
      policies: [...this.state.policies],
      certificationNotice:
        'Policies represent internal sovereign governance baselines and standards mappings. Checklist completion does NOT constitute formal regulatory or ISO certification without independent accredited assessment.',
    };
  }

  public upsertPolicy(params: {
    code: string;
    name: string;
    purpose: string;
    scope: string;
    owner: string;
    approvingAuthority: string;
    version: string;
    status: SovereignPolicyRecord['status'];
    reviewDateIso: string;
    enforcementMechanism: string;
    relatedStandards: string[];
    actorUid: string;
  }): SovereignPolicyRecord {
    const code = params.code.trim().toUpperCase();
    if (!/^GS-POL-[A-Z0-9-]{2,24}$/.test(code)) {
      throw new Error('Policy code must follow format GS-POL-XX.');
    }
    if (params.name.trim().length < 4 || params.purpose.trim().length < 10) {
      throw new Error('Policy name and purpose are required.');
    }
    const nowIso = new Date().toISOString();
    const existingIdx = this.state.policies.findIndex((p) => p.code === code);
    const record: SovereignPolicyRecord = {
      id: code.toLowerCase(),
      code,
      name: params.name.trim(),
      purpose: params.purpose.trim(),
      scope: params.scope.trim() || 'Platform-wide',
      owner: params.owner.trim() || 'National Cyber Governance Office',
      approvingAuthority: params.approvingAuthority.trim() || 'National CISO',
      version: params.version.trim() || '1.1.0',
      status: params.status,
      effectiveDateIso:
        existingIdx >= 0 ? this.state.policies[existingIdx].effectiveDateIso : nowIso,
      reviewDateIso: params.reviewDateIso.trim() || nowIso,
      enforcementMechanism: params.enforcementMechanism.trim(),
      relatedStandards: params.relatedStandards.map((s) => s.trim()).filter(Boolean),
      updatedByUid: params.actorUid,
      updatedAtIso: nowIso,
    };
    if (existingIdx >= 0) {
      this.state.policies[existingIdx] = record;
    } else {
      this.state.policies.push(record);
    }
    this.appendAudit({
      tenantId: '*',
      actorUid: params.actorUid,
      eventType: 'POLICY_UPSERTED',
      targetId: record.code,
      detail: `Policy ${record.code} (${record.name}) set to v${record.version} [${record.status}]`,
    });
    this.persistState();
    return record;
  }

  public getDataClassificationMatrix(): readonly DataClassificationPolicy[] {
    return DATA_CLASSIFICATION_MATRIX;
  }

  public listRisks(tenantId?: string): CybersecurityRiskRecord[] {
    if (!tenantId || tenantId === '*') {
      return [...this.state.risks];
    }
    return this.state.risks.filter((r) => r.tenantId === tenantId);
  }

  public createRisk(params: {
    tenantId: string;
    title: string;
    description: string;
    affectedSystem: string;
    classification: DataClassificationLevel;
    likelihood: RiskLikelihood;
    impact: RiskImpact;
    residualLikelihood: RiskLikelihood;
    residualImpact: RiskImpact;
    existingControls: string;
    treatmentPlan: string;
    ownerUid: string;
    targetDateIso: string;
    actorUid: string;
  }): CybersecurityRiskRecord {
    const tenantId = params.tenantId.trim();
    if (!tenantId) throw new Error('tenantId is required for risk registration.');
    if (params.title.trim().length < 5 || params.description.trim().length < 10) {
      throw new Error('Risk title (>=5 chars) and description (>=10 chars) are required.');
    }
    const clampScore = (n: number): RiskLikelihood =>
      Math.min(Math.max(Math.round(n), 1), 5) as RiskLikelihood;
    const likelihood = clampScore(params.likelihood);
    const impact = clampScore(params.impact);
    const residualLikelihood = clampScore(params.residualLikelihood);
    const residualImpact = clampScore(params.residualImpact);
    const nowIso = new Date().toISOString();

    const record: CybersecurityRiskRecord = {
      id: `rsk-${crypto.randomUUID().slice(0, 12)}`,
      tenantId,
      title: params.title.trim(),
      description: params.description.trim(),
      affectedSystem: params.affectedSystem.trim() || 'Core Platform',
      classification: params.classification,
      likelihood,
      impact,
      inherentScore: likelihood * impact,
      residualLikelihood,
      residualImpact,
      residualScore: residualLikelihood * residualImpact,
      existingControls: params.existingControls.trim(),
      treatmentPlan: params.treatmentPlan.trim(),
      ownerUid: params.ownerUid.trim() || params.actorUid,
      targetDateIso: params.targetDateIso.trim() || nowIso,
      status: 'OPEN',
      createdByUid: params.actorUid,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    this.state.risks.unshift(record);
    this.appendAudit({
      tenantId,
      actorUid: params.actorUid,
      eventType: 'RISK_CREATED',
      targetId: record.id,
      detail: `Registered risk '${record.title}' (inherent=${record.inherentScore}, residual=${record.residualScore}, ${record.classification})`,
    });
    this.persistState();
    return record;
  }

  public acceptRisk(params: {
    riskId: string;
    tenantId: string;
    isPlatformAdmin: boolean;
    actorUid: string;
    justification: string;
  }): CybersecurityRiskRecord {
    const risk = this.state.risks.find((r) => r.id === params.riskId);
    if (!risk) {
      throw new Error(`Risk '${params.riskId}' not found.`);
    }
    if (!params.isPlatformAdmin && risk.tenantId !== params.tenantId) {
      throw new Error('Tenant isolation violation: cannot accept risk belonging to another agency.');
    }
    if (risk.createdByUid === params.actorUid && risk.residualScore >= 15) {
      throw new Error(
        'Separation-of-duties violation: high/critical residual risks (>=15) require an independent accepting authority.',
      );
    }
    const justification = params.justification.trim();
    if (justification.length < 10) {
      throw new Error('Formal risk acceptance justification must be at least 10 characters.');
    }
    const nowIso = new Date().toISOString();
    risk.status = 'ACCEPTED';
    risk.acceptedByUid = params.actorUid;
    risk.acceptedAtIso = nowIso;
    risk.acceptanceJustification = justification;
    risk.updatedAtIso = nowIso;

    this.appendAudit({
      tenantId: risk.tenantId,
      actorUid: params.actorUid,
      eventType: 'RISK_ACCEPTED',
      targetId: risk.id,
      detail: `Formal risk acceptance recorded by ${params.actorUid}: ${justification}`,
    });
    this.persistState();
    return risk;
  }
}

export const governancePolicyService = new GovernancePolicyService();
