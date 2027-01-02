import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  buildCsvDocument,
  buildPdfReport,
  buildZipArchive,
  sha256HexBuffer,
  type ZipEntryInput,
} from './assuranceExportBuilder.ts';
import { detectionStoreService } from './detectionStoreService.ts';
import { forensicStoreService } from './forensicStoreService.ts';
import { governanceStoreService } from './governanceStoreService.ts';
import { identityGovernance } from './identityGovernanceService.ts';
import { operationsVault } from './operationsService.ts';
import { socStoreService } from './socStoreService.ts';
import { WormObjectStoreService, wormObjectStore } from './storage/wormObjectStore.ts';

export type AssuranceFramework = 'ISO27001_2022' | 'SOC2_TYPE_II' | 'VAPT';
export type AssuranceControlStatus =
  | 'NOT_ASSESSED'
  | 'IN_PROGRESS'
  | 'EVIDENCE_READY'
  | 'EXCEPTION_LOGGED'
  | 'NOT_APPLICABLE';
export type AssuranceEvidenceSource =
  | 'MANUAL_UPLOAD'
  | 'AUDIT_CHAIN_COLLECTOR'
  | 'DR_DRILL_COLLECTOR'
  | 'PORTAL_ACL_COLLECTOR'
  | 'COMPLIANCE_PROFILE_COLLECTOR'
  | 'DETECTION_COLLECTOR'
  | 'FORENSICS_COLLECTOR'
  | 'VAPT_REPORT_UPLOAD';
export type VaptSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type VaptFindingStatus =
  | 'OPEN'
  | 'IN_REMEDIATION'
  | 'READY_FOR_RETEST'
  | 'VERIFIED_CLOSED'
  | 'RISK_ACCEPTED';
export type ExportPackFormat = 'json' | 'csv' | 'pdf' | 'zip';

export const NON_CERTIFICATION_DISCLAIMER =
  'GovShield AI automates evidence preparation, integrity hashing, and read-only assessor packaging. It does NOT issue ISO/IEC 27001:2022 certificates, SOC 2 Type II CPA attestation reports, or independent third-party VAPT certifications.';

export const FRAMEWORK_VERSIONS: Readonly<Record<AssuranceFramework, string>> = {
  ISO27001_2022: 'ISO/IEC 27001:2022 (Annex A)',
  SOC2_TYPE_II: 'AICPA Trust Services Criteria (2017 / Type II Observation)',
  VAPT: 'Independent VAPT Lifecycle (OWASP / PTES Evidence Template)',
};

const CONTROL_TEMPLATES: Readonly<
  Record<AssuranceFramework, readonly { controlCode: string; domainName: string; title: string }[]>
> = {
  ISO27001_2022: [
    { controlCode: 'A.5.1', domainName: 'Organizational', title: 'Policies for information security' },
    { controlCode: 'A.5.15', domainName: 'Organizational', title: 'Access control & least-privilege portal assignments' },
    { controlCode: 'A.5.18', domainName: 'Organizational', title: 'Access rights lifecycle & periodic revocation' },
    { controlCode: 'A.5.24', domainName: 'Organizational', title: 'Information security incident management planning' },
    { controlCode: 'A.5.30', domainName: 'Organizational', title: 'ICT readiness for business continuity & DR drills' },
    { controlCode: 'A.8.5', domainName: 'Technological', title: 'Secure authentication & MFA step-up enforcement' },
    { controlCode: 'A.8.8', domainName: 'Technological', title: 'Management of technical vulnerabilities' },
    { controlCode: 'A.8.15', domainName: 'Technological', title: 'Tamper-evident logging & WORM audit chains' },
    { controlCode: 'A.8.16', domainName: 'Technological', title: 'Monitoring activities & SIEM detection engineering' },
    { controlCode: 'A.8.24', domainName: 'Technological', title: 'Use of cryptography & post-quantum readiness' },
  ],
  SOC2_TYPE_II: [
    { controlCode: 'CC1.2', domainName: 'Control Environment', title: 'Board/leadership oversight of security governance' },
    { controlCode: 'CC6.1', domainName: 'Logical Access', title: 'Logical access restrictions & tenant RLS isolation' },
    { controlCode: 'CC6.2', domainName: 'Logical Access', title: 'User registration, approval & assignment expiry' },
    { controlCode: 'CC6.3', domainName: 'Logical Access', title: 'Timely revocation & session termination' },
    { controlCode: 'CC6.6', domainName: 'Logical Access', title: 'Boundary protection & fail-closed API authorization' },
    { controlCode: 'CC7.2', domainName: 'System Operations', title: 'Continuous anomaly monitoring & alert triage' },
    { controlCode: 'CC7.3', domainName: 'System Operations', title: 'Security event evaluation & incident response' },
    { controlCode: 'CC8.1', domainName: 'Change Management', title: 'Controlled detection rule approval & rollback' },
    { controlCode: 'A1.2', domainName: 'Availability', title: 'Backup restoration drills & recovery verification' },
    { controlCode: 'PI1.4', domainName: 'Processing Integrity', title: 'SHA-256 WORM provenance & audit integrity' },
  ],
  VAPT: [
    { controlCode: 'VAPT-01', domainName: 'Scope & Authorization', title: 'Written rules of engagement & target scope sign-off' },
    { controlCode: 'VAPT-02', domainName: 'Authentication & IAM', title: 'Auth bypass, session revocation & MFA step-up testing' },
    { controlCode: 'VAPT-03', domainName: 'Authorization & Tenant Isolation', title: 'IDOR, cross-tenant RLS & portal-boundary testing' },
    { controlCode: 'VAPT-04', domainName: 'Injection & Input Handling', title: 'SQL/NoSQL, XSS, SSRF & formula injection testing' },
    { controlCode: 'VAPT-05', domainName: 'API & Cryptography', title: 'TLS posture, token verification & rate-limiting assessment' },
    { controlCode: 'VAPT-06', domainName: 'Retest & Closure', title: 'Independent assessor retest verification with evidence' },
  ],
};

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/json',
  'text/plain',
  'text/csv',
  'image/png',
  'image/jpeg',
  'application/zip',
  'application/octet-stream',
]);

const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024; // 5 MB cap per uploaded evidence artifact
const ASSURANCE_GENESIS_HASH = '0'.repeat(64);
const EPHEMERAL_ASSURANCE_KEY = crypto.randomBytes(32);
const TENANT_KEY_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;

function getAssuranceSigningKey(): Buffer | string {
  const configured =
    process.env.GOVSHIELD_ATTESTATION_KEY?.trim() ||
    process.env.GOVSHIELD_ASSURANCE_SIGNING_KEY?.trim();
  if (configured && configured.length >= 16) {
    if (process.env.NODE_ENV === 'production' && configured.length < 32) {
      throw new Error(
        'Production Security Failure: GOVSHIELD_ATTESTATION_KEY or GOVSHIELD_ASSURANCE_SIGNING_KEY must be at least 32 characters.',
      );
    }
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Production Security Failure: GOVSHIELD_ATTESTATION_KEY or GOVSHIELD_ASSURANCE_SIGNING_KEY (>=32 chars) is required for cryptographic assurance signing.',
    );
  }
  return EPHEMERAL_ASSURANCE_KEY;
}

function hmacSha256Hex(payload: string): string {
  return crypto.createHmac('sha256', getAssuranceSigningKey()).update(payload, 'utf8').digest('hex');
}

function sanitizeFilename(raw: string): string {
  const base = path.basename(raw || 'evidence.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
  const trimmed = base.replace(/^\.+/, '').slice(0, 120);
  return trimmed || 'evidence.bin';
}

function assertValidTenantKey(tenantId: string): string {
  const clean = tenantId.trim();
  if (!TENANT_KEY_PATTERN.test(clean)) {
    throw new AssuranceError(400, 'invalid-tenant-id', `Invalid tenant identifier '${tenantId}'.`);
  }
  return clean;
}

export class AssuranceError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

export interface AssuranceObservationWindow {
  id: string;
  tenantId: string;
  framework: AssuranceFramework;
  frameworkVersion: string;
  title: string;
  scopeDescription: string;
  periodStartIso: string;
  periodEndIso: string;
  status: 'PLANNED' | 'COLLECTING' | 'IN_EXTERNAL_REVIEW' | 'ARCHIVED';
  externalAssessorOrg?: string;
  externalAttestationRef?: string;
  createdByUid: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AssuranceControlRecord {
  id: string;
  tenantId: string;
  framework: AssuranceFramework;
  controlCode: string;
  domainName: string;
  title: string;
  ownerUid: string;
  status: AssuranceControlStatus;
  applicabilityNotes: string;
  exceptionNotes: string;
  remediationDueIso?: string;
  lastCollectedIso?: string;
  updatedByUid: string;
  updatedAtIso: string;
}

export interface AssuranceEvidenceRecord {
  id: string;
  tenantId: string;
  framework: AssuranceFramework;
  controlCode: string;
  windowId?: string;
  sourceSystem: AssuranceEvidenceSource;
  originalFilename: string;
  mimeType: string;
  byteCount: number;
  wormObjectKey: string;
  wormUri: string;
  sha256Digest: string;
  provenanceDetail: string;
  collectedByUid: string;
  collectedAtIso: string;
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewerUid?: string;
  reviewedAtIso?: string;
  reviewNotes?: string;
}

export interface AssuranceVaptFinding {
  id: string;
  tenantId: string;
  assessorReference: string;
  title: string;
  severity: VaptSeverity;
  affectedScope: string;
  status: VaptFindingStatus;
  slaDueIso?: string;
  remediationNotes: string;
  remediationEvidenceId?: string;
  retestVerifiedBy?: string;
  retestVerifiedAtIso?: string;
  createdByUid: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ExternalAssessorGrant {
  id: string;
  tenantId: string;
  assessorUid: string;
  assessorEmail: string;
  assessorOrg: string;
  allowedFrameworks: AssuranceFramework[];
  readOnly: true;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  grantedByUid: string;
  reason: string;
  grantedAtIso: string;
  expiresAtIso: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  revokeReason?: string;
}

export interface AssuranceExportManifest {
  exportId: string;
  tenantId: string;
  framework: AssuranceFramework;
  frameworkVersion: string;
  assessmentScope: string;
  observationPeriod: {
    startIso: string;
    endIso: string;
    windowId?: string;
  };
  generatedAtIso: string;
  requestedByUid: string;
  formats: ExportPackFormat[];
  certificationDisclaimer: string;
  counts: {
    controls: number;
    evidenceItems: number;
    vaptFindings: number;
  };
  includedFiles: {
    archivePath: string;
    kind: 'METADATA' | 'REPORT' | 'CSV' | 'ORIGINAL_EVIDENCE';
    sha256: string;
    byteCount: number;
    controlCode?: string;
    evidenceId?: string;
  }[];
  manifestSha256: string;
  hmacSignature: string;
  wormObjectKey: string;
  wormUri: string;
}

export interface AssuranceAuditEvent {
  id: string;
  tenantId: string;
  occurredAtIso: string;
  eventType: string;
  actorUid: string;
  targetId: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

interface AssuranceStoreState {
  version: number;
  windows: AssuranceObservationWindow[];
  controls: AssuranceControlRecord[];
  evidence: AssuranceEvidenceRecord[];
  vaptFindings: AssuranceVaptFinding[];
  assessorGrants: ExternalAssessorGrant[];
  exports: AssuranceExportManifest[];
  auditEvents: AssuranceAuditEvent[];
}

function computeAssuranceAuditHash(input: Omit<AssuranceAuditEvent, 'entryHash'>): string {
  const canonical = JSON.stringify({
    prevHash: input.prevHash,
    id: input.id,
    tenantId: input.tenantId,
    occurredAtIso: input.occurredAtIso,
    eventType: input.eventType,
    actorUid: input.actorUid,
    targetId: input.targetId,
    detail: input.detail,
  });
  return sha256HexBuffer(canonical);
}

export class EnterpriseAssuranceService {
  private readonly storePath: string;
  private readonly wormStore: WormObjectStoreService;
  private state: AssuranceStoreState;

  constructor(baseDir?: string, options?: { wormStore?: WormObjectStoreService }) {
    const dataDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'enterprise-assurance.json');
    this.wormStore = options?.wormStore ?? (baseDir ? new WormObjectStoreService(baseDir) : wormObjectStore);
    this.state = this.loadState();
  }

  private loadState(): AssuranceStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<AssuranceStoreState>;
        return {
          version: 1,
          windows: Array.isArray(parsed.windows) ? parsed.windows : [],
          controls: Array.isArray(parsed.controls) ? parsed.controls : [],
          evidence: Array.isArray(parsed.evidence) ? parsed.evidence : [],
          vaptFindings: Array.isArray(parsed.vaptFindings) ? parsed.vaptFindings : [],
          assessorGrants: Array.isArray(parsed.assessorGrants) ? parsed.assessorGrants : [],
          exports: Array.isArray(parsed.exports) ? parsed.exports : [],
          auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
        };
      }
    } catch {
      // Recover with empty store on unreadable file
    }
    const clean: AssuranceStoreState = {
      version: 1,
      windows: [],
      controls: [],
      evidence: [],
      vaptFindings: [],
      assessorGrants: [],
      exports: [],
      auditEvents: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(next: AssuranceStoreState = this.state): void {
    const tmpPath = `${this.storePath}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  private appendAudit(params: {
    tenantId: string;
    eventType: string;
    actorUid: string;
    targetId: string;
    detail: string;
  }): AssuranceAuditEvent {
    const latest = this.state.auditEvents[this.state.auditEvents.length - 1];
    const prevHash = latest?.entryHash ?? ASSURANCE_GENESIS_HASH;
    const base: Omit<AssuranceAuditEvent, 'entryHash'> = {
      id: `aud-asr-${crypto.randomBytes(6).toString('hex')}`,
      tenantId: params.tenantId,
      occurredAtIso: new Date().toISOString(),
      eventType: params.eventType,
      actorUid: params.actorUid,
      targetId: params.targetId,
      detail: params.detail.slice(0, 500),
      prevHash,
    };
    const record: AssuranceAuditEvent = {
      ...base,
      entryHash: computeAssuranceAuditHash(base),
    };
    this.state.auditEvents.push(record);
    if (this.state.auditEvents.length > 5000) {
      this.state.auditEvents = this.state.auditEvents.slice(-5000);
    }
    this.persistState();
    return record;
  }

  private ensureTemplateControls(tenantId: string, framework: AssuranceFramework): AssuranceControlRecord[] {
    const existing = this.state.controls.filter(
      (c) => c.tenantId === tenantId && c.framework === framework,
    );
    const existingCodes = new Set(existing.map((c) => c.controlCode));
    let added = false;
    const nowIso = new Date().toISOString();
    for (const tpl of CONTROL_TEMPLATES[framework]) {
      if (!existingCodes.has(tpl.controlCode)) {
        const ctrl: AssuranceControlRecord = {
          id: `ctrl-${tenantId}-${framework}-${tpl.controlCode}`,
          tenantId,
          framework,
          controlCode: tpl.controlCode,
          domainName: tpl.domainName,
          title: tpl.title,
          ownerUid: '',
          status: 'NOT_ASSESSED',
          applicabilityNotes: '',
          exceptionNotes: '',
          updatedByUid: 'system-template',
          updatedAtIso: nowIso,
        };
        this.state.controls.push(ctrl);
        existing.push(ctrl);
        added = true;
      }
    }
    if (added) {
      this.persistState();
    }
    return existing;
  }

  private expireOutdatedGrants(nowMs: number = Date.now()): void {
    let changed = false;
    for (const grant of this.state.assessorGrants) {
      if (grant.status === 'ACTIVE' && Date.parse(grant.expiresAtIso) <= nowMs) {
        grant.status = 'EXPIRED';
        changed = true;
      }
    }
    if (changed) {
      this.persistState();
    }
  }

  public getActiveAssessorGrant(params: {
    uid: string;
    tenantId: string;
    framework?: AssuranceFramework;
    nowMs?: number;
  }): ExternalAssessorGrant | null {
    this.expireOutdatedGrants(params.nowMs);
    const nowMs = params.nowMs ?? Date.now();
    const match = this.state.assessorGrants.find((g) => {
      if (g.assessorUid !== params.uid || g.tenantId !== params.tenantId) return false;
      if (g.status !== 'ACTIVE') return false;
      if (!Number.isFinite(Date.parse(g.expiresAtIso)) || Date.parse(g.expiresAtIso) <= nowMs) return false;
      if (params.framework && !g.allowedFrameworks.includes(params.framework)) return false;
      return true;
    });
    return match ?? null;
  }

  public hasAnyAssessorGrantForUser(uid: string, tenantId?: string, nowMs: number = Date.now()): boolean {
    this.expireOutdatedGrants(nowMs);
    return this.state.assessorGrants.some(
      (g) =>
        g.assessorUid === uid &&
        (!tenantId || g.tenantId === tenantId) &&
        g.status === 'ACTIVE' &&
        Date.parse(g.expiresAtIso) > nowMs,
    );
  }

  public verifyAuditChain(tenantId?: string): { valid: boolean; totalEvents: number; brokenEventId?: string } {
    const events = this.state.auditEvents;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const expectedPrev = i === 0 ? ASSURANCE_GENESIS_HASH : events[i - 1].entryHash;
      if (ev.prevHash !== expectedPrev) {
        return { valid: false, totalEvents: events.length, brokenEventId: ev.id };
      }
      const computed = computeAssuranceAuditHash({
        prevHash: ev.prevHash,
        id: ev.id,
        tenantId: ev.tenantId,
        occurredAtIso: ev.occurredAtIso,
        eventType: ev.eventType,
        actorUid: ev.actorUid,
        targetId: ev.targetId,
        detail: ev.detail,
      });
      if (computed !== ev.entryHash) {
        return { valid: false, totalEvents: events.length, brokenEventId: ev.id };
      }
    }
    const scopedCount = tenantId ? events.filter((e) => e.tenantId === tenantId).length : events.length;
    return { valid: true, totalEvents: scopedCount };
  }

  public getOverview(params: { tenantId: string; framework: AssuranceFramework }) {
    const tenantId = assertValidTenantKey(params.tenantId);
    this.expireOutdatedGrants();
    const controls = this.ensureTemplateControls(tenantId, params.framework);
    const windows = this.state.windows
      .filter((w) => w.tenantId === tenantId && w.framework === params.framework)
      .sort((a, b) => Date.parse(b.periodEndIso) - Date.parse(a.periodEndIso));
    const evidence = this.state.evidence
      .filter((e) => e.tenantId === tenantId && e.framework === params.framework)
      .sort((a, b) => Date.parse(b.collectedAtIso) - Date.parse(a.collectedAtIso));
    const vaptFindings = this.state.vaptFindings
      .filter((f) => f.tenantId === tenantId)
      .sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso));
    const assessorGrants = this.state.assessorGrants
      .filter((g) => g.tenantId === tenantId)
      .sort((a, b) => Date.parse(b.grantedAtIso) - Date.parse(a.grantedAtIso));
    const exports = this.state.exports
      .filter((x) => x.tenantId === tenantId && x.framework === params.framework)
      .sort((a, b) => Date.parse(b.generatedAtIso) - Date.parse(a.generatedAtIso));
    const auditEvents = this.state.auditEvents
      .filter((e) => e.tenantId === tenantId)
      .slice(-50)
      .reverse();

    const summary = {
      totalControls: controls.length,
      evidenceReadyControls: controls.filter((c) => c.status === 'EVIDENCE_READY').length,
      exceptionsLogged: controls.filter((c) => c.status === 'EXCEPTION_LOGGED').length,
      totalEvidenceItems: evidence.length,
      approvedEvidenceItems: evidence.filter((e) => e.reviewStatus === 'APPROVED').length,
      pendingReviewEvidence: evidence.filter((e) => e.reviewStatus === 'PENDING_REVIEW').length,
      openVaptFindings: vaptFindings.filter((f) => f.status !== 'VERIFIED_CLOSED' && f.status !== 'RISK_ACCEPTED').length,
      activeAssessorGrants: assessorGrants.filter((g) => g.status === 'ACTIVE').length,
      totalExports: exports.length,
    };

    return {
      provenance: 'REAL' as const,
      framework: params.framework,
      frameworkVersion: FRAMEWORK_VERSIONS[params.framework],
      certificationDisclaimer: NON_CERTIFICATION_DISCLAIMER,
      auditChain: this.verifyAuditChain(tenantId),
      summary,
      windows,
      controls,
      evidence,
      vaptFindings,
      assessorGrants,
      exports,
      auditEvents,
    };
  }

  public createObservationWindow(input: {
    tenantId: string;
    framework: AssuranceFramework;
    title: string;
    scopeDescription: string;
    periodStartIso: string;
    periodEndIso: string;
    externalAssessorOrg?: string;
    externalAttestationRef?: string;
    actorUid: string;
  }): AssuranceObservationWindow {
    const tenantId = assertValidTenantKey(input.tenantId);
    const startMs = Date.parse(input.periodStartIso);
    const endMs = Date.parse(input.periodEndIso);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      throw new AssuranceError(
        400,
        'invalid-observation-period',
        'Observation periodEndIso must be a valid timestamp strictly after periodStartIso.',
      );
    }
    const nowIso = new Date().toISOString();
    const record: AssuranceObservationWindow = {
      id: `win-${crypto.randomBytes(6).toString('hex')}`,
      tenantId,
      framework: input.framework,
      frameworkVersion: FRAMEWORK_VERSIONS[input.framework],
      title: input.title.trim(),
      scopeDescription: input.scopeDescription.trim(),
      periodStartIso: new Date(startMs).toISOString(),
      periodEndIso: new Date(endMs).toISOString(),
      status: 'COLLECTING',
      externalAssessorOrg: input.externalAssessorOrg?.trim() || undefined,
      externalAttestationRef: input.externalAttestationRef?.trim() || undefined,
      createdByUid: input.actorUid,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    this.state.windows.push(record);
    this.appendAudit({
      tenantId,
      eventType: 'ASSURANCE_WINDOW_CREATED',
      actorUid: input.actorUid,
      targetId: record.id,
      detail: `Opened ${record.framework} observation window '${record.title}' (${record.periodStartIso.slice(0, 10)} to ${record.periodEndIso.slice(0, 10)}).`,
    });
    return record;
  }

  public updateControl(input: {
    tenantId: string;
    framework: AssuranceFramework;
    controlCode: string;
    ownerUid?: string;
    status?: AssuranceControlStatus;
    applicabilityNotes?: string;
    exceptionNotes?: string;
    remediationDueIso?: string;
    actorUid: string;
  }): AssuranceControlRecord {
    const tenantId = assertValidTenantKey(input.tenantId);
    const controls = this.ensureTemplateControls(tenantId, input.framework);
    const target = controls.find((c) => c.controlCode === input.controlCode);
    if (!target) {
      throw new AssuranceError(
        404,
        'control-not-found',
        `Control '${input.controlCode}' does not exist in framework '${input.framework}'.`,
      );
    }
    if (input.ownerUid !== undefined) target.ownerUid = input.ownerUid.trim();
    if (input.status !== undefined) target.status = input.status;
    if (input.applicabilityNotes !== undefined) target.applicabilityNotes = input.applicabilityNotes.trim();
    if (input.exceptionNotes !== undefined) target.exceptionNotes = input.exceptionNotes.trim();
    if (input.remediationDueIso !== undefined) {
      const dueMs = Date.parse(input.remediationDueIso);
      target.remediationDueIso = Number.isFinite(dueMs) ? new Date(dueMs).toISOString() : undefined;
    }
    target.updatedByUid = input.actorUid;
    target.updatedAtIso = new Date().toISOString();
    this.appendAudit({
      tenantId,
      eventType: 'ASSURANCE_CONTROL_UPDATED',
      actorUid: input.actorUid,
      targetId: `${input.framework}:${target.controlCode}`,
      detail: `Updated control ${target.controlCode} status=${target.status} owner=${target.ownerUid || 'unassigned'}.`,
    });
    return target;
  }

  public uploadEvidence(input: {
    tenantId: string;
    framework: AssuranceFramework;
    controlCode: string;
    windowId?: string;
    sourceSystem?: 'MANUAL_UPLOAD' | 'VAPT_REPORT_UPLOAD';
    originalFilename: string;
    mimeType: string;
    contentBase64: string;
    provenanceDetail: string;
    actorUid: string;
  }): AssuranceEvidenceRecord {
    const tenantId = assertValidTenantKey(input.tenantId);
    const controls = this.ensureTemplateControls(tenantId, input.framework);
    const control = controls.find((c) => c.controlCode === input.controlCode);
    if (!control) {
      throw new AssuranceError(404, 'control-not-found', `Unknown control '${input.controlCode}'.`);
    }
    const mime = input.mimeType.trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mime)) {
      throw new AssuranceError(400, 'unsupported-mime', `MIME type '${mime}' is not allowed for evidence uploads.`);
    }
    const rawBuf = Buffer.from(input.contentBase64, 'base64');
    if (rawBuf.byteLength === 0) {
      throw new AssuranceError(400, 'empty-evidence', 'Evidence artifact payload cannot be empty.');
    }
    if (rawBuf.byteLength > MAX_EVIDENCE_BYTES) {
      throw new AssuranceError(413, 'evidence-too-large', 'Evidence artifact exceeds the 5 MB limit.');
    }

    const safeName = sanitizeFilename(input.originalFilename);
    const evidenceId = `evd-${crypto.randomBytes(6).toString('hex')}`;
    const objectKey = `assurance/${input.framework.toLowerCase()}/${evidenceId}-${safeName}`;
    const wormMeta = this.wormStore.putWormObject({
      tenantId,
      objectKey,
      content: rawBuf,
      actorUid: input.actorUid,
      retentionDays: 365,
      legalHold: true,
    });

    const record: AssuranceEvidenceRecord = {
      id: evidenceId,
      tenantId,
      framework: input.framework,
      controlCode: input.controlCode,
      windowId: input.windowId,
      sourceSystem: input.sourceSystem ?? 'MANUAL_UPLOAD',
      originalFilename: safeName,
      mimeType: mime,
      byteCount: wormMeta.byteCount,
      wormObjectKey: wormMeta.objectKey,
      wormUri: wormMeta.uri,
      sha256Digest: wormMeta.sha256,
      provenanceDetail: input.provenanceDetail.trim(),
      collectedByUid: input.actorUid,
      collectedAtIso: wormMeta.storedAtIso,
      reviewStatus: 'PENDING_REVIEW',
    };
    this.state.evidence.push(record);
    control.lastCollectedIso = record.collectedAtIso;
    if (control.status === 'NOT_ASSESSED') {
      control.status = 'IN_PROGRESS';
    }
    this.appendAudit({
      tenantId,
      eventType: 'ASSURANCE_EVIDENCE_UPLOADED',
      actorUid: input.actorUid,
      targetId: record.id,
      detail: `Stored original evidence '${safeName}' (${record.byteCount} B, sha256=${record.sha256Digest.slice(0, 12)}) for ${input.framework}:${input.controlCode}.`,
    });
    return record;
  }

  /**
   * Collects authentic, timestamped snapshots directly from live platform stores.
   * Never fabricates missing evidence or marks failing checks as passed.
   */
  public collectLivePlatformEvidence(input: {
    tenantId: string;
    framework: AssuranceFramework;
    windowId?: string;
    actorUid: string;
  }): { collected: AssuranceEvidenceRecord[]; summary: string } {
    const tenantId = assertValidTenantKey(input.tenantId);
    const controls = this.ensureTemplateControls(tenantId, input.framework);
    const nowIso = new Date().toISOString();

    const portalAssignments = identityGovernance.listPortalAssignments({ tenantId });
    const govSnap = identityGovernance.getGovernanceSnapshot();
    const portalDenials = govSnap.recentAuditEvents.filter(
      (ev) => ev.eventType === 'PORTAL_ACCESS_DENIED' || ev.eventType === 'TENANT_ACCESS_DENIED',
    );
    const govChain = identityGovernance.verifyAuditChain();
    const socAudit = socStoreService.getAuditTrailAndVerify(tenantId, 100);
    const socAlerts = socStoreService.listAlerts({ tenantId });
    const socIncidents = socStoreService.listIncidents(tenantId);
    const detRules = detectionStoreService.listRules(tenantId);
    const forensicCases = forensicStoreService.listCases(tenantId);
    const backups = operationsVault.listBackups(tenantId);
    const drills = operationsVault.listDrills(tenantId);
    const complianceProfiles = governanceStoreService.listComplianceProfiles(tenantId);

    const packets: Array<{
      controlCode: string;
      sourceSystem: AssuranceEvidenceSource;
      filename: string;
      provenance: string;
      payload: Record<string, unknown>;
    }> = [
      {
        controlCode: input.framework === 'ISO27001_2022' ? 'A.5.15' : input.framework === 'SOC2_TYPE_II' ? 'CC6.1' : 'VAPT-03',
        sourceSystem: 'PORTAL_ACL_COLLECTOR',
        filename: `portal-acl-snapshot-${Date.now()}.json`,
        provenance: 'Collected directly from IdentityGovernanceService (assigned-portal ledger & denial events).',
        payload: {
          collectedAtIso: nowIso,
          tenantId,
          totalAssignments: portalAssignments.length,
          activeAssignments: portalAssignments.filter((a) => a.status === 'ACTIVE').length,
          expiredAssignments: portalAssignments.filter((a) => a.status === 'EXPIRED').length,
          revokedAssignments: portalAssignments.filter((a) => a.status === 'REVOKED').length,
          emergencyAssignments: portalAssignments.filter((a) => a.scopeType === 'EMERGENCY').length,
          recentDenialEvents: portalDenials.length,
          auditChainValid: govChain.valid,
        },
      },
      {
        controlCode: input.framework === 'ISO27001_2022' ? 'A.8.15' : input.framework === 'SOC2_TYPE_II' ? 'PI1.4' : 'VAPT-05',
        sourceSystem: 'AUDIT_CHAIN_COLLECTOR',
        filename: `audit-chain-snapshot-${Date.now()}.json`,
        provenance: 'Collected directly from SocConsoleStoreService & ForensicStudioStoreService.',
        payload: {
          collectedAtIso: nowIso,
          tenantId,
          socAuditChainStatus: socAudit.chainVerification.status,
          socAuditCheckedCount: socAudit.chainVerification.checkedCount,
          totalAlerts: socAlerts.length,
          openIncidents: socIncidents.filter((i) => i.status !== 'CLOSED').length,
          forensicCasesCount: forensicCases.length,
          sealedForensicCases: forensicCases.filter((c) => c.status === 'SEALED').length,
        },
      },
      {
        controlCode: input.framework === 'ISO27001_2022' ? 'A.8.16' : input.framework === 'SOC2_TYPE_II' ? 'CC8.1' : 'VAPT-01',
        sourceSystem: 'DETECTION_COLLECTOR',
        filename: `detection-rules-snapshot-${Date.now()}.json`,
        provenance: 'Collected directly from DetectionRuleStoreService, Compliance Profiles & OperationsVaultService.',
        payload: {
          collectedAtIso: nowIso,
          tenantId,
          totalRules: detRules.length,
          deployedRules: detRules.filter((r) => r.status === 'DEPLOYED').length,
          passingTestRuns: detRules.filter((r) => r.lastTestPassed).length,
          complianceProfilesCount: complianceProfiles.length,
          verifiedComplianceProfiles: complianceProfiles.filter((p) => p.status === 'VERIFIED').length,
          backupsCount: backups.length,
          drillsCount: drills.length,
        },
      },
    ];

    const collected: AssuranceEvidenceRecord[] = [];
    for (const pkt of packets) {
      const ctrl = controls.find((c) => c.controlCode === pkt.controlCode);
      if (!ctrl) continue;
      const buf = Buffer.from(JSON.stringify(pkt.payload, null, 2), 'utf8');
      const evidenceId = `evd-${crypto.randomBytes(6).toString('hex')}`;
      const objectKey = `assurance/${input.framework.toLowerCase()}/${evidenceId}-${pkt.filename}`;
      const wormMeta = this.wormStore.putWormObject({
        tenantId,
        objectKey,
        content: buf,
        actorUid: input.actorUid,
        retentionDays: 365,
        legalHold: true,
      });
      const rec: AssuranceEvidenceRecord = {
        id: evidenceId,
        tenantId,
        framework: input.framework,
        controlCode: pkt.controlCode,
        windowId: input.windowId,
        sourceSystem: pkt.sourceSystem,
        originalFilename: pkt.filename,
        mimeType: 'application/json',
        byteCount: wormMeta.byteCount,
        wormObjectKey: wormMeta.objectKey,
        wormUri: wormMeta.uri,
        sha256Digest: wormMeta.sha256,
        provenanceDetail: pkt.provenance,
        collectedByUid: input.actorUid,
        collectedAtIso: wormMeta.storedAtIso,
        reviewStatus: 'PENDING_REVIEW',
      };
      this.state.evidence.push(rec);
      collected.push(rec);
      ctrl.lastCollectedIso = rec.collectedAtIso;
      if (ctrl.status === 'NOT_ASSESSED') ctrl.status = 'IN_PROGRESS';
    }

    this.appendAudit({
      tenantId,
      eventType: 'ASSURANCE_CONTINUOUS_COLLECTION',
      actorUid: input.actorUid,
      targetId: input.framework,
      detail: `Collected ${collected.length} live platform evidence snapshot(s) for ${input.framework}.`,
    });

    return {
      collected,
      summary: `Collected ${collected.length} timestamped WORM evidence snapshots for ${input.framework}. All items await independent peer review before approval.`,
    };
  }

  public reviewEvidence(input: {
    tenantId: string;
    evidenceId: string;
    decision: 'APPROVED' | 'REJECTED';
    reviewNotes: string;
    reviewerUid: string;
  }): AssuranceEvidenceRecord {
    const tenantId = assertValidTenantKey(input.tenantId);
    const item = this.state.evidence.find((e) => e.id === input.evidenceId && e.tenantId === tenantId);
    if (!item) {
      throw new AssuranceError(404, 'evidence-not-found', `Evidence item '${input.evidenceId}' not found.`);
    }
    if (item.collectedByUid === input.reviewerUid) {
      throw new AssuranceError(
        403,
        'sod-violation',
        'Separation of duties violation: the uploader or collector cannot self-approve their own evidence.',
      );
    }
    item.reviewStatus = input.decision;
    item.reviewerUid = input.reviewerUid;
    item.reviewedAtIso = new Date().toISOString();
    item.reviewNotes = input.reviewNotes.trim();

    if (input.decision === 'APPROVED') {
      const ctrl = this.state.controls.find(
        (c) => c.tenantId === tenantId && c.framework === item.framework && c.controlCode === item.controlCode,
      );
      if (ctrl && ctrl.status !== 'EXCEPTION_LOGGED') {
        ctrl.status = 'EVIDENCE_READY';
        ctrl.updatedByUid = input.reviewerUid;
        ctrl.updatedAtIso = item.reviewedAtIso;
      }
    }

    this.appendAudit({
      tenantId,
      eventType: `ASSURANCE_EVIDENCE_${input.decision}`,
      actorUid: input.reviewerUid,
      targetId: item.id,
      detail: `${input.decision} evidence ${item.id} (${item.framework}:${item.controlCode}).`,
    });
    return item;
  }

  public readEvidenceContent(input: {
    tenantId: string;
    evidenceId: string;
    actorUid: string;
  }): { record: AssuranceEvidenceRecord; content: Buffer } {
    const tenantId = assertValidTenantKey(input.tenantId);
    const record = this.state.evidence.find((e) => e.id === input.evidenceId && e.tenantId === tenantId);
    if (!record) {
      throw new AssuranceError(404, 'evidence-not-found', `Evidence item '${input.evidenceId}' not found.`);
    }
    const obj = this.wormStore.getWormObject({ tenantId, objectKey: record.wormObjectKey });
    const actualSha = sha256HexBuffer(obj.content);
    if (actualSha !== record.sha256Digest || obj.content.byteLength !== record.byteCount) {
      this.appendAudit({
        tenantId,
        eventType: 'ASSURANCE_EVIDENCE_TAMPER_ALERT',
        actorUid: input.actorUid,
        targetId: record.id,
        detail: `Integrity mismatch detected for ${record.id}: expected ${record.sha256Digest}, actual ${actualSha}.`,
      });
      throw new AssuranceError(
        409,
        'evidence-integrity-failure',
        `SHA-256 integrity check failed for evidence '${record.id}'. Expected ${record.sha256Digest.slice(0, 16)}…, got ${actualSha.slice(0, 16)}….`,
      );
    }
    this.appendAudit({
      tenantId,
      eventType: 'ASSURANCE_EVIDENCE_DOWNLOADED',
      actorUid: input.actorUid,
      targetId: record.id,
      detail: `Verified & served original evidence '${record.originalFilename}' (${record.sha256Digest.slice(0, 12)}).`,
    });
    return { record, content: obj.content };
  }

  public createVaptFinding(input: {
    tenantId: string;
    assessorReference: string;
    title: string;
    severity: VaptSeverity;
    affectedScope: string;
    slaDueIso?: string;
    remediationNotes?: string;
    actorUid: string;
  }): AssuranceVaptFinding {
    const tenantId = assertValidTenantKey(input.tenantId);
    const nowIso = new Date().toISOString();
    const record: AssuranceVaptFinding = {
      id: `vapt-${crypto.randomBytes(6).toString('hex')}`,
      tenantId,
      assessorReference: input.assessorReference.trim(),
      title: input.title.trim(),
      severity: input.severity,
      affectedScope: input.affectedScope.trim(),
      status: 'OPEN',
      slaDueIso: input.slaDueIso && Number.isFinite(Date.parse(input.slaDueIso))
        ? new Date(Date.parse(input.slaDueIso)).toISOString()
        : undefined,
      remediationNotes: input.remediationNotes?.trim() || '',
      createdByUid: input.actorUid,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    this.state.vaptFindings.push(record);
    this.appendAudit({
      tenantId,
      eventType: 'VAPT_FINDING_RECORDED',
      actorUid: input.actorUid,
      targetId: record.id,
      detail: `Recorded ${record.severity} VAPT finding '${record.title}' (${record.assessorReference}).`,
    });
    return record;
  }

  public updateVaptFinding(input: {
    tenantId: string;
    findingId: string;
    status?: VaptFindingStatus;
    remediationNotes?: string;
    remediationEvidenceId?: string;
    actorUid: string;
  }): AssuranceVaptFinding {
    const tenantId = assertValidTenantKey(input.tenantId);
    const finding = this.state.vaptFindings.find((f) => f.id === input.findingId && f.tenantId === tenantId);
    if (!finding) {
      throw new AssuranceError(404, 'vapt-finding-not-found', `VAPT finding '${input.findingId}' not found.`);
    }
    const nextEvidenceId =
      input.remediationEvidenceId !== undefined
        ? input.remediationEvidenceId.trim() || undefined
        : finding.remediationEvidenceId;
    if (input.status === 'VERIFIED_CLOSED' && !nextEvidenceId) {
      throw new AssuranceError(
        400,
        'remediation-evidence-required',
        'Closing a VAPT finding as VERIFIED_CLOSED requires a linked remediation/retest evidence ID.',
      );
    }
    if (nextEvidenceId) {
      const evExists = this.state.evidence.some((e) => e.id === nextEvidenceId && e.tenantId === tenantId);
      if (!evExists) {
        throw new AssuranceError(404, 'evidence-not-found', `Linked remediation evidence '${nextEvidenceId}' not found.`);
      }
    }
    if (input.remediationNotes !== undefined) finding.remediationNotes = input.remediationNotes.trim();
    finding.remediationEvidenceId = nextEvidenceId;
    if (input.status) {
      finding.status = input.status;
      if (input.status === 'VERIFIED_CLOSED') {
        finding.retestVerifiedBy = input.actorUid;
        finding.retestVerifiedAtIso = new Date().toISOString();
      }
    }
    finding.updatedAtIso = new Date().toISOString();
    this.appendAudit({
      tenantId,
      eventType: 'VAPT_FINDING_UPDATED',
      actorUid: input.actorUid,
      targetId: finding.id,
      detail: `Updated VAPT finding ${finding.id} status=${finding.status}.`,
    });
    return finding;
  }

  public createAssessorGrant(input: {
    tenantId: string;
    assessorUid: string;
    assessorEmail: string;
    assessorOrg: string;
    allowedFrameworks: AssuranceFramework[];
    ttlHours: number;
    reason: string;
    grantedByUid: string;
  }): ExternalAssessorGrant {
    const tenantId = assertValidTenantKey(input.tenantId);
    if (input.allowedFrameworks.length === 0) {
      throw new AssuranceError(400, 'invalid-frameworks', 'Select at least one framework for assessor access.');
    }
    const clampedHours = Math.max(1, Math.min(24 * 90, Math.round(input.ttlHours)));
    const nowMs = Date.now();
    const record: ExternalAssessorGrant = {
      id: `asr-grant-${crypto.randomBytes(6).toString('hex')}`,
      tenantId,
      assessorUid: input.assessorUid.trim(),
      assessorEmail: input.assessorEmail.trim(),
      assessorOrg: input.assessorOrg.trim(),
      allowedFrameworks: Array.from(new Set(input.allowedFrameworks)),
      readOnly: true,
      status: 'ACTIVE',
      grantedByUid: input.grantedByUid,
      reason: input.reason.trim(),
      grantedAtIso: new Date(nowMs).toISOString(),
      expiresAtIso: new Date(nowMs + clampedHours * 3_600_000).toISOString(),
    };
    this.state.assessorGrants.push(record);
    this.appendAudit({
      tenantId,
      eventType: 'ASSESSOR_GRANT_CREATED',
      actorUid: input.grantedByUid,
      targetId: record.id,
      detail: `Granted read-only access to ${record.assessorUid} (${record.assessorOrg}) for [${record.allowedFrameworks.join(', ')}] until ${record.expiresAtIso}.`,
    });
    return record;
  }

  public revokeAssessorGrant(input: {
    tenantId: string;
    grantId: string;
    reason: string;
    revokedByUid: string;
  }): ExternalAssessorGrant {
    const tenantId = assertValidTenantKey(input.tenantId);
    const grant = this.state.assessorGrants.find((g) => g.id === input.grantId && g.tenantId === tenantId);
    if (!grant) {
      throw new AssuranceError(404, 'grant-not-found', `External assessor grant '${input.grantId}' not found.`);
    }
    grant.status = 'REVOKED';
    grant.revokedByUid = input.revokedByUid;
    grant.revokedAtIso = new Date().toISOString();
    grant.revokeReason = input.reason.trim();
    this.appendAudit({
      tenantId,
      eventType: 'ASSESSOR_GRANT_REVOKED',
      actorUid: input.revokedByUid,
      targetId: grant.id,
      detail: `Revoked read-only assessor grant for ${grant.assessorUid}: ${grant.revokeReason}.`,
    });
    return grant;
  }

  public generateExportPack(input: {
    tenantId: string;
    framework: AssuranceFramework;
    windowId?: string;
    assessmentScope?: string;
    formats: ExportPackFormat[];
    includeOriginalFiles?: boolean;
    requestedByUid: string;
  }): { manifest: AssuranceExportManifest; primaryBuffer: Buffer; primaryMimeType: string; primaryFilename: string } {
    const tenantId = assertValidTenantKey(input.tenantId);
    const formats = Array.from(new Set(input.formats));
    if (formats.length === 0) {
      throw new AssuranceError(400, 'invalid-formats', 'Select at least one export format (json, csv, pdf, zip).');
    }

    const controls = this.ensureTemplateControls(tenantId, input.framework);
    const evidence = this.state.evidence
      .filter((e) => e.tenantId === tenantId && e.framework === input.framework)
      .sort((a, b) => Date.parse(a.collectedAtIso) - Date.parse(b.collectedAtIso));
    const findings = this.state.vaptFindings
      .filter((f) => f.tenantId === tenantId)
      .sort((a, b) => Date.parse(a.createdAtIso) - Date.parse(b.createdAtIso));

    const activeWindow = input.windowId
      ? this.state.windows.find((w) => w.id === input.windowId && w.tenantId === tenantId)
      : this.state.windows
          .filter((w) => w.tenantId === tenantId && w.framework === input.framework)
          .sort((a, b) => Date.parse(b.periodEndIso) - Date.parse(a.periodEndIso))[0];

    const generatedAtIso = new Date().toISOString();
    const startIso = activeWindow?.periodStartIso ?? generatedAtIso;
    const endIso = activeWindow?.periodEndIso ?? generatedAtIso;
    const scope = input.assessmentScope?.trim() || activeWindow?.scopeDescription || `Tenant ${tenantId} (${input.framework})`;
    const exportId = `exp-${crypto.randomBytes(6).toString('hex')}`;

    const controlsCsv = buildCsvDocument(
      [
        'Framework',
        'Framework Version',
        'Control Code',
        'Domain',
        'Title',
        'Owner UID',
        'Status',
        'Last Collected',
        'Exceptions / Remediation Notes',
      ],
      controls.map((c) => [
        input.framework,
        FRAMEWORK_VERSIONS[input.framework],
        c.controlCode,
        c.domainName,
        c.title,
        c.ownerUid,
        c.status,
        c.lastCollectedIso ?? '',
        c.exceptionNotes,
      ]),
    );

    const evidenceCsv = buildCsvDocument(
      [
        'Evidence ID',
        'Framework',
        'Control Code',
        'Source System',
        'Filename',
        'SHA-256',
        'Byte Count',
        'Collected At',
        'Collected By',
        'Provenance',
        'Review Status',
        'Reviewer UID',
        'Review Notes',
      ],
      evidence.map((e) => [
        e.id,
        e.framework,
        e.controlCode,
        e.sourceSystem,
        e.originalFilename,
        e.sha256Digest,
        e.byteCount,
        e.collectedAtIso,
        e.collectedByUid,
        e.provenanceDetail,
        e.reviewStatus,
        e.reviewerUid ?? '',
        e.reviewNotes ?? '',
      ]),
    );

    const vaptCsv = buildCsvDocument(
      [
        'Finding ID',
        'Assessor Reference',
        'Severity',
        'Title',
        'Affected Scope',
        'Status',
        'SLA Due',
        'Remediation Evidence ID',
        'Retest Verified By',
        'Remediation Notes',
      ],
      findings.map((f) => [
        f.id,
        f.assessorReference,
        f.severity,
        f.title,
        f.affectedScope,
        f.status,
        f.slaDueIso ?? '',
        f.remediationEvidenceId ?? '',
        f.retestVerifiedBy ?? '',
        f.remediationNotes,
      ]),
    );

    const bundleJsonObj = {
      exportId,
      tenantId,
      framework: input.framework,
      frameworkVersion: FRAMEWORK_VERSIONS[input.framework],
      assessmentScope: scope,
      observationPeriod: { startIso, endIso, windowId: activeWindow?.id },
      generatedAtIso,
      requestedByUid: input.requestedByUid,
      certificationDisclaimer: NON_CERTIFICATION_DISCLAIMER,
      controls,
      evidence,
      vaptFindings: findings,
    };
    const bundleJsonBuf = Buffer.from(JSON.stringify(bundleJsonObj, null, 2), 'utf8');

    const pdfBuf = buildPdfReport({
      title: `GovShield AI — ${FRAMEWORK_VERSIONS[input.framework]} Evidence Pack`,
      subtitle: `Tenant: ${tenantId}  |  Export ID: ${exportId}`,
      disclaimer: NON_CERTIFICATION_DISCLAIMER,
      metaLines: [
        `Assessment Scope: ${scope}`,
        `Observation Period: ${startIso.slice(0, 10)} to ${endIso.slice(0, 10)}`,
        `Generated At: ${generatedAtIso}  |  Requested By: ${input.requestedByUid}`,
        `Controls: ${controls.length}  |  Evidence Artifacts: ${evidence.length}  |  VAPT Findings: ${findings.length}`,
      ],
      sections: [
        {
          heading: '1. Control Status Summary',
          lines: controls.map(
            (c) => `[${c.controlCode}] ${c.status} | Owner: ${c.ownerUid || 'unassigned'} | ${c.title}`,
          ),
        },
        {
          heading: '2. Verified Evidence Inventory (SHA-256 Provenance)',
          lines:
            evidence.length === 0
              ? ['No evidence artifacts collected yet for this framework and tenant.']
              : evidence.map(
                  (e) =>
                    `${e.id} | ${e.controlCode} | ${e.reviewStatus} | ${e.originalFilename} | sha256:${e.sha256Digest.slice(0, 24)}... | ${e.sourceSystem}`,
                ),
        },
        {
          heading: '3. VAPT Findings & Retest Remediation Ledger',
          lines:
            findings.length === 0
              ? ['No external VAPT findings recorded for this tenant.']
              : findings.map(
                  (f) =>
                    `${f.id} | ${f.severity} | ${f.status} | Ref: ${f.assessorReference} | ${f.title} | Evd: ${f.remediationEvidenceId || 'none'}`,
                ),
        },
      ],
    });

    const zipEntries: ZipEntryInput[] = [
      { name: 'bundle.json', content: bundleJsonBuf },
      { name: 'controls.csv', content: controlsCsv },
      { name: 'evidence-inventory.csv', content: evidenceCsv },
      { name: 'vapt-findings.csv', content: vaptCsv },
      { name: 'report.pdf', content: pdfBuf },
    ];

    const includedFiles: AssuranceExportManifest['includedFiles'] = [
      { archivePath: 'bundle.json', kind: 'METADATA', sha256: sha256HexBuffer(bundleJsonBuf), byteCount: bundleJsonBuf.byteLength },
      { archivePath: 'controls.csv', kind: 'CSV', sha256: sha256HexBuffer(controlsCsv), byteCount: Buffer.byteLength(controlsCsv, 'utf8') },
      { archivePath: 'evidence-inventory.csv', kind: 'CSV', sha256: sha256HexBuffer(evidenceCsv), byteCount: Buffer.byteLength(evidenceCsv, 'utf8') },
      { archivePath: 'vapt-findings.csv', kind: 'CSV', sha256: sha256HexBuffer(vaptCsv), byteCount: Buffer.byteLength(vaptCsv, 'utf8') },
      { archivePath: 'report.pdf', kind: 'REPORT', sha256: sha256HexBuffer(pdfBuf), byteCount: pdfBuf.byteLength },
    ];

    if (input.includeOriginalFiles !== false) {
      for (const item of evidence) {
        const obj = this.wormStore.getWormObject({ tenantId, objectKey: item.wormObjectKey });
        const actualSha = sha256HexBuffer(obj.content);
        if (actualSha !== item.sha256Digest) {
          throw new AssuranceError(
            409,
            'evidence-integrity-failure',
            `Cannot seal export pack: WORM artifact '${item.id}' failed SHA-256 verification.`,
          );
        }
        const archivePath = `evidence/${item.controlCode.replace(/[^a-zA-Z0-9._-]/g, '_')}/${item.id}-${item.originalFilename}`;
        zipEntries.push({ name: archivePath, content: obj.content });
        includedFiles.push({
          archivePath,
          kind: 'ORIGINAL_EVIDENCE',
          sha256: actualSha,
          byteCount: obj.content.byteLength,
          controlCode: item.controlCode,
          evidenceId: item.id,
        });
      }
    }

    const unsignedManifest = {
      exportId,
      tenantId,
      framework: input.framework,
      frameworkVersion: FRAMEWORK_VERSIONS[input.framework],
      assessmentScope: scope,
      observationPeriod: { startIso, endIso, windowId: activeWindow?.id },
      generatedAtIso,
      requestedByUid: input.requestedByUid,
      formats,
      certificationDisclaimer: NON_CERTIFICATION_DISCLAIMER,
      counts: { controls: controls.length, evidenceItems: evidence.length, vaptFindings: findings.length },
      includedFiles,
    };
    const manifestCanonical = JSON.stringify(unsignedManifest);
    const manifestSha256 = sha256HexBuffer(manifestCanonical);
    const hmacSignature = hmacSha256Hex(`${manifestSha256}|${tenantId}|${input.framework}|${generatedAtIso}`);

    zipEntries.push({
      name: 'manifest.json',
      content: JSON.stringify({ ...unsignedManifest, manifestSha256, hmacSignature }, null, 2),
    });

    const primaryFormat = formats.includes('zip')
      ? 'zip'
      : formats.includes('pdf')
        ? 'pdf'
        : formats.includes('csv')
          ? 'csv'
          : 'json';

    const zipBuf = buildZipArchive(zipEntries);
    const primaryBuffer =
      primaryFormat === 'zip'
        ? zipBuf
        : primaryFormat === 'pdf'
          ? pdfBuf
          : primaryFormat === 'csv'
            ? Buffer.from(evidenceCsv, 'utf8')
            : Buffer.from(JSON.stringify({ ...unsignedManifest, manifestSha256, hmacSignature, bundle: bundleJsonObj }, null, 2), 'utf8');

    const primaryMimeType =
      primaryFormat === 'zip'
        ? 'application/zip'
        : primaryFormat === 'pdf'
          ? 'application/pdf'
          : primaryFormat === 'csv'
            ? 'text/csv; charset=utf-8'
            : 'application/json; charset=utf-8';
    const primaryFilename = `govshield-${input.framework.toLowerCase()}-${tenantId}-${exportId}.${primaryFormat}`;

    const packWormKey = `assurance/exports/${exportId}-${primaryFilename}`;
    const wormMeta = this.wormStore.putWormObject({
      tenantId,
      objectKey: packWormKey,
      content: primaryBuffer,
      actorUid: input.requestedByUid,
      retentionDays: 365,
      legalHold: true,
    });

    const manifest: AssuranceExportManifest = {
      ...unsignedManifest,
      manifestSha256,
      hmacSignature,
      wormObjectKey: wormMeta.objectKey,
      wormUri: wormMeta.uri,
    };
    this.state.exports.push(manifest);
    this.appendAudit({
      tenantId,
      eventType: 'ASSURANCE_EXPORT_GENERATED',
      actorUid: input.requestedByUid,
      targetId: exportId,
      detail: `Generated signed ${input.framework} export pack (${formats.join(', ')}) sha256=${manifestSha256.slice(0, 12)}.`,
    });

    return { manifest, primaryBuffer, primaryMimeType, primaryFilename };
  }

  public readExportPack(input: {
    tenantId: string;
    exportId: string;
    actorUid: string;
  }): { manifest: AssuranceExportManifest; content: Buffer; filename: string; mimeType: string } {
    const tenantId = assertValidTenantKey(input.tenantId);
    const manifest = this.state.exports.find((x) => x.exportId === input.exportId && x.tenantId === tenantId);
    if (!manifest) {
      throw new AssuranceError(404, 'export-not-found', `Export pack '${input.exportId}' not found.`);
    }
    const obj = this.wormStore.getWormObject({ tenantId, objectKey: manifest.wormObjectKey });
    const filename = path.basename(manifest.wormObjectKey);
    const ext = path.extname(filename).toLowerCase();
    const mimeType =
      ext === '.zip'
        ? 'application/zip'
        : ext === '.pdf'
          ? 'application/pdf'
          : ext === '.csv'
            ? 'text/csv; charset=utf-8'
            : 'application/json; charset=utf-8';
    this.appendAudit({
      tenantId,
      eventType: 'ASSURANCE_EXPORT_DOWNLOADED',
      actorUid: input.actorUid,
      targetId: manifest.exportId,
      detail: `Downloaded signed export pack ${manifest.exportId} (${filename}).`,
    });
    return { manifest, content: obj.content, filename, mimeType };
  }
}

export const enterpriseAssuranceService = new EnterpriseAssuranceService();
