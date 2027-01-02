import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { json as expressJson, type Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A } from '../rbacTaxonomyAdapter.ts';
import { formatZodErrors } from './routerHelpers.ts';

type ModuleKey = 'overview' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'm6' | 'm7';

interface AuditEntry {
  seq: number;
  eventType: string;
  actorUid: string;
  tenantId: string;
  detail: string;
  occurredAt: string;
  prevHash: string;
  entryHash: string;
}

interface TenantGovernanceState {
  committees: Array<Record<string, unknown>>;
  resolutions: Array<Record<string, unknown>>;
  doaThresholds: Array<Record<string, unknown>>;
  decisions: Array<Record<string, unknown>>;
  obligations: Array<Record<string, unknown>>;
  regChanges: Array<Record<string, unknown>>;
  publicClaims: Array<Record<string, unknown>>;
  dsars: Array<Record<string, unknown>>;
  tias: Array<Record<string, unknown>>;
  breachClocks: Array<Record<string, unknown>>;
  disposalApprovals: Array<Record<string, unknown>>;
  cryptoAssets: Array<Record<string, unknown>>;
  expiryAlerts: Array<Record<string, unknown>>;
  pqcWaves: Array<Record<string, unknown>>;
  escrowDeposits: Array<Record<string, unknown>>;
  restoreDrills: Array<Record<string, unknown>>;
  maintenanceSnapshots: Array<Record<string, unknown>>;
  exitPlans: Array<Record<string, unknown>>;
  standardMappings: Array<Record<string, unknown>>;
  nonconformities: Array<Record<string, unknown>>;
  capas: Array<Record<string, unknown>>;
  certScopes: Array<Record<string, unknown>>;
  budgets: Array<Record<string, unknown>>;
  policies: Array<Record<string, unknown>>;
  clearances: Array<Record<string, unknown>>;
  audit: AuditEntry[];
}

const tenantStores = new Map<string, TenantGovernanceState>();
const PRIVATE_KEY_RE = /BEGIN\s+[A-Z0-9 ]*PRIVATE\s+KEY/i;
const SHA256_RE = /^[a-f0-9]{64}$/i;
const ALLOWED_FRAMEWORKS = new Set([
  'ISO27001_2022',
  'SOC2_TYPE_II',
  'ISO22301_2019',
  'ISO42001_2023',
  'NIST_CSF_2',
]);
const WRITE_DENIED_ROLES = new Set(['VIEWER', 'EXTERNAL_AUDITOR', 'AUDITOR', 'READ_ONLY']);

const DEFAULT_RECORD_TYPE: Record<Exclude<ModuleKey, 'overview'>, string> = {
  m1: 'committee',
  m2: 'public_claim',
  m3: 'dsar',
  m4: 'pqc_wave',
  m5: 'restore_drill',
  m6: 'capa',
  m7: 'clearance',
};

const VALID_RECORD_TYPES: Record<Exclude<ModuleKey, 'overview'>, ReadonlySet<string>> = {
  m1: new Set(['committee', 'resolution', 'doa_threshold', 'decision']),
  m2: new Set(['public_claim', 'obligation', 'reg_change']),
  m3: new Set(['dsar', 'tia', 'breach_clock', 'disposal_approval']),
  m4: new Set(['crypto_asset', 'pqc_wave']),
  m5: new Set(['escrow_deposit', 'restore_drill', 'maintenance_snapshot', 'exit_plan']),
  m6: new Set(['capa', 'standard_mapping', 'nonconformity', 'cert_scope']),
  m7: new Set(['clearance', 'budget_snapshot', 'insurance_policy']),
};

function getState(tenantId: string): TenantGovernanceState {
  let state = tenantStores.get(tenantId);
  if (!state) {
    state = {
      committees: [],
      resolutions: [],
      doaThresholds: [],
      decisions: [],
      obligations: [],
      regChanges: [],
      publicClaims: [],
      dsars: [],
      tias: [],
      breachClocks: [],
      disposalApprovals: [],
      cryptoAssets: [],
      expiryAlerts: [],
      pqcWaves: [],
      escrowDeposits: [],
      restoreDrills: [],
      maintenanceSnapshots: [],
      exitPlans: [],
      standardMappings: [],
      nonconformities: [],
      capas: [],
      certScopes: [],
      budgets: [],
      policies: [],
      clearances: [],
      audit: [],
    };
    tenantStores.set(tenantId, state);
  }
  return state;
}

function computeAuditHash(payload: {
  seq: number;
  eventType: string;
  actorUid: string;
  tenantId: string;
  detail: string;
  occurredAt: string;
  prevHash: string;
}): string {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function appendAudit(
  state: TenantGovernanceState,
  eventType: string,
  actorUid: string,
  tenantId: string,
  detail: string,
): AuditEntry {
  const prevHash = state.audit.length > 0 ? state.audit[state.audit.length - 1].entryHash : '0'.repeat(64);
  const occurredAt = new Date().toISOString();
  const seq = state.audit.length + 1;
  const entryHash = computeAuditHash({ seq, eventType, actorUid, tenantId, detail, occurredAt, prevHash });
  const entry: AuditEntry = { seq, eventType, actorUid, tenantId, detail, occurredAt, prevHash, entryHash };
  state.audit.push(entry);
  return entry;
}

function verifyAuditChain(audit: AuditEntry[]): { valid: boolean; checkedCount: number; brokenAtSeq: number | null } {
  let expectedPrev = '0'.repeat(64);
  for (const entry of audit) {
    if (entry.prevHash !== expectedPrev) {
      return { valid: false, checkedCount: entry.seq, brokenAtSeq: entry.seq };
    }
    const recomputed = computeAuditHash({
      seq: entry.seq,
      eventType: entry.eventType,
      actorUid: entry.actorUid,
      tenantId: entry.tenantId,
      detail: entry.detail,
      occurredAt: entry.occurredAt,
      prevHash: entry.prevHash,
    });
    if (recomputed !== entry.entryHash) {
      return { valid: false, checkedCount: entry.seq, brokenAtSeq: entry.seq };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, checkedCount: audit.length, brokenAtSeq: null };
}

function isReadOnlyActor(req: AuthenticatedRequest): boolean {
  const identity = req.authIdentity!;
  const roles = identity.roles ?? [];
  return !identity.isPlatformAdmin && roles.length > 0 && roles.every((r) => WRITE_DENIED_ROLES.has(String(r).toUpperCase()));
}

function readGovernanceRegisterSummary() {
  const registerPath = path.resolve(
    process.cwd(),
    'docs/governance/enterprise-governance-suite/03_APPROVAL_LEGAL_REVIEW_AND_TBC_DECISION_REGISTER.md',
  );
  let gates: Array<{ id: string; scope: string; status: string }> = [];
  let legalBriefs: Array<{ id: string; topic: string; status: string }> = [];
  let tbcCount = 0;

  try {
    const md = fs.readFileSync(registerPath, 'utf8');
    for (const line of md.split('\n')) {
      const s = line.trim();
      if (s.startsWith('| **`GATE-')) {
        const cols = s.split('|').map((c) => c.trim().replace(/\*\*|`/g, ''));
        if (cols.length >= 9) {
          gates.push({ id: cols[1], scope: cols[2], status: cols[8] });
        }
      } else if (s.startsWith('| **`LEG-')) {
        const cols = s.split('|').map((c) => c.trim().replace(/\*\*|`/g, ''));
        if (cols.length >= 7) {
          legalBriefs.push({ id: cols[1], topic: cols[2], status: cols[6] });
        }
      } else if (s.startsWith('| `TBC-GOV-')) {
        tbcCount += 1;
      }
    }
  } catch {
    // Missing docs directory in minimal container runtime returns honest zeroed read-only counts
    gates = [];
    legalBriefs = [];
    tbcCount = 0;
  }

  const roleSlugs = Object.keys(NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A).filter(
    (k) => !k.startsWith('rl-') && !k.startsWith('RL-'),
  );
  const roleDistribution = {
    government: roleSlugs.filter((r) => r.startsWith('gov_') || r.startsWith('nsoc_') || r.startsWith('agency_')).length,
    vendor: roleSlugs.filter((r) => r.startsWith('vendor_')).length,
    independent: roleSlugs.filter((r) => r.startsWith('ind_')).length,
    total: roleSlugs.length,
  };

  return { gates, legalBriefs, tbcCount, roleDistribution };
}

const moduleQuerySchema = z.object({
  tenantId: z.string().min(2).max(128),
  module: z.enum(['overview', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']).default('overview'),
  framework: z.string().optional(),
});

const tenantOnlyQuerySchema = z.object({
  tenantId: z.string().min(2).max(128),
});

const createRecordSchema = z.object({
  tenantId: z.string().min(2).max(128),
  module: z.enum(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']),
  recordType: z.string().trim().min(2).max(40).optional(),
  refCode: z.string().trim().min(2).max(80),
  title: z.string().trim().min(3).max(220),
  detail: z.string().trim().max(500).optional().default(''),
  framework: z.enum(['ISO27001_2022', 'SOC2_TYPE_II', 'ISO22301_2019', 'ISO42001_2023', 'NIST_CSF_2']).optional(),
  evidenceRef: z.string().trim().max(240).optional(),
  sha256Digest: z.string().trim().max(64).optional(),
  notAfterIso: z.string().trim().max(40).optional(),
  legalHoldActive: z.boolean().optional(),
  amountValue: z.number().finite().nonnegative().optional(),
  deadlineHours: z.number().int().min(1).max(720).optional(),
});

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    tenantId: z.string().min(2).max(128),
    action: z.literal('m1.ratify_resolution'),
    recordId: z.string().trim().min(3).max(80),
  }),
  z.object({
    tenantId: z.string().min(2).max(128),
    action: z.literal('m2.verify_claim'),
    recordId: z.string().trim().min(3).max(80),
    evidenceRef: z.string().trim().min(4).max(240),
  }),
  z.object({
    tenantId: z.string().min(2).max(128),
    action: z.literal('m3.approve_disposal'),
    recordId: z.string().trim().min(3).max(80),
  }),
  z.object({
    tenantId: z.string().min(2).max(128),
    action: z.literal('m4.scan_crypto_expiry'),
    thresholdDays: z.number().int().min(1).max(365).default(60),
  }),
  z.object({
    tenantId: z.string().min(2).max(128),
    action: z.literal('m5.verify_escrow_deposit'),
    recordId: z.string().trim().min(3).max(80),
    sha256Digest: z.string().trim().length(64),
  }),
  z.object({
    tenantId: z.string().min(2).max(128),
    action: z.literal('m6.close_capa'),
    recordId: z.string().trim().min(3).max(80),
    evidenceRef: z.string().trim().min(4).max(240),
  }),
]);

function buildModulePayload(state: TenantGovernanceState, mod: ModuleKey, framework: string) {
  switch (mod) {
    case 'overview': {
      const reg = readGovernanceRegisterSummary();
      return {
        docsCoverage: {
          totalSpecs: 275,
          nationalBaselineDocs: 5,
          mergedDocNote: 'DOC-193 merged into DOC-077; DOC-161 redirected to DOC-056/156/168',
          nonCertifiedDefault: true,
        },
        moduleCounts: {
          m1: state.committees.length + state.resolutions.length + state.doaThresholds.length + state.decisions.length,
          m2: state.obligations.length + state.regChanges.length + state.publicClaims.length,
          m3: state.dsars.length + state.tias.length + state.breachClocks.length + state.disposalApprovals.length,
          m4: state.cryptoAssets.length + state.expiryAlerts.length + state.pqcWaves.length,
          m5: state.escrowDeposits.length + state.restoreDrills.length + state.maintenanceSnapshots.length + state.exitPlans.length,
          m6: state.standardMappings.length + state.nonconformities.length + state.capas.length + state.certScopes.length,
          m7: state.budgets.length + state.policies.length + state.clearances.length,
        },
        gates: reg.gates,
        legalBriefs: reg.legalBriefs,
        tbcCount: reg.tbcCount,
        roleDistribution: reg.roleDistribution,
      };
    }
    case 'm1':
      return {
        committees: state.committees,
        resolutions: state.resolutions,
        doaThresholds: state.doaThresholds,
        decisions: state.decisions,
      };
    case 'm2':
      return {
        obligations: state.obligations,
        regChanges: state.regChanges,
        publicClaims: state.publicClaims,
      };
    case 'm3':
      return {
        dsars: state.dsars,
        tias: state.tias,
        breachClocks: state.breachClocks,
        disposalApprovals: state.disposalApprovals,
      };
    case 'm4':
      return {
        assets: state.cryptoAssets,
        expiryAlerts: state.expiryAlerts,
        pqcWaves: state.pqcWaves,
      };
    case 'm5':
      return {
        escrowDeposits: state.escrowDeposits,
        restoreDrills: state.restoreDrills,
        maintenanceSnapshots: state.maintenanceSnapshots,
        exitPlans: state.exitPlans,
      };
    case 'm6': {
      const fw = ALLOWED_FRAMEWORKS.has(framework) ? framework : 'ISO27001_2022';
      return {
        framework: fw,
        isCertified: false,
        certificationNote: 'NOT CERTIFIED — internal readiness evidence only; requires accredited third-party audit.',
        mappings: state.standardMappings.filter((m) => m.framework === fw),
        nonconformities: state.nonconformities.filter((n) => n.framework === fw),
        openCapas: state.capas.filter((c) => c.framework === fw),
        certScopes: state.certScopes.filter((s) => s.framework === fw),
      };
    }
    case 'm7':
      return {
        budgetSnapshots: state.budgets,
        insurancePolicies: state.policies,
        clearanceRecords: state.clearances,
        integrationNote: 'Read-only preview adapter ledger; connect approved sovereign ERP/HRIS via OIDC + signed webhooks.',
      };
  }
}

function rejectIfReadOnly(req: AuthenticatedRequest, res: Response): boolean {
  if (!isReadOnlyActor(req)) return false;
  sendProblem(res, {
    status: 403,
    typeSlug: 'governance-suite-read-only',
    title: 'Read-Only Access',
    detail: 'Read-only or auditor accounts cannot modify governance records.',
    instance: req.originalUrl,
    correlationId: req.correlationId!,
  });
  return true;
}

function rejectIfPrivateKey(res: Response, req: AuthenticatedRequest, ...values: Array<string | undefined>): boolean {
  if (!values.some((v) => v && PRIVATE_KEY_RE.test(v))) return false;
  sendProblem(res, {
    status: 400,
    typeSlug: 'private-key-prohibited',
    title: 'Sensitive Key Material Rejected',
    detail: 'Plaintext private key material is strictly prohibited in governance metadata records.',
    instance: req.originalUrl,
    correlationId: req.correlationId!,
  });
  return true;
}

const MODULE_BOUNDARY: Readonly<Record<string, 'SHARED_OVERVIEW' | 'CORPORATE_ENTITY' | 'GOVERNMENT_AGENCY'>> = {
  overview: 'SHARED_OVERVIEW',
  m1: 'CORPORATE_ENTITY',
  m2: 'GOVERNMENT_AGENCY',
  m3: 'GOVERNMENT_AGENCY',
  m4: 'GOVERNMENT_AGENCY',
  m5: 'GOVERNMENT_AGENCY',
  m6: 'GOVERNMENT_AGENCY',
  m7: 'CORPORATE_ENTITY',
};

function isVendorScopedActor(req: AuthenticatedRequest, tenantId: string): boolean {
  const identity = req.authIdentity;
  if (!identity || identity.isPlatformAdmin) return false;
  const allRoles = [
    ...(identity.roles ?? []),
    ...(identity.tenantRoles?.[tenantId] ?? []),
  ].map((r) => String(r).toLowerCase());
  return allRoles.some((r) => r.startsWith('vendor_') || r.startsWith('rl-v'));
}

function rejectIfVendorMutatesGovScope(
  req: AuthenticatedRequest,
  res: Response,
  tenantId: string,
  mod: string,
): boolean {
  if (MODULE_BOUNDARY[mod] !== 'GOVERNMENT_AGENCY') return false;
  if (!isVendorScopedActor(req, tenantId)) return false;
  sendProblem(res, {
    status: 403,
    typeSlug: 'vendor-government-authority-separation',
    title: 'Authority Boundary Enforced',
    detail: 'Vendor roles cannot modify Government or Agency statutory governance modules (M2–M6).',
    instance: req.originalUrl,
    correlationId: req.correlationId!,
  });
  return true;
}

export function registerEnterpriseGovernanceSuiteRoutes(router: Router): void {
  router.get(
    '/governance-suite',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = moduleQuerySchema.safeParse({
        tenantId: req.query.tenantId,
        module: req.query.module ?? 'overview',
        framework: req.query.framework,
      });
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'governance-suite-invalid-query',
          title: 'Invalid Query',
          detail: 'One or more query parameters failed validation.',
          fieldErrors: formatZodErrors(parsed.error),
          instance: req.originalUrl,
          correlationId: req.correlationId!,
        });
        return;
      }
      const { tenantId, module: mod, framework } = parsed.data;
      if (!authorizeTenantAccess(req, res, tenantId)) return;

      const state = getState(tenantId);
      const fw = (framework || 'ISO27001_2022').toUpperCase();
      res.json({
        module: mod,
        tenantId,
        governanceBoundary: MODULE_BOUNDARY[mod] ?? 'GOVERNMENT_AGENCY',
        authoritySeparationPolicy: 'VENDOR_CANNOT_ISSUE_GOVERNMENT_DECISIONS',
        data: buildModulePayload(state, mod, fw),
        auditCount: state.audit.length,
        latestAuditHash: state.audit.length > 0 ? state.audit[state.audit.length - 1].entryHash : '0'.repeat(64),
      });
    },
  );

  router.get(
    '/governance-suite/audit/verify',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = tenantOnlyQuerySchema.safeParse({ tenantId: req.query.tenantId });
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'governance-suite-invalid-query',
          title: 'Invalid Query',
          detail: 'Parameter tenantId is required.',
          fieldErrors: formatZodErrors(parsed.error),
          instance: req.originalUrl,
          correlationId: req.correlationId!,
        });
        return;
      }
      if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) return;
      const state = getState(parsed.data.tenantId);
      const result = verifyAuditChain(state.audit);
      res.json({
        tenantId: parsed.data.tenantId,
        ...result,
        latestAuditHash: state.audit.length > 0 ? state.audit[state.audit.length - 1].entryHash : '0'.repeat(64),
        verifiedAt: new Date().toISOString(),
      });
    },
  );

  router.post(
    '/governance-suite/records',
    expressJson({ limit: '64kb' }),
    requireVerifiedAuth,
    requirePrivilegedMfa,
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = createRecordSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'governance-suite-invalid-body',
          title: 'Validation Failed',
          detail: 'One or more request body fields failed validation.',
          fieldErrors: formatZodErrors(parsed.error),
          instance: req.originalUrl,
          correlationId: req.correlationId!,
        });
        return;
      }

      const d = parsed.data;
      if (!authorizeTenantAccess(req, res, d.tenantId)) return;
      if (rejectIfReadOnly(req, res)) return;
      if (rejectIfVendorMutatesGovScope(req, res, d.tenantId, d.module)) return;
      if (rejectIfPrivateKey(res, req, d.title, d.detail, d.evidenceRef)) return;

      const recordType = d.recordType || DEFAULT_RECORD_TYPE[d.module];
      if (!VALID_RECORD_TYPES[d.module].has(recordType)) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'invalid-record-type',
          title: 'Invalid Record Type',
          detail: `Record type '${recordType}' is not valid for module '${d.module}'.`,
          instance: req.originalUrl,
          correlationId: req.correlationId!,
        });
        return;
      }

      const identity = req.authIdentity!;
      const state = getState(d.tenantId);
      const now = new Date().toISOString();
      const id = `${d.module}-${crypto.randomUUID().slice(0, 12)}`;
      const upperRef = d.refCode.toUpperCase();
      let record: Record<string, unknown>;
      let eventType = 'GOVERNANCE_RECORD_CREATED';

      if (d.module === 'm1') {
        if (recordType === 'committee') {
          record = { id, code: upperRef, title: d.title, summary: d.detail || 'Charter pending ratification.', status: 'PROPOSED', recordedBy: identity.uid, recordedAt: now };
          state.committees.unshift(record);
          eventType = 'BOARD_COMMITTEE_CREATED';
        } else if (recordType === 'resolution') {
          record = { id, code: upperRef, title: d.title, summary: d.detail || 'Requires independent four-eyes ratification.', status: 'PROPOSED', proposedBy: identity.uid, ratifiedBy: null, recordedAt: now };
          state.resolutions.unshift(record);
          eventType = 'BOARD_RESOLUTION_PROPOSED';
        } else if (recordType === 'doa_threshold') {
          record = { id, code: upperRef, title: d.title, authority: d.detail || 'Board / CFO (TBC)', status: 'TBC', recordedBy: identity.uid, recordedAt: now };
          state.doaThresholds.unshift(record);
          eventType = 'DOA_THRESHOLD_RECORDED';
        } else {
          record = { id, code: upperRef, title: d.title, docRef: d.detail || 'DOC-263', status: 'LOGGED', recordedBy: identity.uid, recordedAt: now };
          state.decisions.unshift(record);
          eventType = 'EXECUTIVE_DECISION_LOGGED';
        }
      } else if (d.module === 'm2') {
        if (recordType === 'public_claim') {
          record = { id, code: upperRef, title: d.title, summary: d.detail || 'Pending independent evidence review (DOC-259).', status: 'PENDING_REVIEW', submittedBy: identity.uid, evidenceRef: null, verifiedBy: null, recordedAt: now };
          state.publicClaims.unshift(record);
          eventType = 'PUBLIC_CLAIM_SUBMITTED';
        } else if (recordType === 'obligation') {
          record = { id, code: upperRef, title: d.title, jurisdiction: d.detail || 'Bangladesh (TBC)', status: 'TBC', recordedBy: identity.uid, recordedAt: now };
          state.obligations.unshift(record);
          eventType = 'LEGAL_OBLIGATION_RECORDED';
        } else {
          record = { id, code: upperRef, title: d.title, impact: d.detail || 'ASSESSMENT_PENDING', status: 'OPEN', recordedBy: identity.uid, recordedAt: now };
          state.regChanges.unshift(record);
          eventType = 'REGULATORY_CHANGE_LOGGED';
        }
      } else if (d.module === 'm3') {
        if (recordType === 'dsar') {
          record = { id, code: upperRef, title: d.title, summary: d.detail || 'Pseudonymous ref; DPO review pending.', status: 'RECEIVED', recordedBy: identity.uid, recordedAt: now };
          state.dsars.unshift(record);
          eventType = 'DSAR_RECEIVED';
        } else if (recordType === 'tia') {
          record = { id, code: upperRef, title: d.title, destination: d.detail || 'JURISDICTION_TBC', status: 'PENDING_DPO', recordedBy: identity.uid, recordedAt: now };
          state.tias.unshift(record);
          eventType = 'TIA_RECORDED';
        } else if (recordType === 'breach_clock') {
          const hrs = d.deadlineHours ?? 72;
          record = { id, code: upperRef, title: d.title, authorityTarget: d.detail || 'Competent Authority (TBC)', deadlineHours: hrs, dueAt: new Date(Date.now() + hrs * 3600_000).toISOString(), status: 'ACTIVE', recordedBy: identity.uid, recordedAt: now };
          state.breachClocks.unshift(record);
          eventType = 'BREACH_CLOCK_STARTED';
        } else {
          record = { id, code: upperRef, title: d.title, reason: d.detail || 'Retention expiry review', legalHoldActive: Boolean(d.legalHoldActive), status: d.legalHoldActive ? 'BLOCKED_LEGAL_HOLD' : 'PENDING_APPROVAL', recordedBy: identity.uid, recordedAt: now };
          state.disposalApprovals.unshift(record);
          eventType = 'DISPOSAL_APPROVAL_REQUESTED';
        }
      } else if (d.module === 'm4') {
        if (recordType === 'crypto_asset') {
          record = { id, code: upperRef, title: d.title, algorithm: d.detail || 'RSA-2048', notAfterIso: d.notAfterIso || new Date(Date.now() + 25 * 86400_000).toISOString(), quantumRisk: /RSA|ECDSA|DH/i.test(d.detail || 'RSA') ? 'HIGH' : 'LOW', status: 'INVENTORIED', recordedBy: identity.uid, recordedAt: now };
          state.cryptoAssets.unshift(record);
          eventType = 'CRYPTO_ASSET_RECORDED';
        } else {
          record = { id, code: upperRef, title: d.title, algorithm: d.detail || 'X25519+ML-KEM-768', status: 'PROPOSED', recordedBy: identity.uid, recordedAt: now };
          state.pqcWaves.unshift(record);
          eventType = 'PQC_WAVE_CREATED';
        }
      } else if (d.module === 'm5') {
        if (recordType === 'escrow_deposit') {
          const digest = (d.sha256Digest || '').toLowerCase();
          if (digest && !SHA256_RE.test(digest)) {
            sendProblem(res, {
              status: 400,
              typeSlug: 'invalid-sha256-digest',
              title: 'Invalid SHA-256 Digest',
              detail: 'Field sha256Digest must be a 64-character hexadecimal SHA-256 hash.',
              instance: req.originalUrl,
              correlationId: req.correlationId!,
            });
            return;
          }
          record = { id, code: upperRef, title: d.title, custodian: d.detail || 'Custodian TBC', sha256Digest: digest || null, status: 'PENDING_VERIFICATION', depositedBy: identity.uid, verifiedBy: null, recordedAt: now };
          state.escrowDeposits.unshift(record);
          eventType = 'ESCROW_DEPOSIT_LOGGED';
        } else if (recordType === 'maintenance_snapshot') {
          record = { id, code: upperRef, title: d.title, note: d.detail || 'Ring-fenced continuity fund snapshot (TBC)', status: 'RECORDED', recordedBy: identity.uid, recordedAt: now };
          state.maintenanceSnapshots.unshift(record);
          eventType = 'MAINTENANCE_FUND_SNAPSHOT';
        } else if (recordType === 'exit_plan') {
          record = { id, code: upperRef, title: d.title, scope: d.detail || 'Supplier transition & data portability', status: 'DRAFT', recordedBy: identity.uid, recordedAt: now };
          state.exitPlans.unshift(record);
          eventType = 'SUPPLIER_EXIT_PLAN_DRAFTED';
        } else {
          record = { id, code: upperRef, title: d.title, scope: d.detail || 'FAILOVER_TABLETOP', status: 'PLANNED', recordedBy: identity.uid, recordedAt: now };
          state.restoreDrills.unshift(record);
          eventType = 'RESTORE_DRILL_PLANNED';
        }
      } else if (d.module === 'm6') {
        const fw = d.framework || 'ISO27001_2022';
        if (recordType === 'standard_mapping') {
          record = { id, code: upperRef, framework: fw, title: d.title, docRef: d.detail || 'DOC-217', status: 'MAPPED', recordedBy: identity.uid, recordedAt: now };
          state.standardMappings.unshift(record);
          eventType = 'STANDARD_MAPPING_CREATED';
        } else if (recordType === 'nonconformity') {
          record = { id, code: upperRef, framework: fw, title: d.title, severity: d.detail || 'MINOR', status: 'OPEN', recordedBy: identity.uid, recordedAt: now };
          state.nonconformities.unshift(record);
          eventType = 'AUDIT_NONCONFORMITY_LOGGED';
        } else if (recordType === 'cert_scope') {
          // Never allow self-certified badges via create endpoint
          record = { id, code: upperRef, framework: fw, title: d.title, scopeNote: d.detail || 'Awaiting accredited CB audit', isCertified: false, status: 'NOT_CERTIFIED', recordedBy: identity.uid, recordedAt: now };
          state.certScopes.unshift(record);
          eventType = 'CERT_SCOPE_DEFINED';
        } else {
          record = { id, code: upperRef, framework: fw, title: d.title, summary: d.detail || 'CAPA awaiting independent evidence verification.', status: 'OPEN', evidenceRef: null, closedBy: null, recordedBy: identity.uid, recordedAt: now };
          state.capas.unshift(record);
          eventType = 'CAPA_CREATED';
        }
      } else {
        if (recordType === 'budget_snapshot') {
          record = { id, code: upperRef, title: d.title, period: d.detail || 'FY2027-Q1', amountValue: d.amountValue ?? 0, status: 'TBC', recordedBy: identity.uid, recordedAt: now };
          state.budgets.unshift(record);
          eventType = 'BUDGET_SNAPSHOT_SYNCED';
        } else if (recordType === 'insurance_policy') {
          record = { id, code: upperRef, title: d.title, insurer: d.detail || 'Insurer TBC', status: 'TBC', recordedBy: identity.uid, recordedAt: now };
          state.policies.unshift(record);
          eventType = 'INSURANCE_POLICY_LOGGED';
        } else {
          // Strictly minimal pseudonymous clearance metadata only
          record = { id, code: upperRef, sourceHrisRef: d.title, clearanceActive: true, clearanceTier: 'RESTRICTED', status: 'TBC', recordedBy: identity.uid, recordedAt: now };
          state.clearances.unshift(record);
          eventType = 'CLEARANCE_STATUS_SYNCED';
        }
      }

      const auditEntry = appendAudit(state, eventType, identity.uid, d.tenantId, `${d.module}:${recordType}:${upperRef}`);
      res.status(201).json({ record, auditEntry });
    },
  );

  router.post(
    '/governance-suite/actions',
    expressJson({ limit: '64kb' }),
    requireVerifiedAuth,
    requirePrivilegedMfa,
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = actionSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'governance-suite-invalid-action',
          title: 'Invalid Action',
          detail: 'One or more action parameters failed validation.',
          fieldErrors: formatZodErrors(parsed.error),
          instance: req.originalUrl,
          correlationId: req.correlationId!,
        });
        return;
      }

      const body = parsed.data;
      if (!authorizeTenantAccess(req, res, body.tenantId)) return;
      if (rejectIfReadOnly(req, res)) return;
      const actionModule = body.action.split('.')[0];
      if (rejectIfVendorMutatesGovScope(req, res, body.tenantId, actionModule)) return;
      if ('evidenceRef' in body && rejectIfPrivateKey(res, req, body.evidenceRef)) return;

      const identity = req.authIdentity!;
      const state = getState(body.tenantId);
      const now = new Date().toISOString();

      if (body.action === 'm1.ratify_resolution') {
        const rec = state.resolutions.find((r) => r.id === body.recordId);
        if (!rec) {
          sendProblem(res, { status: 404, typeSlug: 'not-found', title: 'Not Found', detail: 'Resolution not found.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        if (rec.proposedBy === identity.uid) {
          sendProblem(res, { status: 409, typeSlug: 'four-eyes-violation', title: 'Four-Eyes Required', detail: 'Proposer cannot self-ratify a board resolution.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        rec.status = 'RATIFIED';
        rec.ratifiedBy = identity.uid;
        rec.ratifiedAt = now;
        const auditEntry = appendAudit(state, 'BOARD_RESOLUTION_RATIFIED', identity.uid, body.tenantId, String(rec.code));
        res.json({ record: rec, auditEntry });
        return;
      }

      if (body.action === 'm2.verify_claim') {
        const rec = state.publicClaims.find((c) => c.id === body.recordId);
        if (!rec) {
          sendProblem(res, { status: 404, typeSlug: 'not-found', title: 'Not Found', detail: 'Public claim not found.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        if (rec.submittedBy === identity.uid) {
          sendProblem(res, { status: 409, typeSlug: 'doc-259-independent-review', title: 'Independent Reviewer Required', detail: 'DOC-259 requires an independent reviewer distinct from the claim submitter.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        rec.status = 'VERIFIED';
        rec.evidenceRef = body.evidenceRef;
        rec.verifiedBy = identity.uid;
        rec.verifiedAt = now;
        const auditEntry = appendAudit(state, 'PUBLIC_CLAIM_VERIFIED', identity.uid, body.tenantId, `${String(rec.code)}:${body.evidenceRef}`);
        res.json({ record: rec, auditEntry });
        return;
      }

      if (body.action === 'm3.approve_disposal') {
        const rec = state.disposalApprovals.find((d) => d.id === body.recordId);
        if (!rec) {
          sendProblem(res, { status: 404, typeSlug: 'not-found', title: 'Not Found', detail: 'Disposal request not found.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        if (rec.legalHoldActive === true) {
          sendProblem(res, { status: 409, typeSlug: 'legal-hold-active', title: 'Blocked by Legal Hold', detail: 'Active forensic legal hold prevents disposal approval (migration 024/027).', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        rec.status = 'APPROVED';
        rec.approvedBy = identity.uid;
        rec.approvedAt = now;
        const auditEntry = appendAudit(state, 'DISPOSAL_APPROVED', identity.uid, body.tenantId, String(rec.code));
        res.json({ record: rec, auditEntry });
        return;
      }

      if (body.action === 'm4.scan_crypto_expiry') {
        let alertsCreated = 0;
        const nowMs = Date.now();
        for (const asset of state.cryptoAssets) {
          const expMs = Date.parse(String(asset.notAfterIso || ''));
          if (!Number.isFinite(expMs)) continue;
          const daysRemaining = Math.ceil((expMs - nowMs) / 86400_000);
          if (daysRemaining <= body.thresholdDays) {
            const exists = state.expiryAlerts.some((a) => a.assetId === asset.id && a.status === 'OPEN');
            if (!exists) {
              const severity = daysRemaining <= 14 ? 'CRITICAL' : daysRemaining <= 30 ? 'HIGH' : 'MEDIUM';
              state.expiryAlerts.unshift({
                id: `m4a-${crypto.randomUUID().slice(0, 10)}`,
                assetId: asset.id,
                assetCode: asset.code,
                daysRemaining,
                severity,
                status: 'OPEN',
                detectedAt: now,
              });
              alertsCreated += 1;
            }
          }
        }
        const auditEntry = appendAudit(state, 'CRYPTO_EXPIRY_SCAN_COMPLETED', identity.uid, body.tenantId, `threshold=${body.thresholdDays}:alerts=${alertsCreated}`);
        res.json({ scannedAssets: state.cryptoAssets.length, alertsCreated, auditEntry });
        return;
      }

      if (body.action === 'm5.verify_escrow_deposit') {
        const rec = state.escrowDeposits.find((e) => e.id === body.recordId);
        if (!rec) {
          sendProblem(res, { status: 404, typeSlug: 'not-found', title: 'Not Found', detail: 'Escrow deposit not found.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        if (!SHA256_RE.test(body.sha256Digest)) {
          sendProblem(res, { status: 400, typeSlug: 'invalid-sha256-digest', title: 'Invalid SHA-256', detail: 'Digest must be 64 hexadecimal characters.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        if (rec.depositedBy === identity.uid) {
          sendProblem(res, { status: 409, typeSlug: 'four-eyes-violation', title: 'Independent Verifier Required', detail: 'Depositor cannot self-verify an escrow deposit.', instance: req.originalUrl, correlationId: req.correlationId! });
          return;
        }
        rec.sha256Digest = body.sha256Digest.toLowerCase();
        rec.status = 'VERIFIED';
        rec.verifiedBy = identity.uid;
        rec.verifiedAt = now;
        const auditEntry = appendAudit(state, 'ESCROW_DEPOSIT_VERIFIED', identity.uid, body.tenantId, `${String(rec.code)}:${String(rec.sha256Digest).slice(0, 12)}`);
        res.json({ record: rec, auditEntry });
        return;
      }

      const capa = state.capas.find((c) => c.id === body.recordId);
      if (!capa) {
        sendProblem(res, { status: 404, typeSlug: 'not-found', title: 'Not Found', detail: 'CAPA item not found.', instance: req.originalUrl, correlationId: req.correlationId! });
        return;
      }
      if (capa.recordedBy === identity.uid) {
        sendProblem(res, { status: 409, typeSlug: 'four-eyes-violation', title: 'Independent Closure Required', detail: 'CAPA creator cannot independently close their own item.', instance: req.originalUrl, correlationId: req.correlationId! });
        return;
      }
      capa.status = 'CLOSED';
      capa.evidenceRef = body.evidenceRef;
      capa.closedBy = identity.uid;
      capa.closedAt = now;
      const auditEntry = appendAudit(state, 'CAPA_CLOSED', identity.uid, body.tenantId, `${String(capa.code)}:${body.evidenceRef}`);
      res.json({ record: capa, auditEntry });
    },
  );
}
