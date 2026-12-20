import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  type DetectionEngineType,
  type DetectionRuleStatus,
  type DetectionTestCase,
  canTransitionRule,
} from '../shared/detectionSchema.ts';
import { type SiemProvenance, type SiemSeverity } from '../shared/siemSchema.ts';
import { pgClientManager } from './db/pgClient.ts';
import {
  type DetectionTestRunResult,
  type SigmaValidationResult,
  runDetectionRuleTests,
  signDetectionRelease,
  validateSigmaRule,
} from './detectionService.ts';
import { WormObjectStoreService, wormObjectStore } from './storage/wormObjectStore.ts';

export interface DetectionRuleVersionSnapshot {
  version: string;
  sigmaYaml: string;
  ruleDigestSha256: string;
  suppressionNotes: string;
  changeNotes: string;
  authorUid: string;
  createdAtMs: number;
}

export interface DetectionRuleStoredRecord {
  id: string;
  tenantId: string;
  ruleCode: string;
  version: string;
  titleEn: string;
  titleBn: string;
  engineType: DetectionEngineType;
  severity: SiemSeverity;
  confidence: number;
  mitreTactic: string;
  mitreTechniques: string[];
  sigmaYaml: string;
  ruleDigestSha256: string;
  suppressionNotes: string;
  status: DetectionRuleStatus;
  aiAssisted: boolean;
  aiInvocationSha256: string;
  lastTestPassed: boolean;
  lastTestReportSha256: string;
  releaseSignatureSha256: string;
  releaseWormUri: string;
  rollbackReason: string;
  provenance: SiemProvenance;
  createdBy: string;
  approvedBy: string;
  deployedBy: string;
  versions: DetectionRuleVersionSnapshot[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RuleTestRunStoredRecord {
  id: string;
  tenantId: string;
  ruleId: string;
  ruleVersion: string;
  ruleDigestSha256: string;
  totalCases: number;
  positiveExpected: number;
  positiveMatched: number;
  negativeExpected: number;
  falsePositives: number;
  passed: boolean;
  testReportSha256: string;
  summary: string;
  executedBy: string;
  createdAtMs: number;
}

interface DetectionStoreState {
  version: number;
  rules: DetectionRuleStoredRecord[];
  testRuns: RuleTestRunStoredRecord[];
}

export class DetectionDomainError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

export class DetectionRuleStoreService {
  private readonly storePath: string;
  private readonly wormStore: WormObjectStoreService;
  private state: DetectionStoreState;

  constructor(baseDir?: string) {
    const dataDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'detection-rules-store.json');
    this.wormStore = baseDir ? new WormObjectStoreService(baseDir) : wormObjectStore;
    this.state = this.loadState();
  }

  private assertPersistenceAllowed(): void {
    const localAllowed =
      process.env.NODE_ENV !== 'production' ||
      process.env.GOVSHIELD_ALLOW_LOCAL_PERSISTENCE === 'true';
    if (!pgClientManager.isConfigured() && !localAllowed) {
      throw new DetectionDomainError(
        503,
        'persistence-unavailable',
        'Production persistence requires DATABASE_URL (PostgreSQL/TimescaleDB).',
      );
    }
  }

  private loadState(): DetectionStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DetectionStoreState>;
        return {
          version: 1,
          rules: Array.isArray(parsed.rules) ? parsed.rules : [],
          testRuns: Array.isArray(parsed.testRuns) ? parsed.testRuns : [],
        };
      }
    } catch {
      // Fallback to clean state
    }
    const clean: DetectionStoreState = {
      version: 1,
      rules: [],
      testRuns: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(nextState: DetectionStoreState = this.state): void {
    const tmpPath = `${this.storePath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  private async tryPgSync(
    tenantId: string,
    operationName: string,
    fn: (query: (sql: string, params: readonly unknown[]) => Promise<unknown>) => Promise<void>,
  ): Promise<void> {
    if (!pgClientManager.isConfigured()) return;
    try {
      await pgClientManager.withTenantTransaction(tenantId, async (client) => {
        await fn((sql, params) => client.query(sql, [...params]));
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PostgreSQL sync error';
      console.error(JSON.stringify({ event: 'detection_pg_sync_warning', operationName, tenantId, msg }));
    }
  }

  private requireRule(tenantId: string, ruleId: string): DetectionRuleStoredRecord {
    const found = this.state.rules.find((r) => r.id === ruleId && r.tenantId === tenantId);
    if (!found) {
      throw new DetectionDomainError(
        404,
        'detection-rule-not-found',
        `Detection rule '${ruleId}' not found for tenant '${tenantId}'.`,
      );
    }
    return found;
  }

  // --------------------------------------------------------------------------
  // QUERIES
  // --------------------------------------------------------------------------
  public listRules(tenantId: string): DetectionRuleStoredRecord[] {
    this.assertPersistenceAllowed();
    return this.state.rules
      .filter((r) => r.tenantId === tenantId)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  public listTestRuns(tenantId: string, ruleId?: string): RuleTestRunStoredRecord[] {
    this.assertPersistenceAllowed();
    return this.state.testRuns
      .filter((t) => t.tenantId === tenantId && (!ruleId || t.ruleId === ruleId))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  // --------------------------------------------------------------------------
  // LIFECYCLE MUTATIONS
  // --------------------------------------------------------------------------
  public createRule(params: {
    tenantId: string;
    ruleCode: string;
    version: string;
    titleEn: string;
    titleBn: string;
    engineType: DetectionEngineType;
    severity: SiemSeverity;
    confidence: number;
    mitreTactic: string;
    mitreTechniques: string[];
    sigmaYaml: string;
    suppressionNotes: string;
    aiAssisted: boolean;
    aiInvocationSha256: string;
    provenance: SiemProvenance;
    actorUid: string;
  }): { rule: DetectionRuleStoredRecord; validation: SigmaValidationResult } {
    this.assertPersistenceAllowed();

    const validation = validateSigmaRule({
      sigmaYaml: params.sigmaYaml,
      engineType: params.engineType,
    });
    if (!validation.ebpfSeparated) {
      throw new DetectionDomainError(
        403,
        'ebpf-separation-violation',
        validation.errors[0] || 'Kernel eBPF directives are forbidden in Detection Engineering rules.',
      );
    }

    const cleanCode = params.ruleCode.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
    const nowMs = Date.now();
    const id = `rule_${cleanCode.slice(0, 20)}_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;
    const version = params.version.trim().slice(0, 24) || '1.0.0';

    const mitreClean = (
      params.mitreTechniques.length > 0 ? params.mitreTechniques : validation.parsed.mitreTechniques
    )
      .map((m) => m.trim().toUpperCase().slice(0, 32))
      .filter((m) => m.length >= 2)
      .slice(0, 8);

    const cleanYaml = params.sigmaYaml.trim().slice(0, 6000);
    const cleanSuppression = params.suppressionNotes.trim().slice(0, 300);

    const rule: DetectionRuleStoredRecord = {
      id,
      tenantId: params.tenantId,
      ruleCode: cleanCode,
      version,
      titleEn: params.titleEn.trim().slice(0, 200),
      titleBn: (params.titleBn.trim() || params.titleEn.trim()).slice(0, 200),
      engineType: params.engineType,
      severity: params.severity,
      confidence: Math.max(0, Math.min(100, Math.round(params.confidence))),
      mitreTactic: params.mitreTactic.trim().slice(0, 48) || 'Execution',
      mitreTechniques: mitreClean,
      sigmaYaml: cleanYaml,
      ruleDigestSha256: validation.ruleDigestSha256,
      suppressionNotes: cleanSuppression,
      status: 'DRAFT',
      aiAssisted: params.aiAssisted,
      aiInvocationSha256: params.aiInvocationSha256.slice(0, 64),
      lastTestPassed: false,
      lastTestReportSha256: '',
      releaseSignatureSha256: '',
      releaseWormUri: '',
      rollbackReason: '',
      provenance: params.provenance,
      createdBy: params.actorUid,
      approvedBy: '',
      deployedBy: '',
      versions: [
        {
          version,
          sigmaYaml: cleanYaml,
          ruleDigestSha256: validation.ruleDigestSha256,
          suppressionNotes: cleanSuppression,
          changeNotes: params.aiAssisted ? 'Initial AI-assisted DRAFT rule' : 'Initial DRAFT rule',
          authorUid: params.actorUid,
          createdAtMs: nowMs,
        },
      ],
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.state.rules.unshift(rule);
    this.persistState();
    return { rule, validation };
  }

  public validateAndUpdateDraft(params: {
    tenantId: string;
    ruleId: string;
    sigmaYaml: string;
    suppressionNotes: string;
    actorUid: string;
  }): { rule: DetectionRuleStoredRecord; validation: SigmaValidationResult } {
    this.assertPersistenceAllowed();
    const rule = this.requireRule(params.tenantId, params.ruleId);
    if (rule.status === 'DEPLOYED' || rule.status === 'DEPRECATED') {
      throw new DetectionDomainError(
        409,
        'rule-immutable-state',
        `Cannot mutate Sigma YAML while rule '${rule.ruleCode}' is in ${rule.status} state; create a new version first.`,
      );
    }

    const validation = validateSigmaRule({
      sigmaYaml: params.sigmaYaml,
      engineType: rule.engineType,
    });
    if (!validation.valid) {
      throw new DetectionDomainError(
        422,
        'sigma-validation-failed',
        `Sigma validation failed: ${validation.errors.join(' ')}`,
      );
    }

    const nowMs = Date.now();
    rule.sigmaYaml = params.sigmaYaml.trim().slice(0, 6000);
    rule.ruleDigestSha256 = validation.ruleDigestSha256;
    rule.suppressionNotes = params.suppressionNotes.trim().slice(0, 300);
    if (validation.parsed.mitreTechniques.length > 0) {
      rule.mitreTechniques = validation.parsed.mitreTechniques.slice(0, 8);
    }
    rule.status = 'VALIDATED';
    rule.lastTestPassed = false;
    rule.lastTestReportSha256 = '';
    rule.approvedBy = '';
    rule.updatedAtMs = nowMs;

    const currentVer = rule.versions.find((v) => v.version === rule.version);
    if (currentVer) {
      currentVer.sigmaYaml = rule.sigmaYaml;
      currentVer.ruleDigestSha256 = rule.ruleDigestSha256;
      currentVer.suppressionNotes = rule.suppressionNotes;
    }

    this.persistState();
    return { rule, validation };
  }

  public async runAndPersistTests(params: {
    tenantId: string;
    ruleId: string;
    testCases: DetectionTestCase[];
    actorUid: string;
  }): Promise<{
    rule: DetectionRuleStoredRecord;
    testRun: RuleTestRunStoredRecord;
    report: DetectionTestRunResult;
  }> {
    this.assertPersistenceAllowed();
    const rule = this.requireRule(params.tenantId, params.ruleId);

    const run = runDetectionRuleTests({
      ruleCode: rule.ruleCode,
      ruleVersion: rule.version,
      sigmaYaml: rule.sigmaYaml,
      testCases: params.testCases,
    });
    if (!run.ok) {
      throw new DetectionDomainError(422, 'rule-test-unprocessable', run.error);
    }

    const nowMs = Date.now();
    const testRun: RuleTestRunStoredRecord = {
      id: `trun_${nowMs}_${crypto.randomBytes(4).toString('hex')}`,
      tenantId: params.tenantId,
      ruleId: rule.id,
      ruleVersion: rule.version,
      ruleDigestSha256: run.result.ruleDigestSha256,
      totalCases: run.result.totalCases,
      positiveExpected: run.result.positiveExpected,
      positiveMatched: run.result.positiveMatched,
      negativeExpected: run.result.negativeExpected,
      falsePositives: run.result.falsePositives,
      passed: run.result.passed,
      testReportSha256: run.result.testReportSha256,
      summary: run.result.summary.slice(0, 400),
      executedBy: params.actorUid,
      createdAtMs: nowMs,
    };

    this.state.testRuns.unshift(testRun);
    if (['DRAFT', 'VALIDATED', 'TESTED'].includes(rule.status)) {
      rule.status = run.result.passed ? 'TESTED' : 'VALIDATED';
      rule.lastTestPassed = run.result.passed;
      rule.lastTestReportSha256 = run.result.testReportSha256;
      rule.updatedAtMs = nowMs;
    }
    this.persistState();

    await this.tryPgSync(params.tenantId, 'runAndPersistTests', async (query) => {
      await query(
        `INSERT INTO detection_rule_test_runs
           (run_id, tenant_key, rule_id, rule_digest_sha256, passed, positive_matches, positive_total, false_positives, negative_total, test_report_sha256, executed_by_uid)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (run_id) DO NOTHING`,
        [
          testRun.id,
          testRun.tenantId,
          testRun.ruleId,
          testRun.ruleDigestSha256,
          testRun.passed,
          testRun.positiveMatched,
          testRun.positiveExpected,
          testRun.falsePositives,
          testRun.negativeExpected,
          testRun.testReportSha256,
          testRun.executedBy,
        ],
      );
    });

    return { rule, testRun, report: run.result };
  }

  public submitForApproval(params: {
    tenantId: string;
    ruleId: string;
  }): DetectionRuleStoredRecord {
    this.assertPersistenceAllowed();
    const rule = this.requireRule(params.tenantId, params.ruleId);

    if (!rule.lastTestPassed || !rule.lastTestReportSha256) {
      throw new DetectionDomainError(
        422,
        'rule-tests-required',
        'Rule must pass deterministic positive and negative false-positive tests before dual-control approval.',
      );
    }
    if (!canTransitionRule(rule.status, 'PENDING_APPROVAL')) {
      throw new DetectionDomainError(
        409,
        'invalid-rule-transition',
        `Cannot submit detection rule for approval from ${rule.status} status.`,
      );
    }

    rule.status = 'PENDING_APPROVAL';
    rule.updatedAtMs = Date.now();
    this.persistState();
    return rule;
  }

  public approveRule(params: {
    tenantId: string;
    ruleId: string;
    actorUid: string;
    isPlatformAdmin: boolean;
  }): DetectionRuleStoredRecord {
    this.assertPersistenceAllowed();
    const rule = this.requireRule(params.tenantId, params.ruleId);

    if (!canTransitionRule(rule.status, 'APPROVED')) {
      throw new DetectionDomainError(
        409,
        'invalid-rule-transition',
        `Detection rule must be PENDING_APPROVAL or ROLLED_BACK before approval (current: ${rule.status}).`,
      );
    }
    if (!rule.lastTestPassed) {
      throw new DetectionDomainError(
        422,
        'rule-tests-required',
        'Cannot approve rule without a passing positive/negative test report.',
      );
    }
    if (rule.createdBy === params.actorUid && !params.isPlatformAdmin) {
      throw new DetectionDomainError(
        403,
        'dual-control-violation',
        'Dual-control separation of duties violation: Rule author cannot self-approve unless Platform Super Admin.',
      );
    }

    rule.status = 'APPROVED';
    rule.approvedBy = params.actorUid;
    rule.updatedAtMs = Date.now();
    this.persistState();
    return rule;
  }

  public async deploySignedRule(params: {
    tenantId: string;
    ruleId: string;
    actorUid: string;
    isPlatformAdmin: boolean;
    correlationId: string;
  }): Promise<{ rule: DetectionRuleStoredRecord; releaseSignatureSha256: string; wormUri: string }> {
    this.assertPersistenceAllowed();
    const rule = this.requireRule(params.tenantId, params.ruleId);

    if (!canTransitionRule(rule.status, 'DEPLOYED')) {
      throw new DetectionDomainError(
        409,
        'invalid-rule-transition',
        `Detection rule must be APPROVED (or ROLLED_BACK re-release) before signing & deployment (current: ${rule.status}).`,
      );
    }

    const signed = signDetectionRelease(
      {
        tenantId: params.tenantId,
        ruleId: rule.id,
        ruleCode: rule.ruleCode,
        ruleVersion: rule.version,
        ruleDigestSha256: rule.ruleDigestSha256,
        lastTestReportSha256: rule.lastTestReportSha256,
        lastTestPassed: rule.lastTestPassed,
        authorUid: rule.createdBy,
        approverUid: rule.approvedBy,
      },
      params.actorUid,
      params.isPlatformAdmin,
      params.correlationId,
    );

    if (!signed.ok) {
      throw new DetectionDomainError(signed.statusCode, 'release-gate-denied', signed.error);
    }

    const objectKey = `detections/${rule.id}/releases/v${rule.version}_${signed.result.releaseSignatureSha256.slice(0, 12)}.json`;
    const wormMeta = await this.wormStore.putWormObjectAsync({
      tenantId: params.tenantId,
      objectKey,
      content: JSON.stringify(
        {
          release: signed.result,
          sigmaYaml: rule.sigmaYaml,
          ruleDigestSha256: rule.ruleDigestSha256,
          testReportSha256: rule.lastTestReportSha256,
          mitreTactic: rule.mitreTactic,
          mitreTechniques: rule.mitreTechniques,
        },
        null,
        2,
      ),
      actorUid: params.actorUid,
      legalHold: false,
    });

    rule.status = 'DEPLOYED';
    rule.deployedBy = params.actorUid;
    rule.releaseSignatureSha256 = signed.result.releaseSignatureSha256;
    rule.releaseWormUri = wormMeta.uri;
    rule.updatedAtMs = Date.now();
    this.persistState();

    return {
      rule,
      releaseSignatureSha256: signed.result.releaseSignatureSha256,
      wormUri: wormMeta.uri,
    };
  }

  public rollbackOrDeprecateRule(params: {
    tenantId: string;
    ruleId: string;
    nextStatus: 'ROLLED_BACK' | 'DEPRECATED';
    reason: string;
    actorUid: string;
  }): DetectionRuleStoredRecord {
    this.assertPersistenceAllowed();
    const rule = this.requireRule(params.tenantId, params.ruleId);

    if (!canTransitionRule(rule.status, params.nextStatus)) {
      throw new DetectionDomainError(
        409,
        'invalid-rule-transition',
        `Cannot transition rule '${rule.ruleCode}' from ${rule.status} to ${params.nextStatus}.`,
      );
    }

    rule.status = params.nextStatus;
    rule.rollbackReason = `${params.reason.trim()} [by ${params.actorUid}]`.slice(0, 400);
    rule.updatedAtMs = Date.now();
    this.persistState();
    return rule;
  }

  public createNewVersion(params: {
    tenantId: string;
    ruleId: string;
    nextVersion: string;
    sigmaYaml: string;
    suppressionNotes: string;
    changeNotes: string;
    actorUid: string;
  }): { rule: DetectionRuleStoredRecord; validation: SigmaValidationResult } {
    this.assertPersistenceAllowed();
    const rule = this.requireRule(params.tenantId, params.ruleId);
    const cleanVer = params.nextVersion.trim().slice(0, 24);
    if (rule.versions.some((v) => v.version === cleanVer)) {
      throw new DetectionDomainError(
        409,
        'duplicate-rule-version',
        `Version '${cleanVer}' already exists for detection rule '${rule.ruleCode}'.`,
      );
    }

    const validation = validateSigmaRule({
      sigmaYaml: params.sigmaYaml,
      engineType: rule.engineType,
    });
    if (!validation.ebpfSeparated) {
      throw new DetectionDomainError(
        403,
        'ebpf-separation-violation',
        validation.errors[0] || 'Kernel eBPF directives are forbidden in Sigma rules.',
      );
    }

    const nowMs = Date.now();
    const cleanYaml = params.sigmaYaml.trim().slice(0, 6000);
    const cleanSuppression = params.suppressionNotes.trim().slice(0, 300);

    rule.versions.unshift({
      version: cleanVer,
      sigmaYaml: cleanYaml,
      ruleDigestSha256: validation.ruleDigestSha256,
      suppressionNotes: cleanSuppression,
      changeNotes: params.changeNotes.trim().slice(0, 400),
      authorUid: params.actorUid,
      createdAtMs: nowMs,
    });
    rule.version = cleanVer;
    rule.sigmaYaml = cleanYaml;
    rule.ruleDigestSha256 = validation.ruleDigestSha256;
    rule.suppressionNotes = cleanSuppression;
    rule.status = validation.valid ? 'VALIDATED' : 'DRAFT';
    rule.lastTestPassed = false;
    rule.lastTestReportSha256 = '';
    rule.approvedBy = '';
    rule.deployedBy = '';
    rule.releaseSignatureSha256 = '';
    rule.createdBy = params.actorUid; // new version author for dual-control enforcement
    rule.updatedAtMs = nowMs;

    this.persistState();
    return { rule, validation };
  }
}

export const detectionStoreService = new DetectionRuleStoreService();
