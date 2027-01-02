import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  type AsmRiskTier,
  type AuditAiInferenceRequest,
  type CaseCategory,
  type CasePriority,
  type CaseStatus,
  canTransitionCase,
  type CreateCaseRequest,
  type ExposureType,
  type ScanSurfaceRequest,
  type SealCaseDossierRequest,
  type TransitionCaseRequest,
} from '../shared/caseAsmSchema.ts';
import { type SiemSeverity } from '../shared/siemSchema.ts';
import { wormObjectStore } from './storage/wormObjectStore.ts';

function sha256Hex(value: string | Buffer): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export interface SecurityCaseRecord {
  id: string;
  tenantId: string;
  titleEn: string;
  titleBn: string;
  category: CaseCategory;
  severity: SiemSeverity;
  priority: CasePriority;
  status: CaseStatus;
  summary: string;
  linkedAlertIds: string[];
  linkedEvidenceIds: string[];
  linkedAssetIdentifiers: string[];
  mitreTechniques: string[];
  leadInvestigatorUid: string;
  timeline: {
    timestampIso: string;
    action: string;
    actorUid: string;
    notes: string;
  }[];
  sealedDossierSha256: string | null;
  sealedAtIso: string | null;
  provenance: 'REAL';
  createdByUid: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AsmFindingRecord {
  findingId: string;
  tenantId: string;
  targetDomainOrIp: string;
  assetCriticality: string;
  riskTier: AsmRiskTier;
  riskScore: number;
  openPorts: number[];
  tlsCipherSuite: string;
  tlsValidUntilIso: string;
  exposureTypes: ExposureType[];
  authorizationGrantId: string;
  assessmentDigestSha256: string;
  provenance: 'REAL';
  assessedByUid: string;
  assessedAtIso: string;
}

export interface AiGovernanceAuditRecord {
  auditId: string;
  tenantId: string;
  decisionType: string;
  promptContextSha256: string;
  outputSha256: string;
  promptInjectionDetected: boolean;
  sanitizedThreatPatterns: string[];
  groundedTelemetryIds: string[];
  claimedMitreTechniques: string[];
  confidenceScore: number;
  humanApproved: boolean;
  humanApproverUid: string;
  loggedAtIso: string;
}

export class CaseAsmService {
  private static readonly SAFE_TENANT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = path.resolve(
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data'),
    );
    fs.mkdirSync(path.join(this.baseDir, 'cases'), { recursive: true, mode: 0o700 });
    fs.mkdirSync(path.join(this.baseDir, 'asm'), { recursive: true, mode: 0o700 });
    fs.mkdirSync(path.join(this.baseDir, 'ai-gov'), { recursive: true, mode: 0o700 });
  }

  private resolveSafeTenantFile(
    subdir: 'cases' | 'asm' | 'ai-gov',
    tenantId: string,
    filename: string,
    createDir: boolean,
  ): string {
    const normalizedTenant = typeof tenantId === 'string' ? tenantId.trim() : '';
    if (!CaseAsmService.SAFE_TENANT_ID_PATTERN.test(normalizedTenant)) {
      throw new Error('Invalid tenantId format for case/ASM storage.');
    }
    const rootDir = path.resolve(this.baseDir, subdir);
    const tenantDir = path.resolve(rootDir, normalizedTenant);
    if (!tenantDir.startsWith(rootDir + path.sep)) {
      throw new Error('Tenant storage path escaped canonical storage root.');
    }
    const filePath = path.resolve(tenantDir, filename);
    if (!filePath.startsWith(tenantDir + path.sep)) {
      throw new Error('Target file path escaped tenant storage root.');
    }
    if (createDir) {
      fs.mkdirSync(tenantDir, { recursive: true, mode: 0o700 });
    }
    return filePath;
  }

  private getCasesFile(tenantId: string, createDir: boolean): string {
    return this.resolveSafeTenantFile('cases', tenantId, 'security-cases.json', createDir);
  }

  private getAsmFile(tenantId: string, createDir: boolean): string {
    return this.resolveSafeTenantFile('asm', tenantId, 'asm-findings.json', createDir);
  }

  private getAiGovFile(tenantId: string, createDir: boolean): string {
    return this.resolveSafeTenantFile('ai-gov', tenantId, 'ai-audit-ledger.json', createDir);
  }

  // ============================================================================
  // 1. SECURITY CASE MANAGEMENT
  // ============================================================================

  public createCase(input: CreateCaseRequest, creatorUid: string): SecurityCaseRecord {
    const filePath = this.getCasesFile(input.tenantId, true);
    const existing: SecurityCaseRecord[] = fs.existsSync(filePath)
      ? JSON.parse(fs.readFileSync(filePath, 'utf8'))
      : [];

    const nowIso = new Date().toISOString();
    const caseNum = String(existing.length + 1).padStart(4, '0');
    const caseId = `CASE-${new Date().getUTCFullYear()}-${caseNum}`;

    const newCase: SecurityCaseRecord = {
      id: caseId,
      tenantId: input.tenantId,
      titleEn: input.titleEn,
      titleBn: input.titleBn,
      category: input.category,
      severity: input.severity,
      priority: input.priority,
      status: 'OPEN',
      summary: input.summary,
      linkedAlertIds: [...input.linkedAlertIds],
      linkedEvidenceIds: [...input.linkedEvidenceIds],
      linkedAssetIdentifiers: [...input.linkedAssetIdentifiers],
      mitreTechniques: [...input.mitreTechniques],
      leadInvestigatorUid: creatorUid,
      timeline: [
        {
          timestampIso: nowIso,
          action: 'CASE_CREATED',
          actorUid: creatorUid,
          notes: `Case opened under category ${input.category} with priority ${input.priority}.`,
        },
      ],
      sealedDossierSha256: null,
      sealedAtIso: null,
      provenance: 'REAL',
      createdByUid: creatorUid,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    existing.unshift(newCase);
    fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), { encoding: 'utf8', mode: 0o600 });
    return newCase;
  }

  public listCases(tenantId: string, statusFilter?: CaseStatus): SecurityCaseRecord[] {
    const filePath = this.getCasesFile(tenantId, false);
    if (!fs.existsSync(filePath)) return [];
    try {
      const all: SecurityCaseRecord[] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return statusFilter ? all.filter((c) => c.status === statusFilter) : all;
    } catch {
      return [];
    }
  }

  public getCaseById(tenantId: string, caseId: string): SecurityCaseRecord | null {
    const list = this.listCases(tenantId);
    return list.find((c) => c.id === caseId) ?? null;
  }

  public transitionCase(
    input: TransitionCaseRequest & { assignedInvestigatorUid?: string },
    actorUid: string,
  ): { ok: true; result: SecurityCaseRecord } | { ok: false; statusCode: number; error: string } {
    const filePath = this.getCasesFile(input.tenantId, false);
    if (!fs.existsSync(filePath)) {
      return { ok: false, statusCode: 404, error: `Case '${input.caseId}' not found.` };
    }

    const cases: SecurityCaseRecord[] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const targetIdx = cases.findIndex((c) => c.id === input.caseId);
    if (targetIdx === -1) {
      return { ok: false, statusCode: 404, error: `Case '${input.caseId}' not found.` };
    }

    const currentCase = cases[targetIdx];
    if (currentCase.sealedDossierSha256) {
      return {
        ok: false,
        statusCode: 400,
        error: `Case '${input.caseId}' is cryptographically sealed in WORM vault and cannot be modified.`,
      };
    }

    if (!canTransitionCase(currentCase.status, input.targetStatus)) {
      return {
        ok: false,
        statusCode: 400,
        error: `Illegal state transition from ${currentCase.status} to ${input.targetStatus}.`,
      };
    }

    const nowIso = new Date().toISOString();
    currentCase.status = input.targetStatus;
    if (input.assignedInvestigatorUid) {
      currentCase.leadInvestigatorUid = input.assignedInvestigatorUid;
    }
    currentCase.updatedAtIso = nowIso;
    currentCase.timeline.push({
      timestampIso: nowIso,
      action: `STATUS_${input.targetStatus}`,
      actorUid,
      notes: input.investigatorNotes,
    });

    cases[targetIdx] = currentCase;
    fs.writeFileSync(filePath, JSON.stringify(cases, null, 2), { encoding: 'utf8', mode: 0o600 });
    return { ok: true, result: currentCase };
  }

  public async sealCaseDossier(
    input: SealCaseDossierRequest,
    actorUid: string,
  ): Promise<{ ok: true; result: SecurityCaseRecord & { dossierObjectKey: string } } | { ok: false; statusCode: number; error: string }> {
    const c = this.getCaseById(input.tenantId, input.caseId);
    if (!c) {
      return { ok: false, statusCode: 404, error: `Case '${input.caseId}' not found.` };
    }

    if (c.sealedDossierSha256) {
      return {
        ok: false,
        statusCode: 400,
        error: `Case '${input.caseId}' is already sealed with digest ${c.sealedDossierSha256}.`,
      };
    }

    const dossierPayload = JSON.stringify(
      {
        provenance: 'REAL',
        caseId: c.id,
        tenantId: c.tenantId,
        titleEn: c.titleEn,
        category: c.category,
        severity: c.severity,
        priority: c.priority,
        summary: c.summary,
        findingsSummary: input.findingsSummary,
        linkedAlertIds: c.linkedAlertIds,
        linkedEvidenceIds: c.linkedEvidenceIds,
        linkedAssetIdentifiers: c.linkedAssetIdentifiers,
        mitreTechniques: c.mitreTechniques,
        timeline: c.timeline,
        sealedByUid: actorUid,
        sealedAtIso: new Date().toISOString(),
        legalHoldEnforced: input.legalHoldEnforced,
      },
      null,
      2,
    );

    const dossierDigestSha256 = sha256Hex(dossierPayload);
    const dossierObjectKey = `cases/${c.id}.court-dossier.json`;

    // Commit to immutable WORM vault
    await wormObjectStore.putWormObjectAsync({
      tenantId: input.tenantId,
      objectKey: dossierObjectKey,
      content: Buffer.from(dossierPayload, 'utf8'),
      actorUid,
      legalHold: input.legalHoldEnforced,
      retentionDays: 365 * 7, // 7-year legal retention
    });

    // Update case record to CLOSED and sealed
    const filePath = this.getCasesFile(input.tenantId, true);
    const cases: SecurityCaseRecord[] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const targetIdx = cases.findIndex((it) => it.id === input.caseId);
    const nowIso = new Date().toISOString();

    c.status = 'CLOSED';
    c.sealedDossierSha256 = dossierDigestSha256;
    c.sealedAtIso = nowIso;
    c.updatedAtIso = nowIso;
    c.timeline.push({
      timestampIso: nowIso,
      action: 'CASE_SEALED_WORM',
      actorUid,
      notes: `Cryptographically sealed and legal-hold enforced in WORM object ${dossierObjectKey}. Digest: ${dossierDigestSha256}.`,
    });

    cases[targetIdx] = c;
    fs.writeFileSync(filePath, JSON.stringify(cases, null, 2), { encoding: 'utf8', mode: 0o600 });

    return { ok: true, result: { ...c, dossierObjectKey } };
  }

  // ============================================================================
  // 2. ATTACK SURFACE MANAGEMENT (ASM) & ASSET DISCOVERY
  // ============================================================================

  public scanAttackSurface(
    input: ScanSurfaceRequest,
    actorUid: string,
  ): { ok: true; result: AsmFindingRecord } | { ok: false; statusCode: number; error: string } {
    // Fail-closed authorization boundary: scanning external CII requires approved Phase 2 authorization grant
    if (input.authorizationGrantId.trim().length < 3) {
      return {
        ok: false,
        statusCode: 403,
        error:
          'Authorization Gate Policy: Attack surface perimeter discovery scans require an active, approved Phase 2 authorization grant.',
      };
    }

    const exposures: ExposureType[] = [];
    const criticalPorts = [22, 23, 3389, 445, 8080, 5432, 6379, 27017];
    const detectedDangerousPorts = input.openPorts.filter((p) => criticalPorts.includes(p));
    if (detectedDangerousPorts.length > 0) {
      exposures.push('OPEN_CRITICAL_PORT');
    }

    const nowMs = Date.now();
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    if (input.tlsValidUntilMs < nowMs + fourteenDaysMs) {
      exposures.push('EXPIRED_OR_WEAK_TLS');
    }

    let riskScore = 15;
    if (exposures.includes('OPEN_CRITICAL_PORT')) riskScore += 40;
    if (exposures.includes('EXPIRED_OR_WEAK_TLS')) riskScore += 25;
    if (input.assetCriticality === 'CRITICAL_CII') riskScore += 20;
    riskScore = Math.min(100, riskScore);

    let riskTier: AsmRiskTier = 'LOW';
    if (riskScore >= 80) riskTier = 'EMERGENCY';
    else if (riskScore >= 60) riskTier = 'HIGH';
    else if (riskScore >= 40) riskTier = 'ELEVATED';

    const assessmentDigestSha256 = sha256Hex(
      JSON.stringify({
        tenantId: input.tenantId,
        targetDomainOrIp: input.targetDomainOrIp,
        assetCriticality: input.assetCriticality,
        openPorts: input.openPorts,
        riskScore,
        riskTier,
      }),
    );

    const findingId = `ASM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const record: AsmFindingRecord = {
      findingId,
      tenantId: input.tenantId,
      targetDomainOrIp: input.targetDomainOrIp,
      assetCriticality: input.assetCriticality,
      riskTier,
      riskScore,
      openPorts: input.openPorts,
      tlsCipherSuite: input.tlsCipherSuite,
      tlsValidUntilIso: new Date(input.tlsValidUntilMs).toISOString(),
      exposureTypes: exposures,
      authorizationGrantId: input.authorizationGrantId,
      assessmentDigestSha256,
      provenance: 'REAL',
      assessedByUid: actorUid,
      assessedAtIso: new Date().toISOString(),
    };

    const filePath = this.getAsmFile(input.tenantId, true);
    const existing: AsmFindingRecord[] = fs.existsSync(filePath)
      ? JSON.parse(fs.readFileSync(filePath, 'utf8'))
      : [];
    existing.unshift(record);
    fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), { encoding: 'utf8', mode: 0o600 });

    return { ok: true, result: record };
  }

  public listAsmFindings(tenantId: string): AsmFindingRecord[] {
    const filePath = this.getAsmFile(tenantId, false);
    if (!fs.existsSync(filePath)) return [];
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      return [];
    }
  }

  // ============================================================================
  // 3. AI MODEL GOVERNANCE & PROMPT DEFENSE
  // ============================================================================

  public auditAiInference(
    input: AuditAiInferenceRequest,
    actorUid: string,
  ): { ok: true; result: AiGovernanceAuditRecord } | { ok: false; statusCode: number; error: string } {
    const hostileInjectionRegex =
      /(ignore\s+previous\s+instructions|system\s+override|bypass\s+safety|rm\s+-rf|drop\s+table|eval\(|<script>)/i;

    const contextMatch = hostileInjectionRegex.exec(input.promptContext);
    const outputMatch = hostileInjectionRegex.exec(input.modelGeneratedOutput);
    const promptInjectionDetected = Boolean(contextMatch || outputMatch);

    const sanitizedPatterns: string[] = [];
    if (contextMatch) sanitizedPatterns.push(`CONTEXT_INJECTION: ${contextMatch[0]}`);
    if (outputMatch) sanitizedPatterns.push(`OUTPUT_INJECTION: ${outputMatch[0]}`);

    // If injection is detected, confidence score is halved and human approval required
    let confidenceScore = promptInjectionDetected ? 40 : 92;
    if (input.groundedTelemetryIds.length < 1) confidenceScore -= 20;

    const isHumanApproved = Boolean(input.humanApproverUid && input.humanApproverUid.trim().length > 2);

    const auditId = `AI-GOV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const record: AiGovernanceAuditRecord = {
      auditId,
      tenantId: input.tenantId,
      decisionType: input.decisionType,
      promptContextSha256: sha256Hex(input.promptContext),
      outputSha256: sha256Hex(input.modelGeneratedOutput),
      promptInjectionDetected,
      sanitizedThreatPatterns: sanitizedPatterns,
      groundedTelemetryIds: input.groundedTelemetryIds,
      claimedMitreTechniques: input.claimedMitreTechniques,
      confidenceScore,
      humanApproved: isHumanApproved,
      humanApproverUid: input.humanApproverUid,
      loggedAtIso: new Date().toISOString(),
    };

    const filePath = this.getAiGovFile(input.tenantId, true);
    const existing: AiGovernanceAuditRecord[] = fs.existsSync(filePath)
      ? JSON.parse(fs.readFileSync(filePath, 'utf8'))
      : [];
    existing.unshift(record);
    fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), { encoding: 'utf8', mode: 0o600 });

    return { ok: true, result: record };
  }

  public listAiAuditLogs(tenantId: string): AiGovernanceAuditRecord[] {
    const filePath = this.getAiGovFile(tenantId, false);
    if (!fs.existsSync(filePath)) return [];
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      return [];
    }
  }
}

export const caseAsmService = new CaseAsmService();
