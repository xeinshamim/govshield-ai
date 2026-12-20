import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  CUSTODY_GENESIS_HASH,
  type CustodyActionType,
  type EvidenceArtifactType,
  type ForensicCaseStatus,
  type ForensicClassificationTier,
  type ForensicTimelineSourceType,
  type HumanSignOffStatus,
  canTransitionForensicCase,
} from '../shared/forensicSchema.ts';
import { type SiemProvenance, type SiemSeverity } from '../shared/siemSchema.ts';
import { pgClientManager } from './db/pgClient.ts';
import {
  type ForensicExportPackageResult,
  type ForensicSynthesisResult,
  type VerifyCustodyChainResult,
  buildForensicExportPackage,
  computeCanonicalCustodyHash,
  sealEvidenceManifest,
  verifyCustodyChain,
} from './forensicService.ts';
import { socStoreService } from './socStoreService.ts';
import {
  type WormObjectMetadata,
  WormObjectStoreService,
  wormObjectStore,
} from './storage/wormObjectStore.ts';

export interface ForensicCaseStoredRecord {
  id: string;
  tenantId: string;
  caseCode: string;
  titleEn: string;
  titleBn: string;
  classificationTier: ForensicClassificationTier;
  severity: SiemSeverity;
  status: ForensicCaseStatus;
  linkedIncidentId: string;
  leadInvestigatorUid: string;
  summary: string;
  evidenceCount: number;
  custodyEventCount: number;
  latestSynthesisSha256: string;
  humanSignOffStatus: HumanSignOffStatus;
  signedOffBy: string;
  signOffNotes: string;
  exportPackageSha256: string;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EvidenceManifestStoredRecord {
  id: string;
  tenantId: string;
  caseId: string;
  evidenceCode: string;
  label: string;
  artifactType: EvidenceArtifactType;
  storageRef: string;
  wormObjectKey: string;
  wormMeta?: WormObjectMetadata;
  sizeBytes: number;
  contentSha256: string;
  manifestSha256: string;
  acquisitionMethod: string;
  sourceHost: string;
  excerpt: string;
  classificationTier: ForensicClassificationTier;
  provenance: SiemProvenance;
  collectedBy: string;
  createdAtMs: number;
}

export interface CustodyEventStoredRecord {
  id: string;
  tenantId: string;
  caseId: string;
  evidenceId: string;
  sequence: number;
  action: CustodyActionType;
  actorUid: string;
  actorRole: string;
  fromCustodian: string;
  toCustodian: string;
  locationRef: string;
  notes: string;
  prevCustodyHash: string;
  custodyHash: string;
  createdAtMs: number;
}

export interface ForensicSynthesisStoredRecord {
  id: string;
  tenantId: string;
  caseId: string;
  classificationTier: ForensicClassificationTier;
  citedEvidenceIds: string[];
  verifiedFacts: string[];
  aiHypotheses: string[];
  unknownsAndGaps: string[];
  recommendedNextSteps: string[];
  mitreTechniques: string[];
  executiveSummaryEn: string;
  executiveSummaryBn: string;
  modelId: string;
  promptVersion: string;
  redactedCount: number;
  inputSha256: string;
  outputSha256: string;
  hallucinatedCitationsStripped: number;
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewedBy: string;
  reviewNotes: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ForensicTimelineEntryRecord {
  id: string;
  tenantId: string;
  caseId: string;
  occurredAtIso: string;
  occurredAtMs: number;
  sourceType: ForensicTimelineSourceType;
  summary: string;
  evidenceSha256: string;
  linkedEvidenceId: string;
  artifactRef: string;
  recordedByUid: string;
  createdAtMs: number;
}

export interface ForensicExportDossierRecord {
  dossierId: string;
  tenantId: string;
  caseId: string;
  caseCode: string;
  wormObjectKey: string;
  wormObjectUri: string;
  dossierSha256: string;
  custodyRootSha256: string;
  approvedByUid: string;
  exportedByUid: string;
  correlationId: string;
  createdAtIso: string;
}

interface ForensicStoreState {
  version: number;
  cases: ForensicCaseStoredRecord[];
  evidenceManifests: EvidenceManifestStoredRecord[];
  custodyEvents: CustodyEventStoredRecord[];
  syntheses: ForensicSynthesisStoredRecord[];
  timelineEntries: ForensicTimelineEntryRecord[];
  dossiers: ForensicExportDossierRecord[];
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export class ForensicDomainError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

export class ForensicStudioStoreService {
  private readonly storePath: string;
  private readonly wormStore: typeof wormObjectStore;
  private state: ForensicStoreState;

  constructor(baseDir?: string) {
    const dataDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'forensic-studio-store.json');
    this.wormStore = baseDir ? new WormObjectStoreService(baseDir) : wormObjectStore;
    this.state = this.loadState();
  }

  private assertPersistenceAllowed(): void {
    const localAllowed =
      process.env.NODE_ENV !== 'production' ||
      process.env.GOVSHIELD_ALLOW_LOCAL_PERSISTENCE === 'true';
    if (!pgClientManager.isConfigured() && !localAllowed) {
      throw new ForensicDomainError(
        503,
        'persistence-unavailable',
        'Production persistence requires DATABASE_URL (PostgreSQL/TimescaleDB).',
      );
    }
  }

  private loadState(): ForensicStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<ForensicStoreState>;
        return {
          version: 1,
          cases: Array.isArray(parsed.cases) ? parsed.cases : [],
          evidenceManifests: Array.isArray(parsed.evidenceManifests) ? parsed.evidenceManifests : [],
          custodyEvents: Array.isArray(parsed.custodyEvents) ? parsed.custodyEvents : [],
          syntheses: Array.isArray(parsed.syntheses) ? parsed.syntheses : [],
          timelineEntries: Array.isArray(parsed.timelineEntries) ? parsed.timelineEntries : [],
          dossiers: Array.isArray(parsed.dossiers) ? parsed.dossiers : [],
        };
      }
    } catch {
      // Fallback to clean state if unreadable
    }
    const clean: ForensicStoreState = {
      version: 1,
      cases: [],
      evidenceManifests: [],
      custodyEvents: [],
      syntheses: [],
      timelineEntries: [],
      dossiers: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(nextState: ForensicStoreState = this.state): void {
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
      console.error(JSON.stringify({ event: 'forensic_pg_sync_warning', operationName, tenantId, msg }));
    }
  }

  private requireCase(tenantId: string, caseId: string): ForensicCaseStoredRecord {
    const found = this.state.cases.find((c) => c.id === caseId && c.tenantId === tenantId);
    if (!found) {
      throw new ForensicDomainError(
        404,
        'forensic-case-not-found',
        `Forensic case '${caseId}' not found for tenant '${tenantId}'.`,
      );
    }
    return found;
  }

  private assertCaseMutable(forensicCase: ForensicCaseStoredRecord): void {
    if (forensicCase.status === 'SEALED' || forensicCase.status === 'ARCHIVED') {
      throw new ForensicDomainError(
        409,
        'forensic-case-frozen',
        `Forensic case '${forensicCase.caseCode}' is frozen in ${forensicCase.status} state; mutations are prohibited.`,
      );
    }
  }

  private async recordTimelineInternal(params: {
    tenantId: string;
    caseId: string;
    occurredAtMs?: number;
    sourceType: ForensicTimelineSourceType;
    summary: string;
    evidenceSha256?: string;
    linkedEvidenceId?: string;
    artifactRef?: string;
    recordedByUid: string;
  }): Promise<ForensicTimelineEntryRecord> {
    const nowMs = Date.now();
    const occurredAtMs = params.occurredAtMs ?? nowMs;
    const occurredAtIso = new Date(occurredAtMs).toISOString();
    const summaryClean = params.summary.trim().slice(0, 600);
    const evidenceSha256 =
      params.evidenceSha256 && /^[0-9a-f]{64}$/.test(params.evidenceSha256)
        ? params.evidenceSha256
        : sha256Hex(`${params.tenantId}|${params.caseId}|${params.sourceType}|${occurredAtIso}|${summaryClean}`);

    const entry: ForensicTimelineEntryRecord = {
      id: `ftim_${nowMs}_${crypto.randomBytes(4).toString('hex')}`,
      tenantId: params.tenantId,
      caseId: params.caseId,
      occurredAtIso,
      occurredAtMs,
      sourceType: params.sourceType,
      summary: summaryClean,
      evidenceSha256,
      linkedEvidenceId: params.linkedEvidenceId ?? '',
      artifactRef: params.artifactRef ?? '',
      recordedByUid: params.recordedByUid,
      createdAtMs: nowMs,
    };

    this.state.timelineEntries.push(entry);
    this.persistState();

    await this.tryPgSync(params.tenantId, 'recordTimelineInternal', async (query) => {
      await query(
        `INSERT INTO forensic_case_timelines
           (entry_id, tenant_key, case_id, occurred_at, source_type, summary, evidence_sha256, recorded_by_uid)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (entry_id) DO NOTHING`,
        [
          entry.id,
          entry.tenantId,
          entry.caseId,
          entry.occurredAtIso,
          entry.sourceType,
          entry.summary,
          entry.evidenceSha256,
          entry.recordedByUid,
        ],
      );
    });

    return entry;
  }

  // --------------------------------------------------------------------------
  // 1. FORENSIC CASES
  // --------------------------------------------------------------------------
  public listCases(tenantId: string): ForensicCaseStoredRecord[] {
    this.assertPersistenceAllowed();
    return this.state.cases
      .filter((c) => c.tenantId === tenantId)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  public async createCase(params: {
    tenantId: string;
    caseCode: string;
    titleEn: string;
    titleBn: string;
    classificationTier: ForensicClassificationTier;
    severity: SiemSeverity;
    linkedIncidentId: string;
    summary: string;
    provenance: SiemProvenance;
    actorUid: string;
  }): Promise<ForensicCaseStoredRecord> {
    this.assertPersistenceAllowed();
    const nowMs = Date.now();
    const cleanCode = params.caseCode.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
    const id = `fcase_${cleanCode.slice(0, 18)}_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;

    const record: ForensicCaseStoredRecord = {
      id,
      tenantId: params.tenantId,
      caseCode: cleanCode,
      titleEn: params.titleEn.trim().slice(0, 200),
      titleBn: (params.titleBn.trim() || params.titleEn.trim()).slice(0, 200),
      classificationTier: params.classificationTier,
      severity: params.severity,
      status: 'OPEN',
      linkedIncidentId: params.linkedIncidentId.trim().slice(0, 128),
      leadInvestigatorUid: params.actorUid,
      summary: params.summary.trim().slice(0, 1500),
      evidenceCount: 0,
      custodyEventCount: 0,
      latestSynthesisSha256: '',
      humanSignOffStatus: 'NONE',
      signedOffBy: '',
      signOffNotes: '',
      exportPackageSha256: '',
      provenance: params.provenance,
      createdBy: params.actorUid,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.state.cases.unshift(record);
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: record.id,
      occurredAtMs: nowMs,
      sourceType: 'CASE_OPENED',
      summary: `Opened forensic case ${record.caseCode} [${record.classificationTier}/${record.severity}]${record.linkedIncidentId ? ` linked to incident ${record.linkedIncidentId}` : ''}`,
      recordedByUid: params.actorUid,
    });

    return record;
  }

  // --------------------------------------------------------------------------
  // 2. IMMUTABLE EVIDENCE ACQUISITION + WORM STORAGE + INITIAL COLLECTED CUSTODY
  // --------------------------------------------------------------------------
  public listEvidence(tenantId: string, caseId: string): EvidenceManifestStoredRecord[] {
    this.assertPersistenceAllowed();
    this.requireCase(tenantId, caseId);
    return this.state.evidenceManifests
      .filter((e) => e.tenantId === tenantId && e.caseId === caseId)
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
  }

  public async acquireEvidence(params: {
    tenantId: string;
    caseId: string;
    evidenceCode: string;
    label: string;
    artifactType: EvidenceArtifactType;
    storageRef?: string;
    sizeBytes?: number;
    acquisitionMethod: string;
    sourceHost: string;
    excerpt: string;
    rawArtifactPayload?: string;
    providedContentSha256?: string;
    classificationTier: ForensicClassificationTier;
    custodianLabel?: string;
    actorUid: string;
    actorRole: string;
  }): Promise<{
    manifest: EvidenceManifestStoredRecord;
    initialCustody: CustodyEventStoredRecord;
    wormVerification: ReturnType<typeof wormObjectStore.verifyWormObjectIntegrity>;
  }> {
    this.assertPersistenceAllowed();
    const forensicCase = this.requireCase(params.tenantId, params.caseId);
    this.assertCaseMutable(forensicCase);

    const nowMs = Date.now();
    const cleanCode = params.evidenceCode.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
    const evidenceId = `ev_${cleanCode.slice(0, 18)}_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;

    // Archive immutable WORM evidence payload envelope first (fails closed if overwrite attempted)
    const wormObjectKey = `forensics/${forensicCase.id}/evidence/${evidenceId}_${cleanCode}.json`;
    const artifactPayload = JSON.stringify(
      {
        evidenceId,
        tenantId: params.tenantId,
        caseId: forensicCase.id,
        caseCode: forensicCase.caseCode,
        evidenceCode: cleanCode,
        label: params.label.trim().slice(0, 160),
        artifactType: params.artifactType,
        sourceHost: params.sourceHost.trim().slice(0, 160),
        acquisitionMethod: params.acquisitionMethod.trim().slice(0, 160),
        classificationTier: params.classificationTier,
        excerpt: params.excerpt.trim().slice(0, 1500),
        rawArtifactPayload: params.rawArtifactPayload ?? null,
        acquiredAtIso: new Date(nowMs).toISOString(),
        acquiredByUid: params.actorUid,
      },
      null,
      2,
    );

    const wormMeta = await this.wormStore.putWormObjectAsync({
      tenantId: params.tenantId,
      objectKey: wormObjectKey,
      content: artifactPayload,
      actorUid: params.actorUid,
      legalHold: true,
    });
    const wormVerification = await this.wormStore.verifyWormObjectIntegrityAsync({
      tenantId: params.tenantId,
      objectKey: wormObjectKey,
      expectedSha256: wormMeta.sha256,
      versionId: wormMeta.s3VersionId,
    });
    if (!wormVerification.verified) {
      throw new ForensicDomainError(500, 'worm-verification-failed', wormVerification.detail);
    }

    const effectiveStorageRef = (params.storageRef?.trim() || wormMeta.uri).slice(0, 300);
    const effectiveSizeBytes = params.sizeBytes ?? wormMeta.byteCount;
    const effectiveContentSha = params.providedContentSha256 ?? wormMeta.sha256;

    const sealed = sealEvidenceManifest(
      {
        tenantId: params.tenantId,
        caseId: forensicCase.id,
        evidenceCode: cleanCode,
        label: params.label.trim().slice(0, 160),
        artifactType: params.artifactType,
        storageRef: effectiveStorageRef,
        sizeBytes: effectiveSizeBytes,
        acquisitionMethod: params.acquisitionMethod.trim().slice(0, 160),
        sourceHost: params.sourceHost.trim().slice(0, 160),
        excerpt: params.excerpt.trim().slice(0, 1500),
        providedContentSha256: effectiveContentSha,
        classificationTier: params.classificationTier,
      },
      params.actorUid,
    );

    const manifest: EvidenceManifestStoredRecord = {
      id: evidenceId,
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      evidenceCode: cleanCode,
      label: params.label.trim().slice(0, 160),
      artifactType: params.artifactType,
      storageRef: effectiveStorageRef,
      wormObjectKey,
      wormMeta,
      sizeBytes: effectiveSizeBytes,
      contentSha256: sealed.contentSha256,
      manifestSha256: sealed.manifestSha256,
      acquisitionMethod: params.acquisitionMethod.trim().slice(0, 160),
      sourceHost: params.sourceHost.trim().slice(0, 160),
      excerpt: params.excerpt.trim().slice(0, 1500),
      classificationTier: params.classificationTier,
      provenance: 'REAL',
      collectedBy: params.actorUid,
      createdAtMs: nowMs,
    };

    const existingCustody = this.state.custodyEvents
      .filter((c) => c.tenantId === params.tenantId && c.caseId === forensicCase.id)
      .sort((a, b) => a.sequence - b.sequence);

    const nextSeq = existingCustody.length > 0 ? existingCustody[existingCustody.length - 1].sequence + 1 : 1;
    const prevCustodyHash =
      existingCustody.length > 0
        ? existingCustody[existingCustody.length - 1].custodyHash
        : CUSTODY_GENESIS_HASH;

    const toCustodian = (params.custodianLabel?.trim() || 'GovShield Sovereign WORM Vault').slice(0, 120);
    const custodyNotes = `Initial acquisition via ${manifest.acquisitionMethod.slice(0, 90)} (manifest=${manifest.manifestSha256.slice(0, 12)}, worm=${wormMeta.sha256.slice(0, 12)})`.slice(0, 400);

    const custodyHash = computeCanonicalCustodyHash({
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      evidenceId: manifest.id,
      sequence: nextSeq,
      action: 'COLLECTED',
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      fromCustodian: manifest.sourceHost.slice(0, 120),
      toCustodian,
      locationRef: effectiveStorageRef.slice(0, 160),
      notes: custodyNotes,
      prevCustodyHash,
    });

    const initialCustody: CustodyEventStoredRecord = {
      id: `cust_${nextSeq}_${nowMs}_${crypto.randomBytes(4).toString('hex')}`,
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      evidenceId: manifest.id,
      sequence: nextSeq,
      action: 'COLLECTED',
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      fromCustodian: manifest.sourceHost.slice(0, 120),
      toCustodian,
      locationRef: effectiveStorageRef.slice(0, 160),
      notes: custodyNotes,
      prevCustodyHash,
      custodyHash,
      createdAtMs: nowMs,
    };

    this.state.evidenceManifests.push(manifest);
    this.state.custodyEvents.push(initialCustody);
    if (forensicCase.status === 'OPEN') {
      forensicCase.status = 'COLLECTING';
    }
    forensicCase.evidenceCount += 1;
    forensicCase.custodyEventCount += 1;
    forensicCase.updatedAtMs = nowMs;
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      occurredAtMs: nowMs,
      sourceType: 'EVIDENCE_ACQUISITION',
      summary: `Acquired & sealed ${manifest.evidenceCode} (${manifest.artifactType}) from ${manifest.sourceHost} into WORM vault`,
      evidenceSha256: manifest.manifestSha256,
      linkedEvidenceId: manifest.id,
      artifactRef: wormMeta.uri,
      recordedByUid: params.actorUid,
    });

    return { manifest, initialCustody, wormVerification };
  }

  // --------------------------------------------------------------------------
  // 3. CHAIN OF CUSTODY LEDGER & LIVE CRYPTO VERIFICATION
  // --------------------------------------------------------------------------
  public listCustody(tenantId: string, caseId: string): CustodyEventStoredRecord[] {
    this.assertPersistenceAllowed();
    this.requireCase(tenantId, caseId);
    return this.state.custodyEvents
      .filter((c) => c.tenantId === tenantId && c.caseId === caseId)
      .sort((a, b) => a.sequence - b.sequence);
  }

  public async appendCustody(params: {
    tenantId: string;
    caseId: string;
    evidenceId: string;
    action: CustodyActionType;
    fromCustodian: string;
    toCustodian: string;
    locationRef: string;
    notes: string;
    actorUid: string;
    actorRole: string;
  }): Promise<CustodyEventStoredRecord> {
    this.assertPersistenceAllowed();
    const forensicCase = this.requireCase(params.tenantId, params.caseId);
    this.assertCaseMutable(forensicCase);

    const evidence = this.state.evidenceManifests.find(
      (e) => e.id === params.evidenceId && e.tenantId === params.tenantId && e.caseId === params.caseId,
    );
    if (!evidence) {
      throw new ForensicDomainError(
        404,
        'evidence-not-found',
        `Evidence manifest '${params.evidenceId}' not found in case '${params.caseId}'.`,
      );
    }

    const sorted = this.state.custodyEvents
      .filter((c) => c.tenantId === params.tenantId && c.caseId === params.caseId)
      .sort((a, b) => a.sequence - b.sequence);

    const nowMs = Date.now();
    const nextSeq = sorted.length > 0 ? sorted[sorted.length - 1].sequence + 1 : 1;
    const prevCustodyHash =
      sorted.length > 0 ? sorted[sorted.length - 1].custodyHash : CUSTODY_GENESIS_HASH;

    const fromCustodian = params.fromCustodian.trim().slice(0, 120);
    const toCustodian = params.toCustodian.trim().slice(0, 120);
    const locationRef = params.locationRef.trim().slice(0, 160);
    const notes = params.notes.trim().slice(0, 400);

    const custodyHash = computeCanonicalCustodyHash({
      tenantId: params.tenantId,
      caseId: params.caseId,
      evidenceId: params.evidenceId,
      sequence: nextSeq,
      action: params.action,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      fromCustodian,
      toCustodian,
      locationRef,
      notes,
      prevCustodyHash,
    });

    const record: CustodyEventStoredRecord = {
      id: `cust_${nextSeq}_${nowMs}_${crypto.randomBytes(4).toString('hex')}`,
      tenantId: params.tenantId,
      caseId: params.caseId,
      evidenceId: params.evidenceId,
      sequence: nextSeq,
      action: params.action,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      fromCustodian,
      toCustodian,
      locationRef,
      notes,
      prevCustodyHash,
      custodyHash,
      createdAtMs: nowMs,
    };

    this.state.custodyEvents.push(record);
    forensicCase.custodyEventCount += 1;
    forensicCase.updatedAtMs = nowMs;
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: params.caseId,
      occurredAtMs: nowMs,
      sourceType: 'CUSTODY_EVENT',
      summary: `Custody #${nextSeq} [${params.action}] ${evidence.evidenceCode}: ${fromCustodian} -> ${toCustodian}`,
      evidenceSha256: record.custodyHash,
      linkedEvidenceId: params.evidenceId,
      artifactRef: locationRef,
      recordedByUid: params.actorUid,
    });

    return record;
  }

  public verifyCaseCustody(tenantId: string, caseId: string): VerifyCustodyChainResult {
    this.assertPersistenceAllowed();
    this.requireCase(tenantId, caseId);
    const events = this.listCustody(tenantId, caseId);
    return verifyCustodyChain({
      tenantId,
      caseId,
      events: events.map((e) => ({
        tenantId: e.tenantId,
        caseId: e.caseId,
        evidenceId: e.evidenceId,
        sequence: e.sequence,
        action: e.action,
        actorUid: e.actorUid,
        actorRole: e.actorRole,
        fromCustodian: e.fromCustodian,
        toCustodian: e.toCustodian,
        locationRef: e.locationRef,
        notes: e.notes,
        prevCustodyHash: e.prevCustodyHash,
        custodyHash: e.custodyHash,
      })),
    });
  }

  // --------------------------------------------------------------------------
  // 4. TIMELINE RECONSTRUCTION & INVESTIGATOR ANNOTATIONS
  // --------------------------------------------------------------------------
  public listTimeline(tenantId: string, caseId: string): ForensicTimelineEntryRecord[] {
    this.assertPersistenceAllowed();
    const forensicCase = this.requireCase(tenantId, caseId);

    const caseEntries = this.state.timelineEntries.filter(
      (t) => t.tenantId === tenantId && t.caseId === caseId,
    );

    // Enrich chronologically with SIEM alerts/events linked to the incident (if linkedIncidentId exists)
    const enrichedSiemEntries: ForensicTimelineEntryRecord[] = [];
    if (forensicCase.linkedIncidentId) {
      const incidents = socStoreService.listIncidents(tenantId);
      const linkedInc = incidents.find((inc) => inc.id === forensicCase.linkedIncidentId);
      if (linkedInc) {
        const linkedEvents = socStoreService
          .listEvents({ tenantId, limit: 250 })
          .filter((ev) => linkedInc.evidenceRefs.includes(ev.id));
        for (const ev of linkedEvents) {
          enrichedSiemEntries.push({
            id: `siem_ev_${ev.id}`,
            tenantId,
            caseId,
            occurredAtIso: new Date(ev.occurredAtMs).toISOString(),
            occurredAtMs: ev.occurredAtMs,
            sourceType: 'SIEM_ALERT',
            summary: `[OCSF ${ev.category}/${ev.severity}] ${ev.sourceHost} (${ev.targetAsset}): ${ev.summary}`.slice(0, 600),
            evidenceSha256: ev.rawDigestSha256,
            linkedEvidenceId: ev.id,
            artifactRef: `siem://event/${ev.id}`,
            recordedByUid: ev.ingestedBy,
            createdAtMs: ev.createdAtMs,
          });
        }
      }
    }

    return [...caseEntries, ...enrichedSiemEntries].sort(
      (a, b) => a.occurredAtMs - b.occurredAtMs || a.createdAtMs - b.createdAtMs,
    );
  }

  public async addTimelineAnnotation(params: {
    tenantId: string;
    caseId: string;
    occurredAtIso: string;
    sourceType: ForensicTimelineSourceType;
    summary: string;
    linkedEvidenceId?: string;
    artifactRef?: string;
    actorUid: string;
  }): Promise<ForensicTimelineEntryRecord> {
    this.assertPersistenceAllowed();
    const forensicCase = this.requireCase(params.tenantId, params.caseId);
    this.assertCaseMutable(forensicCase);

    const parsedDate = Date.parse(params.occurredAtIso);
    if (!Number.isFinite(parsedDate)) {
      throw new ForensicDomainError(
        400,
        'invalid-timeline-timestamp',
        'Invalid occurredAtIso timestamp for timeline reconstruction entry.',
      );
    }

    return this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: params.caseId,
      occurredAtMs: parsedDate,
      sourceType: params.sourceType,
      summary: params.summary,
      linkedEvidenceId: params.linkedEvidenceId,
      artifactRef: params.artifactRef,
      recordedByUid: params.actorUid,
    });
  }

  // --------------------------------------------------------------------------
  // 5. EVIDENCE-CITED AI SYNTHESES & SEPARATION-OF-DUTIES REVIEW
  // --------------------------------------------------------------------------
  public listSyntheses(tenantId: string, caseId: string): ForensicSynthesisStoredRecord[] {
    this.assertPersistenceAllowed();
    this.requireCase(tenantId, caseId);
    return this.state.syntheses
      .filter((s) => s.tenantId === tenantId && s.caseId === caseId)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public async persistGeneratedSynthesis(params: {
    tenantId: string;
    caseId: string;
    synthesis: ForensicSynthesisResult;
    actorUid: string;
  }): Promise<ForensicSynthesisStoredRecord | null> {
    this.assertPersistenceAllowed();
    const forensicCase = this.state.cases.find(
      (c) => c.id === params.caseId && c.tenantId === params.tenantId,
    );
    if (!forensicCase) {
      // Allow standalone stateless /forensics/ai-synthesize calls when caseId isn't tracked in store
      return null;
    }

    const nowMs = Date.now();
    const record: ForensicSynthesisStoredRecord = {
      id: `synth_${nowMs}_${crypto.randomBytes(4).toString('hex')}`,
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      classificationTier: params.synthesis.classificationTier,
      citedEvidenceIds: [...params.synthesis.citedEvidenceIds],
      verifiedFacts: [...params.synthesis.verifiedFacts],
      aiHypotheses: [...params.synthesis.aiHypotheses],
      unknownsAndGaps: [...params.synthesis.unknownsAndGaps],
      recommendedNextSteps: [...params.synthesis.recommendedNextSteps],
      mitreTechniques: [...params.synthesis.mitreTechniques],
      executiveSummaryEn: params.synthesis.executiveSummaryEn,
      executiveSummaryBn: params.synthesis.executiveSummaryBn,
      modelId: params.synthesis.aiGovernance.modelId,
      promptVersion: params.synthesis.aiGovernance.promptVersion,
      redactedCount: params.synthesis.aiGovernance.redactedEntitiesCount,
      inputSha256: params.synthesis.aiGovernance.inputSha256,
      outputSha256: params.synthesis.aiGovernance.outputSha256,
      hallucinatedCitationsStripped: params.synthesis.hallucinatedCitationsStripped,
      reviewStatus: 'PENDING_REVIEW',
      reviewedBy: '',
      reviewNotes: '',
      createdBy: params.actorUid,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.state.syntheses.unshift(record);
    if (['OPEN', 'COLLECTING', 'ANALYZING'].includes(forensicCase.status)) {
      forensicCase.status = 'ANALYZING';
      forensicCase.latestSynthesisSha256 = record.outputSha256;
      forensicCase.updatedAtMs = nowMs;
    }
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      occurredAtMs: nowMs,
      sourceType: 'AI_SYNTHESIS',
      summary: `Generated cited AI synthesis (${record.citedEvidenceIds.length} evidence cited, ${record.redactedCount} redacted, PENDING_REVIEW)`,
      evidenceSha256: record.outputSha256,
      recordedByUid: params.actorUid,
    });

    return record;
  }

  public async reviewSynthesis(params: {
    tenantId: string;
    synthesisId: string;
    decision: 'APPROVED' | 'REJECTED';
    reviewNotes: string;
    actorUid: string;
    isPlatformAdmin: boolean;
  }): Promise<ForensicSynthesisStoredRecord> {
    this.assertPersistenceAllowed();
    const synthesis = this.state.syntheses.find(
      (s) => s.id === params.synthesisId && s.tenantId === params.tenantId,
    );
    if (!synthesis) {
      throw new ForensicDomainError(
        404,
        'synthesis-not-found',
        `Forensic AI synthesis '${params.synthesisId}' not found for tenant '${params.tenantId}'.`,
      );
    }
    if (synthesis.createdBy === params.actorUid && !params.isPlatformAdmin) {
      throw new ForensicDomainError(
        403,
        'separation-of-duties-violation',
        'Separation-of-duties violation: Synthesis creator cannot self-approve unless Platform Super Admin.',
      );
    }

    const nowMs = Date.now();
    synthesis.reviewStatus = params.decision;
    synthesis.reviewedBy = params.actorUid;
    synthesis.reviewNotes = params.reviewNotes.trim().slice(0, 500);
    synthesis.updatedAtMs = nowMs;
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: synthesis.caseId,
      occurredAtMs: nowMs,
      sourceType: 'HUMAN_REVIEW',
      summary: `Human reviewer marked AI synthesis ${synthesis.id} as ${params.decision}: ${synthesis.reviewNotes}`,
      evidenceSha256: synthesis.outputSha256,
      recordedByUid: params.actorUid,
    });

    return synthesis;
  }

  // --------------------------------------------------------------------------
  // 6. INVESTIGATOR SIGN-OFF WORKFLOW & WORM COURT DOSSIER SEALING
  // --------------------------------------------------------------------------
  public async submitForSignOff(params: {
    tenantId: string;
    caseId: string;
    actorUid: string;
  }): Promise<ForensicCaseStoredRecord> {
    this.assertPersistenceAllowed();
    const forensicCase = this.requireCase(params.tenantId, params.caseId);
    this.assertCaseMutable(forensicCase);

    if (forensicCase.evidenceCount < 1 || forensicCase.custodyEventCount < 1) {
      throw new ForensicDomainError(
        422,
        'missing-evidence-or-custody',
        'Register at least 1 immutable evidence manifest and chain-of-custody entry before submitting for human sign-off.',
      );
    }
    if (!canTransitionForensicCase(forensicCase.status, 'PENDING_SIGNOFF')) {
      throw new ForensicDomainError(
        409,
        'invalid-case-transition',
        `Cannot transition forensic case from ${forensicCase.status} to PENDING_SIGNOFF.`,
      );
    }

    const nowMs = Date.now();
    forensicCase.status = 'PENDING_SIGNOFF';
    forensicCase.humanSignOffStatus = 'PENDING';
    forensicCase.updatedAtMs = nowMs;
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      occurredAtMs: nowMs,
      sourceType: 'SIGNOFF_SEAL',
      summary: `Submitted forensic case ${forensicCase.caseCode} for independent human sign-off`,
      recordedByUid: params.actorUid,
    });

    return forensicCase;
  }

  public async signOffCase(params: {
    tenantId: string;
    caseId: string;
    decision: 'APPROVED' | 'REJECTED';
    signOffNotes: string;
    actorUid: string;
    isPlatformAdmin: boolean;
  }): Promise<ForensicCaseStoredRecord> {
    this.assertPersistenceAllowed();
    const forensicCase = this.requireCase(params.tenantId, params.caseId);
    if (forensicCase.status !== 'PENDING_SIGNOFF') {
      throw new ForensicDomainError(
        409,
        'case-not-pending-signoff',
        `Forensic case must be in PENDING_SIGNOFF state to record sign-off (current: ${forensicCase.status}).`,
      );
    }
    if (forensicCase.createdBy === params.actorUid && !params.isPlatformAdmin) {
      throw new ForensicDomainError(
        403,
        'separation-of-duties-violation',
        'Separation-of-duties violation: Lead investigator who opened the case cannot self-sign-off unless Platform Super Admin.',
      );
    }

    const nowMs = Date.now();
    forensicCase.status = params.decision === 'APPROVED' ? 'SIGNED_OFF' : 'ANALYZING';
    forensicCase.humanSignOffStatus = params.decision;
    forensicCase.signedOffBy = params.actorUid;
    forensicCase.signOffNotes = params.signOffNotes.trim().slice(0, 500);
    forensicCase.updatedAtMs = nowMs;
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      occurredAtMs: nowMs,
      sourceType: 'SIGNOFF_SEAL',
      summary: `Independent human sign-off ${params.decision} on ${forensicCase.caseCode}: ${forensicCase.signOffNotes}`,
      recordedByUid: params.actorUid,
    });

    return forensicCase;
  }

  public async sealAndArchiveExportDossier(params: {
    tenantId: string;
    caseId: string;
    actorUid: string;
    isPlatformAdmin: boolean;
    correlationId: string;
  }): Promise<{
    exportPackage: ForensicExportPackageResult;
    dossierRecord: ForensicExportDossierRecord;
    wormVerification: ReturnType<typeof wormObjectStore.verifyWormObjectIntegrity>;
  }> {
    this.assertPersistenceAllowed();
    const forensicCase = this.requireCase(params.tenantId, params.caseId);

    const manifests = this.listEvidence(params.tenantId, params.caseId);
    if (manifests.length === 0) {
      throw new ForensicDomainError(
        422,
        'missing-evidence-manifests',
        'Cannot export dossier: at least 1 immutable evidence manifest is required.',
      );
    }

    const custodyCheck = this.verifyCaseCustody(params.tenantId, params.caseId);
    const approvedSynthesis = this.listSyntheses(params.tenantId, params.caseId).find(
      (s) => s.reviewStatus === 'APPROVED',
    );

    const pkgResult = buildForensicExportPackage(
      {
        tenantId: params.tenantId,
        caseId: forensicCase.id,
        caseCode: forensicCase.caseCode,
        titleEn: forensicCase.titleEn,
        titleBn: forensicCase.titleBn,
        classificationTier: forensicCase.classificationTier,
        caseStatus: forensicCase.status,
        createdByUid: forensicCase.createdBy,
        signedOffByUid: forensicCase.signedOffBy,
        signOffNotes: forensicCase.signOffNotes,
        custodyChainVerified: custodyCheck.status === 'VERIFIED' && custodyCheck.checkedCount > 0,
        custodyRootSha256: custodyCheck.custodyRootSha256,
        evidenceManifests: manifests.map((e) => ({
          evidenceId: e.id,
          evidenceCode: e.evidenceCode,
          label: e.label,
          artifactType: e.artifactType,
          storageRef: e.storageRef,
          contentSha256: e.contentSha256,
          manifestSha256: e.manifestSha256,
          collectedBy: e.collectedBy,
        })),
        approvedSynthesis: approvedSynthesis
          ? {
              synthesisId: approvedSynthesis.id,
              outputSha256: approvedSynthesis.outputSha256,
              reviewedBy: approvedSynthesis.reviewedBy,
              verifiedFacts: approvedSynthesis.verifiedFacts,
              aiHypotheses: approvedSynthesis.aiHypotheses,
              mitreTechniques: approvedSynthesis.mitreTechniques,
            }
          : undefined,
      },
      params.actorUid,
      params.isPlatformAdmin,
      params.correlationId,
    );

    if (!pkgResult.ok) {
      throw new ForensicDomainError(pkgResult.statusCode, 'forensic-export-gate-denied', pkgResult.error);
    }

    const nowMs = Date.now();
    const dossierId = `dos_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;
    const wormObjectKey = `forensics/${forensicCase.id}/dossiers/${dossierId}.json`;
    const wormMeta = await this.wormStore.putWormObjectAsync({
      tenantId: params.tenantId,
      objectKey: wormObjectKey,
      content: JSON.stringify(pkgResult.result, null, 2),
      actorUid: params.actorUid,
      legalHold: true,
    });
    const wormVerification = await this.wormStore.verifyWormObjectIntegrityAsync({
      tenantId: params.tenantId,
      objectKey: wormObjectKey,
      expectedSha256: wormMeta.sha256,
      versionId: wormMeta.s3VersionId,
    });

    const dossierRecord: ForensicExportDossierRecord = {
      dossierId,
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      caseCode: forensicCase.caseCode,
      wormObjectKey,
      wormObjectUri: wormMeta.uri,
      dossierSha256: pkgResult.result.packageDigestSha256,
      custodyRootSha256: custodyCheck.custodyRootSha256,
      approvedByUid: forensicCase.signedOffBy,
      exportedByUid: params.actorUid,
      correlationId: params.correlationId,
      createdAtIso: pkgResult.result.exportedAt,
    };

    this.state.dossiers.unshift(dossierRecord);
    if (forensicCase.status === 'SIGNED_OFF') {
      forensicCase.status = 'SEALED';
    }
    forensicCase.exportPackageSha256 = pkgResult.result.packageDigestSha256;
    forensicCase.updatedAtMs = nowMs;
    this.persistState();

    await this.recordTimelineInternal({
      tenantId: params.tenantId,
      caseId: forensicCase.id,
      occurredAtMs: nowMs,
      sourceType: 'SIGNOFF_SEAL',
      summary: `Sealed & archived court dossier ${dossierId} into WORM storage (${wormMeta.uri})`,
      evidenceSha256: pkgResult.result.packageDigestSha256,
      artifactRef: wormMeta.uri,
      recordedByUid: params.actorUid,
    });

    await this.tryPgSync(params.tenantId, 'sealAndArchiveExportDossier', async (query) => {
      await query(
        `INSERT INTO forensic_export_dossiers
           (dossier_id, tenant_key, case_id, worm_object_uri, dossier_sha256, approved_by_uid, exported_by_uid)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (dossier_id) DO NOTHING`,
        [
          dossierRecord.dossierId,
          dossierRecord.tenantId,
          dossierRecord.caseId,
          dossierRecord.wormObjectUri,
          dossierRecord.dossierSha256,
          dossierRecord.approvedByUid,
          dossierRecord.exportedByUid,
        ],
      );
    });

    return { exportPackage: pkgResult.result, dossierRecord, wormVerification };
  }

  public listDossiers(tenantId: string, caseId: string): ForensicExportDossierRecord[] {
    this.assertPersistenceAllowed();
    this.requireCase(tenantId, caseId);
    return this.state.dossiers
      .filter((d) => d.tenantId === tenantId && d.caseId === caseId)
      .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
  }

  public async verifyExportDossierWorm(
    tenantId: string,
    dossierId: string,
  ): Promise<{
    dossier: ForensicExportDossierRecord;
    wormVerification: ReturnType<typeof wormObjectStore.verifyWormObjectIntegrity>;
    canonicalDigestMatch: boolean;
  }> {
    this.assertPersistenceAllowed();
    const dossier = this.state.dossiers.find(
      (d) => d.dossierId === dossierId && d.tenantId === tenantId,
    );
    if (!dossier) {
      throw new ForensicDomainError(
        404,
        'dossier-not-found',
        `Court dossier '${dossierId}' not found for tenant '${tenantId}'.`,
      );
    }

    const wormVerification = await this.wormStore.verifyWormObjectIntegrityAsync({
      tenantId,
      objectKey: dossier.wormObjectKey,
    });
    const { content } = await this.wormStore.getWormObjectAsync({
      tenantId,
      objectKey: dossier.wormObjectKey,
    });
    const parsedPkg = JSON.parse(content.toString('utf8')) as ForensicExportPackageResult;
    const recomputedPackageDigest = sha256Hex(JSON.stringify(parsedPkg.dossier));
    const canonicalDigestMatch = recomputedPackageDigest === dossier.dossierSha256;

    return {
      dossier,
      wormVerification,
      canonicalDigestMatch,
    };
  }
}

export const forensicStoreService = new ForensicStudioStoreService();
