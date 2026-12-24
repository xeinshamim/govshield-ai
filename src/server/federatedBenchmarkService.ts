import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { enterpriseAssuranceService } from './assuranceService.ts';
import { detectionStoreService } from './detectionStoreService.ts';
import { governanceStoreService } from './governanceStoreService.ts';
import { identityGovernance } from './identityGovernanceService.ts';
import { operationsVault } from './operationsService.ts';
import { socStoreService } from './socStoreService.ts';

export type SectorCategory =
  | 'BANKING_FINANCE'
  | 'ENERGY_POWER'
  | 'TELECOM_DIGITAL'
  | 'HEALTHCARE'
  | 'PUBLIC_ADMIN'
  | 'CRITICAL_INFRA';

export type SectorScope = 'ALL_SECTORS' | SectorCategory;
export type ConsentStatus = 'OPTED_OUT' | 'OPTED_IN' | 'SUSPENDED';
export type SuppressionReason =
  | 'CONSENT_REQUIRED'
  | 'COHORT_THRESHOLD_NOT_MET'
  | 'COHORT_DIFFERENCING_GUARD';

export const HARD_MIN_COHORT_FLOOR = 3;
export const DEFAULT_COHORT_THRESHOLD = 5;
export const MAX_COHORT_THRESHOLD = 25;
export const DEFAULT_QUARTERLY_EPSILON_CAP = 4.0;
export const DEFAULT_QUERY_EPSILON = 0.25;
export const NON_PUNITIVE_MANDATE_NOTICE =
  'Cross-agency benchmarking computes strictly aggregate cohort readiness distributions (p25 / median p50 / p75) to guide national resilience investment. Raw tenant data never leaves tenant isolation, and punitive agency league tables or rankings are prohibited.';

const FEDERATED_GENESIS_HASH = '0'.repeat(64);
const TENANT_KEY_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;
const EPOCH_QUARTER_PATTERN = /^[0-9]{4}-Q[1-4]$/;

export const METRIC_KEYS = [
  'criticalPatchSlaPct',
  'mfaEnforcedPct',
  'detectionMitreCoveragePct',
  'backupDrillReadinessPct',
  'alertTriageVelocityScore',
  'assuranceControlReadinessPct',
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

export interface NormalizedRiskMetrics {
  criticalPatchSlaPct: number;
  mfaEnforcedPct: number;
  detectionMitreCoveragePct: number;
  backupDrillReadinessPct: number;
  alertTriageVelocityScore: number;
  assuranceControlReadinessPct: number;
}

export interface FederatedConsentRecord {
  id: string;
  tenantId: string;
  sectorCategory: SectorCategory;
  optInStatus: ConsentStatus;
  consentVersion: string;
  authorizedMetrics: MetricKey[];
  purposeScope: string;
  allowDifferentialPrivacy: boolean;
  approvedByUid: string;
  approvedAtIso: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  updatedAtIso: string;
}

export interface FederatedLocalSnapshot {
  id: string;
  tenantId: string;
  epochQuarter: string;
  sectorCategory: SectorCategory;
  metrics: NormalizedRiskMetrics;
  sourceDigestSha256: string;
  submittedByUid: string;
  submittedAtIso: string;
}

export interface DpBudgetRecord {
  id: string;
  epochQuarter: string;
  scopeKey: string;
  epsilonCap: number;
  epsilonSpent: number;
  queryCount: number;
  lastMechanism: 'LAPLACE' | 'NONE';
  updatedAtIso: string;
}

export interface MetricPercentileBand {
  metric: MetricKey;
  p25: number;
  p50: number;
  p75: number;
  mean: number;
}

export interface PublishedCohortState {
  epochQuarter: string;
  sectorScope: SectorScope;
  membershipSetHash: string;
  memberHashes: string[];
  peerCount: number;
  publishedAtIso: string;
}

export interface FederatedAuditEvent {
  id: string;
  scopeRef: string;
  occurredAtIso: string;
  eventType: string;
  actorUid: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

export interface FederatedAggregateResult {
  provenance: 'REAL';
  epochQuarter: string;
  sectorScope: SectorScope;
  minCohortThreshold: number;
  hardFloor: number;
  cohortMet: boolean;
  suppressed: boolean;
  suppressionReason?: SuppressionReason;
  suppressionDetail?: string;
  participatingPeersDisplay: string;
  dpApplied: boolean;
  dpEpsilonSpentThisQuery: number;
  dpBudget: {
    epsilonCap: number;
    epsilonSpent: number;
    epsilonRemaining: number;
    queryCount: number;
  };
  nonPunitiveNotice: string;
  percentiles: MetricPercentileBand[];
  generatedAtIso: string;
}

interface FederatedStoreState {
  version: number;
  consents: FederatedConsentRecord[];
  snapshots: FederatedLocalSnapshot[];
  dpBudgets: DpBudgetRecord[];
  publishedHistory: PublishedCohortState[];
  auditEvents: FederatedAuditEvent[];
}

export class FederatedBenchmarkError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

export function getCurrentEpochQuarter(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const quarter = Math.floor(date.getUTCMonth() / 3) + 1;
  return `${year}-Q${quarter}`;
}

function sha256Hex(value: string | Buffer): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function assertValidTenantKey(tenantId: string): string {
  const clean = tenantId.trim();
  if (!TENANT_KEY_PATTERN.test(clean)) {
    throw new FederatedBenchmarkError(400, 'invalid-tenant-id', `Invalid tenant identifier '${tenantId}'.`);
  }
  return clean;
}

export function assertValidEpochQuarter(raw?: string): string {
  const val = (raw || getCurrentEpochQuarter()).trim();
  if (!EPOCH_QUARTER_PATTERN.test(val)) {
    throw new FederatedBenchmarkError(
      400,
      'invalid-epoch-quarter',
      'Only fixed quarterly reporting epochs (YYYY-Q1..YYYY-Q4) are permitted to prevent time-slice differencing.',
    );
  }
  return val;
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n * 100) / 100));
}

function computeQuantile(sortedAsc: number[], q: number): number {
  if (sortedAsc.length === 0) return 0;
  if (sortedAsc.length === 1) return clampPct(sortedAsc[0]);
  const pos = (sortedAsc.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const weight = pos - lo;
  return clampPct(sortedAsc[lo] * (1 - weight) + sortedAsc[hi] * weight);
}

/**
 * Cryptographically uniform float in (-0.5, 0.5) using crypto.randomBytes (no Math.random).
 */
function cryptoUniformSignedHalf(): number {
  const buf = crypto.randomBytes(6);
  const int48 = buf.readUIntBE(0, 6);
  const u = (int48 + 0.5) / 281474976710656; // strictly in (0, 1)
  return u - 0.5;
}

/**
 * Laplace mechanism with calibrated sensitivity over cohort mean/quantiles (100 / k).
 */
function sampleLaplaceNoise(scale: number): number {
  const u = cryptoUniformSignedHalf();
  const absU = Math.max(1e-12, Math.abs(u));
  const sign = u >= 0 ? 1 : -1;
  return -scale * sign * Math.log(1 - 2 * Math.min(0.4999999999, absU));
}

/**
 * Strict scalar-only validator: rejects unknown fields, strings, arrays, IPs,
 * hostnames, CVEs, or free-text incident details before any payload enters federation.
 */
export function validateScalarMetricsStrict(raw: unknown): NormalizedRiskMetrics {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new FederatedBenchmarkError(
      400,
      'raw-data-rejected',
      'Federated ingress accepts only a flat object of bounded scalar metrics (0..100).',
    );
  }
  const obj = raw as Record<string, unknown>;
  const keys = Object.keys(obj);
  const allowedSet = new Set<string>(METRIC_KEYS);
  for (const k of keys) {
    if (!allowedSet.has(k)) {
      throw new FederatedBenchmarkError(
        400,
        'raw-data-rejected',
        `Rejected non-allowlisted field '${k}'. Raw logs, IPs, hostnames, CVEs, and narratives cannot enter federated benchmarking.`,
      );
    }
  }
  const out: Partial<NormalizedRiskMetrics> = {};
  for (const key of METRIC_KEYS) {
    const val = obj[key];
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0 || val > 100) {
      throw new FederatedBenchmarkError(
        400,
        'raw-data-rejected',
        `Metric '${key}' must be a finite scalar between 0 and 100.`,
      );
    }
    out[key] = clampPct(val);
  }
  return out as NormalizedRiskMetrics;
}

function computeAuditEntryHash(input: Omit<FederatedAuditEvent, 'entryHash'>): string {
  return sha256Hex(
    JSON.stringify({
      prevHash: input.prevHash,
      id: input.id,
      scopeRef: input.scopeRef,
      occurredAtIso: input.occurredAtIso,
      eventType: input.eventType,
      actorUid: input.actorUid,
      detail: input.detail,
    }),
  );
}

export class FederatedBenchmarkService {
  private readonly storePath: string;
  private state: FederatedStoreState;

  constructor(baseDir?: string) {
    const dataDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'federated-benchmarks.json');
    this.state = this.loadState();
  }

  private loadState(): FederatedStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as Partial<FederatedStoreState>;
        return {
          version: 1,
          consents: Array.isArray(parsed.consents) ? parsed.consents : [],
          snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
          dpBudgets: Array.isArray(parsed.dpBudgets) ? parsed.dpBudgets : [],
          publishedHistory: Array.isArray(parsed.publishedHistory) ? parsed.publishedHistory : [],
          auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : [],
        };
      }
    } catch {
      // Fallback to clean store
    }
    const clean: FederatedStoreState = {
      version: 1,
      consents: [],
      snapshots: [],
      dpBudgets: [],
      publishedHistory: [],
      auditEvents: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(next: FederatedStoreState = this.state): void {
    const tmpPath = `${this.storePath}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  private appendAudit(params: {
    scopeRef: string;
    eventType: string;
    actorUid: string;
    detail: string;
  }): FederatedAuditEvent {
    const prevHash =
      this.state.auditEvents.length > 0
        ? this.state.auditEvents[this.state.auditEvents.length - 1].entryHash
        : FEDERATED_GENESIS_HASH;
    const base: Omit<FederatedAuditEvent, 'entryHash'> = {
      id: `fed-aud-${crypto.randomBytes(6).toString('hex')}`,
      scopeRef: params.scopeRef,
      occurredAtIso: new Date().toISOString(),
      eventType: params.eventType,
      actorUid: params.actorUid,
      detail: params.detail,
      prevHash,
    };
    const event: FederatedAuditEvent = {
      ...base,
      entryHash: computeAuditEntryHash(base),
    };
    this.state.auditEvents.push(event);
    this.persistState();
    return event;
  }

  public verifyAuditChain(): { valid: boolean; totalEvents: number; brokenEventId?: string } {
    let expectedPrev = FEDERATED_GENESIS_HASH;
    for (const ev of this.state.auditEvents) {
      const recomputed = computeAuditEntryHash({
        id: ev.id,
        scopeRef: ev.scopeRef,
        occurredAtIso: ev.occurredAtIso,
        eventType: ev.eventType,
        actorUid: ev.actorUid,
        detail: ev.detail,
        prevHash: ev.prevHash,
      });
      if (ev.prevHash !== expectedPrev || recomputed !== ev.entryHash) {
        return {
          valid: false,
          totalEvents: this.state.auditEvents.length,
          brokenEventId: ev.id,
        };
      }
      expectedPrev = ev.entryHash;
    }
    return { valid: true, totalEvents: this.state.auditEvents.length };
  }

  public listAuditEvents(limit = 50): {
    events: FederatedAuditEvent[];
    chainVerification: { valid: boolean; totalEvents: number; brokenEventId?: string };
  } {
    const capped = Math.max(1, Math.min(200, Math.round(limit)));
    return {
      events: this.state.auditEvents.slice(-capped).reverse(),
      chainVerification: this.verifyAuditChain(),
    };
  }

  /**
   * Computes normalized scalar readiness vector strictly inside the tenant boundary.
   * Zero raw logs, IPs, hostnames, CVEs, or incident narratives are exported.
   */
  public computeTenantLocalPreview(tenantIdInput: string, epochInput?: string): {
    tenantId: string;
    epochQuarter: string;
    metrics: NormalizedRiskMetrics;
    sourceDigestSha256: string;
    computedAtIso: string;
  } {
    const tenantId = assertValidTenantKey(tenantIdInput);
    const epochQuarter = assertValidEpochQuarter(epochInput);

    const govSummary = governanceStoreService.getExecutiveSummary(tenantId);
    const portalAssignments = identityGovernance.listPortalAssignments({ tenantId });
    const socAlerts = socStoreService.listAlerts({ tenantId });
    const detRules = detectionStoreService.listRules(tenantId);
    const mitre = socStoreService.getMitreCoverage(tenantId);
    const backups = operationsVault.listBackups(tenantId);
    const drills = operationsVault.listDrills(tenantId);
    const assuranceIso = enterpriseAssuranceService.getOverview({ tenantId, framework: 'ISO27001_2022' });
    const assuranceVapt = enterpriseAssuranceService.getOverview({ tenantId, framework: 'VAPT' });

    // 1. VAPT / Critical vulnerability remediation SLA readiness (100% if no overdue/open VAPT criticals, weighted by closed ratio)
    const vaptAll = assuranceVapt.vaptFindings;
    const closedOrAccepted = vaptAll.filter(
      (f) => f.status === 'VERIFIED_CLOSED' || f.status === 'RISK_ACCEPTED',
    ).length;
    const criticalPatchSlaPct =
      vaptAll.length > 0
        ? clampPct((closedOrAccepted / vaptAll.length) * 100)
        : clampPct(govSummary.overallHealthScore);

    // 2. MFA & least-privilege portal governance coverage
    const activeAssignments = portalAssignments.filter((a) => a.status === 'ACTIVE');
    const boundedOrApproved = activeAssignments.filter(
      (a) => Boolean(a.approvedByUid) || Boolean(a.expiresAtIso) || a.scopeType === 'STANDARD',
    );
    const mfaEnforcedPct =
      activeAssignments.length > 0
        ? clampPct((boundedOrApproved.length / activeAssignments.length) * 100)
        : govSummary.identity.activeRoleBindings > 0
          ? 75
          : 0;

    // 3. Detection MITRE coverage & passing test runs
    const passingRules = detRules.filter((r) => r.status === 'DEPLOYED' && r.lastTestPassed).length;
    const rulePassPct = detRules.length > 0 ? (passingRules / detRules.length) * 100 : 0;
    const mitrePct =
      mitre.summary.totalMappedTechniques > 0
        ? (mitre.summary.detectedTechniquesCount / mitre.summary.totalMappedTechniques) * 100
        : 0;
    const detectionMitreCoveragePct =
      detRules.length > 0 ? clampPct(rulePassPct * 0.6 + mitrePct * 0.4) : clampPct(mitrePct);

    // 4. Backup & restore drill readiness
    const verifiedBackups = backups.filter(
      (b) => b.status === 'CHECKSUM_VERIFIED' || b.status === 'RESTORE_TESTED',
    ).length;
    const passedDrills = drills.filter((d) => d.passed).length;
    const backupRatio = backups.length > 0 ? (verifiedBackups / backups.length) * 50 : 0;
    const drillRatio = drills.length > 0 ? (passedDrills / drills.length) * 50 : 0;
    const backupDrillReadinessPct = clampPct(backupRatio + drillRatio);

    // 5. Alert triage velocity score
    const triagedAlerts = socAlerts.filter((a) => a.status !== 'OPEN').length;
    const alertTriageVelocityScore =
      socAlerts.length > 0 ? clampPct((triagedAlerts / socAlerts.length) * 100) : 0;

    // 6. Approved assurance controls readiness
    const totalControls = assuranceIso.summary.totalControls;
    const readyControls = assuranceIso.summary.evidenceReadyControls;
    const assuranceControlReadinessPct =
      totalControls > 0 ? clampPct((readyControls / totalControls) * 100) : 0;

    const metrics: NormalizedRiskMetrics = {
      criticalPatchSlaPct,
      mfaEnforcedPct,
      detectionMitreCoveragePct,
      backupDrillReadinessPct,
      alertTriageVelocityScore,
      assuranceControlReadinessPct,
    };

    const sourceDigestSha256 = sha256Hex(
      JSON.stringify({ tenantId, epochQuarter, metrics }),
    );

    return {
      tenantId,
      epochQuarter,
      metrics,
      sourceDigestSha256,
      computedAtIso: new Date().toISOString(),
    };
  }

  public getConsent(tenantIdInput: string): FederatedConsentRecord | null {
    const tenantId = assertValidTenantKey(tenantIdInput);
    return this.state.consents.find((c) => c.tenantId === tenantId) ?? null;
  }

  public updateConsent(input: {
    tenantId: string;
    sectorCategory: SectorCategory;
    optInStatus: 'OPTED_IN' | 'OPTED_OUT';
    purposeScope: string;
    allowDifferentialPrivacy?: boolean;
    actorUid: string;
  }): FederatedConsentRecord {
    const tenantId = assertValidTenantKey(input.tenantId);
    const nowIso = new Date().toISOString();
    let rec = this.state.consents.find((c) => c.tenantId === tenantId);
    if (!rec) {
      rec = {
        id: `fed-con-${crypto.randomBytes(6).toString('hex')}`,
        tenantId,
        sectorCategory: input.sectorCategory,
        optInStatus: input.optInStatus,
        consentVersion: '1.0',
        authorizedMetrics: [...METRIC_KEYS],
        purposeScope: input.purposeScope.trim(),
        allowDifferentialPrivacy: input.allowDifferentialPrivacy ?? true,
        approvedByUid: input.actorUid,
        approvedAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      this.state.consents.push(rec);
    } else {
      rec.sectorCategory = input.sectorCategory;
      rec.optInStatus = input.optInStatus;
      rec.purposeScope = input.purposeScope.trim();
      if (input.allowDifferentialPrivacy !== undefined) {
        rec.allowDifferentialPrivacy = input.allowDifferentialPrivacy;
      }
      if (input.optInStatus === 'OPTED_IN') {
        rec.approvedByUid = input.actorUid;
        rec.approvedAtIso = nowIso;
        rec.revokedByUid = undefined;
        rec.revokedAtIso = undefined;
      } else {
        rec.revokedByUid = input.actorUid;
        rec.revokedAtIso = nowIso;
      }
      rec.updatedAtIso = nowIso;
    }
    this.appendAudit({
      scopeRef: sha256Hex(tenantId).slice(0, 16),
      eventType: input.optInStatus === 'OPTED_IN' ? 'FEDERATED_CONSENT_OPT_IN' : 'FEDERATED_CONSENT_REVOKED',
      actorUid: input.actorUid,
      detail: `Agency consent updated to ${input.optInStatus} (${input.sectorCategory}).`,
    });
    return rec;
  }

  public submitLocalMetrics(input: {
    tenantId: string;
    epochQuarter?: string;
    metrics: unknown;
    actorUid: string;
  }): FederatedLocalSnapshot {
    const tenantId = assertValidTenantKey(input.tenantId);
    const epochQuarter = assertValidEpochQuarter(input.epochQuarter);
    const consent = this.getConsent(tenantId);
    if (!consent || consent.optInStatus !== 'OPTED_IN') {
      throw new FederatedBenchmarkError(
        403,
        'federation-consent-required',
        'Active agency opt-in consent is required before submitting aggregated risk metrics.',
      );
    }
    const cleanMetrics = validateScalarMetricsStrict(input.metrics);
    const nowIso = new Date().toISOString();
    const digest = sha256Hex(JSON.stringify({ tenantId, epochQuarter, cleanMetrics }));

    let snap = this.state.snapshots.find(
      (s) => s.tenantId === tenantId && s.epochQuarter === epochQuarter,
    );
    if (!snap) {
      snap = {
        id: `fed-snap-${crypto.randomBytes(6).toString('hex')}`,
        tenantId,
        epochQuarter,
        sectorCategory: consent.sectorCategory,
        metrics: cleanMetrics,
        sourceDigestSha256: digest,
        submittedByUid: input.actorUid,
        submittedAtIso: nowIso,
      };
      this.state.snapshots.push(snap);
    } else {
      snap.sectorCategory = consent.sectorCategory;
      snap.metrics = cleanMetrics;
      snap.sourceDigestSha256 = digest;
      snap.submittedByUid = input.actorUid;
      snap.submittedAtIso = nowIso;
    }

    this.appendAudit({
      scopeRef: sha256Hex(tenantId).slice(0, 16),
      eventType: 'FEDERATED_LOCAL_SNAPSHOT_SUBMITTED',
      actorUid: input.actorUid,
      detail: `Submitted scalar-only snapshot for epoch ${epochQuarter} (${consent.sectorCategory}).`,
    });
    return snap;
  }

  private getOrCreateDpBudget(epochQuarter: string, scopeKey: string): DpBudgetRecord {
    let row = this.state.dpBudgets.find(
      (b) => b.epochQuarter === epochQuarter && b.scopeKey === scopeKey,
    );
    if (!row) {
      row = {
        id: `fed-dp-${crypto.randomBytes(6).toString('hex')}`,
        epochQuarter,
        scopeKey,
        epsilonCap: DEFAULT_QUARTERLY_EPSILON_CAP,
        epsilonSpent: 0,
        queryCount: 0,
        lastMechanism: 'LAPLACE',
        updatedAtIso: new Date().toISOString(),
      };
      this.state.dpBudgets.push(row);
    }
    return row;
  }

  private countUniqueDifference(prevHashes: string[], currHashes: string[]): number {
    const prevSet = new Set(prevHashes);
    const currSet = new Set(currHashes);
    let diff = 0;
    for (const h of prevSet) if (!currSet.has(h)) diff++;
    for (const h of currSet) if (!prevSet.has(h)) diff++;
    return diff;
  }

  /**
   * Computes non-punitive national or sector aggregate distributions strictly enforcing:
   *  1. Hard floor k >= 3 (configurable default k >= 5)
   *  2. Anti-differencing guard (blocks delta queries changing < 3 peers or small complementary sets)
   *  3. Optional calibrated Laplace differential privacy with enforced epoch budget cap
   *  4. Zero agency names, tenant IDs, or punitive rankings
   */
  public queryAggregateBenchmark(input: {
    epochQuarter?: string;
    sectorScope?: SectorScope;
    minCohortThreshold?: number;
    applyDifferentialPrivacy?: boolean;
    queryEpsilon?: number;
    actorUid: string;
    budgetScopeKey?: string;
  }): FederatedAggregateResult {
    const epochQuarter = assertValidEpochQuarter(input.epochQuarter);
    const sectorScope: SectorScope = input.sectorScope ?? 'ALL_SECTORS';
    const effectiveK = Math.max(
      HARD_MIN_COHORT_FLOOR,
      Math.min(MAX_COHORT_THRESHOLD, Math.round(input.minCohortThreshold ?? DEFAULT_COHORT_THRESHOLD)),
    );
    const useDp = input.applyDifferentialPrivacy ?? true;
    const requestedEps = useDp
      ? Math.max(0.05, Math.min(1.0, input.queryEpsilon ?? DEFAULT_QUERY_EPSILON))
      : 0;
    const scopeKey = input.budgetScopeKey || `${sectorScope}`;
    const dpRow = this.getOrCreateDpBudget(epochQuarter, scopeKey);

    if (useDp && dpRow.epsilonSpent + requestedEps > dpRow.epsilonCap + 1e-9) {
      this.appendAudit({
        scopeRef: scopeKey,
        eventType: 'FEDERATED_DP_BUDGET_EXHAUSTED',
        actorUid: input.actorUid,
        detail: `Blocked query on ${epochQuarter}/${sectorScope}: epsilon budget exhausted (${dpRow.epsilonSpent}/${dpRow.epsilonCap}).`,
      });
      throw new FederatedBenchmarkError(
        429,
        'dp-budget-exhausted',
        `Differential privacy budget exhausted for ${epochQuarter} (${dpRow.epsilonSpent.toFixed(2)}/${dpRow.epsilonCap.toFixed(2)} epsilon used).`,
      );
    }

    // Active OPTED_IN snapshots only
    const optedInTenantSet = new Set(
      this.state.consents.filter((c) => c.optInStatus === 'OPTED_IN').map((c) => c.tenantId),
    );
    const allEpochSnaps = this.state.snapshots.filter(
      (s) => s.epochQuarter === epochQuarter && optedInTenantSet.has(s.tenantId),
    );
    const matchedSnaps =
      sectorScope === 'ALL_SECTORS'
        ? allEpochSnaps
        : allEpochSnaps.filter((s) => s.sectorCategory === sectorScope);

    const buildBudgetSummary = () => ({
      epsilonCap: dpRow.epsilonCap,
      epsilonSpent: Math.round(dpRow.epsilonSpent * 1000) / 1000,
      epsilonRemaining: Math.max(0, Math.round((dpRow.epsilonCap - dpRow.epsilonSpent) * 1000) / 1000),
      queryCount: dpRow.queryCount,
    });

    // Gate 1: Minimum Cohort Threshold (k)
    if (matchedSnaps.length < effectiveK) {
      this.appendAudit({
        scopeRef: scopeKey,
        eventType: 'FEDERATED_COHORT_SUPPRESSED',
        actorUid: input.actorUid,
        detail: `Suppressed ${epochQuarter}/${sectorScope}: insufficient opted-in peers (< ${effectiveK}).`,
      });
      return {
        provenance: 'REAL',
        epochQuarter,
        sectorScope,
        minCohortThreshold: effectiveK,
        hardFloor: HARD_MIN_COHORT_FLOOR,
        cohortMet: false,
        suppressed: true,
        suppressionReason: 'COHORT_THRESHOLD_NOT_MET',
        suppressionDetail: `Cohort requires at least ${effectiveK} opted-in agencies with submitted ${epochQuarter} metrics before publishing distributions.`,
        participatingPeersDisplay:
          matchedSnaps.length < HARD_MIN_COHORT_FLOOR ? `< ${HARD_MIN_COHORT_FLOOR}` : `${matchedSnaps.length} (< ${effectiveK})`,
        dpApplied: useDp,
        dpEpsilonSpentThisQuery: 0,
        dpBudget: buildBudgetSummary(),
        nonPunitiveNotice: NON_PUNITIVE_MANDATE_NOTICE,
        percentiles: [],
        generatedAtIso: new Date().toISOString(),
      };
    }

    // Gate 2: Complementary & Sequential Differencing Attack Prevention
    const memberHashes = matchedSnaps.map((s) => sha256Hex(`${epochQuarter}:${s.tenantId}`)).sort();
    const membershipSetHash = sha256Hex(memberHashes.join('|'));

    // Check A: ALL_SECTORS complementary remainder check (if filtering a sector leaves 1 or 2 agencies outside)
    if (sectorScope !== 'ALL_SECTORS') {
      const complementaryCount = allEpochSnaps.length - matchedSnaps.length;
      if (complementaryCount > 0 && complementaryCount < HARD_MIN_COHORT_FLOOR) {
        this.appendAudit({
          scopeRef: scopeKey,
          eventType: 'FEDERATED_DIFFERENCING_BLOCKED',
          actorUid: input.actorUid,
          detail: `Suppressed ${epochQuarter}/${sectorScope} due to complementary remainder < ${HARD_MIN_COHORT_FLOOR}.`,
        });
        return {
          provenance: 'REAL',
          epochQuarter,
          sectorScope,
          minCohortThreshold: effectiveK,
          hardFloor: HARD_MIN_COHORT_FLOOR,
          cohortMet: false,
          suppressed: true,
          suppressionReason: 'COHORT_DIFFERENCING_GUARD',
          suppressionDetail: `Suppressed because combining this sector slice with ALL_SECTORS would isolate fewer than ${HARD_MIN_COHORT_FLOOR} complementary peer agencies.`,
          participatingPeersDisplay: 'Suppressed (Anti-Differencing Guard)',
          dpApplied: useDp,
          dpEpsilonSpentThisQuery: 0,
          dpBudget: buildBudgetSummary(),
          nonPunitiveNotice: NON_PUNITIVE_MANDATE_NOTICE,
          percentiles: [],
          generatedAtIso: new Date().toISOString(),
        };
      }
    }

    // Check B: Sequential cohort-delta differencing check against previously published cohorts
    const priorSameScope = this.state.publishedHistory.filter(
      (h) => h.epochQuarter === epochQuarter && h.sectorScope === sectorScope,
    );
    for (const prev of priorSameScope) {
      if (prev.membershipSetHash !== membershipSetHash) {
        const symmetricDiff = this.countUniqueDifference(prev.memberHashes, memberHashes);
        if (symmetricDiff > 0 && symmetricDiff < HARD_MIN_COHORT_FLOOR) {
          this.appendAudit({
            scopeRef: scopeKey,
            eventType: 'FEDERATED_DIFFERENCING_BLOCKED',
            actorUid: input.actorUid,
            detail: `Suppressed sequential query on ${epochQuarter}/${sectorScope}: membership delta (${symmetricDiff}) < ${HARD_MIN_COHORT_FLOOR}.`,
          });
          return {
            provenance: 'REAL',
            epochQuarter,
            sectorScope,
            minCohortThreshold: effectiveK,
            hardFloor: HARD_MIN_COHORT_FLOOR,
            cohortMet: false,
            suppressed: true,
            suppressionReason: 'COHORT_DIFFERENCING_GUARD',
            suppressionDetail: `Suppressed to prevent single/small-agency differencing against an earlier ${epochQuarter} cohort publication (membership delta < ${HARD_MIN_COHORT_FLOOR}).`,
            participatingPeersDisplay: 'Suppressed (Anti-Differencing Guard)',
            dpApplied: useDp,
            dpEpsilonSpentThisQuery: 0,
            dpBudget: buildBudgetSummary(),
            nonPunitiveNotice: NON_PUNITIVE_MANDATE_NOTICE,
            percentiles: [],
            generatedAtIso: new Date().toISOString(),
          };
        }
      }
    }

    // Record membership snapshot in anti-differencing history if new
    if (!priorSameScope.some((p) => p.membershipSetHash === membershipSetHash)) {
      this.state.publishedHistory.push({
        epochQuarter,
        sectorScope,
        membershipSetHash,
        memberHashes,
        peerCount: matchedSnaps.length,
        publishedAtIso: new Date().toISOString(),
      });
    }

    // Compute aggregate distributions (zero peer IDs)
    const sensitivityPerMetric = 100 / matchedSnaps.length;
    const perQueryMetricEpsilon = useDp ? requestedEps / METRIC_KEYS.length : 0;
    const laplaceScale = useDp && perQueryMetricEpsilon > 0 ? sensitivityPerMetric / perQueryMetricEpsilon : 0;

    const percentiles: MetricPercentileBand[] = METRIC_KEYS.map((metric) => {
      const vals = matchedSnaps.map((s) => s.metrics[metric]).sort((a, b) => a - b);
      const rawMean = vals.reduce((acc, v) => acc + v, 0) / vals.length;
      const noiseP25 = useDp ? sampleLaplaceNoise(laplaceScale) : 0;
      const noiseP50 = useDp ? sampleLaplaceNoise(laplaceScale) : 0;
      const noiseP75 = useDp ? sampleLaplaceNoise(laplaceScale) : 0;
      const noiseMean = useDp ? sampleLaplaceNoise(laplaceScale) : 0;
      return {
        metric,
        p25: clampPct(computeQuantile(vals, 0.25) + noiseP25),
        p50: clampPct(computeQuantile(vals, 0.5) + noiseP50),
        p75: clampPct(computeQuantile(vals, 0.75) + noiseP75),
        mean: clampPct(rawMean + noiseMean),
      };
    });

    if (useDp) {
      dpRow.epsilonSpent = Math.round((dpRow.epsilonSpent + requestedEps) * 1000) / 1000;
      dpRow.lastMechanism = 'LAPLACE';
    } else {
      dpRow.lastMechanism = 'NONE';
    }
    dpRow.queryCount += 1;
    dpRow.updatedAtIso = new Date().toISOString();

    this.appendAudit({
      scopeRef: scopeKey,
      eventType: 'FEDERATED_BENCHMARK_QUERIED',
      actorUid: input.actorUid,
      detail: `Published aggregate distribution for ${epochQuarter}/${sectorScope} (peers=${matchedSnaps.length}, dp=${useDp}, eps=${requestedEps}).`,
    });

    return {
      provenance: 'REAL',
      epochQuarter,
      sectorScope,
      minCohortThreshold: effectiveK,
      hardFloor: HARD_MIN_COHORT_FLOOR,
      cohortMet: true,
      suppressed: false,
      participatingPeersDisplay: `${matchedSnaps.length} opted-in agencies`,
      dpApplied: useDp,
      dpEpsilonSpentThisQuery: requestedEps,
      dpBudget: buildBudgetSummary(),
      nonPunitiveNotice: NON_PUNITIVE_MANDATE_NOTICE,
      percentiles,
      generatedAtIso: new Date().toISOString(),
    };
  }

  public getTenantOverview(input: {
    tenantId: string;
    epochQuarter?: string;
    sectorScope?: SectorScope;
    minCohortThreshold?: number;
    actorUid: string;
  }) {
    const tenantId = assertValidTenantKey(input.tenantId);
    const epochQuarter = assertValidEpochQuarter(input.epochQuarter);
    const consent = this.getConsent(tenantId);
    const localPreview = this.computeTenantLocalPreview(tenantId, epochQuarter);
    const submittedSnapshot =
      this.state.snapshots.find((s) => s.tenantId === tenantId && s.epochQuarter === epochQuarter) ?? null;

    let cohortComparison: FederatedAggregateResult;
    if (!consent || consent.optInStatus !== 'OPTED_IN') {
      const scope = input.sectorScope ?? consent?.sectorCategory ?? 'ALL_SECTORS';
      const budget = this.getOrCreateDpBudget(epochQuarter, `tenant:${tenantId}:${scope}`);
      cohortComparison = {
        provenance: 'REAL',
        epochQuarter,
        sectorScope: scope,
        minCohortThreshold: Math.max(HARD_MIN_COHORT_FLOOR, input.minCohortThreshold ?? DEFAULT_COHORT_THRESHOLD),
        hardFloor: HARD_MIN_COHORT_FLOOR,
        cohortMet: false,
        suppressed: true,
        suppressionReason: 'CONSENT_REQUIRED',
        suppressionDetail: 'Agency must explicitly opt in before accessing cross-agency cohort percentiles.',
        participatingPeersDisplay: 'Opt-in required',
        dpApplied: false,
        dpEpsilonSpentThisQuery: 0,
        dpBudget: {
          epsilonCap: budget.epsilonCap,
          epsilonSpent: budget.epsilonSpent,
          epsilonRemaining: Math.max(0, budget.epsilonCap - budget.epsilonSpent),
          queryCount: budget.queryCount,
        },
        nonPunitiveNotice: NON_PUNITIVE_MANDATE_NOTICE,
        percentiles: [],
        generatedAtIso: new Date().toISOString(),
      };
    } else {
      cohortComparison = this.queryAggregateBenchmark({
        epochQuarter,
        sectorScope: input.sectorScope ?? consent.sectorCategory,
        minCohortThreshold: input.minCohortThreshold ?? DEFAULT_COHORT_THRESHOLD,
        applyDifferentialPrivacy: consent.allowDifferentialPrivacy,
        actorUid: input.actorUid,
        budgetScopeKey: `tenant:${tenantId}:${input.sectorScope ?? consent.sectorCategory}`,
      });
    }

    return {
      provenance: 'REAL' as const,
      tenantId,
      epochQuarter,
      consent,
      localPreview,
      submittedSnapshot,
      cohortComparison,
      auditChain: this.verifyAuditChain(),
    };
  }
}

export const federatedBenchmarkService = new FederatedBenchmarkService();
