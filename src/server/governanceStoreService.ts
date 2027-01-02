import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  type AssessPqcReadinessRequest,
  type ComplianceControlItem,
  type ComplianceFramework,
  type ComplianceGrade,
  type EvaluateSectorComplianceRequest,
  type IngestOtPassiveTelemetryRequest,
  type OtFrameAction,
  type OtNistStage,
  type OtProtocol,
  type OtTapMode,
  type PqcCurrentAlgorithm,
  type PqcTargetStandard,
  type QuantumVulnerabilityLevel,
  type SectorAssetCriticality,
  type SectorProfileStatus,
  type SectorTrack,
  type TlsPosture,
} from '../shared/sectorSchema.ts';
import { pgClientManager } from './db/pgClient.ts';
import { detectionStoreService, DetectionRuleStoreService } from './detectionStoreService.ts';
import { forensicStoreService, ForensicStudioStoreService } from './forensicStoreService.ts';
import { identityGovernance, IdentityGovernanceService } from './identityGovernanceService.ts';
import { operationsVault, OperationsVaultService } from './operationsService.ts';
import {
  assessPqcCryptoPosture,
  evaluateOtPassiveObservation,
  evaluateSectorCompliance,
  type ComplianceFindingWithSla,
} from './sectorService.ts';
import { socStoreService, SocConsoleStoreService } from './socStoreService.ts';
import { WormObjectStoreService, wormObjectStore } from './storage/wormObjectStore.ts';

const EPHEMERAL_GOV_ATTESTATION_KEY = crypto.randomBytes(32);

function getAttestationSecret(): Buffer | string {
  const configured = process.env.GOVSHIELD_ATTESTATION_KEY?.trim();
  if (configured && configured.length >= 16) {
    if (process.env.NODE_ENV === 'production' && configured.length < 32) {
      throw new Error(
        'Production Security Failure: GOVSHIELD_ATTESTATION_KEY must be at least 32 characters.',
      );
    }
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Production Security Failure: GOVSHIELD_ATTESTATION_KEY (>=32 chars) is required for cryptographic governance attestation.',
    );
  }
  return EPHEMERAL_GOV_ATTESTATION_KEY;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function computeHmacHex(canonicalPayload: string): string {
  return crypto
    .createHmac('sha256', getAttestationSecret())
    .update(canonicalPayload, 'utf8')
    .digest('hex');
}

export interface SectorComplianceProfileStored {
  id: string;
  tenantId: string;
  sectorTrack: 'CII_NATIONAL' | 'BANKING_FINANCE';
  framework: ComplianceFramework;
  organizationName: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  assetCriticality: SectorAssetCriticality;
  cirtNotificationReady: boolean;
  dataResidencyVerified: boolean;
  controls: ComplianceControlItem[];
  readinessScore: number;
  complianceGrade: ComplianceGrade;
  status: SectorProfileStatus;
  mandatoryFindings: string[];
  findingsWithSla: ComplianceFindingWithSla[];
  assessmentDigestSha256: string;
  approvedByUid: string;
  signOffNotes: string;
  provenance: 'REAL';
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OtPassiveObservationStored {
  id: string;
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  facilityName: string;
  protocol: OtProtocol;
  tapMode: OtTapMode;
  observedFrameAction: OtFrameAction;
  sourceIp: string;
  destinationPlc: string;
  metricLabel: string;
  metricValue: string;
  passiveOnlyEnforced: true;
  activeCommandAttempted: false;
  nistStage: OtNistStage;
  anomalyDetected: boolean;
  severity: 'CRITICAL' | 'HIGH' | 'INFO';
  recommendedHumanAction: string;
  observationDigestSha256: string;
  wormObjectUri: string;
  recordedByUid: string;
  provenance: 'REAL';
  createdAtMs: number;
}

export interface PqcCryptoAssetStored {
  id: string;
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  assetCriticality: SectorAssetCriticality;
  sectorTrack: SectorTrack;
  currentAlgorithm: PqcCurrentAlgorithm;
  targetPqcStandard: PqcTargetStandard;
  tlsPosture: TlsPosture;
  dataRetentionYears: number;
  hsmBackedKeys: boolean;
  quantumVulnerability: QuantumVulnerabilityLevel;
  harvestRiskScore: number;
  migrationPriority: 'IMMEDIATE_P1' | 'PLANNED_2027_P2' | 'MAINTAIN_HYBRID' | 'VERIFIED_PQC';
  migrationGuidance: string;
  pqcDigestSha256: string;
  auditRevision: number;
  verifiedByUid: string;
  provenance: 'REAL';
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ExecutiveSummarySnapshot {
  provenance: 'REAL';
  tenantId: string;
  generatedAt: string;
  overallHealthScore: number;
  soc: {
    activeConnectors: number;
    totalConnectors: number;
    ingestedEvents: number;
    openAlerts: number;
    criticalOpenAlerts: number;
    openIncidents: number;
    mitreDetectedTechniques: number;
    auditChainStatus: 'VERIFIED' | 'TAMPER_DETECTED';
    auditEventsCount: number;
  };
  forensics: {
    totalCases: number;
    openCases: number;
    sealedCases: number;
    totalEvidenceArtifacts: number;
  };
  detections: {
    totalRules: number;
    deployedSignedRules: number;
    passingTestRuns: number;
  };
  resilience: {
    verifiedBackups: number;
    totalBackups: number;
    passedRestoreDrills: number;
    totalRestoreDrills: number;
  };
  sector: {
    complianceProfiles: number;
    verifiedComplianceProfiles: number;
    avgComplianceScore: number;
    otPassiveObservations: number;
    otAnomaliesDetected: number;
    pqcInventoriedAssets: number;
    pqcReadyOrHybridAssets: number;
  };
  identity: {
    activeRoleBindings: number;
    activeBreakGlassGrants: number;
  };
  healthPillars: {
    id: 'SIEM_AUDIT' | 'DETECTION_ENGINEERING' | 'DR_RESILIENCE' | 'SECTOR_COMPLIANCE';
    label: string;
    score: number;
    status: 'HEALTHY' | 'NOT_CONFIGURED' | 'DEGRADED' | 'FAILING';
    failingSubChecks: string[];
  }[];
  frameworkReadiness: {
    framework: ComplianceFramework;
    scorePct: number;
    evidenceCount: number;
    status: 'STRONG' | 'MODERATE' | 'ATTENTION_REQUIRED';
  }[];
}

export interface SignedGovernanceAttestationRecord {
  id: string;
  tenantId: string;
  framework: ComplianceFramework;
  title: string;
  notes: string;
  readinessScore: number;
  controlsSummary: ExecutiveSummarySnapshot;
  canonicalPayload: string;
  payloadSha256: string;
  hmacSha256Signature: string;
  wormObjectUri: string;
  attestedByUid: string;
  provenance: 'REAL';
  createdAtMs: number;
  createdAtIso: string;
}

interface GovernanceStoreState {
  version: number;
  complianceProfiles: SectorComplianceProfileStored[];
  otObservations: OtPassiveObservationStored[];
  pqcAssets: PqcCryptoAssetStored[];
  attestations: SignedGovernanceAttestationRecord[];
}

export class GovernanceDomainError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

export class GovernanceStoreService {
  private readonly storePath: string;
  private readonly wormStore: WormObjectStoreService;
  private readonly socStore: SocConsoleStoreService;
  private readonly forensicStore: ForensicStudioStoreService;
  private readonly detectionStore: DetectionRuleStoreService;
  private readonly opsVault: OperationsVaultService;
  private readonly identityGov: IdentityGovernanceService;
  private state: GovernanceStoreState;

  constructor(
    baseDir?: string,
    deps?: {
      socStore?: SocConsoleStoreService;
      forensicStore?: ForensicStudioStoreService;
      detectionStore?: DetectionRuleStoreService;
      opsVault?: OperationsVaultService;
      identityGov?: IdentityGovernanceService;
    },
  ) {
    const dataDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'governance-store.json');
    this.wormStore = baseDir ? new WormObjectStoreService(baseDir) : wormObjectStore;
    this.socStore = deps?.socStore ?? socStoreService;
    this.forensicStore = deps?.forensicStore ?? forensicStoreService;
    this.detectionStore = deps?.detectionStore ?? detectionStoreService;
    this.opsVault = deps?.opsVault ?? operationsVault;
    this.identityGov = deps?.identityGov ?? identityGovernance;
    this.state = this.loadState();
  }

  private assertPersistenceAllowed(): void {
    const localAllowed =
      process.env.NODE_ENV !== 'production' ||
      process.env.GOVSHIELD_ALLOW_LOCAL_PERSISTENCE === 'true';
    if (!pgClientManager.isConfigured() && !localAllowed) {
      throw new GovernanceDomainError(
        503,
        'persistence-unavailable',
        'Production persistence requires DATABASE_URL (PostgreSQL/TimescaleDB).',
      );
    }
  }

  private loadState(): GovernanceStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<GovernanceStoreState>;
        return {
          version: 1,
          complianceProfiles: Array.isArray(parsed.complianceProfiles) ? parsed.complianceProfiles : [],
          otObservations: Array.isArray(parsed.otObservations) ? parsed.otObservations : [],
          pqcAssets: Array.isArray(parsed.pqcAssets) ? parsed.pqcAssets : [],
          attestations: Array.isArray(parsed.attestations) ? parsed.attestations : [],
        };
      }
    } catch {
      // Fallback to clean state
    }
    const clean: GovernanceStoreState = {
      version: 1,
      complianceProfiles: [],
      otObservations: [],
      pqcAssets: [],
      attestations: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(nextState: GovernanceStoreState = this.state): void {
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
      console.error(JSON.stringify({ event: 'governance_pg_sync_warning', operationName, tenantId, msg }));
    }
  }

  // --------------------------------------------------------------------------
  // 1. SECTOR COMPLIANCE PROFILES (CII / BANKING / ISO 27001 / BB-ICT)
  // --------------------------------------------------------------------------
  public listComplianceProfiles(tenantId: string): SectorComplianceProfileStored[] {
    this.assertPersistenceAllowed();
    return this.state.complianceProfiles
      .filter((p) => p.tenantId === tenantId)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  public evaluateAndPersistComplianceProfile(
    input: EvaluateSectorComplianceRequest,
    actorUid: string,
  ): SectorComplianceProfileStored {
    this.assertPersistenceAllowed();
    const evaluated = evaluateSectorCompliance(input, actorUid);
    if (!evaluated.ok) {
      throw new GovernanceDomainError(
        evaluated.statusCode,
        'sector-compliance-policy-error',
        evaluated.error,
      );
    }

    const nowMs = Date.now();
    const id = `sec-${nowMs.toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    const status: SectorProfileStatus =
      evaluated.result.recommendedStatus === 'VERIFIED'
        ? 'PENDING_SIGNOFF'
        : evaluated.result.recommendedStatus;

    const record: SectorComplianceProfileStored = {
      id,
      tenantId: input.tenantId,
      sectorTrack: input.sectorTrack,
      framework: input.framework,
      organizationName: input.organizationName.trim().slice(0, 160),
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier.trim().slice(0, 255),
      assetCriticality: input.assetCriticality,
      cirtNotificationReady: input.cirtNotificationReady,
      dataResidencyVerified: input.dataResidencyVerified,
      controls: input.controls.slice(0, 10),
      readinessScore: evaluated.result.readinessScore,
      complianceGrade: evaluated.result.complianceGrade,
      status,
      mandatoryFindings: evaluated.result.mandatoryFindings,
      findingsWithSla: evaluated.result.findingsWithSla,
      assessmentDigestSha256: evaluated.result.assessmentDigestSha256,
      approvedByUid: '',
      signOffNotes: '',
      provenance: 'REAL',
      createdBy: actorUid,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.state.complianceProfiles.unshift(record);
    this.persistState();
    return record;
  }

  public signOffComplianceProfile(params: {
    tenantId: string;
    profileId: string;
    signOffNotes: string;
    actorUid: string;
    isPlatformAdmin: boolean;
  }): SectorComplianceProfileStored {
    this.assertPersistenceAllowed();
    const profile = this.state.complianceProfiles.find(
      (p) => p.id === params.profileId && p.tenantId === params.tenantId,
    );
    if (!profile) {
      throw new GovernanceDomainError(
        404,
        'sector-profile-not-found',
        `Sector compliance profile '${params.profileId}' not found for tenant '${params.tenantId}'.`,
      );
    }

    if (profile.createdBy === params.actorUid && !params.isPlatformAdmin) {
      throw new GovernanceDomainError(
        403,
        'dual-control-violation',
        'Dual-control separation of duties violation: Compliance author cannot self-verify unless Platform Super Admin.',
      );
    }

    profile.status = 'VERIFIED';
    profile.approvedByUid = params.actorUid;
    profile.signOffNotes = params.signOffNotes.trim().slice(0, 400);
    profile.updatedAtMs = Date.now();
    this.persistState();
    return profile;
  }

  // --------------------------------------------------------------------------
  // 2. OT / SCADA PASSIVE TELEMETRY OBSERVATIONS (STRICT FAIL-CLOSED PASSIVE)
  // --------------------------------------------------------------------------
  public listOtObservations(tenantId: string): OtPassiveObservationStored[] {
    this.assertPersistenceAllowed();
    return this.state.otObservations
      .filter((o) => o.tenantId === tenantId)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public async recordOtPassiveObservation(
    input: IngestOtPassiveTelemetryRequest,
    actorUid: string,
  ): Promise<OtPassiveObservationStored> {
    this.assertPersistenceAllowed();
    const evaluated = evaluateOtPassiveObservation(input, actorUid);
    if (!evaluated.ok) {
      throw new GovernanceDomainError(
        evaluated.statusCode,
        'ot-passive-safety-denied',
        evaluated.error,
      );
    }

    const nowMs = Date.now();
    const id = `ot-${nowMs.toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    const objectKey = `governance/ot-observations/${id}.json`;
    const wormMeta = await this.wormStore.putWormObjectAsync({
      tenantId: input.tenantId,
      objectKey,
      content: JSON.stringify(
        {
          id,
          ...evaluated.result,
          observedFrameAction: input.observedFrameAction,
          sourceIp: input.sourceIp,
          destinationPlc: input.destinationPlc,
          metricLabel: input.metricLabel,
          metricValue: input.metricValue,
          recordedByUid: actorUid,
        },
        null,
        2,
      ),
      actorUid,
      legalHold: false,
    });

    const record: OtPassiveObservationStored = {
      id,
      tenantId: input.tenantId,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier.trim().slice(0, 255),
      facilityName: input.facilityName.trim().slice(0, 160),
      protocol: input.protocol,
      tapMode: input.tapMode,
      observedFrameAction: input.observedFrameAction,
      sourceIp: input.sourceIp.trim().slice(0, 64),
      destinationPlc: input.destinationPlc.trim().slice(0, 120),
      metricLabel: input.metricLabel.trim().slice(0, 80),
      metricValue: input.metricValue.trim().slice(0, 80),
      passiveOnlyEnforced: true,
      activeCommandAttempted: false,
      nistStage: evaluated.result.nistStage,
      anomalyDetected: evaluated.result.anomalyDetected,
      severity: evaluated.result.severity,
      recommendedHumanAction: evaluated.result.recommendedHumanAction.slice(0, 400),
      observationDigestSha256: evaluated.result.observationDigestSha256,
      wormObjectUri: wormMeta.uri,
      recordedByUid: actorUid,
      provenance: 'REAL',
      createdAtMs: nowMs,
    };

    this.state.otObservations.unshift(record);
    this.persistState();
    return record;
  }

  // --------------------------------------------------------------------------
  // 3. PQC CRYPTOGRAPHIC INVENTORY & HNDL RISK
  // --------------------------------------------------------------------------
  public listPqcAssets(tenantId: string): PqcCryptoAssetStored[] {
    this.assertPersistenceAllowed();
    return this.state.pqcAssets
      .filter((a) => a.tenantId === tenantId)
      .sort((a, b) => b.harvestRiskScore - a.harvestRiskScore);
  }

  public assessAndPersistPqcAsset(
    input: AssessPqcReadinessRequest,
    actorUid: string,
  ): PqcCryptoAssetStored {
    this.assertPersistenceAllowed();
    const assessed = assessPqcCryptoPosture(input, actorUid);
    const nowMs = Date.now();

    const existing = input.existingRecordId
      ? this.state.pqcAssets.find(
          (a) => a.id === input.existingRecordId && a.tenantId === input.tenantId,
        )
      : this.state.pqcAssets.find(
          (a) => a.targetAssetId === input.targetAssetId && a.tenantId === input.tenantId,
        );

    if (existing) {
      existing.assetCriticality = input.assetCriticality;
      existing.sectorTrack = input.sectorTrack;
      existing.currentAlgorithm = input.currentAlgorithm;
      existing.targetPqcStandard = input.targetPqcStandard;
      existing.tlsPosture = input.tlsPosture;
      existing.dataRetentionYears = input.dataRetentionYears;
      existing.hsmBackedKeys = input.hsmBackedKeys;
      existing.quantumVulnerability = assessed.quantumVulnerability;
      existing.harvestRiskScore = assessed.harvestRiskScore;
      existing.migrationPriority = assessed.migrationPriority;
      existing.migrationGuidance = assessed.migrationGuidance.slice(0, 400);
      existing.pqcDigestSha256 = assessed.pqcDigestSha256;
      existing.auditRevision += 1;
      existing.verifiedByUid = assessed.quantumVulnerability === 'PQC_READY' ? actorUid : '';
      existing.updatedAtMs = nowMs;
      this.persistState();
      return existing;
    }

    const record: PqcCryptoAssetStored = {
      id: `pqc-${nowMs.toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      tenantId: input.tenantId,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier.trim().slice(0, 255),
      assetCriticality: input.assetCriticality,
      sectorTrack: input.sectorTrack,
      currentAlgorithm: input.currentAlgorithm,
      targetPqcStandard: input.targetPqcStandard,
      tlsPosture: input.tlsPosture,
      dataRetentionYears: input.dataRetentionYears,
      hsmBackedKeys: input.hsmBackedKeys,
      quantumVulnerability: assessed.quantumVulnerability,
      harvestRiskScore: assessed.harvestRiskScore,
      migrationPriority: assessed.migrationPriority,
      migrationGuidance: assessed.migrationGuidance.slice(0, 400),
      pqcDigestSha256: assessed.pqcDigestSha256,
      auditRevision: 1,
      verifiedByUid: assessed.quantumVulnerability === 'PQC_READY' ? actorUid : '',
      provenance: 'REAL',
      createdBy: actorUid,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.state.pqcAssets.unshift(record);
    this.persistState();
    return record;
  }

  // --------------------------------------------------------------------------
  // 4. EXECUTIVE RISK SUMMARY & HMAC-SIGNED COMPLIANCE ATTESTATIONS
  // --------------------------------------------------------------------------
  public getExecutiveSummary(tenantId: string): ExecutiveSummarySnapshot {
    this.assertPersistenceAllowed();

    const connectors = this.socStore.listConnectors(tenantId);
    const events = this.socStore.listEvents({ tenantId, limit: 250 });
    const alerts = this.socStore.listAlerts({ tenantId });
    const incidents = this.socStore.listIncidents(tenantId);
    const mitre = this.socStore.getMitreCoverage(tenantId);
    const audit = this.socStore.getAuditTrailAndVerify(tenantId, 250);

    const cases = this.forensicStore.listCases(tenantId);
    const totalEvidenceArtifacts = cases.reduce((acc, c) => acc + c.evidenceCount, 0);

    const rules = this.detectionStore.listRules(tenantId);
    const testRuns = this.detectionStore.listTestRuns(tenantId);

    const backups = this.opsVault.listBackups(tenantId);
    const drills = this.opsVault.listDrills(tenantId);

    const govSnapshot = this.identityGov.getGovernanceSnapshot();
    const activeRoleBindings = govSnapshot.roleBindings.filter(
      (b) => b.status === 'ACTIVE' && (b.tenantId === '*' || b.tenantId === tenantId),
    ).length;
    const activeBreakGlassGrants = govSnapshot.breakGlassGrants.filter(
      (g) => g.status === 'ACTIVE' && (g.tenantId === '*' || g.tenantId === tenantId),
    ).length;

    const profiles = this.listComplianceProfiles(tenantId);
    const otList = this.listOtObservations(tenantId);
    const pqcList = this.listPqcAssets(tenantId);

    const verifiedProfiles = profiles.filter((p) => p.status === 'VERIFIED').length;
    const avgComplianceScore =
      profiles.length > 0
        ? Math.round(profiles.reduce((s, p) => s + p.readinessScore, 0) / profiles.length)
        : 0;
    const pqcReadyOrHybridAssets = pqcList.filter(
      (a) =>
        a.quantumVulnerability === 'PQC_READY' ||
        a.quantumVulnerability === 'HYBRID_TRANSITION',
    ).length;

    const activeConnectors = connectors.filter((c) => c.status === 'ACTIVE').length;
    const openAlerts = alerts.filter((a) => a.status === 'OPEN').length;
    const criticalOpenAlerts = alerts.filter(
      (a) => a.status === 'OPEN' && a.severity === 'CRITICAL',
    ).length;
    const openIncidents = incidents.filter((i) => i.status !== 'CLOSED').length;
    const deployedSignedRules = rules.filter((r) => r.status === 'DEPLOYED').length;
    const passingTestRuns = testRuns.filter((t) => t.passed).length;
    const verifiedBackups = backups.filter(
      (b) => b.status === 'CHECKSUM_VERIFIED' || b.status === 'RESTORE_TESTED',
    ).length;
    const passedRestoreDrills = drills.filter((d) => d.passed).length;

    // Weighted operational cyber readiness index derived solely from live server records
    const toPillarStatus = (score: number): 'HEALTHY' | 'DEGRADED' | 'FAILING' =>
      score >= 80 ? 'HEALTHY' : score >= 50 ? 'DEGRADED' : 'FAILING';

    // Pillar 1: SIEM / Telemetry & Audit Chain (0..100)
    const auditScore = audit.chainVerification.status === 'VERIFIED' ? 50 : 0;
    const triageScore =
      alerts.length > 0
        ? Math.round(((alerts.length - criticalOpenAlerts) / alerts.length) * 50)
        : activeConnectors > 0
          ? 50
          : 25;
    const siemAuditScore = Math.min(100, auditScore + triageScore);
    const siemFailing: string[] = [];
    if (audit.chainVerification.status !== 'VERIFIED') {
      siemFailing.push(`WORM audit chain status is ${audit.chainVerification.status}`);
    }
    if (alerts.length === 0 && activeConnectors === 0) {
      siemFailing.push('0 active SIEM telemetry connectors configured');
    } else if (criticalOpenAlerts > 0) {
      siemFailing.push(`${criticalOpenAlerts} critical open alert(s) untriaged`);
    }

    // Pillar 2: Detection Engineering & Signed Rules (0..100)
    const detectionScore =
      deployedSignedRules > 0
        ? 100
        : rules.length > 0
          ? 60
          : 30;
    const detectionFailing: string[] = [];
    if (deployedSignedRules === 0) {
      detectionFailing.push(
        rules.length > 0
          ? `${rules.length} draft rule(s) awaiting fixture tests and four-eyes deployment`
          : '0 deployed signed detection rules',
      );
    }

    // Pillar 3: Forensic Chain of Custody & DR Resilience (0..100)
    const drScore =
      verifiedBackups > 0 && passedRestoreDrills > 0
        ? 100
        : verifiedBackups > 0
          ? 70
          : 30;
    const drFailing: string[] = [];
    if (verifiedBackups === 0) {
      drFailing.push('0 checksum-verified or restore-tested sovereign backups');
    }
    if (passedRestoreDrills === 0) {
      drFailing.push('0 passing isolated DR restore drills');
    }

    // Pillar 4: Sector Compliance & PQC (0..100)
    const sectorScore =
      profiles.length > 0
        ? avgComplianceScore
        : pqcReadyOrHybridAssets > 0 || otList.length > 0
          ? 65
          : 35;
    const sectorFailing: string[] = [];
    if (profiles.length === 0) {
      sectorFailing.push('0 sector compliance profiles recorded');
      if (pqcReadyOrHybridAssets === 0 && otList.length === 0) {
        sectorFailing.push('0 PQC-ready assets and 0 OT passive observations');
      }
    } else if (avgComplianceScore < 80) {
      sectorFailing.push(`Average sector compliance readiness is ${avgComplianceScore}% (< 80%)`);
    }

    const siemStatus: 'HEALTHY' | 'NOT_CONFIGURED' | 'DEGRADED' | 'FAILING' =
      audit.chainVerification.status === 'TAMPER_DETECTED'
        ? 'FAILING'
        : criticalOpenAlerts > 0
          ? 'DEGRADED'
          : activeConnectors === 0 && alerts.length === 0 && audit.logs.length === 0
            ? 'NOT_CONFIGURED'
            : toPillarStatus(siemAuditScore);

    const detectionStatus: 'HEALTHY' | 'NOT_CONFIGURED' | 'DEGRADED' | 'FAILING' =
      rules.length === 0 ? 'NOT_CONFIGURED' : toPillarStatus(detectionScore);

    const drStatus: 'HEALTHY' | 'NOT_CONFIGURED' | 'DEGRADED' | 'FAILING' =
      backups.length === 0 && drills.length === 0 ? 'NOT_CONFIGURED' : toPillarStatus(drScore);

    const sectorStatus: 'HEALTHY' | 'NOT_CONFIGURED' | 'DEGRADED' | 'FAILING' =
      profiles.length === 0 && pqcList.length === 0 && otList.length === 0
        ? 'NOT_CONFIGURED'
        : toPillarStatus(sectorScore);

    const healthPillars: ExecutiveSummarySnapshot['healthPillars'] = [
      {
        id: 'SIEM_AUDIT',
        label: 'SIEM Telemetry & WORM Audit',
        score: siemAuditScore,
        status: siemStatus,
        failingSubChecks: siemFailing,
      },
      {
        id: 'DETECTION_ENGINEERING',
        label: 'Signed Detection Rules',
        score: detectionScore,
        status: detectionStatus,
        failingSubChecks: detectionFailing,
      },
      {
        id: 'DR_RESILIENCE',
        label: 'Sovereign Backups & DR',
        score: drScore,
        status: drStatus,
        failingSubChecks: drFailing,
      },
      {
        id: 'SECTOR_COMPLIANCE',
        label: 'Sector Compliance & PQC',
        score: sectorScore,
        status: sectorStatus,
        failingSubChecks: sectorFailing,
      },
    ];

    const overallHealthScore = Math.round(
      healthPillars.reduce((sum, p) => sum + p.score, 0) / healthPillars.length,
    );

    const frameworkReadiness: ExecutiveSummarySnapshot['frameworkReadiness'] = (
      [
        'ISO_27001_2022',
        'DSA_CII_DIRECTIVE',
        'BB_ICT_GUIDELINE_2023',
        'NIST_SP800_82',
      ] as ComplianceFramework[]
    ).map((fw) => {
      const matching = profiles.filter((p) => p.framework === fw);
      let scorePct =
        matching.length > 0
          ? Math.round(matching.reduce((s, p) => s + p.readinessScore, 0) / matching.length)
          : overallHealthScore;
      let evidenceCount = matching.length;
      if (fw === 'ISO_27001_2022') {
        evidenceCount += verifiedBackups + deployedSignedRules + cases.length;
      } else if (fw === 'NIST_SP800_82') {
        evidenceCount += otList.length;
        if (matching.length === 0 && otList.length > 0) {
          scorePct = Math.min(100, 75 + Math.min(25, otList.length * 5));
        }
      }
      const status: 'STRONG' | 'MODERATE' | 'ATTENTION_REQUIRED' =
        scorePct >= 80 ? 'STRONG' : scorePct >= 55 ? 'MODERATE' : 'ATTENTION_REQUIRED';
      return { framework: fw, scorePct, evidenceCount, status };
    });

    return {
      provenance: 'REAL',
      tenantId,
      generatedAt: new Date().toISOString(),
      overallHealthScore,
      soc: {
        activeConnectors,
        totalConnectors: connectors.length,
        ingestedEvents: events.length,
        openAlerts,
        criticalOpenAlerts,
        openIncidents,
        mitreDetectedTechniques: mitre.summary.detectedTechniquesCount,
        auditChainStatus: audit.chainVerification.status,
        auditEventsCount: audit.logs.length,
      },
      forensics: {
        totalCases: cases.length,
        openCases: cases.filter((c) => c.status !== 'ARCHIVED' && c.status !== 'SEALED').length,
        sealedCases: cases.filter((c) => c.exportPackageSha256.length === 64).length,
        totalEvidenceArtifacts,
      },
      detections: {
        totalRules: rules.length,
        deployedSignedRules,
        passingTestRuns,
      },
      resilience: {
        verifiedBackups,
        totalBackups: backups.length,
        passedRestoreDrills,
        totalRestoreDrills: drills.length,
      },
      sector: {
        complianceProfiles: profiles.length,
        verifiedComplianceProfiles: verifiedProfiles,
        avgComplianceScore,
        otPassiveObservations: otList.length,
        otAnomaliesDetected: otList.filter((o) => o.anomalyDetected).length,
        pqcInventoriedAssets: pqcList.length,
        pqcReadyOrHybridAssets,
      },
      identity: {
        activeRoleBindings,
        activeBreakGlassGrants,
      },
      healthPillars,
      frameworkReadiness,
    };
  }

  public listAttestations(tenantId: string): SignedGovernanceAttestationRecord[] {
    this.assertPersistenceAllowed();
    return this.state.attestations
      .filter((a) => a.tenantId === tenantId)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public async createAndSignAttestation(params: {
    tenantId: string;
    framework: ComplianceFramework;
    title: string;
    notes: string;
    actorUid: string;
  }): Promise<SignedGovernanceAttestationRecord> {
    this.assertPersistenceAllowed();
    const summary = this.getExecutiveSummary(params.tenantId);
    const fwEntry = summary.frameworkReadiness.find((f) => f.framework === params.framework);
    const readinessScore = fwEntry ? fwEntry.scorePct : summary.overallHealthScore;
    const nowMs = Date.now();
    const createdAtIso = new Date(nowMs).toISOString();
    const id = `att-${nowMs.toString(36)}-${crypto.randomBytes(4).toString('hex')}`;

    const canonicalPayload = JSON.stringify({
      id,
      tenantId: params.tenantId,
      framework: params.framework,
      title: params.title.trim(),
      notes: params.notes.trim(),
      readinessScore,
      overallHealthScore: summary.overallHealthScore,
      controlsSummary: summary,
      attestedByUid: params.actorUid,
      createdAtIso,
    });
    const payloadSha256 = sha256Hex(canonicalPayload);
    const hmacSha256Signature = computeHmacHex(canonicalPayload);

    const objectKey = `governance/attestations/${id}.json`;
    const wormMeta = await this.wormStore.putWormObjectAsync({
      tenantId: params.tenantId,
      objectKey,
      content: JSON.stringify(
        {
          id,
          tenantId: params.tenantId,
          framework: params.framework,
          title: params.title.trim(),
          readinessScore,
          payloadSha256,
          hmacSha256Signature,
          canonicalPayload,
        },
        null,
        2,
      ),
      actorUid: params.actorUid,
      legalHold: false,
    });

    const record: SignedGovernanceAttestationRecord = {
      id,
      tenantId: params.tenantId,
      framework: params.framework,
      title: params.title.trim().slice(0, 180),
      notes: params.notes.trim().slice(0, 500),
      readinessScore,
      controlsSummary: summary,
      canonicalPayload,
      payloadSha256,
      hmacSha256Signature,
      wormObjectUri: wormMeta.uri,
      attestedByUid: params.actorUid,
      provenance: 'REAL',
      createdAtMs: nowMs,
      createdAtIso,
    };

    this.state.attestations.unshift(record);
    this.persistState();

    await this.tryPgSync(params.tenantId, 'createAndSignAttestation', async (query) => {
      await query(
        `INSERT INTO governance_compliance_attestations
           (attestation_id, tenant_key, framework, readiness_score, controls_summary, hmac_signature, attested_by_uid)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
         ON CONFLICT (attestation_id) DO NOTHING`,
        [
          record.id,
          record.tenantId,
          record.framework,
          record.readinessScore,
          JSON.stringify(record.controlsSummary),
          record.hmacSha256Signature,
          record.attestedByUid,
        ],
      );
    });

    return record;
  }

  public async verifyAttestationSignature(
    tenantId: string,
    attestationId: string,
  ): Promise<{
    verified: boolean;
    payloadSha256Match: boolean;
    hmacValid: boolean;
    wormIntegrityValid: boolean;
    message: string;
    attestation: SignedGovernanceAttestationRecord;
  }> {
    this.assertPersistenceAllowed();
    const record = this.state.attestations.find(
      (a) => a.id === attestationId && a.tenantId === tenantId,
    );
    if (!record) {
      throw new GovernanceDomainError(
        404,
        'attestation-not-found',
        `Governance attestation '${attestationId}' not found for tenant '${tenantId}'.`,
      );
    }

    const recomputedHash = sha256Hex(record.canonicalPayload);
    const payloadSha256Match = recomputedHash === record.payloadSha256;

    const expectedHmac = computeHmacHex(record.canonicalPayload);
    const sigBuf = Buffer.from(record.hmacSha256Signature, 'hex');
    const expBuf = Buffer.from(expectedHmac, 'hex');
    const hmacValid =
      sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    let wormIntegrityValid = false;
    const objectKey = `governance/attestations/${record.id}.json`;
    try {
      const wormCheck = await this.wormStore.verifyWormObjectIntegrityAsync({
        tenantId,
        objectKey,
      });
      wormIntegrityValid = wormCheck.verified;
    } catch {
      wormIntegrityValid = false;
    }

    const verified = payloadSha256Match && hmacValid && wormIntegrityValid;
    return {
      verified,
      payloadSha256Match,
      hmacValid,
      wormIntegrityValid,
      message: verified
        ? 'HMAC-SHA256 signature, canonical payload digest, and WORM vault artifact verified.'
        : 'Verification failed: attestation payload, HMAC signature, or WORM artifact was tampered or missing.',
      attestation: record,
    };
  }
}

export const governanceStoreService = new GovernanceStoreService();
