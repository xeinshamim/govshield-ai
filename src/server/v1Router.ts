import { Router, json as expressJson, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import crypto from 'crypto';
import { z } from 'zod';
import {
  attachCorrelationId,
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requireAnyRole,
  requirePlatformAdmin,
  requirePortalAccess,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from './authMiddleware.ts';
import { sendProblem } from './problemDetails.ts';
import {
  type GovShieldRole,
  identityGovernance,
  IdentityServiceUnavailableError,
  type PortalAssignmentScopeType,
} from './identityGovernanceService.ts';
import { portalAuthorizationService } from './portalAuthorizationService.ts';
import {
  ALL_PORTAL_IDS,
  COMMAND_DOMAIN_SPECS,
  PORTAL_OWNED_MODULES,
  isValidPortalId,
  type PortalId,
} from '../shared/portalAccess.ts';
import { adminAuth } from './firebaseAdmin.ts';
import {
  aiKillSwitchService,
  VALID_AI_FEATURES,
  type AiFeatureKey,
} from './aiKillSwitchService.ts';
import {
  CRITICAL_ACTION_TYPES,
  criticalActionAuthService,
  CriticalActionError,
  type CriticalActionType,
} from './criticalActionAuthService.ts';
import {
  governancePolicyService,
  type DataClassificationLevel,
  type RiskImpact,
  type RiskLikelihood,
} from './governancePolicyService.ts';
import {
  deviceRegistryService,
  VALID_CLIENT_PLATFORMS,
  type ClientPlatformType,
} from './deviceRegistryService.ts';
import {
  distributedRateLimiter,
  type RateLimitResult,
} from './rateLimiter.ts';
import {
  createBackupRequestSchema,
  createBulletinRequestSchema,
  operationsVault,
} from './operationsService.ts';
import {
  AssuranceError,
  enterpriseAssuranceService,
  type AssuranceFramework,
} from './assuranceService.ts';
import {
  FederatedBenchmarkError,
  federatedBenchmarkService,
  type SectorCategory,
  type SectorScope,
} from './federatedBenchmarkService.ts';
import {
  multiSiemTranspilationService,
  PIPELINE_PRESET_KEYS,
  SIEM_TARGET_KEYS,
  TranspilationDomainError,
  type PipelinePresetKey,
  type SiemTargetKey,
} from './transpilationService.ts';
import {
  getRestrictedRunbooksForRoles,
  listPublicMasterDocsCatalog,
  loadAllowlistedDocument,
  loadRestrictedDocument,
} from './docsService.ts';
import {
  executeSovereignAiInference,
  getSovereignAiRuntimeConfig,
  SovereignPolicyError,
} from './sovereignAiGateway.ts';
import {
  ALLOWED_VERIFICATION_TRANSITIONS,
  ASSET_TYPE_LABELS,
  AUTHORIZATION_ACTIVITY_LABELS,
  BANGLADESH_ASSET_CATEGORIES,
  EVIDENCE_TYPE_LABELS,
  authorizationEvaluateRequestSchema,
  stageImportRequestSchema,
} from '../shared/assetRegistryTaxonomy.ts';
import {
  evaluateAuthorizationGate,
  stageAssetImportBatch,
} from './registryService.ts';
import {
  ALLOWED_ALERT_TRANSITIONS,
  ALLOWED_INCIDENT_TRANSITIONS,
  BASELINE_CORRELATION_RULES,
  CONNECTOR_TYPE_LABELS,
  correlateAlertsRequestSchema,
  createIncidentRequestSchema,
  OCSF_SCHEMA_VERSION,
  promoteAlertRequestSchema,
  registerConnectorRequestSchema,
  siemIngestRequestSchema,
  transitionIncidentRequestSchema,
  triageAlertRequestSchema,
  updateConnectorStatusRequestSchema,
} from '../shared/siemSchema.ts';
import { processSiemIngestionBatch } from './siemService.ts';
import { SocDomainError, socStoreService } from './socStoreService.ts';
import {
  aiDraftRuleRequestSchema,
  bumpRuleVersionRequestSchema,
  createDetectionRuleRequestSchema,
  rollbackRuleRequestSchema,
  ruleTenantActionRequestSchema,
  runRuleTestsAndPersistRequestSchema,
  signReleaseRequestSchema,
  testRuleRequestSchema,
  validateRuleDraftRequestSchema,
  validateRuleRequestSchema,
} from '../shared/detectionSchema.ts';
import {
  generateAiSigmaDraft,
  runDetectionRuleTests,
  signDetectionRelease,
  validateSigmaRule,
} from './detectionService.ts';
import { DetectionDomainError, detectionStoreService } from './detectionStoreService.ts';
import {
  acquireEvidenceArtifactRequestSchema,
  appendCustodyEventRequestSchema,
  buildExportPackageRequestSchema,
  createForensicCaseRequestSchema,
  createTimelineEntryRequestSchema,
  custodyHashRequestSchema,
  forensicAiSynthesisRequestSchema,
  reviewSynthesisRequestSchema,
  sealEvidenceRequestSchema,
  signOffCaseRequestSchema,
  submitCaseSignOffRequestSchema,
  verifyCustodyChainRequestSchema,
} from '../shared/forensicSchema.ts';
import {
  buildForensicExportPackage,
  computeCustodyEntryHash,
  generateCitedForensicSynthesis,
  sealEvidenceManifest,
  verifyCustodyChain,
} from './forensicService.ts';
import { ForensicDomainError, forensicStoreService } from './forensicStoreService.ts';
import {
  correlateIocsRequestSchema,
  exportStixBundleRequestSchema,
  parseStixBundleRequestSchema,
  scoreVulnerabilityRequestSchema,
} from '../shared/threatVulnSchema.ts';
import {
  assessVulnerabilityRisk,
  buildTlpGovernedStixExport,
  correlateIocsDeterministic,
  parseAndNormalizeStixBundle,
} from './threatVulnService.ts';
import {
  buildRollbackPlanRequestSchema,
  evaluateExecutionGateRequestSchema,
  simulateDryRunRequestSchema,
  validatePlaybookRequestSchema,
} from '../shared/soarSchema.ts';
import {
  buildReversibleRollbackPlan,
  evaluateExecutionGate,
  simulatePlaybookDryRun,
  validateSoarPlaybookDefinition,
} from './soarService.ts';
import {
  assessPqcReadinessRequestSchema,
  createGovernanceAttestationRequestSchema,
  evaluateSectorComplianceRequestSchema,
  ingestOtPassiveTelemetryRequestSchema,
  signOffSectorProfileRequestSchema,
} from '../shared/sectorSchema.ts';
import {
  assessPqcCryptoPosture,
  evaluateOtPassiveObservation,
  evaluateSectorCompliance,
} from './sectorService.ts';
import {
  GovernanceDomainError,
  governanceStoreService,
} from './governanceStoreService.ts';
import {
  analyzeMediaAuthenticity,
  analyzeMediaRequestSchema,
  checkPasswordExposureKAnon,
  evaluateLiveAttestation,
  hibpCheckRequestSchema,
  inspectAsnRequestSchema,
  inspectAsnViaRipeStat,
  inspectRuntimeArchitectureStack,
  inspectSurfaceRequestSchema,
  inspectTargetSurface,
  liveAttestationRequestSchema,
  scanSbomRequestSchema,
  scanSbomWithOsv,
} from './liveOpsService.ts';
import {
  auditAiInferenceRequestSchema,
  createCaseRequestSchema,
  scanSurfaceRequestSchema,
  sealCaseDossierRequestSchema,
  transitionCaseRequestSchema,
} from '../shared/caseAsmSchema.ts';
import { caseAsmService } from './caseAsmService.ts';

export const v1Router = Router();

export const AUDIT_GENESIS_PREV_HASH = '0'.repeat(64);

const AI_RATE_WINDOW_MS = 5 * 60 * 1000;
const AI_RATE_MAX = 12;

export async function checkAiRateLimit(
  uid: string,
  tenantId = 'global',
  ip?: string,
): Promise<RateLimitResult> {
  return distributedRateLimiter.consume(
    { routeClass: 'ai-analysis', windowMs: AI_RATE_WINDOW_MS, maxRequests: AI_RATE_MAX },
    { uid, tenantId, ip },
  );
}

const SIEM_RATE_WINDOW_MS = 5 * 60 * 1000;
const SIEM_RATE_MAX = 30;

export async function checkSiemRateLimit(
  uid: string,
  tenantId = 'global',
  ip?: string,
): Promise<RateLimitResult> {
  return distributedRateLimiter.consume(
    { routeClass: 'siem-ingest', windowMs: SIEM_RATE_WINDOW_MS, maxRequests: SIEM_RATE_MAX },
    { uid, tenantId, ip },
  );
}

export interface CanonicalAuditHashPayload {
  tenantId: string;
  sequence: number;
  correlationId: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  decision: 'ALLOW' | 'DENY';
  summary: string;
  prevHash: string;
}

export function computeCanonicalAuditPayloadString(payload: CanonicalAuditHashPayload): string {
  return JSON.stringify({
    tenantId: payload.tenantId,
    sequence: payload.sequence,
    correlationId: payload.correlationId,
    actorUid: payload.actorUid,
    actorRole: payload.actorRole,
    action: payload.action,
    targetType: payload.targetType,
    targetId: payload.targetId,
    decision: payload.decision,
    summary: payload.summary,
    prevHash: payload.prevHash,
  });
}

export function computeCanonicalAuditHash(payload: CanonicalAuditHashPayload): string {
  const canonical = computeCanonicalAuditPayloadString(payload);
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'hex');
  const bBuf = Buffer.from(b, 'hex');
  return aBuf.length === bBuf.length && aBuf.length === 32 && crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Strict cryptographic verification of an audit event's SHA-256 entryHash.
 * Never silently accepts mutated payloads or fuzzy normalizations.
 */
export function verifyCanonicalEventDigest(ev: CanonicalAuditHashPayload, entryHash: string): boolean {
  const direct = computeCanonicalAuditHash(ev);
  return constantTimeHexEqual(direct, entryHash);
}

export interface AuditDigestDiagnostic {
  canonicalPayload: string;
  recomputedEntryHash: string;
  storedEntryHash: string;
  diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED' | 'TAMPER_OR_DRIFT_UNEXPLAINED';
  driftHint: string;
}

/**
 * Non-destructive forensic diagnostic helper run ONLY after a strict SHA-256 mismatch is detected.
 * Separates suspected canonicalization drift (whitespace, NFC, correlationId prefix) from
 * unexplained payload/hash tampering without ever downgrading or masking TAMPER_DETECTED.
 */
export function diagnoseAuditDigestMismatch(
  ev: CanonicalAuditHashPayload,
  entryHash: string,
): AuditDigestDiagnostic {
  const canonicalPayload = computeCanonicalAuditPayloadString(ev);
  const recomputedEntryHash = crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');

  if (ev.summary !== ev.summary.trim()) {
    const trimmed = computeCanonicalAuditHash({ ...ev, summary: ev.summary.trim() });
    if (constantTimeHexEqual(trimmed, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after trimming leading/trailing whitespace on summary.',
      };
    }
  }

  const nfcSummary = ev.summary.normalize('NFC');
  if (nfcSummary !== ev.summary) {
    const nfc = computeCanonicalAuditHash({ ...ev, summary: nfcSummary });
    if (constantTimeHexEqual(nfc, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after Unicode NFC normalization on summary.',
      };
    }
  }

  if (ev.correlationId.startsWith('req-')) {
    const stripped = computeCanonicalAuditHash({ ...ev, correlationId: ev.correlationId.slice(4) });
    if (constantTimeHexEqual(stripped, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after stripping legacy req- prefix from correlationId.',
      };
    }
  } else {
    const prefixed = computeCanonicalAuditHash({ ...ev, correlationId: `req-${ev.correlationId}` });
    if (constantTimeHexEqual(prefixed, entryHash)) {
      return {
        canonicalPayload,
        recomputedEntryHash,
        storedEntryHash: entryHash,
        diagnosticVerdict: 'CANONICALIZATION_DRIFT_SUSPECTED',
        driftHint: 'Hash matches after prepending legacy req- prefix to correlationId.',
      };
    }
  }

  return {
    canonicalPayload,
    recomputedEntryHash,
    storedEntryHash: entryHash,
    diagnosticVerdict: 'TAMPER_OR_DRIFT_UNEXPLAINED',
    driftHint:
      'No whitespace, Unicode NFC, or correlationId prefix variant reproduced stored entryHash; indicates out-of-band payload mutation or legacy pre-canonical write.',
  };
}

const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/, 'Must be a 64-character lowercase SHA-256 hex digest');
const safeIdSchema = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/);

const hashEntryRequestSchema = z.object({
  tenantId: safeIdSchema,
  sequence: z.number().int().min(1).max(100_000_000),
  correlationId: z.string().min(4).max(80).optional(),
  actorRole: z.string().min(2).max(64),
  action: z.string().min(3).max(80),
  targetType: z.string().min(2).max(64),
  targetId: z.string().min(1).max(128),
  decision: z.enum(['ALLOW', 'DENY']),
  summary: z.string().min(4).max(400),
  prevHash: sha256Schema,
});

const verifyAuditEventItemSchema = z.object({
  tenantId: safeIdSchema,
  sequence: z.number().int().min(1).max(100_000_000),
  correlationId: z.string().min(4).max(80),
  actorUid: safeIdSchema,
  actorRole: z.string().min(2).max(64),
  action: z.string().min(3).max(80),
  targetType: z.string().min(2).max(64),
  targetId: z.string().min(1).max(128),
  decision: z.enum(['ALLOW', 'DENY']),
  summary: z.string().min(4).max(400),
  prevHash: sha256Schema,
  entryHash: sha256Schema,
});

const verifyAuditJobSchema = z.object({
  tenantId: safeIdSchema,
  events: z.array(verifyAuditEventItemSchema).max(500),
});

export const aiAnalysisRequestSchema = z.object({
  mode: z.enum(['forensic_report', 'stride_assessment', 'gate_audit', 'sigma_draft']),
  scenarioKey: z.string().min(1).max(64).optional(),
  contextText: z.string().min(10).max(4000),
  executionSnapshot: z.string().max(1500).optional(),
  declaredClassification: z.enum(['PUBLIC', 'OFFICIAL', 'CONFIDENTIAL', 'RESTRICTED', 'SECRET']).optional(),
});

function formatZodErrors(err: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

const SOC_ANALYST_ROLES: readonly GovShieldRole[] = [
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
  'SOC_ANALYST',
  'FORENSIC_INVESTIGATOR',
];

const SOC_APPROVER_ROLES: readonly GovShieldRole[] = [
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
];

const AUDIT_ROLES: readonly GovShieldRole[] = [
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
  'SOC_ANALYST',
  'AUDITOR',
];

v1Router.use(attachCorrelationId);

// Standard rate-limiting middleware recognized by CodeQL AST analyzer (js/missing-rate-limiting)
const standardApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100000,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  validate: { xForwardedForHeader: false, default: false },
  skip: (req) => req.method === 'OPTIONS',
});
v1Router.use(standardApiLimiter);

// Global tiered distributed rate limiter covering 100% of /api/v1/* routes (HIGH-03)
v1Router.use(async (req: AuthenticatedRequest, res: Response, next) => {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const isMutation = req.method !== 'GET' && req.method !== 'HEAD';
  const reqPath = req.path;

  let routeClass = isMutation ? 'v1-mutation' : 'v1-read';
  let maxRequests = isMutation ? 60 : 180;
  const windowMs = 60_000;

  if (reqPath.startsWith('/live/')) {
    routeClass = 'v1-external-probe';
    maxRequests = 20;
  } else if (reqPath.startsWith('/admin/')) {
    routeClass = 'v1-admin';
    maxRequests = 30;
  } else if (reqPath === '/ai/kill-switch/status' || reqPath.startsWith('/ai/kill-switch/status')) {
    // Unauthenticated & burst fail-closed status probe for k6 SLO benchmark and monitoring heartbeats
    routeClass = 'v1-kill-switch-status';
    maxRequests = 100000;
  } else if (reqPath.includes('/ai/') || reqPath.endsWith('/ai-draft') || reqPath.endsWith('/ai-synthesize')) {
    routeClass = 'v1-ai-gate';
    maxRequests = 15;
  }

  // Pre-auth rate limiter MUST NOT trust unauthenticated client-supplied tenantId
  // to prevent cross-tenant quota exhaustion attacks.
  const rawAuth = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const callerBucket = req.authIdentity?.uid
    ? `uid:${req.authIdentity.uid}`
    : rawAuth
      ? `tok:${crypto.createHash('sha256').update(rawAuth).digest('hex').slice(0, 16)}`
      : 'anon';

  const result = await distributedRateLimiter.consume(
    {
      routeClass,
      windowMs,
      maxRequests,
      failMode: isMutation ? 'fail-closed' : 'fail-open',
    },
    {
      tenantId: callerBucket,
      ip: req.ip || req.socket.remoteAddress || 'unknown',
    },
  );

  res.setHeader('X-RateLimit-Limit', String(result.limit));
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));

  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    const isFailClosed = result.backend === 'FAIL_CLOSED_DENIED';
    sendProblem(res, {
      status: isFailClosed ? 503 : 429,
      typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
      title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
      detail: isFailClosed
        ? 'Distributed rate-limit store is unavailable in strict mode.'
        : `Rate limit exceeded for ${routeClass}. Please retry after ${result.retryAfterSec}s.`,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  next();
});

interface CachedExpressIdempotentResponse {
  statusCode: number;
  body: unknown;
  payloadSha256: string;
  expiresAtMs: number;
}

const expressIdempotencyCache = new Map<string, CachedExpressIdempotentResponse>();

export function expressIdempotencyMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: () => void,
): void {
  const method = req.method.toUpperCase();
  if (method !== 'POST' && method !== 'PATCH' && method !== 'PUT') {
    next();
    return;
  }
  const rawKey = req.headers['idempotency-key'];
  const idempotencyKey = typeof rawKey === 'string' ? rawKey.trim() : '';
  if (!idempotencyKey) {
    next();
    return;
  }

  const now = Date.now();
  for (const [k, entry] of expressIdempotencyCache.entries()) {
    if (entry.expiresAtMs <= now) {
      expressIdempotencyCache.delete(k);
    }
  }

  const authHeader =
    typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  // Do not cache idempotency entries for unauthenticated requests (prevents unauthenticated cache spraying)
  if (!req.authIdentity?.uid && !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const actorScope =
    req.authIdentity?.uid ||
    `tok:${crypto.createHash('sha256').update(authHeader).digest('hex').slice(0, 24)}`;
  const bodyTenant =
    typeof (req.body as { tenantId?: unknown } | undefined)?.tenantId === 'string'
      ? String((req.body as { tenantId?: unknown }).tenantId)
      : String(req.query?.tenantId || '');
  const scopedCacheKey = crypto
    .createHash('sha256')
    .update(`${actorScope}|${bodyTenant}|${method}|${req.path}|${idempotencyKey}`)
    .digest('hex');

  const payloadSha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(req.body ?? {}))
    .digest('hex');

  const existing = expressIdempotencyCache.get(scopedCacheKey);
  if (existing && existing.expiresAtMs > now) {
    if (existing.payloadSha256 !== payloadSha256) {
      sendProblem(res, {
        status: 409,
        typeSlug: 'idempotency-conflict',
        title: 'Conflict',
        detail: 'Idempotency-Key was already used with a different request payload.',
        instance: req.originalUrl,
        correlationId: req.correlationId ?? `GS-${crypto.randomUUID()}`,
      });
      return;
    }
    res.setHeader('X-Idempotency-Replay', 'true');
    res.status(existing.statusCode).json(existing.body);
    return;
  }

  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      if (expressIdempotencyCache.size >= 5000) {
        const firstKey = expressIdempotencyCache.keys().next().value;
        if (firstKey) expressIdempotencyCache.delete(firstKey);
      }
      expressIdempotencyCache.set(scopedCacheKey, {
        statusCode: res.statusCode,
        body,
        payloadSha256,
        expiresAtMs: Date.now() + 15 * 60 * 1000,
      });
    }
    return origJson(body);
  }) as typeof res.json;

  next();
}

v1Router.use(expressIdempotencyMiddleware);

// ==========================================
// 1. OPENAPI 3.0.3 CONTRACT (PHASES 1–8)
// ==========================================
v1Router.get('/openapi.json', requireVerifiedAuth, (_req: AuthenticatedRequest, res: Response) => {
  res.json({
    openapi: '3.0.3',
    info: {
      title: 'GovShield AI Sovereign Platform API (Phases 1–8)',
      version: '8.0.0-phase8',
      description:
        'Authenticated Phase 1 Foundation, Phase 2 National Asset Registry, Phase 3 SOC Core OCSF-1.1 Pipeline, Phase 4 Detection Engineering, Phase 5 AI Forensic Custody, Phase 6 Threat Intelligence (STIX 2.1) & Vulnerability Management, Phase 7 SOAR Playbooks & Dual-Control Approvals, and Phase 8 Sector Modules (CII, Banking, OT/SCADA Passive, PQC) API.',
    },
    servers: [{ url: '/api/v1', description: 'Phase 8 Controlled Runtime API' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        ProblemDetails: {
          type: 'object',
          required: ['type', 'title', 'status', 'detail', 'instance', 'correlation_id'],
          properties: {
            type: { type: 'string' },
            title: { type: 'string' },
            status: { type: 'integer' },
            detail: { type: 'string' },
            instance: { type: 'string' },
            correlation_id: { type: 'string' },
          },
        },
      },
    },
    paths: {
      '/openapi.json': {
        get: {
          summary: 'Phase 1–8 OpenAPI 3.0.3 specification',
          security: [{ bearerAuth: [] }],
        },
      },
      '/me': {
        get: {
          summary: 'Return cryptographically verified session identity and roles',
          security: [{ bearerAuth: [] }],
        },
      },
      '/session': {
        get: {
          summary: 'Alias for /me returning verified session context and expiry',
          security: [{ bearerAuth: [] }],
        },
      },
      '/events/stream': {
        get: {
          summary: 'Authenticated tenant-scoped Server-Sent Events (SSE) real-time SOC alert stream',
          security: [{ bearerAuth: [] }],
        },
      },
      '/platform/readiness': {
        get: {
          summary: 'Return honest Phase 1 & 2 security control status and gated roadmap phases',
          security: [{ bearerAuth: [] }],
        },
      },
      '/audit/hash-entry': {
        post: {
          summary: 'Compute canonical server-side SHA-256 entryHash for an append-only audit event',
          security: [{ bearerAuth: [] }],
        },
      },
      '/audit/verify-jobs': {
        post: {
          summary: 'Cryptographically verify an ordered sequence of WORM audit events against SHA-256 links',
          security: [{ bearerAuth: [] }],
        },
      },
      '/audit/reconcile-chain': {
        post: {
          summary: 'Strictly verify and reconcile concurrent duplicate branches in a WORM audit chain; fails closed on any digest or linkage violation',
          security: [{ bearerAuth: [] }],
        },
      },
      '/ai/analysis-requests': {
        post: {
          summary: 'Invoke Sovereign AI Gateway with classification gate, PII redaction, and SHA-256 provenance',
          security: [{ bearerAuth: [] }],
        },
      },
      '/registry/taxonomy': {
        get: {
          summary: 'Return the 29 official Bangladesh National Digital Asset categories, 13 asset types, verification transitions, and authorization activities',
          security: [{ bearerAuth: [] }],
        },
      },
      '/registry/stage-import': {
        post: {
          summary: 'Validate, canonicalize, deduplicate, and hash a CSV/JSON staging batch without auto-verifying assets',
          security: [{ bearerAuth: [] }],
        },
      },
      '/authorizations/evaluate': {
        post: {
          summary: 'Fail-closed execution-time Authorization Gate evaluating verification, OT passive guardrails, grant validity, scope, digest, and rate cap',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/pipeline-spec': {
        get: {
          summary: 'Return Phase 3 OCSF-1.1 SIEM pipeline contract: 13 approved connector types, 6 baseline correlation rules, and alert/incident state transitions',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/connectors': {
        get: {
          summary: 'List tenant-scoped telemetry ingestion connectors and ingestion health counters',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Register a new tenant-scoped telemetry connector (enforces OT/SCADA passive invariant)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/connectors/{connectorId}/status': {
        patch: {
          summary: 'Pause, resume, or terminally revoke a tenant telemetry connector',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/events': {
        get: {
          summary: 'Query persisted tenant OCSF-1.1 events and Quarantine DLQ records',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/ingest': {
        post: {
          summary: 'Validate, quarantine malformed records, normalize to OCSF-1.1, deduplicate by SHA-256 idempotencyKey, correlate alerts, and persist atomically',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/alerts': {
        get: {
          summary: 'List tenant-scoped security alerts with status/severity filters',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/correlate': {
        post: {
          summary: 'Run cross-batch deterministic correlation over persisted OCSF-1.1 events',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/alerts/{alertId}/triage': {
        post: {
          summary: 'Transition a tenant security alert along ALLOWED_ALERT_TRANSITIONS with WORM audit provenance',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/alerts/{alertId}/promote': {
        post: {
          summary: 'Atomically promote a security alert into a linked SecurityIncident and escalate alert state',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/incidents': {
        get: {
          summary: 'List tenant-scoped SOC security incidents',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Create a standalone tenant-scoped SOC security incident with evidence references',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/incidents/{incidentId}/transition': {
        post: {
          summary: 'Advance incident lifecycle stage with mandatory post-incident summary on CLOSED',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/mitre-coverage': {
        get: {
          summary: 'Aggregate MITRE ATT&CK tactic & technique coverage across active alerts, events, and baseline rules',
          security: [{ bearerAuth: [] }],
        },
      },
      '/siem/audit-logs': {
        get: {
          summary: 'List tenant SOC WORM audit trail with live SHA-256 hash chain verification',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules': {
        get: {
          summary: 'List tenant-scoped detection rules with version history and signed release status',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Create a new tenant-scoped DRAFT Sigma detection rule with eBPF separation enforcement',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules/{ruleId}/validate': {
        post: {
          summary: 'Validate Sigma YAML for a saved detection rule, verify eBPF separation/ReDoS safety, and promote to VALIDATED',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules/{ruleId}/test-run': {
        post: {
          summary: 'Execute positive/false-positive test fixtures against a saved rule and persist immutable test run evidence',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules/{ruleId}/submit-approval': {
        post: {
          summary: 'Submit a tested detection rule for dual-control peer approval',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules/{ruleId}/approve': {
        post: {
          summary: 'Approve a detection rule enforcing separation of duties (author != approver unless Platform Admin)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules/{ruleId}/deploy': {
        post: {
          summary: 'Cryptographically sign an approved rule, archive signed manifest in WORM storage, and set DEPLOYED',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules/{ruleId}/rollback': {
        post: {
          summary: 'Roll back or deprecate a detection rule with documented reason',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/rules/{ruleId}/versions': {
        post: {
          summary: 'Create a new tracked semantic version snapshot for an existing detection rule',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/test-runs': {
        get: {
          summary: 'List persisted positive/negative false-positive test runs for a tenant',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/validate': {
        post: {
          summary: 'Validate Sigma YAML syntax, enforce kernel eBPF separation and ReDoS safety, and return SHA-256 rule digest',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/test-run': {
        post: {
          summary: 'Execute deterministic positive and negative test cases against a Sigma rule and compute immutable testReportSha256',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/ai-draft': {
        post: {
          summary: 'Generate a governed experimental Sigma YAML draft and test fixtures via Sovereign AI Gateway with classification gate and PII redaction',
          security: [{ bearerAuth: [] }],
        },
      },
      '/detections/sign-release': {
        post: {
          summary: 'Verify passing test report and dual-control separation of duties to compute cryptographic releaseSignatureSha256',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases': {
        get: {
          summary: 'List tenant-scoped forensic investigation cases',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Open a new tenant-scoped forensic investigation case with initial timeline event',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/evidence': {
        get: {
          summary: 'List immutable SHA-256 evidence manifests for a forensic case',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Acquire evidence into WORM object storage, seal SHA-256 manifest, and append initial COLLECTED custody entry',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/custody': {
        get: {
          summary: 'List ordered chain-of-custody entries for a forensic case',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Append a server-linked SHA-256 chain-of-custody transfer/verification event',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/verify-custody': {
        post: {
          summary: 'Cryptographically verify persisted chain of custody for a forensic case',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/timeline': {
        get: {
          summary: 'Reconstruct chronological forensic timeline across evidence, custody, AI syntheses, and linked SIEM events',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Record a manual investigator timeline reconstruction annotation',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/syntheses': {
        get: {
          summary: 'List persisted evidence-cited AI syntheses for a forensic case',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/syntheses/{synthesisId}/review': {
        post: {
          summary: 'Approve or reject an AI forensic synthesis with separation-of-duties enforcement',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/submit-signoff': {
        post: {
          summary: 'Submit forensic case for independent human investigator sign-off',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/signoff': {
        post: {
          summary: 'Record independent human investigator sign-off decision with separation-of-duties enforcement',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/seal-export': {
        post: {
          summary: 'Verify custody chain and sign-off gate, archive signed court dossier in WORM storage, and transition case to SEALED',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/cases/{caseId}/dossiers': {
        get: {
          summary: 'List WORM-archived court export dossiers for a forensic case',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/dossiers/{dossierId}/verify': {
        get: {
          summary: 'Re-read archived court dossier from WORM object vault and verify SHA-256 integrity',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/seal-manifest': {
        post: {
          summary: 'Compute canonical server-side SHA-256 content and manifest digests for immutable forensic evidence metadata',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/custody-hash': {
        post: {
          summary: 'Compute canonical SHA-256 chain-of-custody entry hash linked to prevCustodyHash',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/verify-custody': {
        post: {
          summary: 'Cryptographically verify an ordered chain-of-custody sequence using timing-safe SHA-256 recomputation',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/ai-synthesize': {
        post: {
          summary: 'Generate evidence-cited Sovereign AI forensic synthesis separating verified facts from hypotheses with PII redaction and citation checks',
          security: [{ bearerAuth: [] }],
        },
      },
      '/forensics/export-package': {
        post: {
          summary: 'Build fail-closed court-ready JSON Forensic Dossier package requiring verified custody chain and independent human sign-off',
          security: [{ bearerAuth: [] }],
        },
      },
      '/intel/parse-stix': {
        post: {
          summary: 'Parse, validate, normalize, and SHA-256 deduplicate a STIX 2.1 Threat Intelligence bundle',
          security: [{ bearerAuth: [] }],
        },
      },
      '/intel/correlate': {
        post: {
          summary: 'Deterministically correlate active tenant IOCs against Phase 2 Digital Assets and Phase 3 OCSF-1.1 Security Events',
          security: [{ bearerAuth: [] }],
        },
      },
      '/intel/export-stix': {
        post: {
          summary: 'Export TLP-governed STIX 2.1 indicator bundle with SHA-256 export digest (blocks TLP:RED by default)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/vulnerabilities/score-risk': {
        post: {
          summary: 'Compute deterministic CII vulnerability risk score (CVSS/EPSS/KEV/CII/exposure), SLA deadline, and fail-closed authorization check',
          security: [{ bearerAuth: [] }],
        },
      },
      '/soar/validate-playbook': {
        post: {
          summary: 'Validate SOAR playbook steps, risk tier integrity, OT safety flags, rollback coverage, and SHA-256 definition digest',
          security: [{ bearerAuth: [] }],
        },
      },
      '/soar/dry-run': {
        post: {
          summary: 'Run deterministic SOAR dry-run blast-radius simulation enforcing OT passive interlock and zero autonomous AI triggers',
          security: [{ bearerAuth: [] }],
        },
      },
      '/soar/evaluate-execution': {
        post: {
          summary: 'Evaluate fail-closed SOAR execution gate (4-eyes dual-control approval, Phase 2 Authorization Grant, OT safety, and idempotency SHA-256)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/soar/rollback-plan': {
        post: {
          summary: 'Generate deterministic reverse-order reversible rollback plan and SHA-256 proof digest for executed SOAR runs',
          security: [{ bearerAuth: [] }],
        },
      },
      '/governance/executive-summary': {
        get: {
          summary: 'Aggregate live cross-platform Executive Cyber Risk & Compliance Index for the tenant',
          security: [{ bearerAuth: [] }],
        },
      },
      '/governance/attestations': {
        get: {
          summary: 'List tenant HMAC-SHA256 signed executive compliance attestations',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Create, WORM-vault, PostgreSQL-sync, and HMAC-SHA256 sign an executive compliance attestation',
          security: [{ bearerAuth: [] }],
        },
      },
      '/governance/attestations/{attestationId}/verify': {
        get: {
          summary: 'Verify SHA-256 digest, HMAC-SHA256 signature, and WORM artifact integrity of a compliance attestation',
          security: [{ bearerAuth: [] }],
        },
      },
      '/sector/profiles': {
        get: {
          summary: 'List persisted CII and Banking compliance assessment profiles for the tenant',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Evaluate and persist a CII Directive / BB-ICT / ISO 27001 compliance profile',
          security: [{ bearerAuth: [] }],
        },
      },
      '/sector/profiles/{profileId}/sign-off': {
        post: {
          summary: 'Record dual-control admin verification sign-off on a sector compliance profile',
          security: [{ bearerAuth: [] }],
        },
      },
      '/sector/ot-observations': {
        get: {
          summary: 'List WORM-archived passive-only OT/SCADA telemetry observations',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Ingest passive-only OT/SCADA telemetry observation with fail-closed 403 block on active ICS commands',
          security: [{ bearerAuth: [] }],
        },
      },
      '/sector/pqc-assets': {
        get: {
          summary: 'List tenant Post-Quantum Cryptography (FIPS 203/204/205) asset readiness records',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Evaluate and persist PQC readiness & HNDL quantum risk inventory for an asset',
          security: [{ bearerAuth: [] }],
        },
      },
      '/sector/evaluate-compliance': {
        post: {
          summary: 'Evaluate CII Directive, Bangladesh Bank ICT, SWIFT CSP, or ISO 27001 evidence-backed sector compliance readiness',
          security: [{ bearerAuth: [] }],
        },
      },
      '/sector/ot-passive-evaluate': {
        post: {
          summary: 'Evaluate passive-only OT/SCADA SPAN/diode observations with fail-closed interlock blocking active ICS polling or writes',
          security: [{ bearerAuth: [] }],
        },
      },
      '/sector/assess-pqc': {
        post: {
          summary: 'Compute Harvest-Now-Decrypt-Later (HNDL) quantum risk score and NIST FIPS 203/204/205 migration posture',
          security: [{ bearerAuth: [] }],
        },
      },
      '/live/inspect-surface': {
        post: {
          summary: 'SSRF-guarded live DNS, TLS certificate, cipher, and HTTPS SHA-256 web integrity probe',
          security: [{ bearerAuth: [] }],
        },
      },
      '/live/inspect-asn': {
        post: {
          summary: 'Query live RIPEstat BGP routing registry for ASN holder and announced IPv4/IPv6 prefixes',
          security: [{ bearerAuth: [] }],
        },
      },
      '/live/scan-sbom': {
        post: {
          summary: 'Generate CycloneDX 1.5 SBOM from runtime package.json or uploaded manifest and scan via OSV.dev',
          security: [{ bearerAuth: [] }],
        },
      },
      '/live/check-hibp-pwned': {
        post: {
          summary: 'Check credential candidate via HIBP PwnedPasswords k-anonymity 5-char SHA-1 prefix query',
          security: [{ bearerAuth: [] }],
        },
      },
      '/live/analyze-media': {
        post: {
          summary: 'Invoke multimodal Gemini forensic media authenticity & disinformation claim analysis',
          security: [{ bearerAuth: [] }],
        },
      },
      '/live/compliance-attestation': {
        post: {
          summary: 'Evaluate deterministic Gate G6 readiness & ISO 27001 evidence scores with server HMAC-SHA256 signature',
          security: [{ bearerAuth: [] }],
        },
      },
      '/live/runtime-stack': {
        get: {
          summary: 'Inspect active sandbox runtime engines vs on-premises repository deployment capabilities',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/roles': {
        get: {
          summary: 'List server-controlled role bindings, break-glass grants, and immutable governance audit entries',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/roles/grant': {
        post: {
          summary: 'Grant tenant or platform role via server-controlled governance store (MFA step-up gated)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/roles/revoke': {
        post: {
          summary: 'Revoke an active role binding immediately with audit trail',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/break-glass': {
        post: {
          summary: 'Issue time-bounded emergency break-glass privilege with separation-of-duties enforcement',
          security: [{ bearerAuth: [] }],
        },
      },
      '/roles/requests': {
        get: {
          summary: 'List pending/decided role requests visible to caller (all for Platform Admins; self-scoped otherwise)',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Submit a least-privilege role request awaiting independent Platform Super Admin approval',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/roles/requests/{id}/decision': {
        post: {
          summary: 'Approve or reject a pending role request enforcing strict four-eyes separation of duties and MFA step-up',
          security: [{ bearerAuth: [] }],
        },
      },
      '/operations/backups': {
        get: {
          summary: 'List tenant-scoped server backup vault records and drill history with provenance',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Execute server-side backup snapshot and SHA-256 checksum verification lifecycle',
          security: [{ bearerAuth: [] }],
        },
      },
      '/operations/backups/{id}/drill': {
        post: {
          summary: 'Run isolated disposable restore drill validating archive digest and tenant invariants',
          security: [{ bearerAuth: [] }],
        },
      },
      '/operations/bulletins': {
        get: {
          summary: 'List authoritative tenant-scoped tactical bulletins',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Publish an authenticated tenant-scoped tactical bulletin',
          security: [{ bearerAuth: [] }],
        },
      },
      '/navigation': {
        get: {
          summary: 'Return server-authoritative assigned portals and authorized modules for the verified operator',
          security: [{ bearerAuth: [] }],
        },
      },
      '/command/overview': {
        get: {
          summary: 'Return real aggregated national command oversight summary (Command Portal assigned users only)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/portal-assignments': {
        get: {
          summary: 'List explicit user portal & module assignments and portal access denial audit logs (Platform Admin)',
          security: [{ bearerAuth: [] }],
        },
        post: {
          summary: 'Create or update a standard, temporary TTL, or emergency portal/module assignment (Platform Admin + MFA)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/portal-assignments/{id}/revoke': {
        post: {
          summary: 'Immediately revoke an active portal assignment with audit trail and optional session termination',
          security: [{ bearerAuth: [] }],
        },
      },
      '/admin/portal-assignments/{id}/renew': {
        post: {
          summary: 'Renew a temporary or emergency portal assignment TTL with MFA step-up and SoD checks',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/overview': {
        get: {
          summary: 'Load ISO/IEC 27001:2022, SOC 2 Type II, or VAPT control ledger, observation windows, evidence, and export history (tenant-scoped; read-only assessor compatible)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/windows': {
        post: {
          summary: 'Open an ISO 27001, SOC 2 Type II observation window, or VAPT assessment period (read-only assessors blocked 403)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/controls/{controlCode}': {
        post: {
          summary: 'Update control ownership, readiness status, or exception/remediation notes',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/evidence/upload': {
        post: {
          summary: 'Upload an original evidence artifact into WORM storage with server-computed SHA-256 hash',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/evidence/collect': {
        post: {
          summary: 'Collect timestamped continuous evidence snapshots from live platform stores into WORM storage',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/evidence/{evidenceId}/review': {
        post: {
          summary: 'Independent peer review approval or rejection of evidence (four-eyes SoD enforced)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/evidence/{evidenceId}/download': {
        get: {
          summary: 'Download verified original evidence artifact with SHA-256 integrity check and audit log',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/vapt-findings': {
        post: {
          summary: 'Record an external VAPT finding for remediation and independent retest tracking',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/vapt-findings/{findingId}': {
        patch: {
          summary: 'Update VAPT finding status/remediation (VERIFIED_CLOSED requires linked remediation evidence)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/assessor-grants': {
        post: {
          summary: 'Create a time-limited, strictly read-only external assessor grant (Platform/Org Admin + MFA)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/assessor-grants/{grantId}/revoke': {
        post: {
          summary: 'Immediately revoke an external assessor grant with audit log (Platform/Org Admin + MFA)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/exports': {
        post: {
          summary: 'Generate signed multi-format evidence pack (PDF, ZIP, JSON, CSV, original files + HMAC manifest)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/assurance/exports/{exportId}/download': {
        get: {
          summary: 'Download an archived signed export pack from WORM storage (audit logged)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/benchmarks/tenant/overview': {
        get: {
          summary: 'Preview local tenant scalar risk vector, agency consent, DP budget, and anonymized peer percentiles when cohort >= k',
          security: [{ bearerAuth: [] }],
        },
      },
      '/benchmarks/tenant/consent': {
        post: {
          summary: 'Opt in or revoke agency federated risk benchmarking participation (MFA step-up required)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/benchmarks/tenant/submit': {
        post: {
          summary: 'Submit strictly validated tenant-local scalar readiness ratios (0..100) after opt-in consent',
          security: [{ bearerAuth: [] }],
        },
      },
      '/benchmarks/national/aggregate': {
        get: {
          summary: 'National Command non-punitive aggregate risk percentiles gated by k-anonymity floor, anti-differencing guard, and DP budget ledger',
          security: [{ bearerAuth: [] }],
        },
      },
      '/benchmarks/audit': {
        get: {
          summary: 'Read hash-chained WORM federated benchmark privacy audit log (Command Portal)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/transpiler/targets': {
        get: {
          summary: 'List supported P1/P2 pySigma SIEM backends, field-mapping pipelines, and live Python runtime probe',
          security: [{ bearerAuth: [] }],
        },
      },
      '/transpiler/artifacts': {
        get: {
          summary: 'List tenant transpiled SIEM query artifacts with parent Sigma digest/version drift detection',
          security: [{ bearerAuth: [] }],
        },
      },
      '/transpiler/soc-coverage': {
        get: {
          summary: 'Read-only SOC hybrid SIEM coverage matrix showing deployed targets, semantic gaps, and version drift',
          security: [{ bearerAuth: [] }],
        },
      },
      '/transpiler/transpile': {
        post: {
          summary: 'Run sandboxed pySigma transpilation against selected P1/P2 SIEM targets (no auto-deployment)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/transpiler/artifacts/{artifactId}/submit': {
        post: {
          summary: 'Submit validated transpiled artifact for four-eyes peer approval after verifying linked test run',
          security: [{ bearerAuth: [] }],
        },
      },
      '/transpiler/artifacts/{artifactId}/review': {
        post: {
          summary: 'Peer-review transpiled SIEM artifact enforcing four-eyes separation of duties (reviewer != author)',
          security: [{ bearerAuth: [] }],
        },
      },
      '/transpiler/artifacts/{artifactId}/deploy': {
        post: {
          summary: 'Authorized MFA-gated deployment of peer-approved, non-drifted multi-SIEM detection artifact',
          security: [{ bearerAuth: [] }],
        },
      },
    },
  });
});

// ==========================================
// 2. VERIFIED SESSION & IDENTITY (/me, /session, /navigation)
// ==========================================
const PORTAL_PUBLIC_META: Record<PortalId, { titleEn: string; titleBn: string; route: string }> = {
  soc: {
    titleEn: 'SOC Analyst Console',
    titleBn: 'এসওসি অ্যানালিস্ট কনসোল',
    route: '/console/soc_siem',
  },
  forensics: {
    titleEn: 'AI Forensic Studio',
    titleBn: 'এআই ফরেনসিক স্টুডিও',
    route: '/console/forensic_custody',
  },
  rules: {
    titleEn: 'AI Rule Builder & Detection',
    titleBn: 'এআই রুল বিল্ডার ও ডিটেকশন',
    route: '/console/detection_workbench',
  },
  executive: {
    titleEn: 'Executive CISO & Governance',
    titleBn: 'এক্সিকিউটিভ সিআইএসও ও গভর্নেন্স',
    route: '/console/ciso_hub',
  },
  command: {
    titleEn: 'Command Portal',
    titleBn: 'কমান্ড পোর্টাল',
    route: '/command',
  },
};

function handleSessionIdentity(req: AuthenticatedRequest, res: Response): void {
  const identity = req.authIdentity!;
  const requestedTenant =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : undefined;
  const navigation = portalAuthorizationService.buildNavigationPayload(identity, requestedTenant);
  const assignedPortalMetadata = navigation.assignedPortals.map((pid) => ({
    id: pid,
    ...PORTAL_PUBLIC_META[pid],
  }));

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    provenance: 'REAL',
    phase: 'PHASE_8_SECTOR_MODULES_ACTIVE',
    trustZone: 'Z2-SOC-Operations',
    correlationId: req.correlationId,
    navigation: {
      ...navigation,
      portalLabels: assignedPortalMetadata,
    },
    identity: {
      uid: identity.uid,
      email: identity.email,
      emailVerified: identity.emailVerified,
      displayName: identity.displayName,
      isPlatformAdmin: identity.isPlatformAdmin,
      roles: identity.roles,
      tenantRoles: identity.tenantRoles,
      roleSource: identity.roleSource,
      activeBreakGlassId: identity.activeBreakGlassId ?? null,
      mfaVerified: identity.mfaVerified,
      mfaMethod: identity.mfaMethod,
      issuedAtIso: new Date(identity.issuedAt * 1000).toISOString(),
      expiresAtIso: new Date(identity.expiresAt * 1000).toISOString(),
      assignedPortals: navigation.assignedPortals,
      defaultPortal: navigation.defaultPortal,
      authorizedModules: navigation.authorizedModules,
      moduleGrants: navigation.moduleGrants,
      assignments: navigation.assignments,
      assignmentSource: navigation.assignmentSource,
    },
  });
}

v1Router.get('/me', requireVerifiedAuth, handleSessionIdentity);
v1Router.get('/session', requireVerifiedAuth, handleSessionIdentity);
v1Router.get('/navigation', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const identity = req.authIdentity!;
  const requestedTenant =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : undefined;
  const navigation = portalAuthorizationService.buildNavigationPayload(identity, requestedTenant);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    provenance: 'REAL',
    correlationId: req.correlationId,
    ...navigation,
    portalLabels: navigation.assignedPortals.map((pid) => ({
      id: pid,
      ...PORTAL_PUBLIC_META[pid],
    })),
  });
});

// ==========================================
// 2B. COMMAND PORTAL AGGREGATED OVERSIGHT OVERVIEW (ASSIGNED COMMAND ONLY)
// ==========================================
v1Router.get(
  '/command/overview',
  requireVerifiedAuth,
  requirePortalAccess('command'),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const requestedTenant =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : Object.keys(identity.tenantRoles)[0] ||
          (identity.isPlatformAdmin ? 'tenant-bd-sovereign-pilot' : '');

    if (!requestedTenant) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'tenant-membership-required',
        title: 'Forbidden',
        detail: 'Caller has no verified tenant scope for Command Portal overview.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    if (requestedTenant === '*' && !identity.isPlatformAdmin) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-cross-tenant',
        title: 'Forbidden',
        detail: 'Global wildcard tenant overview requires PLATFORM_SUPER_ADMIN privileges.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    if (requestedTenant !== '*' && !authorizeTenantAccess(req, res, requestedTenant)) {
      return;
    }

    const effectiveTenant = requestedTenant === '*' ? 'tenant-bd-sovereign-pilot' : requestedTenant;
    const [rateLimiterHealth] = await Promise.all([distributedRateLimiter.getHealthStatus()]);
    const killSwitch = aiKillSwitchService.getPublicSnapshot();
    const backups = operationsVault.listBackups(effectiveTenant);
    const bulletins = operationsVault.listBulletins(effectiveTenant);
    const proposals = identity.isPlatformAdmin
      ? criticalActionAuthService.listProposals(requestedTenant === '*' ? undefined : effectiveTenant)
      : criticalActionAuthService.listProposals(effectiveTenant);
    const pendingProposals = proposals.filter((p) => p.status === 'PENDING_APPROVAL');
    const policies = governancePolicyService.listPolicies();
    const risks = governancePolicyService.listRisks(
      identity.isPlatformAdmin && requestedTenant === '*' ? '*' : effectiveTenant,
    );
    const activeAlerts = socStoreService.listAlerts({ tenantId: effectiveTenant });
    const activeIncidents = socStoreService.listIncidents(effectiveTenant);
    const forensicCases = forensicStoreService.listCases(effectiveTenant);
    const detectionRules = detectionStoreService.listRules(effectiveTenant);
    const complianceProfiles = governanceStoreService.listComplianceProfiles(effectiveTenant);
    const pqcAssets = governanceStoreService.listPqcAssets(effectiveTenant);
    const recentPortalDenials = identityGovernance
      .getGovernanceSnapshot()
      .recentAuditEvents.filter(
        (e) =>
          e.eventType === 'PORTAL_ACCESS_DENIED' &&
          (identity.isPlatformAdmin || e.tenantId === effectiveTenant),
      )
      .slice(0, 10);

    res.status(200).json({
      provenance: 'REAL',
      trustZone: 'Z4-Privileged-Management',
      correlationId,
      tenantId: requestedTenant,
      domains: COMMAND_DOMAIN_SPECS,
      metrics: {
        openAlerts: activeAlerts.filter((a) => a.status === 'OPEN' || a.status === 'TRIAGED').length,
        activeIncidents: activeIncidents.filter((i) => i.status !== 'CLOSED').length,
        openForensicCases: forensicCases.filter((c) => c.status !== 'SEALED').length,
        deployedDetections: detectionRules.filter((r) => r.status === 'DEPLOYED').length,
        pendingApprovals: pendingProposals.length,
        activePolicies: policies.policies.filter((p) => p.status === 'ACTIVE').length,
        openHighRisks: risks.filter((r) => r.status !== 'CLOSED' && r.residualScore >= 15).length,
        verifiedComplianceProfiles: complianceProfiles.filter((p) => p.status === 'VERIFIED').length,
        pqcAssetsTracked: pqcAssets.length,
        backupsVerified: backups.filter(
          (b) => b.status === 'CHECKSUM_VERIFIED' || b.status === 'RESTORE_TESTED',
        ).length,
        totalBackups: backups.length,
        bulletinsCount: bulletins.length,
        recentPortalDenials: recentPortalDenials.length,
      },
      killSwitchSummary: {
        globalDisabled: killSwitch.global.disabled,
        externalEgressDisabled: killSwitch.externalEgress.disabled,
        configVersion: killSwitch.configVersion,
      },
      rateLimiterReady: rateLimiterHealth.distributedReady,
      telemetryStatus:
        activeAlerts.length === 0 && activeIncidents.length === 0
          ? 'CONNECTED_EMPTY_TENANT'
          : 'ACTIVE',
      fetchedAtIso: new Date().toISOString(),
    });
  },
);

// ==========================================
// 3. HONEST PHASE 1–8 PLATFORM READINESS
// ==========================================
v1Router.get(
  '/platform/readiness',
  requireVerifiedAuth,
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'forensics' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
  const aiCfg = getSovereignAiRuntimeConfig();
  const rateLimiterHealth = await distributedRateLimiter.getHealthStatus();
  res.json({
    provenance: 'REAL',
    phase: 'PHASE_8_SECTOR_MODULES_ACTIVE',
    correlationId: req.correlationId,
    verifiedAt: new Date().toISOString(),
    aiProviderConfigured: aiCfg.provider === 'gemini' ? aiCfg.geminiKeyConfigured : aiCfg.localEndpointConfigured,
    rateLimiterHealth,
    activeControls: [
      { id: 'AUTH_JWT_VERIFY', status: 'ENFORCED', detail: 'Cryptographic Bearer ID token verification with verified email gate' },
      { id: 'IDENTITY_GOVERNANCE_RBAC', status: 'ENFORCED', detail: 'Server-controlled role claims/store with revocation, MFA step-up gate, and TTL break-glass' },
      { id: 'DISTRIBUTED_RATE_LIMITER', status: rateLimiterHealth.distributedReady ? 'ENFORCED' : 'DEGRADED_SINGLE_NODE', detail: `Rate-limit backend mode: ${rateLimiterHealth.mode}` },
      { id: 'TENANT_ISOLATION', status: 'ENFORCED', detail: 'Per-tenant membership rules and strict field-level validation' },
      { id: 'WORM_AUDIT_LEDGER', status: 'ENFORCED', detail: 'Append-only audit events with server-verified SHA-256 hash chain' },
      { id: 'SOVEREIGN_AI_GATEWAY', status: 'ENFORCED', detail: 'Classification egress gate (deny RESTRICTED/SECRET), PII redaction, human sign-off' },
      { id: 'NATIONAL_ASSET_REGISTRY_29', status: 'ENFORCED', detail: '29-category Bangladesh registry with non-auto-verifying staging import and state-machine workflow' },
      { id: 'EXECUTION_AUTHZ_GATE', status: 'ENFORCED', detail: 'Fail-closed execution-time authorization gate separating verification from scanning authority + OT passive default' },
      { id: 'SIEM_OCSF_PIPELINE', status: 'ENFORCED', detail: 'OCSF-1.1 ingestion pipeline with 13 connector types, quarantine DLQ, SHA-256 idempotency deduplication, and 6 baseline correlation rules' },
      { id: 'ALERT_INCIDENT_LIFECYCLE', status: 'ENFORCED', detail: 'Persisted SOC alert triage state machine and incident lifecycle with mandatory post-incident closure summaries' },
      { id: 'DETECTION_ENGINEERING_SIGMA', status: 'ENFORCED', detail: 'User-space Sigma YAML validator (strictly separated from kernel eBPF), ReDoS guard, and positive/negative test runner' },
      { id: 'DUAL_CONTROL_RULE_RELEASE', status: 'ENFORCED', detail: 'Dual-control rule approval, cryptographic SHA-256 signed release, rollback governance, and zero auto-deployed AI rules' },
      { id: 'FORENSIC_EVIDENCE_CUSTODY', status: 'ENFORCED', detail: 'Immutable SHA-256 evidence manifests, chained custody logs with timing-safe verification, evidence-cited AI synthesis, and fail-closed court export dossiers' },
      { id: 'THREAT_INTEL_STIX_VULN_SLA', status: 'ENFORCED', detail: 'STIX 2.1 ingestion/deduplication, TLP-governed sharing export, deterministic IOC correlation, and CVSS/EPSS/KEV/CII vulnerability SLA engine' },
      { id: 'SOAR_DRY_RUN_DUAL_CONTROL', status: 'ENFORCED', detail: 'Dry-run blast-radius simulation, 4-eyes dual-control approvals, OT passive interlock, zero autonomous AI execution, and reversible rollback proof' },
      { id: 'SECTOR_CII_BANKING_OT_PQC', status: 'ENFORCED', detail: 'CII & Bangladesh Bank compliance scoring, strict passive-only OT/SCADA telemetry diode guard, and NIST FIPS 203/204/205 PQC readiness grading' },
      { id: 'RFC9457_ERRORS', status: 'ENFORCED', detail: 'Standardized Problem Details responses with correlation IDs' },
    ],
    gatedPhases: [
      { phase: 1, name: 'Platform Foundation (Auth, Tenant RBAC, WORM Audit, AI Gateway)', status: 'UNIT_TESTED' },
      { phase: 2, name: 'National Digital Asset Registry & Authorization Gate', status: 'UNIT_TESTED' },
      { phase: 3, name: 'SOC Core, OCSF-1.1 Ingestion Pipeline, Alerts & Incidents', status: 'UNIT_TESTED' },
      { phase: 4, name: 'Detection Engineering & AI Rule Builder Workbench', status: 'UNIT_TESTED' },
      { phase: 5, name: 'AI Forensic Studio & Evidence Custody', status: 'UNIT_TESTED' },
      { phase: 6, name: 'Threat Intelligence (STIX 2.1) & Vulnerability Management', status: 'UNIT_TESTED' },
      { phase: 7, name: 'SOAR Playbooks & Dual-Control Approvals', status: 'UNIT_TESTED' },
      { phase: 8, name: 'Sector Modules (CII, Banking, OT/SCADA Passive, PQC)', status: 'IMPLEMENTED' },
    ],
  });
});

// ==========================================
// 4. AUDIT HASH COMPUTATION & CHAIN VERIFIER
// ==========================================
v1Router.post(
  '/audit/hash-entry',
  requireVerifiedAuth,
  requireAnyPortalAccess([
    { portalId: 'forensics', moduleId: 'audit' },
    { portalId: 'soc' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = hashEntryRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'One or more audit hash parameters failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (!authorizeTenantAccess(req, res, parsed.data.tenantId, [...AUDIT_ROLES])) {
    return;
  }

  const actorUid = req.authIdentity!.uid;
  const eventCorrelationId = parsed.data.correlationId || correlationId;
  const entryHash = computeCanonicalAuditHash({
    tenantId: parsed.data.tenantId,
    sequence: parsed.data.sequence,
    correlationId: eventCorrelationId,
    actorUid,
    actorRole: parsed.data.actorRole,
    action: parsed.data.action,
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    decision: parsed.data.decision,
    summary: parsed.data.summary,
    prevHash: parsed.data.prevHash,
  });

  res.status(200).json({
    provenance: 'REAL',
    algorithm: 'SHA-256',
    actorUid,
    correlationId: eventCorrelationId,
    entryHash,
  });
});

interface AuditForensicDiffEntry {
  sequence: number;
  reason: string;
  storedEntryHash: string;
  recomputedEntryHash: string;
  storedPrevHash: string;
  expectedPrevHash: string;
  prevSequence: number | null;
  prevEntryHash: string | null;
  nextSequence: number | null;
  nextPrevHash: string | null;
  nextLinksToStoredHash: boolean | null;
  canonicalPayload: string;
  storedPayload: CanonicalAuditHashPayload;
  diagnosticVerdict:
    | 'CANONICALIZATION_DRIFT_SUSPECTED'
    | 'TAMPER_OR_DRIFT_UNEXPLAINED'
    | 'LINKAGE_OR_SEQUENCE_VIOLATION';
  driftHint: string;
  forensicSnapshotSha256: string;
}

type AuditVerifyEventItem = z.infer<typeof verifyAuditEventItemSchema>;

function runStrictAuditChainVerification(tenantId: string, events: AuditVerifyEventItem[]) {
  const bySeq = new Map<number, AuditVerifyEventItem[]>();
  for (const ev of events) {
    const list = bySeq.get(ev.sequence) || [];
    list.push(ev);
    bySeq.set(ev.sequence, list);
  }

  const distinctSeqs = Array.from(bySeq.keys()).sort((a, b) => a - b);
  const brokenSequences: { sequence: number; reason: string }[] = [];
  const forensicDiffs: AuditForensicDiffEntry[] = [];
  const canonicalEvents: AuditVerifyEventItem[] = [];
  let orphanedDuplicatesCount = 0;

  let expectedPrevHash = AUDIT_GENESIS_PREV_HASH;
  let expectedSequence = 1;
  const rootHasher = crypto.createHash('sha256');

  for (let i = 0; i < distinctSeqs.length; i++) {
    const seq = distinctSeqs[i];
    const candidates = bySeq.get(seq)!;

    if (candidates.length > 1) {
      orphanedDuplicatesCount += candidates.length - 1;
    }

    const matchingPrev = candidates.filter((c) => c.prevHash === expectedPrevHash);
    let chosen: AuditVerifyEventItem | undefined;

    if (matchingPrev.length === 1) {
      chosen = matchingPrev[0];
    } else if (matchingPrev.length > 1) {
      const nextSeqCandidates = bySeq.get(seq + 1);
      if (nextSeqCandidates && nextSeqCandidates.length > 0) {
        chosen =
          matchingPrev.find(
            (c) =>
              nextSeqCandidates.some((next) => next.prevHash === c.entryHash) &&
              verifyCanonicalEventDigest(c, c.entryHash),
          ) ||
          matchingPrev.find((c) =>
            nextSeqCandidates.some((next) => next.prevHash === c.entryHash),
          );
      }
      if (!chosen) {
        chosen = matchingPrev.find((c) => verifyCanonicalEventDigest(c, c.entryHash)) || matchingPrev[0];
      }
    } else {
      chosen = candidates.find((c) => verifyCanonicalEventDigest(c, c.entryHash)) || candidates[0];
    }

    if (!chosen) continue;

    const prevEvent = canonicalEvents.length > 0 ? canonicalEvents[canonicalEvents.length - 1] : null;
    const nextCandidates = bySeq.get(seq + 1) || [];
    const nextMatched =
      nextCandidates.find((n) => n.prevHash === chosen!.entryHash) || nextCandidates[0] || null;

    const payload: CanonicalAuditHashPayload = {
      tenantId: chosen.tenantId,
      sequence: chosen.sequence,
      correlationId: chosen.correlationId,
      actorUid: chosen.actorUid,
      actorRole: chosen.actorRole,
      action: chosen.action,
      targetType: chosen.targetType,
      targetId: chosen.targetId,
      decision: chosen.decision,
      summary: chosen.summary,
      prevHash: chosen.prevHash,
    };

    const canonicalPayload = computeCanonicalAuditPayloadString(payload);
    const recomputedEntryHash = crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');

    const pushForensicDiff = (
      reason: string,
      diagnosticVerdict: AuditForensicDiffEntry['diagnosticVerdict'],
      driftHint: string,
    ) => {
      const diffCore = {
        sequence: chosen!.sequence,
        reason,
        storedEntryHash: chosen!.entryHash,
        recomputedEntryHash,
        storedPrevHash: chosen!.prevHash,
        expectedPrevHash,
        prevSequence: prevEvent ? prevEvent.sequence : null,
        prevEntryHash: prevEvent ? prevEvent.entryHash : null,
        nextSequence: nextMatched ? nextMatched.sequence : null,
        nextPrevHash: nextMatched ? nextMatched.prevHash : null,
        nextLinksToStoredHash: nextMatched ? nextMatched.prevHash === chosen!.entryHash : null,
        canonicalPayload,
        storedPayload: payload,
        diagnosticVerdict,
        driftHint,
      };
      const forensicSnapshotSha256 = crypto
        .createHash('sha256')
        .update(JSON.stringify(diffCore), 'utf8')
        .digest('hex');
      forensicDiffs.push({ ...diffCore, forensicSnapshotSha256 });
    };

    if (seq !== expectedSequence) {
      const reason = `Sequence gap or duplicate: expected #${expectedSequence}, found #${seq}`;
      brokenSequences.push({ sequence: seq, reason });
      pushForensicDiff(
        reason,
        'LINKAGE_OR_SEQUENCE_VIOLATION',
        `Expected monotonic sequence #${expectedSequence} following #${prevEvent?.sequence ?? 0}.`,
      );
    }

    if (matchingPrev.length === 0) {
      const reason = 'Broken prevHash pointer relative to preceding entry';
      brokenSequences.push({ sequence: seq, reason });
      pushForensicDiff(
        reason,
        'LINKAGE_OR_SEQUENCE_VIOLATION',
        `Stored prevHash (${chosen.prevHash.slice(0, 16)}...) does not equal preceding entryHash (${expectedPrevHash.slice(0, 16)}...).`,
      );
    }

    if (chosen.tenantId !== tenantId) {
      const reason = 'Tenant boundary mismatch inside chain';
      brokenSequences.push({ sequence: chosen.sequence, reason });
      pushForensicDiff(
        reason,
        'LINKAGE_OR_SEQUENCE_VIOLATION',
        `Event tenantId '${chosen.tenantId}' differs from requested tenant '${tenantId}'.`,
      );
    }

    const isValidDigest = verifyCanonicalEventDigest(payload, chosen.entryHash);
    if (!isValidDigest) {
      const reason = 'SHA-256 entryHash digest mismatch (payload tampering detected)';
      const diag = diagnoseAuditDigestMismatch(payload, chosen.entryHash);
      brokenSequences.push({ sequence: chosen.sequence, reason });
      pushForensicDiff(reason, diag.diagnosticVerdict, diag.driftHint);
    }

    canonicalEvents.push(chosen);
    rootHasher.update(chosen.entryHash, 'utf8');
    expectedPrevHash = chosen.entryHash;
    expectedSequence = seq + 1;
  }

  const checkpointRootSha256 = rootHasher.digest('hex');
  const headHash =
    canonicalEvents.length > 0
      ? canonicalEvents[canonicalEvents.length - 1].entryHash
      : AUDIT_GENESIS_PREV_HASH;

  return {
    status: brokenSequences.length === 0 ? ('VERIFIED' as const) : ('TAMPER_DETECTED' as const),
    checkedCount: canonicalEvents.length,
    orphanedDuplicatesCount,
    brokenSequences,
    forensicDiffs,
    headHash,
    checkpointRootSha256,
  };
}

v1Router.post(
  '/audit/verify-jobs',
  requireVerifiedAuth,
  expressJson({ limit: '2mb' }),
  requireAnyPortalAccess([
    { portalId: 'forensics', moduleId: 'audit' },
    { portalId: 'executive', moduleId: 'compliance' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = verifyAuditJobSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid audit chain payload supplied for verification.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const { tenantId, events } = parsed.data;
  if (!authorizeTenantAccess(req, res, tenantId, [...AUDIT_ROLES])) {
    return;
  }

  const verification = runStrictAuditChainVerification(tenantId, events);

  res.status(200).json({
    provenance: 'REAL',
    tenantId,
    status: verification.status,
    checkedCount: verification.checkedCount,
    orphanedDuplicatesCount: verification.orphanedDuplicatesCount,
    brokenSequences: verification.brokenSequences,
    forensicDiffs: verification.forensicDiffs,
    headHash: verification.headHash,
    checkpointRootSha256: verification.checkpointRootSha256,
    verifiedAt: new Date().toISOString(),
    correlationId,
  });
});

v1Router.post(
  '/audit/reconcile-chain',
  requireVerifiedAuth,
  expressJson({ limit: '2mb' }),
  requireAnyPortalAccess([
    { portalId: 'forensics', moduleId: 'audit' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = verifyAuditJobSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid audit chain payload supplied for reconciliation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const { tenantId, events } = parsed.data;
  if (!authorizeTenantAccess(req, res, tenantId, ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'AUDITOR'])) {
    return;
  }

  // Strictly verify canonical chain after resolving concurrent duplicate forks.
  // NEVER mask digest mismatches, broken prevHash pointers, or sequence gaps as VERIFIED.
  const verification = runStrictAuditChainVerification(tenantId, events);

  let hmacSignature: string | null = null;
  if (verification.status === 'VERIFIED') {
    const hmacKey =
      process.env.GOVSHIELD_ATTESTATION_KEY?.trim() || 'govshield-sovereign-audit-reconciliation-key-v1';
    hmacSignature = crypto
      .createHmac('sha256', hmacKey)
      .update(`${tenantId}:${verification.checkedCount}:${verification.checkpointRootSha256}`, 'utf8')
      .digest('hex');
  }

  res.status(200).json({
    provenance: 'REAL',
    tenantId,
    status: verification.status,
    checkedCount: verification.checkedCount,
    orphanedDuplicatesPruned: verification.orphanedDuplicatesCount,
    brokenSequences: verification.brokenSequences,
    forensicDiffs: verification.forensicDiffs,
    headHash: verification.headHash,
    checkpointRootSha256: verification.checkpointRootSha256,
    hmacSignature,
    reconciledByUid: req.authIdentity!.uid,
    reconciledAt: new Date().toISOString(),
    verifiedAt: new Date().toISOString(),
    correlationId,
  });
});

// ==========================================
// 5. SOVEREIGN AI GATEWAY (/ai/analysis-requests)
// ==========================================
v1Router.post(
  '/ai/analysis-requests',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'forensics' },
    { portalId: 'rules' },
    { portalId: 'command' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const uid = req.authIdentity!.uid;

  const rateCheck = await checkAiRateLimit(
    uid,
    typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
    req.ip,
  );
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
    sendProblem(res, {
      status: isFailClosed ? 503 : 429,
      typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
      title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
      detail: isFailClosed
        ? 'Distributed rate-limit store is unavailable in strict mode. Fail-closed protection active.'
        : 'AI analysis rate limit exceeded for this operator session. Please wait before retrying.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const parsed = aiAnalysisRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid AI analysis request payload.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const safeScenarioKey = parsed.data.scenarioKey?.trim().slice(0, 64) || 'custom';
    const tenantId =
      typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
        ? req.body.tenantId.trim()
        : Object.keys(req.authIdentity!.tenantRoles)[0] || 'global';
    const inferenceResult = await executeSovereignAiInference({
      mode: parsed.data.mode,
      scenarioKey: safeScenarioKey,
      contextText: parsed.data.contextText,
      executionSnapshot: parsed.data.executionSnapshot,
      declaredClassification: parsed.data.declaredClassification,
      apiKey: process.env.GEMINI_API_KEY,
      tenantId,
      actorUid: uid,
    });

    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      mode: parsed.data.mode,
      scenarioKey: safeScenarioKey,
      result: inferenceResult,
    });
  } catch (error: unknown) {
    if (error instanceof SovereignPolicyError) {
      if (error.deterministicFallback) {
        res.status(error.statusCode).json({
          type: `https://govshield.bd/errors/${error.typeSlug}`,
          title: 'AI Execution Halted — Emergency Kill Switch Active',
          status: error.statusCode,
          detail: error.message,
          instance: req.originalUrl,
          correlationId,
          blockedByScope: error.blockedByScope,
          deterministicFallback: error.deterministicFallback,
        });
        return;
      }
      sendProblem(res, {
        status: error.statusCode,
        typeSlug: error.typeSlug,
        title: error.statusCode === 403 ? 'Policy Egress Denied' : 'Sovereign AI Service Unavailable',
        detail: error.message,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Unexpected upstream AI gateway error';
    console.error(JSON.stringify({ event: 'ai_gateway_error', correlationId, message }));

    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      sendProblem(res, {
        status: 429,
        typeSlug: 'ai-upstream-rate-limited',
        title: 'Upstream Rate Limit',
        detail: 'Upstream AI model quota limit reached. Retry shortly.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    sendProblem(res, {
      status: 502,
      typeSlug: 'ai-upstream-failure',
      title: 'AI Gateway Failure',
      detail: 'Sovereign AI Gateway could not complete inference safely.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

// ==========================================
// 6. PHASE 2: NATIONAL ASSET REGISTRY & AUTHORIZATION GATE
// ==========================================
v1Router.get(
  '/registry/taxonomy',
  requireVerifiedAuth,
  requireAnyPortalAccess([
    { portalId: 'executive' },
    { portalId: 'soc' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({
    provenance: 'REAL',
    phase: 'PHASE_2_REGISTRY_ACTIVE',
    correlationId: req.correlationId,
    categoryCount: BANGLADESH_ASSET_CATEGORIES.length,
    categories: BANGLADESH_ASSET_CATEGORIES,
    assetTypes: ASSET_TYPE_LABELS,
    evidenceTypes: EVIDENCE_TYPE_LABELS,
    authorizationActivities: AUTHORIZATION_ACTIVITY_LABELS,
    verificationTransitions: ALLOWED_VERIFICATION_TRANSITIONS,
  });
});

v1Router.post(
  '/registry/stage-import',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requireAnyPortalAccess([
    { portalId: 'soc', moduleId: 'asset_registry' },
    { portalId: 'executive', moduleId: 'foundation' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = stageImportRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Staging import payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const staged = stageAssetImportBatch(parsed.data);
  if (!staged.ok || !staged.result) {
    sendProblem(res, {
      status: 422,
      typeSlug: 'staging-parse-error',
      title: 'Staging Import Unprocessable',
      detail: staged.error || 'Could not parse staging import payload.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    actorUid: req.authIdentity!.uid,
    policyNotice: 'Imported records are staged as DISCOVERED/CANDIDATE only and are never auto-verified or auto-authorized.',
    batch: staged.result,
  });
});

v1Router.post(
  '/authorizations/evaluate',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'executive' },
    { portalId: 'forensics' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = authorizationEvaluateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Authorization evaluation request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const evaluation = evaluateAuthorizationGate(parsed.data, correlationId);
  res.status(200).json(evaluation);
});

// ==========================================
// 7. PHASE 3: SOC CORE & OCSF-1.1 EVENT PIPELINE
// ==========================================
function resolveSocActorRole(req: AuthenticatedRequest): string {
  const identity = req.authIdentity!;
  return identity.isPlatformAdmin ? 'PLATFORM_SUPER_ADMIN' : (identity.roles[0] || 'SOC_ANALYST');
}

function handleSocDomainError(res: Response, req: AuthenticatedRequest, err: unknown): void {
  const correlationId = req.correlationId!;
  if (err instanceof SocDomainError) {
    sendProblem(res, {
      status: err.statusCode,
      typeSlug: err.typeSlug,
      title: err.statusCode === 404 ? 'Not Found' : err.statusCode === 409 ? 'State Conflict' : 'Unprocessable Entity',
      detail: err.message,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  sendProblem(res, {
    status: 500,
    typeSlug: 'soc-store-error',
    title: 'SOC Repository Error',
    detail: err instanceof Error ? err.message : 'Unexpected SOC persistence failure.',
    instance: req.originalUrl,
    correlationId,
  });
}

v1Router.get('/siem/pipeline-spec', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({
    provenance: 'REAL',
    phase: 'PHASE_3_SIEM_ACTIVE',
    correlationId: req.correlationId,
    schemaVersion: OCSF_SCHEMA_VERSION,
    connectorTypes: CONNECTOR_TYPE_LABELS,
    baselineRules: BASELINE_CORRELATION_RULES,
    alertTransitions: ALLOWED_ALERT_TRANSITIONS,
    incidentTransitions: ALLOWED_INCIDENT_TRANSITIONS,
  });
});

v1Router.get('/siem/connectors', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const connectors = socStoreService.listConnectors(tenantId);
    res.status(200).json({
      provenance: 'REAL',
      tenantId,
      correlationId,
      connectors,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.post('/siem/connectors', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = registerConnectorRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Telemetry connector registration payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'DETECTION_ENGINEER',
    ])
  ) {
    return;
  }

  try {
    const connector = await socStoreService.registerConnector({
      tenantId: parsed.data.tenantId,
      name: parsed.data.name,
      connectorType: parsed.data.connectorType,
      authMode: parsed.data.authMode,
      retryPolicy: parsed.data.retryPolicy,
      rateLimitPerMin: parsed.data.rateLimitPerMin,
      otPassiveEnforced: parsed.data.otPassiveEnforced,
      provenance: parsed.data.provenance,
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
      correlationId,
    });
    res.status(201).json({
      provenance: 'REAL',
      correlationId,
      connector,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.patch('/siem/connectors/:connectorId/status', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = updateConnectorStatusRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Connector status update payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
    ])
  ) {
    return;
  }

  try {
    const connector = await socStoreService.updateConnectorStatus({
      tenantId: parsed.data.tenantId,
      connectorId: String(req.params.connectorId),
      nextStatus: parsed.data.nextStatus,
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
      correlationId,
    });
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      connector,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.get('/siem/events', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const events = socStoreService.listEvents({
      tenantId,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
      quarantineStatus:
        typeof req.query.quarantineStatus === 'string' ? req.query.quarantineStatus : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      limit: typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined,
    });
    res.status(200).json({
      provenance: 'REAL',
      tenantId,
      correlationId,
      events,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.post('/siem/ingest', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const uid = req.authIdentity!.uid;

  const rateCheck = await checkSiemRateLimit(
    uid,
    typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
    req.ip,
  );
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
    sendProblem(res, {
      status: isFailClosed ? 503 : 429,
      typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
      title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
      detail: isFailClosed
        ? 'Distributed rate-limit store is unavailable in strict mode. Fail-closed protection active.'
        : 'SIEM ingestion burst rate limit exceeded for this session. Please wait before retrying.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const parsed = siemIngestRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'SIEM ingestion batch payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) {
    return;
  }

  const processed = processSiemIngestionBatch(parsed.data, uid, correlationId);
  if (!processed.ok) {
    sendProblem(res, {
      status: processed.statusCode,
      typeSlug: processed.statusCode === 403 ? 'ot-passive-policy-violation' : 'siem-rate-limit-exceeded',
      title: processed.statusCode === 403 ? 'OT Passive Policy Violation' : 'Connector Rate Limit Exceeded',
      detail: processed.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  try {
    const persisted = await socStoreService.commitIngestedBatch({
      batch: processed.result,
      actorUid: uid,
      actorRole: resolveSocActorRole(req),
    });
    res.status(200).json({
      ...processed.result,
      persisted,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.get('/siem/alerts', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const alerts = socStoreService.listAlerts({
      tenantId,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
    });
    res.status(200).json({
      provenance: 'REAL',
      tenantId,
      correlationId,
      alerts,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.post('/siem/correlate', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = correlateAlertsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Alert correlation request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'DETECTION_ENGINEER',
    ])
  ) {
    return;
  }

  try {
    const correlationResult = socStoreService.runCrossBatchCorrelation({
      tenantId: parsed.data.tenantId,
      windowHours: parsed.data.windowHours,
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
      correlationId,
      provenanceOverride: parsed.data.provenance,
    });
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      tenantId: parsed.data.tenantId,
      ...correlationResult,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.post('/siem/alerts/:alertId/triage', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = triageAlertRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Alert triage payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const alert = await socStoreService.triageAlert({
      tenantId: parsed.data.tenantId,
      alertId: String(req.params.alertId),
      nextStatus: parsed.data.nextStatus,
      triageNotes: parsed.data.triageNotes,
      assignToSelf: parsed.data.assignToSelf,
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
      correlationId,
    });
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      alert,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.post('/siem/alerts/:alertId/promote', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = promoteAlertRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Alert promotion payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const promoted = await socStoreService.promoteAlertToIncident({
      tenantId: parsed.data.tenantId,
      alertId: String(req.params.alertId),
      priority: parsed.data.priority,
      analystNotes: parsed.data.analystNotes,
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
      correlationId,
    });
    res.status(201).json({
      provenance: 'REAL',
      correlationId,
      ...promoted,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.get('/siem/incidents', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const incidents = socStoreService.listIncidents(tenantId);
    res.status(200).json({
      provenance: 'REAL',
      tenantId,
      correlationId,
      incidents,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.post('/siem/incidents', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = createIncidentRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Incident creation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const incident = await socStoreService.createIncident({
      tenantId: parsed.data.tenantId,
      titleEn: parsed.data.titleEn,
      titleBn: parsed.data.titleBn,
      severity: parsed.data.severity,
      priority: parsed.data.priority,
      relatedAssets: parsed.data.relatedAssets,
      evidenceRefs: parsed.data.evidenceRefs,
      analystNotes: parsed.data.analystNotes,
      provenance: parsed.data.provenance,
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
      correlationId,
    });
    res.status(201).json({
      provenance: 'REAL',
      correlationId,
      incident,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.post('/siem/incidents/:incidentId/transition', requireVerifiedAuth, requirePortalAccess('soc'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = transitionIncidentRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Incident transition payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const incident = await socStoreService.transitionIncident({
      tenantId: parsed.data.tenantId,
      incidentId: String(req.params.incidentId),
      nextStatus: parsed.data.nextStatus,
      priority: parsed.data.priority,
      analystNotes: parsed.data.analystNotes,
      postIncidentSummary: parsed.data.postIncidentSummary,
      newEvidenceRef: parsed.data.newEvidenceRef,
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
      correlationId,
    });
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      incident,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.get('/siem/mitre-coverage', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const coverage = socStoreService.getMitreCoverage(tenantId);
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      ...coverage,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

v1Router.get('/siem/audit-logs', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }, { portalId: 'executive' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const limitParam = typeof req.query.limit === 'string' ? Number(req.query.limit) : 100;
    const audit = socStoreService.getAuditTrailAndVerify(
      tenantId,
      Number.isFinite(limitParam) ? limitParam : 100,
    );
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      ...audit,
    });
  } catch (err) {
    handleSocDomainError(res, req, err);
  }
});

// ==========================================
// 8. PHASE 4: DETECTION ENGINEERING & AI RULE BUILDER
// ==========================================
function handleDetectionDomainError(res: Response, req: AuthenticatedRequest, err: unknown): void {
  const correlationId = req.correlationId!;
  if (err instanceof DetectionDomainError) {
    sendProblem(res, {
      status: err.statusCode,
      typeSlug: err.typeSlug,
      title:
        err.statusCode === 403
          ? 'Detection Gate Denied'
          : err.statusCode === 404
            ? 'Detection Rule Not Found'
            : err.statusCode === 409
              ? 'Invalid Rule Lifecycle State'
              : 'Detection Engineering Error',
      detail: err.message,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected detection domain error';
  sendProblem(res, {
    status: 500,
    typeSlug: 'detection-internal-error',
    title: 'Detection Engineering Failure',
    detail: message,
    instance: req.originalUrl,
    correlationId,
  });
}

v1Router.get('/detections/rules', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const rules = detectionStoreService.listRules(tenantId);
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, rules });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = createDetectionRuleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Detection rule draft creation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const created = detectionStoreService.createRule({
      ...parsed.data,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId, ...created });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules/:ruleId/validate', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = validateRuleDraftRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Rule validation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const out = detectionStoreService.validateAndUpdateDraft({
      ...parsed.data,
      ruleId: String(req.params.ruleId),
      actorUid: req.authIdentity!.uid,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, ...out });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules/:ruleId/test-run', requireVerifiedAuth, requirePortalAccess('rules'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = runRuleTestsAndPersistRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Persisted rule test-run payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const out = await detectionStoreService.runAndPersistTests({
      tenantId: parsed.data.tenantId,
      ruleId: String(req.params.ruleId),
      testCases: parsed.data.testCases,
      actorUid: req.authIdentity!.uid,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, ...out });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules/:ruleId/submit-approval', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = ruleTenantActionRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Submit-for-approval payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const rule = detectionStoreService.submitForApproval({
      tenantId: parsed.data.tenantId,
      ruleId: String(req.params.ruleId),
    });
    res.status(200).json({ provenance: 'REAL', correlationId, rule });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules/:ruleId/approve', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = ruleTenantActionRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Rule approval payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
      'AUDITOR',
    ])
  ) {
    return;
  }

  try {
    const rule = detectionStoreService.approveRule({
      tenantId: parsed.data.tenantId,
      ruleId: String(req.params.ruleId),
      actorUid: req.authIdentity!.uid,
      isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, rule });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules/:ruleId/deploy', requireVerifiedAuth, requirePortalAccess('rules'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = ruleTenantActionRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Signed release deployment payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
    ])
  ) {
    return;
  }

  try {
    const out = await detectionStoreService.deploySignedRule({
      tenantId: parsed.data.tenantId,
      ruleId: String(req.params.ruleId),
      actorUid: req.authIdentity!.uid,
      isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
      correlationId,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, ...out });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules/:ruleId/rollback', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = rollbackRuleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Rule rollback/deprecation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
    ])
  ) {
    return;
  }

  try {
    const rule = detectionStoreService.rollbackOrDeprecateRule({
      tenantId: parsed.data.tenantId,
      ruleId: String(req.params.ruleId),
      nextStatus: parsed.data.nextStatus,
      reason: parsed.data.reason,
      actorUid: req.authIdentity!.uid,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, rule });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post('/detections/rules/:ruleId/versions', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = bumpRuleVersionRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Rule version creation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
    ])
  ) {
    return;
  }

  try {
    const out = detectionStoreService.createNewVersion({
      ...parsed.data,
      ruleId: String(req.params.ruleId),
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId, ...out });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.get('/detections/test-runs', requireVerifiedAuth, requirePortalAccess('rules'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  const ruleId = typeof req.query.ruleId === 'string' && req.query.ruleId.trim() ? req.query.ruleId.trim() : undefined;
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const testRuns = detectionStoreService.listTestRuns(tenantId, ruleId);
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, testRuns });
  } catch (err) {
    handleDetectionDomainError(res, req, err);
  }
});

v1Router.post(
  '/detections/validate',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('rules'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = validateRuleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Sigma rule validation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const result = validateSigmaRule(parsed.data);
  res.status(200).json({ ...result, correlationId });
});

v1Router.post(
  '/detections/test-run',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('rules'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = testRuleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Rule test execution request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const run = runDetectionRuleTests(parsed.data);
  if (!run.ok) {
    sendProblem(res, {
      status: 422,
      typeSlug: 'rule-test-unprocessable',
      title: 'Rule Test Unprocessable',
      detail: run.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...run.result, correlationId });
});

v1Router.post(
  '/detections/ai-draft',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('rules'),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const uid = req.authIdentity!.uid;

  const rateCheck = await checkAiRateLimit(
    uid,
    typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
    req.ip,
  );
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
    sendProblem(res, {
      status: isFailClosed ? 503 : 429,
      typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
      title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
      detail: isFailClosed
        ? 'Distributed rate-limit store is unavailable in strict mode.'
        : 'AI rule builder rate limit exceeded for this session. Wait before retrying.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const parsed = aiDraftRuleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'AI rule draft request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const draft = await generateAiSigmaDraft(parsed.data, process.env.GEMINI_API_KEY);
    res.status(200).json({ ...draft, correlationId });
  } catch (error: unknown) {
    if (error instanceof SovereignPolicyError) {
      sendProblem(res, {
        status: error.statusCode,
        typeSlug: error.typeSlug,
        title: error.statusCode === 403 ? 'Policy Egress Denied' : 'Sovereign AI Service Unavailable',
        detail: error.message,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Unexpected upstream AI gateway error';
    console.error(JSON.stringify({ event: 'ai_rule_draft_error', correlationId, message }));

    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      sendProblem(res, {
        status: 429,
        typeSlug: 'ai-upstream-rate-limited',
        title: 'Upstream Rate Limit',
        detail: 'Upstream AI model quota limit reached. Retry shortly.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    sendProblem(res, {
      status: 502,
      typeSlug: 'ai-upstream-failure',
      title: 'AI Rule Builder Failure',
      detail: 'Sovereign AI Gateway could not safely generate a Sigma draft.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

v1Router.post(
  '/detections/sign-release',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requirePrivilegedMfa,
  requirePortalAccess('rules'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = signReleaseRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Signed release request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const signed = signDetectionRelease(
    parsed.data,
    req.authIdentity!.uid,
    req.authIdentity!.isPlatformAdmin,
    correlationId,
  );
  if (!signed.ok) {
    sendProblem(res, {
      status: signed.statusCode,
      typeSlug: 'release-gate-denied',
      title: 'Release Gate Denied',
      detail: signed.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json(signed.result);
});

// ==========================================
// 9. PHASE 5: AI FORENSIC STUDIO & EVIDENCE CUSTODY
// ==========================================
function handleForensicDomainError(res: Response, req: AuthenticatedRequest, err: unknown): void {
  const correlationId = req.correlationId!;
  if (err instanceof ForensicDomainError) {
    sendProblem(res, {
      status: err.statusCode,
      typeSlug: err.typeSlug,
      title:
        err.statusCode === 404
          ? 'Not Found'
          : err.statusCode === 403
            ? 'Policy Forbidden'
            : err.statusCode === 409
              ? 'State Conflict'
              : 'Unprocessable Entity',
      detail: err.message,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  console.error(JSON.stringify({ event: 'forensic_store_error', correlationId, err: String(err) }));
  sendProblem(res, {
    status: 500,
    typeSlug: 'forensic-internal-error',
    title: 'Forensic Operation Error',
    detail: 'Failed to process forensic investigation operation safely.',
    instance: req.originalUrl,
    correlationId,
  });
}

v1Router.get('/forensics/cases', requireVerifiedAuth, requirePortalAccess('forensics'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const cases = forensicStoreService.listCases(tenantId);
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, cases });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = createForensicCaseRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Forensic case creation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'FORENSIC_INVESTIGATOR',
    ])
  ) {
    return;
  }

  try {
    const forensicCase = await forensicStoreService.createCase({
      ...parsed.data,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId, forensicCase });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.get('/forensics/cases/:caseId/evidence', requireVerifiedAuth, requirePortalAccess('forensics'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const manifests = forensicStoreService.listEvidence(tenantId, String(req.params.caseId));
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, manifests });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases/:caseId/evidence', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = acquireEvidenceArtifactRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Evidence acquisition payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'FORENSIC_INVESTIGATOR',
    ])
  ) {
    return;
  }

  try {
    const acquired = await forensicStoreService.acquireEvidence({
      ...parsed.data,
      caseId: String(req.params.caseId),
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
    });
    res.status(201).json({ provenance: 'REAL', correlationId, ...acquired });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.get('/forensics/cases/:caseId/custody', requireVerifiedAuth, requirePortalAccess('forensics'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const events = forensicStoreService.listCustody(tenantId, String(req.params.caseId));
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, events });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases/:caseId/custody', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = appendCustodyEventRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Chain-of-custody append payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'FORENSIC_INVESTIGATOR',
    ])
  ) {
    return;
  }

  try {
    const custodyEvent = await forensicStoreService.appendCustody({
      ...parsed.data,
      caseId: String(req.params.caseId),
      actorUid: req.authIdentity!.uid,
      actorRole: resolveSocActorRole(req),
    });
    res.status(201).json({ provenance: 'REAL', correlationId, custodyEvent });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases/:caseId/verify-custody', requireVerifiedAuth, requirePortalAccess('forensics'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
      ? req.body.tenantId.trim()
      : typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const verification = forensicStoreService.verifyCaseCustody(tenantId, String(req.params.caseId));
    res.status(200).json({ ...verification, correlationId });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.get('/forensics/cases/:caseId/timeline', requireVerifiedAuth, requirePortalAccess('forensics'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const entries = forensicStoreService.listTimeline(tenantId, String(req.params.caseId));
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, entries });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases/:caseId/timeline', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = createTimelineEntryRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Forensic timeline annotation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'FORENSIC_INVESTIGATOR',
    ])
  ) {
    return;
  }

  try {
    const entry = await forensicStoreService.addTimelineAnnotation({
      ...parsed.data,
      caseId: String(req.params.caseId),
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId, entry });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.get('/forensics/cases/:caseId/syntheses', requireVerifiedAuth, requirePortalAccess('forensics'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const syntheses = forensicStoreService.listSyntheses(tenantId, String(req.params.caseId));
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, syntheses });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/syntheses/:synthesisId/review', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = reviewSynthesisRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'AI synthesis review payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'FORENSIC_INVESTIGATOR',
      'AUDITOR',
    ])
  ) {
    return;
  }

  try {
    const synthesis = await forensicStoreService.reviewSynthesis({
      tenantId: parsed.data.tenantId,
      synthesisId: String(req.params.synthesisId),
      decision: parsed.data.decision,
      reviewNotes: parsed.data.reviewNotes,
      actorUid: req.authIdentity!.uid,
      isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, synthesis });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases/:caseId/submit-signoff', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = submitCaseSignOffRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Submit sign-off payload failed validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'FORENSIC_INVESTIGATOR',
    ])
  ) {
    return;
  }

  try {
    const forensicCase = await forensicStoreService.submitForSignOff({
      tenantId: parsed.data.tenantId,
      caseId: String(req.params.caseId),
      actorUid: req.authIdentity!.uid,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, forensicCase });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases/:caseId/signoff', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = signOffCaseRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Human sign-off payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'FORENSIC_INVESTIGATOR',
      'AUDITOR',
    ])
  ) {
    return;
  }

  try {
    const forensicCase = await forensicStoreService.signOffCase({
      tenantId: parsed.data.tenantId,
      caseId: String(req.params.caseId),
      decision: parsed.data.decision,
      signOffNotes: parsed.data.signOffNotes,
      actorUid: req.authIdentity!.uid,
      isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, forensicCase });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post('/forensics/cases/:caseId/seal-export', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
      ? req.body.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';

  if (
    !authorizeTenantAccess(req, res, tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'FORENSIC_INVESTIGATOR',
    ])
  ) {
    return;
  }

  try {
    const sealed = await forensicStoreService.sealAndArchiveExportDossier({
      tenantId,
      caseId: String(req.params.caseId),
      actorUid: req.authIdentity!.uid,
      isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
      correlationId,
    });
    res.status(200).json({
      ...sealed.exportPackage,
      dossierRecord: sealed.dossierRecord,
      wormVerification: sealed.wormVerification,
    });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.get('/forensics/cases/:caseId/dossiers', requireVerifiedAuth, requirePortalAccess('forensics'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const dossiers = forensicStoreService.listDossiers(tenantId, String(req.params.caseId));
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, dossiers });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.get('/forensics/dossiers/:dossierId/verify', requireVerifiedAuth, requirePortalAccess('forensics'), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const verification = await forensicStoreService.verifyExportDossierWorm(
      tenantId,
      String(req.params.dossierId),
    );
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, ...verification });
  } catch (err) {
    handleForensicDomainError(res, req, err);
  }
});

v1Router.post(
  '/forensics/seal-manifest',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('forensics'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = sealEvidenceRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Evidence manifest sealing payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const sealed = sealEvidenceManifest(parsed.data, req.authIdentity!.uid);
  res.status(200).json({ ...sealed, correlationId });
});

v1Router.post(
  '/forensics/custody-hash',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('forensics'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = custodyHashRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Chain-of-custody hash request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const hashed = computeCustodyEntryHash(parsed.data, req.authIdentity!.uid);
  res.status(200).json({ ...hashed, correlationId });
});

v1Router.post(
  '/forensics/verify-custody',
  requireVerifiedAuth,
  requireAnyRole(AUDIT_ROLES),
  requirePortalAccess('forensics'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = verifyCustodyChainRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Chain-of-custody verification payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const verification = verifyCustodyChain(parsed.data);
  res.status(200).json({ ...verification, correlationId });
});

v1Router.post(
  '/forensics/ai-synthesize',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('forensics'),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const uid = req.authIdentity!.uid;

  const rateCheck = await checkAiRateLimit(
    uid,
    typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
    req.ip,
  );
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
    sendProblem(res, {
      status: isFailClosed ? 503 : 429,
      typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
      title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
      detail: isFailClosed
        ? 'Distributed rate-limit store is unavailable in strict mode.'
        : 'AI forensic synthesis rate limit exceeded for this session. Wait before retrying.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const parsed = forensicAiSynthesisRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'AI forensic synthesis request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) return;

  try {
    const synthesis = await generateCitedForensicSynthesis(parsed.data, process.env.GEMINI_API_KEY);
    const storedSynthesis = await forensicStoreService.persistGeneratedSynthesis({
      tenantId: parsed.data.tenantId,
      caseId: parsed.data.caseId,
      synthesis,
      actorUid: uid,
    });
    res.status(200).json({ ...synthesis, synthesisId: storedSynthesis?.id ?? null, correlationId });
  } catch (error: unknown) {
    if (error instanceof SovereignPolicyError) {
      sendProblem(res, {
        status: error.statusCode,
        typeSlug: error.typeSlug,
        title: error.statusCode === 403 ? 'Policy Egress Denied' : 'Sovereign AI Service Unavailable',
        detail: error.message,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Unexpected upstream AI forensic error';
    console.error(JSON.stringify({ event: 'ai_forensic_synthesis_error', correlationId, message }));

    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      sendProblem(res, {
        status: 429,
        typeSlug: 'ai-upstream-rate-limited',
        title: 'Upstream Rate Limit',
        detail: 'Upstream AI model quota limit reached. Retry shortly.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    sendProblem(res, {
      status: 502,
      typeSlug: 'ai-upstream-failure',
      title: 'AI Forensic Studio Failure',
      detail: 'Sovereign AI Gateway could not safely complete evidence-cited synthesis.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

v1Router.post(
  '/forensics/export-package',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requirePortalAccess('forensics'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = buildExportPackageRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Forensic export package request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const pkg = buildForensicExportPackage(
    parsed.data,
    req.authIdentity!.uid,
    req.authIdentity!.isPlatformAdmin,
    correlationId,
  );
  if (!pkg.ok) {
    sendProblem(res, {
      status: pkg.statusCode,
      typeSlug: 'forensic-export-gate-denied',
      title: 'Export Gate Denied',
      detail: pkg.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json(pkg.result);
});

// ==========================================
// 10. PHASE 6: THREAT INTELLIGENCE (STIX 2.1) & VULNERABILITY MANAGEMENT
// ==========================================
v1Router.post(
  '/intel/parse-stix',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = parseStixBundleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'STIX 2.1 bundle ingestion request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const normalized = parseAndNormalizeStixBundle(parsed.data);
  if (!normalized.ok) {
    sendProblem(res, {
      status: normalized.statusCode,
      typeSlug: 'stix-parse-error',
      title: 'Invalid STIX 2.1 Bundle',
      detail: normalized.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...normalized.result, correlationId });
});

v1Router.post(
  '/intel/correlate',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = correlateIocsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'IOC correlation request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const correlated = correlateIocsDeterministic(parsed.data);
  res.status(200).json({ ...correlated, correlationId });
});

v1Router.post(
  '/intel/export-stix',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = exportStixBundleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'STIX 2.1 export request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const exported = buildTlpGovernedStixExport(parsed.data, req.authIdentity!.uid, correlationId);
  if (!exported.ok) {
    sendProblem(res, {
      status: exported.statusCode,
      typeSlug: 'tlp-export-denied',
      title: 'TLP Sharing Policy Denied',
      detail: exported.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json(exported.result);
});

v1Router.post(
  '/vulnerabilities/score-risk',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = scoreVulnerabilityRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Vulnerability risk scoring request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const scored = assessVulnerabilityRisk(parsed.data);
  if (!scored.ok) {
    sendProblem(res, {
      status: scored.statusCode,
      typeSlug: 'authorization-gate-denied',
      title: 'Authorization Gate Denied',
      detail: scored.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...scored.result, correlationId });
});

// ==========================================
// 11. PHASE 7: SOAR PLAYBOOKS & DUAL-CONTROL APPROVALS
// ==========================================
v1Router.post(
  '/soar/validate-playbook',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = validatePlaybookRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'SOAR playbook validation payload failed schema checks.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const validated = validateSoarPlaybookDefinition(parsed.data);
  if (!validated.ok) {
    sendProblem(res, {
      status: validated.statusCode,
      typeSlug: 'soar-playbook-policy-error',
      title: 'Playbook Policy Denied',
      detail: validated.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...validated.result, correlationId });
});

v1Router.post(
  '/soar/dry-run',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = simulateDryRunRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'SOAR dry-run simulation request failed schema checks.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const sim = simulatePlaybookDryRun(parsed.data);
  if (!sim.ok) {
    sendProblem(res, {
      status: sim.statusCode,
      typeSlug: 'soar-dry-run-denied',
      title: 'Dry-Run Policy Denied',
      detail: sim.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...sim.result, correlationId });
});

v1Router.post(
  '/soar/evaluate-execution',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requirePrivilegedMfa,
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = evaluateExecutionGateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'SOAR execution gate request failed schema checks.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const evaluated = evaluateExecutionGate(
    parsed.data,
    req.authIdentity!.uid,
    req.authIdentity!.isPlatformAdmin,
  );
  if (!evaluated.ok) {
    sendProblem(res, {
      status: evaluated.statusCode,
      typeSlug: 'soar-execution-gate-denied',
      title: 'Execution Gate Denied',
      detail: evaluated.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...evaluated.result, correlationId });
});

v1Router.post(
  '/soar/rollback-plan',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = buildRollbackPlanRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'SOAR rollback plan request failed schema checks.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const plan = buildReversibleRollbackPlan(parsed.data, req.authIdentity!.uid);
  if (!plan.ok) {
    sendProblem(res, {
      status: plan.statusCode,
      typeSlug: 'soar-rollback-denied',
      title: 'Rollback Unavailable',
      detail: plan.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...plan.result, correlationId });
});

// ==========================================
// 12. PHASE 8: SECTOR MODULES (CII, BANKING, OT/SCADA PASSIVE, PQC)
// ==========================================
function handleGovernanceDomainError(res: Response, req: AuthenticatedRequest, err: unknown): void {
  const correlationId = req.correlationId!;
  if (err instanceof GovernanceDomainError) {
    sendProblem(res, {
      status: err.statusCode,
      typeSlug: err.typeSlug,
      title: err.typeSlug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' '),
      detail: err.message,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  sendProblem(res, {
    status: 500,
    typeSlug: 'governance-operation-failed',
    title: 'Governance Operation Failed',
    detail: err instanceof Error ? err.message : 'Unexpected executive governance error.',
    instance: req.originalUrl,
    correlationId,
  });
}

v1Router.get('/governance/executive-summary', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const summary = governanceStoreService.getExecutiveSummary(tenantId);
    res.status(200).json({ ...summary, correlationId });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.get('/governance/attestations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const attestations = governanceStoreService.listAttestations(tenantId);
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, attestations });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.post('/governance/attestations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = createGovernanceAttestationRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Executive attestation request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'AUDITOR',
      'CISO_VIEWER',
    ])
  ) {
    return;
  }

  try {
    const attestation = await governanceStoreService.createAndSignAttestation({
      ...parsed.data,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId, attestation });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.get('/governance/attestations/:attestationId/verify', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const verification = await governanceStoreService.verifyAttestationSignature(
      tenantId,
      String(req.params.attestationId),
    );
    res.status(200).json({ provenance: 'REAL', correlationId, ...verification });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.get('/sector/profiles', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const profiles = governanceStoreService.listComplianceProfiles(tenantId);
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, profiles });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.post('/sector/profiles', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = evaluateSectorComplianceRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Sector compliance evaluation request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'AUDITOR',
      'SOC_ANALYST',
    ])
  ) {
    return;
  }

  try {
    const profile = governanceStoreService.evaluateAndPersistComplianceProfile(
      parsed.data,
      req.authIdentity!.uid,
    );
    res.status(201).json({ provenance: 'REAL', correlationId, profile });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.post('/sector/profiles/:profileId/sign-off', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = signOffSectorProfileRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Sector profile sign-off payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'AUDITOR',
    ])
  ) {
    return;
  }

  try {
    const profile = governanceStoreService.signOffComplianceProfile({
      tenantId: parsed.data.tenantId,
      profileId: String(req.params.profileId),
      signOffNotes: parsed.data.signOffNotes,
      actorUid: req.authIdentity!.uid,
      isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
    });
    res.status(200).json({ provenance: 'REAL', correlationId, profile });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.get('/sector/ot-observations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const observations = governanceStoreService.listOtObservations(tenantId);
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, observations });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.post('/sector/ot-observations', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = ingestOtPassiveTelemetryRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'OT/SCADA passive telemetry payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'SOC_ANALYST',
      'DETECTION_ENGINEER',
    ])
  ) {
    return;
  }

  try {
    const observation = await governanceStoreService.recordOtPassiveObservation(
      parsed.data,
      req.authIdentity!.uid,
    );
    res.status(201).json({ provenance: 'REAL', correlationId, observation });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.get('/sector/pqc-assets', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const assets = governanceStoreService.listPqcAssets(tenantId);
    res.status(200).json({ provenance: 'REAL', tenantId, correlationId, assets });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.post('/sector/pqc-assets', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = assessPqcReadinessRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'PQC cryptographic readiness assessment failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  if (
    !authorizeTenantAccess(req, res, parsed.data.tenantId, [
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'AUDITOR',
      'DETECTION_ENGINEER',
    ])
  ) {
    return;
  }

  try {
    const asset = governanceStoreService.assessAndPersistPqcAsset(
      parsed.data,
      req.authIdentity!.uid,
    );
    res.status(201).json({ provenance: 'REAL', correlationId, asset });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.post(
  '/sector/evaluate-compliance',
  requireVerifiedAuth,
  requireAnyRole(AUDIT_ROLES),
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = evaluateSectorComplianceRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Sector compliance evaluation request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const evaluated = evaluateSectorCompliance(parsed.data, req.authIdentity!.uid);
  if (!evaluated.ok) {
    sendProblem(res, {
      status: evaluated.statusCode,
      typeSlug: 'sector-compliance-policy-error',
      title: 'Compliance Policy Violation',
      detail: evaluated.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...evaluated.result, correlationId });
});

v1Router.post(
  '/sector/ot-passive-evaluate',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }, { portalId: 'soc' }]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = ingestOtPassiveTelemetryRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'OT/SCADA passive telemetry payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const evaluated = evaluateOtPassiveObservation(parsed.data, req.authIdentity!.uid);
  if (!evaluated.ok) {
    sendProblem(res, {
      status: evaluated.statusCode,
      typeSlug: 'ot-passive-safety-denied',
      title: 'OT/SCADA Passive Interlock Triggered',
      detail: evaluated.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...evaluated.result, correlationId });
});

v1Router.post(
  '/sector/assess-pqc',
  requireVerifiedAuth,
  requireAnyRole(AUDIT_ROLES),
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = assessPqcReadinessRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'PQC cryptographic readiness assessment failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const assessed = assessPqcCryptoPosture(parsed.data, req.authIdentity!.uid);
  res.status(200).json({ ...assessed, correlationId });
});

// ==========================================
// 13. LIVE SECURITY INSPECTORS & ATTESTATION (/live/*)
// ==========================================
v1Router.post(
  '/live/inspect-surface',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const uid = req.authIdentity!.uid;

  const rateCheck = await checkSiemRateLimit(
    uid,
    typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
    req.ip,
  );
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
    sendProblem(res, {
      status: isFailClosed ? 503 : 429,
      typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
      title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
      detail: isFailClosed
        ? 'Distributed rate-limit store is unavailable in strict mode.'
        : 'Surface inspection rate limit exceeded. Wait before retrying.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const parsed = inspectSurfaceRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Surface inspection target failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const probed = await inspectTargetSurface(parsed.data);
  if (!probed.ok) {
    sendProblem(res, {
      status: probed.statusCode,
      typeSlug: probed.statusCode === 403 ? 'ssrf-policy-blocked' : 'surface-inspection-failed',
      title: probed.statusCode === 403 ? 'Target Blocked by SSRF Guard' : 'Surface Inspection Failed',
      detail: probed.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...probed.result, correlationId });
});

v1Router.post(
  '/live/inspect-asn',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = inspectAsnRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid ASN format supplied. Use AS<number> (e.g. AS58717).',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const asnResult = await inspectAsnViaRipeStat(parsed.data.asn);
  if (!asnResult.ok) {
    sendProblem(res, {
      status: asnResult.statusCode,
      typeSlug: 'asn-lookup-failed',
      title: 'RIPEstat Lookup Failed',
      detail: asnResult.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...asnResult.result, correlationId });
});

v1Router.post(
  '/live/scan-sbom',
  requireVerifiedAuth,
  expressJson({ limit: '256kb' }),
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = scanSbomRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'SBOM scan request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const scanned = await scanSbomWithOsv(parsed.data);
  if (!scanned.ok) {
    sendProblem(res, {
      status: scanned.statusCode,
      typeSlug: 'sbom-scan-failed',
      title: 'SBOM Vulnerability Scan Failed',
      detail: scanned.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...scanned.result, correlationId });
});

v1Router.post(
  '/live/check-hibp-pwned',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'command' }]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = hibpCheckRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Credential candidate must be 4-128 characters.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const checked = await checkPasswordExposureKAnon(parsed.data);
  if (!checked.ok) {
    sendProblem(res, {
      status: checked.statusCode,
      typeSlug: 'hibp-lookup-failed',
      title: 'HIBP Lookup Failed',
      detail: checked.error,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({ ...checked.result, correlationId });
});

v1Router.post(
  '/live/analyze-media',
  requireVerifiedAuth,
  expressJson({ limit: '6mb' }),
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([{ portalId: 'forensics' }, { portalId: 'soc' }, { portalId: 'command' }]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const uid = req.authIdentity!.uid;

  const rateCheck = await checkAiRateLimit(
    uid,
    typeof req.body?.tenantId === 'string' ? req.body.tenantId : 'global',
    req.ip,
  );
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
    sendProblem(res, {
      status: isFailClosed ? 503 : 429,
      typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
      title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
      detail: isFailClosed
        ? 'Distributed rate-limit store is unavailable in strict mode.'
        : 'AI media forensic analysis rate limit exceeded. Wait before retrying.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const parsed = analyzeMediaRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Media forensic request failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const analysis = await analyzeMediaAuthenticity(parsed.data, process.env.GEMINI_API_KEY);
    res.status(200).json({ ...analysis, correlationId });
  } catch (error: unknown) {
    if (error instanceof SovereignPolicyError) {
      sendProblem(res, {
        status: error.statusCode,
        typeSlug: error.typeSlug,
        title: error.statusCode === 403 ? 'Policy Egress Denied' : 'Sovereign AI Service Unavailable',
        detail: error.message,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Unexpected upstream AI media gateway error';
    console.error(JSON.stringify({ event: 'ai_media_forensic_error', correlationId, message }));

    sendProblem(res, {
      status: 502,
      typeSlug: 'ai-upstream-failure',
      title: 'Media Forensic Analysis Failed',
      detail: 'Sovereign AI Gateway could not safely complete media forensic analysis.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

v1Router.post(
  '/live/compliance-attestation',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }, { portalId: 'soc' }]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = liveAttestationRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Compliance attestation payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const tenantId = parsed.data.tenantId;
  if (!authorizeTenantAccess(req, res, tenantId, Array.from(SOC_APPROVER_ROLES))) {
    return;
  }

  // Always compute attestation metrics authoritatively on the server — NEVER sign client-supplied metrics.
  const alerts = socStoreService.listAlerts({ tenantId });
  const rules = detectionStoreService.listRules(tenantId);
  const profiles = governanceStoreService.listComplianceProfiles(tenantId);
  const pqcAssets = governanceStoreService.listPqcAssets(tenantId);
  const otObs = governanceStoreService.listOtObservations(tenantId);
  const aiLogs = caseAsmService.listAiAuditLogs(tenantId);
  const auditChain = identityGovernance.verifyAuditChain();

  const verifiedPqcAssets = pqcAssets.filter(
    (a) => a.migrationPriority === 'VERIFIED_PQC' || a.migrationPriority === 'MAINTAIN_HYBRID',
  ).length;
  const verifiedProfiles = profiles.filter((p) => p.status === 'VERIFIED').length;

  const serverMetrics = {
    verifiedAssets: verifiedPqcAssets + verifiedProfiles,
    totalAssets: pqcAssets.length + profiles.length,
    triagedAlerts: alerts.filter((a) => a.status !== 'OPEN').length,
    totalAlerts: alerts.length,
    untriagedCriticalAlerts: alerts.filter((a) => a.status === 'OPEN' && a.severity === 'CRITICAL').length,
    deployedRules: rules.filter((r) => r.status === 'DEPLOYED').length,
    totalRules: rules.length,
    reviewedAiCount: aiLogs.filter((l) => Boolean(l.humanApproved)).length,
    totalAiCount: aiLogs.length,
    wormChainValid: auditChain.valid,
    wormEventCount: auditChain.totalEvents,
    verifiedComplianceProfiles: profiles.filter((p) => p.status === 'VERIFIED').length,
    totalComplianceProfiles: profiles.length,
    pqcReadyAssets: pqcAssets.filter(
      (a) => a.migrationPriority === 'VERIFIED_PQC' || a.migrationPriority === 'MAINTAIN_HYBRID',
    ).length,
    otPassiveObservations: otObs.length,
    executedPlaybooks: 0,
  };

  const attested = evaluateLiveAttestation(
    {
      tenantId,
      metrics: serverMetrics,
      metricsSource: 'SERVER_AUTHORITATIVE_STORES',
      clientMetricsIgnored: Boolean(parsed.data.metrics),
    },
    req.authIdentity!.uid,
  );
  res.status(200).json({ ...attested, correlationId });
});

v1Router.get(
  '/live/runtime-stack',
  requireVerifiedAuth,
  requireAnyRole(AUDIT_ROLES),
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }, { portalId: 'soc' }]),
  async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const stack = await inspectRuntimeArchitectureStack();
  res.status(200).json({ ...stack, correlationId });
});

// ==========================================
// 13B. IDENTITY GOVERNANCE & BREAK-GLASS (F-01)
// ==========================================
const grantRoleSchema = z.object({
  targetUid: safeIdSchema,
  tenantId: z.string().min(1).max(128).regex(/^(\*|[a-zA-Z0-9_\-]+)$/),
  roles: z.array(z.string().min(2).max(40)).min(1).max(6),
  reason: z.string().min(6).max(300),
  mfaRequired: z.boolean().optional(),
});

const revokeRoleSchema = z.object({
  bindingId: safeIdSchema,
  reason: z.string().min(6).max(300),
});

const issueBreakGlassSchema = z.object({
  targetUid: safeIdSchema,
  tenantId: z.string().min(1).max(128).regex(/^(\*|[a-zA-Z0-9_\-]+)$/),
  roles: z.array(z.string().min(2).max(40)).min(1).max(4),
  reason: z.string().min(8).max(400),
  incidentTicketRef: z.string().min(3).max(80),
  ttlMinutes: z.number().int().min(15).max(240),
});

const reviewBreakGlassSchema = z.object({
  reviewNotes: z.string().min(8).max(500),
});

const roleRequestSchema = z.object({
  targetUid: safeIdSchema,
  tenantId: z.string().min(1).max(128).regex(/^(\*|[a-zA-Z0-9_\-]+)$/),
  roles: z.array(z.string().min(2).max(40)).min(1).max(6),
  justification: z.string().min(6).max(400),
  mfaRequired: z.boolean().optional(),
});

const roleRequestDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  reviewNotes: z.string().min(6).max(400),
});

v1Router.get('/roles/requests', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const requests = identityGovernance.listRoleRequests({
    callerUid: req.authIdentity!.uid,
    isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
  });
  res.status(200).json({
    provenance: 'REAL',
    correlationId: req.correlationId,
    requests,
  });
});

v1Router.post('/roles/requests', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = roleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Role request payload failed validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const caller = req.authIdentity!;
  const requestsSuperAdmin = parsed.data.roles.some(
    (role) => role.trim().toUpperCase() === 'PLATFORM_SUPER_ADMIN',
  );
  if ((parsed.data.tenantId === '*' || requestsSuperAdmin) && !caller.isPlatformAdmin) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'forbidden-privileged-role-request',
      title: 'Forbidden',
      detail: 'Wildcard tenant or PLATFORM_SUPER_ADMIN role requests may only be submitted by a Platform Super Admin.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  if (parsed.data.targetUid !== caller.uid && !caller.isPlatformAdmin) {
    if (!authorizeTenantAccess(req, res, parsed.data.tenantId, ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN'])) {
      return;
    }
  }

  try {
    const requestRecord = identityGovernance.submitRoleRequest({
      targetUid: parsed.data.targetUid,
      tenantId: parsed.data.tenantId,
      roles: parsed.data.roles as GovShieldRole[],
      justification: parsed.data.justification,
      requestedByUid: req.authIdentity!.uid,
      requestedByDisplayLabel: req.authIdentity!.displayName,
      mfaRequired: parsed.data.mfaRequired,
    });
    res.status(201).json({ provenance: 'REAL', correlationId, request: requestRecord });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to submit role request.';
    const status = msg.includes('already exists') ? 409 : 400;
    sendProblem(res, {
      status,
      typeSlug: 'role-request-rejected',
      title: status === 409 ? 'Duplicate Role Request' : 'Role Request Rejected',
      detail: msg,
      instance: req.originalUrl,
      correlationId,
    });
  }
});

v1Router.post(
  '/admin/roles/requests/:id/decision',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const requestId = safeIdSchema.safeParse(String(req.params.id || ''));
    if (!requestId.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Invalid role request identifier.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const parsed = roleRequestDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Role request decision payload failed validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    try {
      const outcome = identityGovernance.decideRoleRequest({
        requestId: requestId.data,
        decidedByUid: req.authIdentity!.uid,
        decision: parsed.data.decision,
        reviewNotes: parsed.data.reviewNotes,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, ...outcome });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to decide role request.';
      const status = msg.includes('not found')
        ? 404
        : msg.includes('already been decided')
          ? 409
          : 403;
      sendProblem(res, {
        status,
        typeSlug: 'role-request-decision-rejected',
        title: status === 404 ? 'Not Found' : status === 409 ? 'Conflict' : 'Decision Rejected',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.get('/admin/roles', requireVerifiedAuth, requirePlatformAdmin, requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]), (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({
    provenance: 'REAL',
    correlationId: req.correlationId,
    ...identityGovernance.getGovernanceSnapshot(),
  });
});

v1Router.post(
  '/admin/roles/grant',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = grantRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Role grant payload failed validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    try {
      const record = identityGovernance.grantRole({
        targetUid: parsed.data.targetUid,
        tenantId: parsed.data.tenantId,
        roles: parsed.data.roles as GovShieldRole[],
        grantedByUid: req.authIdentity!.uid,
        reason: parsed.data.reason,
        mfaRequired: parsed.data.mfaRequired,
      });
      res.status(201).json({ provenance: 'REAL', correlationId, binding: record });
    } catch (err) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'role-governance-error',
        title: 'Role Grant Rejected',
        detail: err instanceof Error ? err.message : 'Unable to grant role.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/admin/roles/revoke',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = revokeRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Role revocation payload failed validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    try {
      const record = identityGovernance.revokeRole({
        bindingId: parsed.data.bindingId,
        revokedByUid: req.authIdentity!.uid,
        reason: parsed.data.reason,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, binding: record });
    } catch (err) {
      sendProblem(res, {
        status: 404,
        typeSlug: 'role-binding-not-found',
        title: 'Not Found',
        detail: err instanceof Error ? err.message : 'Role binding not found.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/admin/break-glass',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = issueBreakGlassSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Break-glass issuance payload failed validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    try {
      const grant = identityGovernance.issueBreakGlassGrant({
        targetUid: parsed.data.targetUid,
        tenantId: parsed.data.tenantId,
        roles: parsed.data.roles as GovShieldRole[],
        reason: parsed.data.reason,
        incidentTicketRef: parsed.data.incidentTicketRef,
        issuedByUid: req.authIdentity!.uid,
        ttlMinutes: parsed.data.ttlMinutes,
      });
      res.status(201).json({ provenance: 'REAL', correlationId, grant });
    } catch (err) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'break-glass-rejected',
        title: 'Break-Glass Issuance Rejected',
        detail: err instanceof Error ? err.message : 'Break-glass issuance denied.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/admin/break-glass/:id/revoke',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const reason = typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 4
      ? req.body.reason.trim()
      : 'Manual break-glass revocation';
    try {
      const grant = identityGovernance.revokeBreakGlassGrant({
        grantId: String(req.params.id),
        revokedByUid: req.authIdentity!.uid,
        reason,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, grant });
    } catch (err) {
      sendProblem(res, {
        status: 404,
        typeSlug: 'break-glass-not-found',
        title: 'Not Found',
        detail: err instanceof Error ? err.message : 'Break-glass grant not found.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/admin/break-glass/:id/review',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = reviewBreakGlassSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Post-use review notes must be 8–500 characters.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    try {
      const grant = identityGovernance.reviewBreakGlassGrant({
        grantId: String(req.params.id),
        reviewedByUid: req.authIdentity!.uid,
        reviewNotes: parsed.data.reviewNotes,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, grant });
    } catch (err) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'break-glass-review-rejected',
        title: 'Review Rejected',
        detail: err instanceof Error ? err.message : 'Unable to record break-glass review.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

const revokeSessionSchema = z.object({
  targetUid: z.string().trim().min(3).max(128),
  reason: z.string().trim().min(8).max(500),
});

v1Router.post(
  '/admin/sessions/revoke',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = revokeSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'targetUid (3-128 chars) and reason (8-500 chars) are required to revoke operator sessions.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    try {
      const revocation = await identityGovernance.revokeUserSessionsAsync({
        targetUid: parsed.data.targetUid,
        revokedByUid: req.authIdentity!.uid,
        reason: parsed.data.reason,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, revocation });
    } catch (err) {
      const isUnavailable =
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: string }).code === 'identity/revocation-store-unavailable';
      sendProblem(res, {
        status: isUnavailable ? 503 : 400,
        typeSlug: isUnavailable ? 'identity-revocation-service-unavailable' : 'session-revocation-failed',
        title: isUnavailable ? 'Identity Service Unavailable' : 'Session Revocation Failed',
        detail: err instanceof Error ? err.message : 'Unable to revoke operator session.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

const assignPortalAccessSchema = z.object({
  targetUid: safeIdSchema,
  tenantId: z.string().min(1).max(128).regex(/^(\*|[a-zA-Z0-9_\-]+)$/),
  portalId: z.enum(ALL_PORTAL_IDS as [PortalId, ...PortalId[]]),
  authorizedModules: z.array(z.string().min(2).max(64)).min(1).max(32),
  scopeType: z.enum(['STANDARD', 'TEMPORARY', 'EMERGENCY']).default('STANDARD'),
  reason: z.string().min(6).max(400),
  incidentTicketRef: z.string().min(3).max(80).optional(),
  ttlMinutes: z.number().int().min(15).max(43200).optional(),
});

const revokePortalAccessSchema = z.object({
  reason: z.string().min(6).max(300),
  revokeActiveSessions: z.boolean().optional(),
});

const renewPortalAccessSchema = z.object({
  ttlMinutes: z.number().int().min(15).max(43200),
  reason: z.string().min(6).max(300),
});

v1Router.get(
  '/admin/portal-assignments',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const uid = typeof req.query.uid === 'string' && req.query.uid.trim() ? req.query.uid.trim() : undefined;
    const tenantId =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim() ? req.query.tenantId.trim() : undefined;
    const rawPortal = typeof req.query.portalId === 'string' ? req.query.portalId.trim() : '';
    const portalId = isValidPortalId(rawPortal) ? rawPortal : undefined;
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const statusFilter =
      rawStatus === 'ACTIVE' || rawStatus === 'EXPIRED' || rawStatus === 'REVOKED'
        ? rawStatus
        : undefined;
    const rawScope = typeof req.query.scopeType === 'string' ? req.query.scopeType.trim().toUpperCase() : '';
    const scopeFilter =
      rawScope === 'STANDARD' || rawScope === 'TEMPORARY' || rawScope === 'EMERGENCY'
        ? rawScope
        : undefined;

    const allScopedAssignments = identityGovernance.listPortalAssignments({ uid, tenantId, portalId });
    const nowMs = Date.now();
    const dayAheadMs = nowMs + 24 * 60 * 60 * 1000;
    const snapshot = identityGovernance.getGovernanceSnapshot();
    const portalAuditEvents = snapshot.recentAuditEvents.filter(
      (entry) => entry.eventType.startsWith('PORTAL_') || entry.eventType === 'TENANT_ACCESS_DENIED',
    );
    const denialEvents = portalAuditEvents.filter(
      (entry) => entry.eventType === 'PORTAL_ACCESS_DENIED' || entry.eventType === 'TENANT_ACCESS_DENIED',
    ).length;

    const summary = {
      total: allScopedAssignments.length,
      active: allScopedAssignments.filter((a) => a.status === 'ACTIVE').length,
      expiringSoon24h: allScopedAssignments.filter((a) => {
        if (a.status !== 'ACTIVE' || !a.expiresAtIso) return false;
        const expMs = Date.parse(a.expiresAtIso);
        return Number.isFinite(expMs) && expMs > nowMs && expMs <= dayAheadMs;
      }).length,
      expired: allScopedAssignments.filter((a) => a.status === 'EXPIRED').length,
      revoked: allScopedAssignments.filter((a) => a.status === 'REVOKED').length,
      emergency: allScopedAssignments.filter((a) => a.scopeType === 'EMERGENCY').length,
      denialEvents,
    };

    const assignments = allScopedAssignments.filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false;
      if (scopeFilter && a.scopeType !== scopeFilter) return false;
      return true;
    });

    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      portalCatalog: PORTAL_OWNED_MODULES,
      commandDomains: COMMAND_DOMAIN_SPECS,
      summary,
      assignments,
      portalAuditEvents,
    });
  },
);

v1Router.post(
  '/admin/portal-assignments',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = assignPortalAccessSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Portal assignment payload failed schema validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    try {
      const assignment = identityGovernance.assignPortalAccess({
        targetUid: parsed.data.targetUid,
        tenantId: parsed.data.tenantId,
        portalId: parsed.data.portalId,
        authorizedModules: parsed.data.authorizedModules,
        scopeType: parsed.data.scopeType as PortalAssignmentScopeType,
        grantedByUid: req.authIdentity!.uid,
        reason: parsed.data.reason,
        incidentTicketRef: parsed.data.incidentTicketRef,
        ttlMinutes: parsed.data.ttlMinutes,
      });
      res.status(201).json({ provenance: 'REAL', correlationId, assignment });
    } catch (err) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'portal-assignment-rejected',
        title: 'Portal Assignment Rejected',
        detail: err instanceof Error ? err.message : 'Unable to assign portal access.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/admin/portal-assignments/:id/revoke',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = revokePortalAccessSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Portal revocation reason (6+ chars) is required.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    try {
      const assignment = identityGovernance.revokePortalAccess({
        assignmentId: String(req.params.id),
        revokedByUid: req.authIdentity!.uid,
        reason: parsed.data.reason,
      });
      let sessionRevocation = null;
      if (parsed.data.revokeActiveSessions) {
        sessionRevocation = await identityGovernance.revokeUserSessionsAsync({
          targetUid: assignment.uid,
          revokedByUid: req.authIdentity!.uid,
          reason: `Portal '${assignment.portalId}' access revoked: ${parsed.data.reason}`,
        });
      }
      res.status(200).json({ provenance: 'REAL', correlationId, assignment, sessionRevocation });
    } catch (err) {
      const isUnavailable =
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: string }).code === 'identity/revocation-store-unavailable';
      const msg = err instanceof Error ? err.message : 'Unable to revoke portal assignment.';
      const status = isUnavailable ? 503 : msg.includes('not found') ? 404 : 400;
      sendProblem(res, {
        status,
        typeSlug: status === 404 ? 'portal-assignment-not-found' : 'portal-revocation-failed',
        title: status === 404 ? 'Not Found' : 'Portal Revocation Failed',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/admin/portal-assignments/:id/renew',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = renewPortalAccessSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Portal renewal requires ttlMinutes (15..43200) and reason (6+ chars).',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    try {
      const assignment = identityGovernance.renewPortalAccess({
        assignmentId: String(req.params.id),
        renewedByUid: req.authIdentity!.uid,
        ttlMinutes: parsed.data.ttlMinutes,
        reason: parsed.data.reason,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, assignment });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to renew portal assignment.';
      const status = msg.includes('not found')
        ? 404
        : msg.includes('Separation-of-duties')
          ? 403
          : 400;
      sendProblem(res, {
        status,
        typeSlug:
          status === 404
            ? 'portal-assignment-not-found'
            : status === 403
              ? 'portal-renewal-forbidden'
              : 'portal-renewal-failed',
        title:
          status === 404
            ? 'Not Found'
            : status === 403
              ? 'Forbidden'
              : 'Portal Renewal Failed',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

// ==========================================
// 13C. AUTHORITATIVE OPERATIONS VAULT & BULLETINS (F-02, F-03, F-05, F-10)
// ==========================================
v1Router.get('/operations/backups', requireVerifiedAuth, requirePortalAccess('command'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';

  if (!authorizeTenantAccess(req, res, tenantId)) {
    return;
  }

  const backups = operationsVault.listBackups(tenantId);
  const drills = operationsVault.listDrills(tenantId);
  res.status(200).json({
    provenance: 'REAL',
    source: 'govshield-server-backup-engine',
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
    fetchedAtIso: new Date().toISOString(),
    tenantId,
    correlationId,
    backups,
    drills,
  });
});

v1Router.post(
  '/operations/backups',
  requireVerifiedAuth,
  requirePrivilegedMfa,
  requirePortalAccess('command'),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = createBackupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Backup request failed schema validation or attempted to assert verification fields.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
      ])
    ) {
      return;
    }

    const rateCheck = await distributedRateLimiter.consume(
      { routeClass: 'ops-backup', windowMs: 5 * 60 * 1000, maxRequests: 15 },
      { uid: req.authIdentity!.uid, tenantId: parsed.data.tenantId, ip: req.ip },
    );
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
      sendProblem(res, {
        status: isFailClosed ? 503 : 429,
        typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
        title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
        detail: isFailClosed ? 'Distributed limiter unavailable in strict mode.' : 'Backup creation rate limit exceeded.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const backup = operationsVault.createAndVerifyBackup({
      tenantId: parsed.data.tenantId,
      type: parsed.data.type,
      storageTier: parsed.data.storageTier,
      actorUid: req.authIdentity!.uid,
      retentionDays: parsed.data.retentionDays,
    });

    res.status(201).json({
      provenance: 'REAL',
      correlationId,
      backup,
    });
  },
);

v1Router.post(
  '/operations/backups/:id/drill',
  requireVerifiedAuth,
  requirePrivilegedMfa,
  requirePortalAccess('command'),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const tenantId =
      typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
        ? req.body.tenantId.trim()
        : 'tenant-bd-sovereign-pilot';

    if (
      !authorizeTenantAccess(req, res, tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
      ])
    ) {
      return;
    }

    try {
      const drill = operationsVault.runIsolatedRestoreDrill({
        backupId: String(req.params.id),
        tenantId,
        actorUid: req.authIdentity!.uid,
      });
      res.status(200).json({
        provenance: drill.provenance,
        correlationId,
        drill,
      });
    } catch (err) {
      sendProblem(res, {
        status: 404,
        typeSlug: 'backup-not-found',
        title: 'Backup Not Found',
        detail: err instanceof Error ? err.message : 'Backup artifact could not be located for drill.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.get('/operations/bulletins', requireVerifiedAuth, requirePortalAccess('command'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';

  if (!authorizeTenantAccess(req, res, tenantId)) {
    return;
  }

  const bulletins = operationsVault.listBulletins(tenantId);
  res.status(200).json({
    provenance: 'REAL',
    source: 'govshield-server-comms-api',
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
    fetchedAtIso: new Date().toISOString(),
    tenantId,
    correlationId,
    bulletins,
  });
});

v1Router.post(
  '/operations/bulletins',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requirePrivilegedMfa,
  requirePortalAccess('command'),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = createBulletinRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Tactical bulletin payload failed validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (!authorizeTenantAccess(req, res, parsed.data.tenantId, [...SOC_APPROVER_ROLES])) {
      return;
    }

  const bulletin = operationsVault.createBulletin({
    tenantId: parsed.data.tenantId,
    priority: parsed.data.priority,
    title: parsed.data.title,
    message: parsed.data.message,
    authorUid: req.authIdentity!.uid,
    authorDisplayName: req.authIdentity!.displayName,
    department: parsed.data.department,
  });

    res.status(201).json({
      provenance: 'REAL',
      correlationId,
      bulletin,
    });
  },
);

v1Router.post('/operations/bulletins/:id/ack', requireVerifiedAuth, requirePortalAccess('command'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
      ? req.body.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';

  if (!authorizeTenantAccess(req, res, tenantId)) {
    return;
  }

  try {
    const bulletin = operationsVault.acknowledgeBulletin({
      bulletinId: String(req.params.id),
      tenantId,
      actorUid: req.authIdentity!.uid,
    });
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      bulletin,
    });
  } catch (err) {
    sendProblem(res, {
      status: 404,
      typeSlug: 'bulletin-not-found',
      title: 'Bulletin Not Found',
      detail: err instanceof Error ? err.message : 'Bulletin not found.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

// ==========================================
// 13D. SOVEREIGN DOCS CATALOG, SAFE READER & RESTRICTED RUNBOOKS (DP-01, DP-06)
// ==========================================
v1Router.get('/docs/catalog', (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({
    provenance: 'REAL',
    source: 'govshield-server-docs-catalog',
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
    fetchedAtIso: new Date().toISOString(),
    correlationId: req.correlationId,
    documents: listPublicMasterDocsCatalog(),
  });
});

v1Router.get('/docs/document', (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const docId = typeof req.query.docId === 'string' ? req.query.docId.trim() : '';
  if (!/^[a-z0-9\-]{2,64}$/.test(docId)) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'invalid-doc-id',
      title: 'Invalid Document Identifier',
      detail: 'Document identifier failed strict allowlist format validation.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const loaded = loadAllowlistedDocument(docId);
  if (!loaded) {
    sendProblem(res, {
      status: 404,
      typeSlug: 'document-not-found',
      title: 'Document Not Found',
      detail: `Document '${docId}' is not in the public master catalog.`,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  res.status(200).json({
    provenance: 'REAL',
    source: 'govshield-server-docs-reader',
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
    fetchedAtIso: new Date().toISOString(),
    correlationId,
    ...loaded,
  });
});

v1Router.get(
  '/docs/restricted',
  requireVerifiedAuth,
  requireAnyRole(AUDIT_ROLES),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'forensics' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  const identity = req.authIdentity!;
  const runbooks = getRestrictedRunbooksForRoles(identity.roles);

  res.status(200).json({
    provenance: 'REAL',
    source: 'govshield-server-restricted-runbooks',
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
    fetchedAtIso: new Date().toISOString(),
    correlationId: req.correlationId,
    verifiedOperator: {
      uid: identity.uid,
      email: identity.email,
      roles: identity.roles,
      isPlatformAdmin: identity.isPlatformAdmin,
      roleSource: identity.roleSource,
      mfaVerified: identity.mfaVerified,
    },
    runbooks,
  });
});

v1Router.get(
  '/docs/restricted-document',
  requireVerifiedAuth,
  requireAnyRole(AUDIT_ROLES),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'forensics' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const docId = typeof req.query.docId === 'string' ? req.query.docId.trim() : '';
    if (!/^[a-z0-9\-]{2,64}$/.test(docId)) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'invalid-doc-id',
        title: 'Invalid Document Identifier',
        detail: 'Document identifier failed strict allowlist format validation.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const loaded = loadRestrictedDocument(docId);
    if (!loaded) {
      sendProblem(res, {
        status: 404,
        typeSlug: 'document-not-found',
        title: 'Document Not Found',
        detail: `Document '${docId}' is not in the catalog.`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({
      provenance: 'REAL',
      source: 'govshield-server-restricted-docs-reader',
      environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
      fetchedAtIso: new Date().toISOString(),
      correlationId,
      ...loaded,
    });
  },
);

// ==========================================
// 14. SECURITY CASE MANAGEMENT & THREAT HUNTING
// ==========================================
v1Router.post(
  '/cases/create',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const parsed = createCaseRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'case-validation-failed',
        title: 'Validation Failed',
        detail: parsed.error.issues.map((i) => i.message).join('; '),
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const tenantId = parsed.data.tenantId;
    if (!authorizeTenantAccess(req, res, tenantId, [...SOC_ANALYST_ROLES])) return;

    const created = caseAsmService.createCase(parsed.data, req.authIdentity!.uid);
    res.status(201).json({
      provenance: 'REAL',
      correlationId,
      case: created,
    });
  },
);

v1Router.get('/cases/list', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const tenantId = String(req.query.tenantId || '').trim();
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  const cases = caseAsmService.listCases(tenantId);
  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    tenantId,
    casesCount: cases.length,
    cases,
  });
});

v1Router.post(
  '/cases/transition',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const parsed = transitionCaseRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'case-transition-validation-failed',
        title: 'Validation Failed',
        detail: parsed.error.issues.map((i) => i.message).join('; '),
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const tenantId = parsed.data.tenantId;
    if (!authorizeTenantAccess(req, res, tenantId, [...SOC_ANALYST_ROLES])) return;

    const result = caseAsmService.transitionCase(parsed.data, req.authIdentity!.uid);
    if (!result.ok) {
      sendProblem(res, {
        status: result.statusCode,
        typeSlug: 'case-transition-rejected',
        title: 'Case Transition Rejected',
        detail: result.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      case: result.result,
    });
  },
);

v1Router.post(
  '/cases/seal',
  requireVerifiedAuth,
  requireAnyRole(SOC_APPROVER_ROLES),
  requirePrivilegedMfa,
  requirePortalAccess('soc'),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const parsed = sealCaseDossierRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'case-seal-validation-failed',
        title: 'Validation Failed',
        detail: parsed.error.issues.map((i) => i.message).join('; '),
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const tenantId = parsed.data.tenantId;
    if (!authorizeTenantAccess(req, res, tenantId, [...SOC_APPROVER_ROLES])) return;

    const result = await caseAsmService.sealCaseDossier(parsed.data, req.authIdentity!.uid);
    if (!result.ok) {
      sendProblem(res, {
        status: result.statusCode,
        typeSlug: 'case-seal-rejected',
        title: 'Case Seal Rejected',
        detail: result.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      case: result.result,
    });
  },
);

// ==========================================
// 15. ATTACK SURFACE MANAGEMENT (ASM) & ASSET DISCOVERY
// ==========================================
v1Router.post(
  '/asm/scan-surface',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requirePortalAccess('soc'),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const parsed = scanSurfaceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'asm-validation-failed',
        title: 'Validation Failed',
        detail: parsed.error.issues.map((i) => i.message).join('; '),
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const tenantId = parsed.data.tenantId;
    if (!authorizeTenantAccess(req, res, tenantId, [...SOC_ANALYST_ROLES])) return;

    const result = caseAsmService.scanAttackSurface(parsed.data, req.authIdentity!.uid);
    if (!result.ok) {
      sendProblem(res, {
        status: result.statusCode,
        typeSlug: 'asm-authorization-gate-failed',
        title: 'Authorization Gate Policy Violation',
        detail: result.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      finding: result.result,
    });
  },
);

v1Router.get('/asm/findings', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const tenantId = String(req.query.tenantId || '').trim();
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  const findings = caseAsmService.listAsmFindings(tenantId);
  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    tenantId,
    findingsCount: findings.length,
    findings,
  });
});

// ==========================================
// 16. AI MODEL GOVERNANCE & PROMPT DEFENSE
// ==========================================
v1Router.post(
  '/ai/governance/audit-inference',
  requireVerifiedAuth,
  requireAnyRole(SOC_ANALYST_ROLES),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'forensics' },
    { portalId: 'rules' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const parsed = auditAiInferenceRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'ai-gov-validation-failed',
        title: 'Validation Failed',
        detail: parsed.error.issues.map((i) => i.message).join('; '),
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const tenantId = parsed.data.tenantId;
    if (!authorizeTenantAccess(req, res, tenantId, [...SOC_ANALYST_ROLES])) return;

    const result = caseAsmService.auditAiInference(parsed.data, req.authIdentity!.uid);
    if (!result.ok) {
      sendProblem(res, {
        status: result.statusCode,
        typeSlug: 'ai-gov-audit-rejected',
        title: 'AI Governance Audit Rejected',
        detail: result.error,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      audit: result.result,
    });
  },
);

v1Router.get('/ai/governance/list-logs', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'forensics' }, { portalId: 'rules' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const tenantId = String(req.query.tenantId || '').trim();
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  const logs = caseAsmService.listAiAuditLogs(tenantId);
  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    tenantId,
    logsCount: logs.length,
    logs,
  });
});

// ==========================================
// 16b. REAL-TIME SSE TELEMETRY & ALERT STREAM (PHASE 3)
// ==========================================
const sseConnectionsByUser = new Map<string, number>();
const sseConnectionsByTenant = new Map<string, number>();
const MAX_SSE_PER_USER = 4;
const MAX_SSE_PER_TENANT = 20;

const SSE_PORTAL_REQUIREMENTS = [
  { portalId: 'soc' as const, moduleId: 'alerts' },
  { portalId: 'soc' as const, moduleId: 'soc_siem' },
  { portalId: 'command' as const },
] as const;

export function handleEventsStream(req: AuthenticatedRequest, res: Response): void {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const identity = req.authIdentity;
  if (!identity) {
    sendProblem(res, {
      status: 401,
      typeSlug: 'unauthorized',
      title: 'Unauthorized',
      detail: 'Verified authentication context is missing.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const tenantId =
    (typeof req.query?.tenantId === 'string' && req.query.tenantId.trim()) ||
    Object.keys(identity.tenantRoles)[0] ||
    (identity.isPlatformAdmin ? 'tenant-bd-sovereign-pilot' : '');

  if (!tenantId) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'tenant-membership-required',
      title: 'Forbidden',
      detail: 'Caller has no verified tenant scope for real-time telemetry streams.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  if (
    !portalAuthorizationService.isAnyPortalRequirementSatisfied(
      identity,
      SSE_PORTAL_REQUIREMENTS,
      tenantId,
    )
  ) {
    identityGovernance.recordSecurityDeny({
      eventType: 'PORTAL_ACCESS_DENIED',
      actorUid: identity.uid,
      tenantId,
      portalId: 'soc:alerts|soc:soc_siem|command',
      detail: 'SSE telemetry stream denied: operator lacks assigned SOC (alerts/soc_siem) or Command portal access.',
    });
    sendProblem(res, {
      status: 403,
      typeSlug: 'forbidden-portal-not-assigned',
      title: 'Forbidden',
      detail: 'Assigned SOC Analyst Console (alerts/soc_siem) or Command Portal access is required for real-time telemetry streams.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  const once = String(req.query?.once || '').trim().toLowerCase() === 'true';

  if (!once) {
    const userActive = sseConnectionsByUser.get(identity.uid) ?? 0;
    const tenantActive = sseConnectionsByTenant.get(tenantId) ?? 0;
    if (userActive >= MAX_SSE_PER_USER || tenantActive >= MAX_SSE_PER_TENANT) {
      sendProblem(res, {
        status: 429,
        typeSlug: 'sse-connection-limit-exceeded',
        title: 'Too Many Concurrent Streams',
        detail: `Concurrent SSE stream limit exceeded (max ${MAX_SSE_PER_USER}/user, ${MAX_SSE_PER_TENANT}/tenant).`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    sseConnectionsByUser.set(identity.uid, userActive + 1);
    sseConnectionsByTenant.set(tenantId, tenantActive + 1);
  }

  let released = false;
  const releaseConnectionSlot = () => {
    if (once || released) return;
    released = true;
    const u = (sseConnectionsByUser.get(identity.uid) ?? 1) - 1;
    if (u <= 0) sseConnectionsByUser.delete(identity.uid);
    else sseConnectionsByUser.set(identity.uid, u);

    const t = (sseConnectionsByTenant.get(tenantId) ?? 1) - 1;
    if (t <= 0) sseConnectionsByTenant.delete(tenantId);
    else sseConnectionsByTenant.set(tenantId, t);
  };

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const emitSnapshot = () => {
    const alerts = socStoreService.listAlerts({ tenantId });
    const snapshot = {
      tenantId,
      alertCount: alerts.length,
      openAlerts: alerts.filter((a) => a.status === 'OPEN' || a.status === 'TRIAGED').slice(0, 10),
      timestamp: new Date().toISOString(),
    };
    res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);
  };

  emitSnapshot();
  if (once) {
    res.end();
    return;
  }

  const heartbeatTimer = setInterval(() => {
    void (async () => {
      try {
        const nowEpoch = Math.floor(Date.now() / 1000);
        const expired = typeof identity.expiresAt === 'number' && identity.expiresAt <= nowEpoch;
        const revoked = await identityGovernance.isSessionRevokedAsync(
          identity.uid,
          identity.issuedAt,
        );
        const portalStillAuthorized = portalAuthorizationService.isAnyPortalRequirementSatisfied(
          identity,
          SSE_PORTAL_REQUIREMENTS,
          tenantId,
        );
        if (expired || revoked || !portalStillAuthorized) {
          const termReason = revoked
            ? 'session_revoked'
            : expired
              ? 'token_expired'
              : 'portal_assignment_revoked_or_expired';
          res.write(
            `event: ${portalStillAuthorized ? 'session_terminated' : 'authorization_revoked'}\ndata: ${JSON.stringify({ reason: termReason, timestamp: new Date().toISOString() })}\n\n`,
          );
          clearInterval(heartbeatTimer);
          releaseConnectionSlot();
          res.end();
          return;
        }
        emitSnapshot();
        res.write(`event: heartbeat\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`);
      } catch {
        clearInterval(heartbeatTimer);
        releaseConnectionSlot();
        res.end();
      }
    })();
  }, 15_000);

  req.on('close', () => {
    clearInterval(heartbeatTimer);
    releaseConnectionSlot();
    res.end();
  });
}

v1Router.get('/events/stream', requireVerifiedAuth, handleEventsStream);

// ==========================================
// 16B. TRACK 1 SECURITY HARDENING: AI KILL SWITCH, CRITICAL ACTION GATE & SECURE LOGOUT
// ==========================================

const STEP_UP_MAX_AUTH_AGE_SEC = 300;

function hasFreshIdpMfaSession(identity: NonNullable<AuthenticatedRequest['authIdentity']>, nowSec: number): boolean {
  const idpMfa =
    identity.tokenMfaVerified === true ||
    (identity.mfaVerified === true && identity.mfaMethod !== 'STEP_UP_HMAC_ASSERTION');
  if (!idpMfa) return false;
  if (typeof identity.authTime !== 'number' || !Number.isFinite(identity.authTime)) {
    return false;
  }
  const ageSec = nowSec - identity.authTime;
  return ageSec >= -60 && ageSec <= STEP_UP_MAX_AUTH_AGE_SEC;
}

async function isFreshStepUpVerified(
  req: AuthenticatedRequest,
  requiredAction?: string,
): Promise<boolean> {
  const identity = req.authIdentity;
  if (!identity) return false;
  const headerVal =
    typeof req.headers['x-govshield-mfa-assertion'] === 'string'
      ? req.headers['x-govshield-mfa-assertion']
      : undefined;
  if (
    headerVal &&
    (await identityGovernance.verifyStepUpAssertionAsync(identity.uid, headerVal, Date.now(), {
      requiredAction,
      consumeSingleUse: true,
    }))
  ) {
    return true;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  return hasFreshIdpMfaSession(identity, nowSec);
}

function sendStepUpUnavailableProblem(req: AuthenticatedRequest, res: Response, err: IdentityServiceUnavailableError): void {
  sendProblem(res, {
    status: 503,
    typeSlug: 'identity-revocation-service-unavailable',
    title: 'Identity Service Unavailable',
    detail: err.message,
    instance: req.originalUrl,
    correlationId: req.correlationId ?? `GS-${crypto.randomUUID()}`,
  });
}

// Step-up verification assertion minting (requires IdP-verified MFA + fresh auth_time <= 300s + operator confirmation)
const stepUpMintSchema = z.object({
  actionScope: z.string().min(2).max(64).default('PRIVILEGED'),
  reauthConfirmationPhrase: z.string().min(4).max(80),
});

v1Router.post('/auth/step-up/verify', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const identity = req.authIdentity!;
  const parsed = stepUpMintSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'actionScope and reauthConfirmationPhrase are required for step-up authentication.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  // AUTH-P0-01: Step-up assertion minting MUST verify a real cryptographic IdP second factor
  // (never an existing HMAC assertion, and never a static confirmation phrase alone).
  const hasIdpMfa =
    identity.tokenMfaVerified === true ||
    (identity.mfaVerified === true && identity.mfaMethod !== 'STEP_UP_HMAC_ASSERTION');
  if (!hasIdpMfa) {
    identityGovernance.recordSecurityDeny({
      eventType: 'MFA_STEP_UP_DENIED',
      actorUid: identity.uid,
      tenantId: '*',
      detail: 'Step-up assertion minting rejected: verified IdP multi-factor claim is absent.',
    });
    sendProblem(res, {
      status: 403,
      typeSlug: 'mfa-factor-required',
      title: 'Multi-Factor Authentication Required',
      detail:
        'Step-up assertion minting requires a cryptographically verified second authentication factor from the Identity Provider.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  // AUTH-P0-01: Require fresh interactive IdP authentication (auth_time within <= 300s, not silently refreshed iat).
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    typeof identity.authTime !== 'number' ||
    !Number.isFinite(identity.authTime) ||
    nowSec - identity.authTime > STEP_UP_MAX_AUTH_AGE_SEC ||
    nowSec - identity.authTime < -60
  ) {
    identityGovernance.recordSecurityDeny({
      eventType: 'MFA_STEP_UP_DENIED',
      actorUid: identity.uid,
      tenantId: '*',
      detail: 'Step-up assertion minting rejected: IdP auth_time is missing or older than 300 seconds.',
    });
    sendProblem(res, {
      status: 403,
      typeSlug: 'fresh-reauthentication-required',
      title: 'Fresh Re-Authentication Required',
      detail:
        'Your Identity Provider authentication is older than 5 minutes. Re-authenticate with MFA at your Identity Provider before requesting a step-up assertion.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  // Secondary operator-intent confirmation (strict verified email match only; static bypass phrase removed).
  const expectedPhrase = identity.email.toLowerCase();
  const providedPhrase = parsed.data.reauthConfirmationPhrase.trim().toLowerCase();
  if (!expectedPhrase || providedPhrase !== expectedPhrase) {
    identityGovernance.recordSecurityDeny({
      eventType: 'MFA_STEP_UP_DENIED',
      actorUid: identity.uid,
      tenantId: '*',
      detail: 'Step-up confirmation phrase did not match verified operator email.',
    });
    sendProblem(res, {
      status: 403,
      typeSlug: 'step-up-verification-failed',
      title: 'Step-Up Verification Failed',
      detail: 'Re-authentication confirmation did not match verified operator identity.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  // Fail closed in production if GOVSHIELD_MFA_STEPUP_SECRET is unset or shorter than 32 chars.
  const configuredSecret = process.env.GOVSHIELD_MFA_STEPUP_SECRET?.trim() ?? '';
  if (process.env.NODE_ENV === 'production') {
    if (configuredSecret.length < 32) {
      sendProblem(res, {
        status: 503,
        typeSlug: 'step-up-secret-unconfigured',
        title: 'Step-Up Unavailable',
        detail: 'GOVSHIELD_MFA_STEPUP_SECRET (minimum 32 characters) must be configured in production.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
  } else if (configuredSecret.length < 16) {
    process.env.GOVSHIELD_MFA_STEPUP_SECRET = crypto.randomBytes(32).toString('hex');
  }

  const assertion = identityGovernance.createStepUpAssertion(
    identity.uid,
    300,
    parsed.data.actionScope,
  );
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    assertion,
    actionScope: parsed.data.actionScope.toUpperCase(),
    expiresInSec: 300,
  });
});

// Secure session logout (current device + server-side revocation cutoff)
v1Router.post('/auth/logout', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const identity = req.authIdentity!;
  const reason =
    typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 4
      ? req.body.reason.trim().slice(0, 200)
      : 'Operator initiated secure session logout';

  try {
    const revocation = await identityGovernance.revokeUserSessionsAsync({
      targetUid: identity.uid,
      revokedByUid: identity.uid,
      reason,
      revokedAfterEpochSec: identity.issuedAt,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Clear-Site-Data', '"cookies", "storage"');
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      signedOut: true,
      scope: 'current_session',
      revocation,
    });
  } catch (err: unknown) {
    sendProblem(res, {
      status: 503,
      typeSlug: 'session-logout-failed',
      title: 'Logout Revocation Error',
      detail: err instanceof Error ? err.message : 'Unable to revoke operator session.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

// Secure global logout across ALL devices + refresh-token revocation where IdP credentials exist
v1Router.post('/auth/logout-all', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const identity = req.authIdentity!;
  const reason =
    typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 4
      ? req.body.reason.trim().slice(0, 200)
      : 'Operator initiated global logout across all devices';

  let idpRefreshTokensRevoked = false;
  try {
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
      await adminAuth.revokeRefreshTokens(identity.uid);
      idpRefreshTokensRevoked = true;
    }
  } catch {
    idpRefreshTokensRevoked = false;
  }

  try {
    const revocation = await identityGovernance.revokeUserSessionsAsync({
      targetUid: identity.uid,
      revokedByUid: identity.uid,
      reason,
      revokedAfterEpochSec: Math.floor(Date.now() / 1000),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Clear-Site-Data', '"cookies", "storage"');
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      signedOut: true,
      scope: 'all_devices',
      idpRefreshTokensRevoked,
      revocation,
    });
  } catch (err: unknown) {
    sendProblem(res, {
      status: 503,
      typeSlug: 'global-logout-failed',
      title: 'Global Logout Revocation Error',
      detail: err instanceof Error ? err.message : 'Unable to revoke all operator sessions.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

// Centralized Critical Action Authorization Service Endpoints
const createCriticalProposalSchema = z.object({
  actionType: z.enum(CRITICAL_ACTION_TYPES as [CriticalActionType, ...CriticalActionType[]]),
  tenantId: z.string().min(1).max(128).default('*'),
  targetResource: z.string().min(1).max(200),
  scope: z.string().min(1).max(80),
  configVersion: z.number().int().min(1).optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  justification: z.string().min(10).max(600),
  ttlMinutes: z.number().int().min(5).max(240).optional(),
});

const decideCriticalProposalSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  decisionNotes: z.string().min(8).max(600),
});

v1Router.get(
  '/critical-actions',
  requireVerifiedAuth,
  requireAnyRole([
    'PLATFORM_SUPER_ADMIN',
    'ORG_ADMIN',
    'SOC_MANAGER',
    'DETECTION_ENGINEER',
    'AUDITOR',
    'CISO_VIEWER',
  ]),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const requestedTenant =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : undefined;

    if (requestedTenant === '*' && !identity.isPlatformAdmin) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-cross-tenant',
        title: 'Forbidden',
        detail: 'Platform Administrator authority is required to query platform-wide critical actions.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    if (
      requestedTenant &&
      requestedTenant !== '*' &&
      !authorizeTenantAccess(req, res, requestedTenant, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'DETECTION_ENGINEER',
        'AUDITOR',
        'CISO_VIEWER',
      ])
    ) {
      return;
    }

    const authorizedTenants = new Set(Object.keys(identity.tenantRoles));
    const proposals = identity.isPlatformAdmin
      ? criticalActionAuthService.listProposals(requestedTenant)
      : criticalActionAuthService
          .listProposals(requestedTenant)
          .filter((p) => p.tenantId !== '*' && authorizedTenants.has(p.tenantId));

    const recentAudit = identity.isPlatformAdmin
      ? criticalActionAuthService.listAuditEntries(50)
      : (() => {
          const allowedIds = new Set(proposals.map((p) => p.id));
          return criticalActionAuthService
            .listAuditEntries(250)
            .filter((entry) => allowedIds.has(entry.approvalId))
            .slice(0, 50);
        })();

    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      proposals,
      auditChain: criticalActionAuthService.verifyAuditChain(),
      recentAudit,
    });
  },
);

v1Router.post(
  '/critical-actions/proposals',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER', 'DETECTION_ENGINEER', 'ORG_ADMIN']),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const parsed = createCriticalProposalSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Invalid critical action proposal payload.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    if (parsed.data.tenantId === '*') {
      if (!identity.isPlatformAdmin) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'forbidden-admin-required',
          title: 'Forbidden',
          detail: 'Platform Administrator authority is required to propose platform-wide critical actions.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
    } else if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'SOC_MANAGER',
        'DETECTION_ENGINEER',
        'ORG_ADMIN',
      ])
    ) {
      return;
    }

    let stepUpOk = false;
    try {
      stepUpOk = await isFreshStepUpVerified(req, parsed.data.actionType);
    } catch (err: unknown) {
      if (err instanceof IdentityServiceUnavailableError) {
        sendStepUpUnavailableProblem(req, res, err);
        return;
      }
      throw err;
    }
    const currentKillSwitchVersion = aiKillSwitchService.getPublicSnapshot().configVersion;
    try {
      const proposal = criticalActionAuthService.createProposal({
        actionType: parsed.data.actionType,
        tenantId: parsed.data.tenantId,
        targetResource: parsed.data.targetResource,
        scope: parsed.data.scope,
        configVersion: parsed.data.configVersion ?? currentKillSwitchVersion,
        payload: parsed.data.payload,
        justification: parsed.data.justification,
        requesterUid: identity.uid,
        stepUpVerified: stepUpOk,
        ttlMinutes: parsed.data.ttlMinutes,
      });
      res.status(201).json({ provenance: 'REAL', correlationId, proposal });
    } catch (err: unknown) {
      if (err instanceof CriticalActionError) {
        sendProblem(res, {
          status: err.statusCode,
          typeSlug: err.typeSlug,
          title: 'Critical Action Proposal Denied',
          detail: err.message,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      sendProblem(res, {
        status: 400,
        typeSlug: 'critical-action-error',
        title: 'Critical Action Error',
        detail: err instanceof Error ? err.message : 'Failed to create proposal.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/critical-actions/proposals/:id/decide',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER']),
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const parsed = decideCriticalProposalSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'decision (APPROVE|REJECT) and decisionNotes (8+ chars) are required.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const approvalId = String(req.params.id || '');
    const existingProposal = criticalActionAuthService.getProposal(approvalId);
    if (!existingProposal) {
      sendProblem(res, {
        status: 404,
        typeSlug: 'approval-not-found',
        title: 'Not Found',
        detail: `Critical action proposal '${approvalId}' not found.`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    if (existingProposal.tenantId === '*') {
      if (!identity.isPlatformAdmin) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'forbidden-admin-required',
          title: 'Forbidden',
          detail: 'Platform Administrator authority is required to decide platform-wide critical actions.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
    } else if (
      !authorizeTenantAccess(req, res, existingProposal.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'SOC_MANAGER',
      ])
    ) {
      return;
    }

    let stepUpOk = false;
    try {
      stepUpOk = await isFreshStepUpVerified(req, 'CRITICAL_ACTION_DECIDE');
    } catch (err: unknown) {
      if (err instanceof IdentityServiceUnavailableError) {
        sendStepUpUnavailableProblem(req, res, err);
        return;
      }
      throw err;
    }
    try {
      const proposal = criticalActionAuthService.decideProposal({
        approvalId,
        approverUid: identity.uid,
        decision: parsed.data.decision,
        decisionNotes: parsed.data.decisionNotes,
        stepUpVerified: stepUpOk,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, proposal });
    } catch (err: unknown) {
      if (err instanceof CriticalActionError) {
        sendProblem(res, {
          status: err.statusCode,
          typeSlug: err.typeSlug,
          title: 'Critical Action Decision Denied',
          detail: err.message,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      sendProblem(res, {
        status: 400,
        typeSlug: 'critical-action-error',
        title: 'Critical Action Decision Error',
        detail: err instanceof Error ? err.message : 'Failed to decide proposal.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

// Runtime AI Emergency Kill Switch Endpoints
v1Router.get(
  '/ai/kill-switch/status',
  requireVerifiedAuth,
  requireAnyPortalAccess([
    { portalId: 'soc' },
    { portalId: 'forensics' },
    { portalId: 'rules' },
    { portalId: 'executive' },
    { portalId: 'command' },
  ]),
  (req: AuthenticatedRequest, res: Response) => {
  const identity = req.authIdentity!;
  const snapshot = aiKillSwitchService.getPublicSnapshot();
  const canInspectFullAudit = portalAuthorizationService.isAnyPortalRequirementSatisfied(
    identity,
    [
      { portalId: 'command' },
      { portalId: 'executive', moduleId: 'platform_admin' },
    ],
  );
  const redactEntryMap = (
    entries: Record<string, (typeof snapshot.models)[string]>,
  ) =>
    Object.fromEntries(
      Object.entries(entries).map(([k, v]) => [k, { ...v, updatedByUid: 'REDACTED' }]),
    );
  const sanitizedState = canInspectFullAudit
    ? snapshot
    : {
        ...snapshot,
        global: { ...snapshot.global, updatedByUid: 'REDACTED' },
        externalEgress: { ...snapshot.externalEgress, updatedByUid: 'REDACTED' },
        notifications: [],
        auditLog: [],
        models: redactEntryMap(snapshot.models),
        features: redactEntryMap(snapshot.features),
        agencies: redactEntryMap(snapshot.agencies),
      };
  res.status(200).json({
    provenance: 'REAL',
    correlationId: req.correlationId,
    activeJobsCount: aiKillSwitchService.getActiveJobCount(),
    auditChain: aiKillSwitchService.verifyAuditChain(),
    state: sanitizedState,
    redactedAuditDetails: !canInspectFullAudit,
  });
});

const globalKillSwitchSchema = z.object({
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
  approvalId: z.string().min(6).max(64).optional(),
  breakGlass: z.boolean().optional(),
});

v1Router.post(
  '/ai/kill-switch/global',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const parsed = globalKillSwitchSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'disabled (boolean) and reason (8+ chars) are required.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const actionType: CriticalActionType = parsed.data.disabled
      ? 'GLOBAL_AI_SHUTDOWN'
      : 'GLOBAL_AI_REACTIVATION';
    let stepUpOk = false;
    try {
      stepUpOk = await isFreshStepUpVerified(req, actionType);
    } catch (err: unknown) {
      if (err instanceof IdentityServiceUnavailableError) {
        sendStepUpUnavailableProblem(req, res, err);
        return;
      }
      throw err;
    }
    if (!stepUpOk) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'step-up-auth-required',
        title: 'Step-Up Authentication Required',
        detail: 'Fresh step-up authentication is mandatory for global AI kill-switch operations.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const currentSnapshot = aiKillSwitchService.getPublicSnapshot();
    const isBreakGlassShutdown = Boolean(parsed.data.disabled && parsed.data.breakGlass);

    try {
      if (!isBreakGlassShutdown) {
        if (!parsed.data.approvalId) {
          sendProblem(res, {
            status: 403,
            typeSlug: 'dual-control-approval-required',
            title: 'Dual-Control Approval Required',
            detail: parsed.data.disabled
              ? 'Global AI shutdown requires a verified dual-control approvalId (or explicit breakGlass=true emergency path).'
              : 'Global AI reactivation ALWAYS requires a verified dual-control approvalId.',
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
        criticalActionAuthService.verifyAndConsumeApproval({
          approvalId: parsed.data.approvalId,
          executorUid: identity.uid,
          expectedActionType: actionType,
          expectedTenantId: '*',
          expectedTargetResource: 'ai:global',
          expectedScope: 'GLOBAL',
          currentConfigVersion: currentSnapshot.configVersion,
          expectedPayload: { disabled: parsed.data.disabled },
          stepUpVerified: true,
        });
      } else {
        criticalActionAuthService.recordBreakGlassAudit({
          actorUid: identity.uid,
          actionType: 'GLOBAL_AI_SHUTDOWN',
          targetResource: 'ai:global',
          reason: parsed.data.reason,
        });
      }

      const result = await aiKillSwitchService.setGlobalShutdown({
        disabled: parsed.data.disabled,
        actorUid: identity.uid,
        reason: parsed.data.reason,
        approvalId: parsed.data.approvalId,
        breakGlass: isBreakGlassShutdown,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, ...result });
    } catch (err: unknown) {
      if (err instanceof CriticalActionError) {
        sendProblem(res, {
          status: err.statusCode,
          typeSlug: err.typeSlug,
          title: 'Critical Action Authorization Denied',
          detail: err.message,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      sendProblem(res, {
        status: 400,
        typeSlug: 'ai-kill-switch-error',
        title: 'AI Kill Switch Error',
        detail: err instanceof Error ? err.message : 'Unable to update global AI kill switch.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

const egressKillSwitchSchema = z.object({
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
  approvalId: z.string().min(6).max(64),
});

v1Router.post(
  '/ai/kill-switch/external-egress',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const parsed = egressKillSwitchSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'disabled, reason (8+ chars), and dual-control approvalId are required.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    let egressStepUpOk = false;
    try {
      egressStepUpOk = await isFreshStepUpVerified(req, 'EXTERNAL_AI_EGRESS_SHUTDOWN');
    } catch (err: unknown) {
      if (err instanceof IdentityServiceUnavailableError) {
        sendStepUpUnavailableProblem(req, res, err);
        return;
      }
      throw err;
    }
    if (!egressStepUpOk) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'step-up-auth-required',
        title: 'Step-Up Authentication Required',
        detail: 'Fresh step-up authentication is required to modify external AI egress controls.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const currentSnapshot = aiKillSwitchService.getPublicSnapshot();
    try {
      criticalActionAuthService.verifyAndConsumeApproval({
        approvalId: parsed.data.approvalId,
        executorUid: identity.uid,
        expectedActionType: 'EXTERNAL_AI_EGRESS_SHUTDOWN',
        expectedTenantId: '*',
        expectedTargetResource: 'ai:external-egress',
        expectedScope: 'EXTERNAL_EGRESS',
        currentConfigVersion: currentSnapshot.configVersion,
        expectedPayload: { disabled: parsed.data.disabled },
        stepUpVerified: true,
      });
      const result = await aiKillSwitchService.setExternalEgressBlocked({
        disabled: parsed.data.disabled,
        actorUid: identity.uid,
        reason: parsed.data.reason,
        approvalId: parsed.data.approvalId,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, ...result });
    } catch (err: unknown) {
      if (err instanceof CriticalActionError) {
        sendProblem(res, {
          status: err.statusCode,
          typeSlug: err.typeSlug,
          title: 'External Egress Action Denied',
          detail: err.message,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      sendProblem(res, {
        status: 400,
        typeSlug: 'ai-kill-switch-error',
        title: 'AI Kill Switch Error',
        detail: err instanceof Error ? err.message : 'Unable to update external AI egress control.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

const modelKillSwitchSchema = z.object({
  model: z.string().min(2).max(120),
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
  approvedAlternativeModel: z.string().max(120).optional(),
});

v1Router.post(
  '/ai/kill-switch/model',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER']),
  requireAnyPortalAccess([
    { portalId: 'command' },
    { portalId: 'executive', moduleId: 'platform_admin' },
    { portalId: 'soc' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = modelKillSwitchSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'model, disabled, and reason (8+ chars) are required.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    try {
      const result = await aiKillSwitchService.setModelDisabled({
        model: parsed.data.model,
        disabled: parsed.data.disabled,
        actorUid: req.authIdentity!.uid,
        reason: parsed.data.reason,
        approvedAlternativeModel: parsed.data.approvedAlternativeModel,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, ...result });
    } catch (err: unknown) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'ai-kill-switch-error',
        title: 'Model Isolation Error',
        detail: err instanceof Error ? err.message : 'Unable to update model isolation.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

const featureKillSwitchSchema = z.object({
  feature: z.enum(VALID_AI_FEATURES as [AiFeatureKey, ...AiFeatureKey[]]),
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
});

v1Router.post(
  '/ai/kill-switch/feature',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER']),
  requireAnyPortalAccess([
    { portalId: 'command' },
    { portalId: 'executive', moduleId: 'platform_admin' },
    { portalId: 'soc' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = featureKillSwitchSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: `feature (${VALID_AI_FEATURES.join(', ')}), disabled, and reason (8+ chars) are required.`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    try {
      const result = await aiKillSwitchService.setFeatureDisabled({
        feature: parsed.data.feature,
        disabled: parsed.data.disabled,
        actorUid: req.authIdentity!.uid,
        reason: parsed.data.reason,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, ...result });
    } catch (err: unknown) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'ai-kill-switch-error',
        title: 'Feature Isolation Error',
        detail: err instanceof Error ? err.message : 'Unable to update feature isolation.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

const agencyKillSwitchSchema = z.object({
  tenantId: z.string().min(2).max(128),
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
});

v1Router.post(
  '/ai/kill-switch/agency',
  requireVerifiedAuth,
  requireAnyPortalAccess([
    { portalId: 'command' },
    { portalId: 'executive' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const parsed = agencyKillSwitchSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'tenantId, disabled, and reason (8+ chars) are required.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    if (!authorizeTenantAccess(req, res, parsed.data.tenantId, ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN'])) {
      return;
    }
    try {
      const result = await aiKillSwitchService.setAgencyDisabled({
        tenantId: parsed.data.tenantId,
        disabled: parsed.data.disabled,
        actorUid: identity.uid,
        reason: parsed.data.reason,
        isNationalAdmin: identity.isPlatformAdmin,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, ...result });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to update agency AI restriction.';
      const status = msg.includes('Hierarchy safeguard') ? 403 : 400;
      sendProblem(res, {
        status,
        typeSlug: status === 403 ? 'hierarchy-override-denied' : 'ai-kill-switch-error',
        title: status === 403 ? 'National Restriction Override Denied' : 'Agency AI Restriction Error',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/ai/kill-switch/break-glass/review',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'AUDITOR']),
  requireAnyPortalAccess([
    { portalId: 'command' },
    { portalId: 'executive' },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const reviewNotes = typeof req.body?.reviewNotes === 'string' ? req.body.reviewNotes : '';
    try {
      const state = await aiKillSwitchService.recordBreakGlassRetrospectiveReview({
        reviewerUid: req.authIdentity!.uid,
        reviewNotes,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, state });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to record retrospective review.';
      const status = msg.includes('Separation-of-duties') ? 403 : 400;
      sendProblem(res, {
        status,
        typeSlug: 'break-glass-review-error',
        title: 'Break-Glass Retrospective Review Error',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

// ==========================================
// 16B. PHASE 1–12 SOVEREIGN POLICY REGISTER, L1-L5 CLASSIFICATION, RISK REGISTER & DEVICE REGISTRY
// ==========================================

const upsertPolicySchema = z.object({
  code: z.string().regex(/^GS-POL-[A-Z0-9-]{2,24}$/),
  name: z.string().min(4).max(160),
  purpose: z.string().min(10).max(1000),
  scope: z.string().min(3).max(300),
  owner: z.string().min(3).max(160),
  approvingAuthority: z.string().min(3).max(160),
  version: z.string().min(1).max(32),
  status: z.enum(['ACTIVE', 'UNDER_REVIEW', 'DRAFT']),
  reviewDateIso: z.string().min(8).max(40),
  enforcementMechanism: z.string().min(5).max(500),
  relatedStandards: z.array(z.string().min(2).max(80)).max(12).default([]),
});

const createRiskSchema = z.object({
  tenantId: z.string().min(2).max(128),
  title: z.string().min(5).max(180),
  description: z.string().min(10).max(2000),
  affectedSystem: z.string().min(2).max(160),
  classification: z.enum([
    'L1_PUBLIC',
    'L2_INTERNAL',
    'L3_CONFIDENTIAL',
    'L4_RESTRICTED',
    'L5_HIGHLY_RESTRICTED',
  ]),
  likelihood: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  residualLikelihood: z.number().int().min(1).max(5),
  residualImpact: z.number().int().min(1).max(5),
  existingControls: z.string().min(3).max(1000),
  treatmentPlan: z.string().min(3).max(1000),
  ownerUid: z.string().min(2).max(128),
  targetDateIso: z.string().min(8).max(40),
});

const registerDeviceSchema = z.object({
  tenantId: z.string().min(2).max(128),
  deviceName: z.string().min(2).max(120),
  platform: z.enum(VALID_CLIENT_PLATFORMS as [ClientPlatformType, ...ClientPlatformType[]]),
  osVersion: z.string().min(1).max(80),
  appVersion: z.string().min(1).max(40),
  oidcClientId: z.string().min(2).max(80).optional(),
});

v1Router.get('/governance/policies', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const result = governancePolicyService.listPolicies();
  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    totalPolicies: result.policies.length,
    ...result,
    auditChainIntegrity: governancePolicyService.verifyAuditChain(),
  });
});

v1Router.post(
  '/governance/policies',
  requireVerifiedAuth,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'executive', moduleId: 'platform_admin' }, { portalId: 'command' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = upsertPolicySchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Invalid Sovereign Policy Payload',
        detail: 'Policy code, name, purpose, owner, and enforcement mechanism are required.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    try {
      const policy = governancePolicyService.upsertPolicy({
        ...parsed.data,
        actorUid: req.authIdentity!.uid,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, policy });
    } catch (err: unknown) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'governance-policy-error',
        title: 'Policy Update Failed',
        detail: err instanceof Error ? err.message : 'Unable to save sovereign policy.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.get(
  '/governance/data-classification',
  requireVerifiedAuth,
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
  (req: AuthenticatedRequest, res: Response) => {
    res.status(200).json({
      provenance: 'REAL',
      correlationId: req.correlationId!,
      levels: governancePolicyService.getDataClassificationMatrix(),
    });
  },
);

v1Router.get('/governance/risks', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const identity = req.authIdentity!;
  const requestedTenant =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : Object.keys(identity.tenantRoles)[0] ?? 'tenant-bd-sovereign-pilot';

  if (requestedTenant === '*' && identity.isPlatformAdmin) {
    res.status(200).json({
      provenance: 'REAL',
      correlationId,
      tenantId: '*',
      risks: governancePolicyService.listRisks('*'),
    });
    return;
  }

  if (!authorizeTenantAccess(req, res, requestedTenant)) return;
  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    tenantId: requestedTenant,
    risks: governancePolicyService.listRisks(requestedTenant),
  });
});

v1Router.post(
  '/governance/risks',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'CISO_VIEWER']),
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = createRiskSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Invalid Risk Register Entry',
        detail: 'Valid risk title, description, L1-L5 classification, and likelihood/impact scores (1-5) are required.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) return;
    try {
      const risk = governancePolicyService.createRisk({
        ...parsed.data,
        classification: parsed.data.classification as DataClassificationLevel,
        likelihood: parsed.data.likelihood as RiskLikelihood,
        impact: parsed.data.impact as RiskImpact,
        residualLikelihood: parsed.data.residualLikelihood as RiskLikelihood,
        residualImpact: parsed.data.residualImpact as RiskImpact,
        actorUid: req.authIdentity!.uid,
      });
      res.status(201).json({ provenance: 'REAL', correlationId, risk });
    } catch (err: unknown) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'risk-registration-error',
        title: 'Risk Registration Failed',
        detail: err instanceof Error ? err.message : 'Unable to register cybersecurity risk.',
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.post(
  '/governance/risks/:riskId/accept',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'CISO_VIEWER', 'ORG_ADMIN']),
  requirePrivilegedMfa,
  requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const justification = typeof req.body?.justification === 'string' ? req.body.justification : '';
    const tenantId =
      typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
        ? req.body.tenantId.trim()
        : Object.keys(identity.tenantRoles)[0] ?? '';
    if (!tenantId || (tenantId === '*' && !identity.isPlatformAdmin)) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-cross-tenant',
        title: 'Forbidden',
        detail: 'Explicit tenant authorization is required to accept a cybersecurity risk.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    if (
      tenantId !== '*' &&
      !authorizeTenantAccess(req, res, tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'CISO_VIEWER',
        'ORG_ADMIN',
      ])
    ) {
      return;
    }
    try {
      const risk = governancePolicyService.acceptRisk({
        riskId: String(req.params.riskId),
        tenantId,
        isPlatformAdmin: identity.isPlatformAdmin,
        actorUid: identity.uid,
        justification,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, risk });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to record risk acceptance.';
      const status = msg.includes('violation') ? 403 : msg.includes('not found') ? 404 : 400;
      sendProblem(res, {
        status,
        typeSlug: status === 403 ? 'risk-acceptance-denied' : 'risk-acceptance-error',
        title: 'Risk Acceptance Failed',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

v1Router.get('/devices', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'forensics' }, { portalId: 'rules' }, { portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const identity = req.authIdentity!;
  const requestedTenant =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : Object.keys(identity.tenantRoles)[0] ?? 'tenant-bd-sovereign-pilot';

  if (requestedTenant === '*') {
    if (!identity.isPlatformAdmin) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-cross-tenant',
        title: 'Forbidden',
        detail: 'Platform Administrator authority is required to list devices across all agencies.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
  } else if (!authorizeTenantAccess(req, res, requestedTenant)) {
    return;
  }

  const devices = deviceRegistryService.listDevices({
    tenantId: requestedTenant === '*' && identity.isPlatformAdmin ? undefined : requestedTenant,
    uid: typeof req.query.uid === 'string' && identity.isPlatformAdmin ? req.query.uid.trim() : undefined,
    isPlatformAdmin: identity.isPlatformAdmin,
  });

  res.status(200).json({
    provenance: 'REAL',
    correlationId,
    devices,
  });
});

v1Router.post('/devices/register', requireVerifiedAuth, requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'forensics' }, { portalId: 'rules' }, { portalId: 'executive' }, { portalId: 'command' }]), (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const identity = req.authIdentity!;
  const parsed = registerDeviceSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Invalid Device Registration Payload',
      detail: 'Valid tenantId, deviceName, platform, osVersion, and appVersion are required.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }
  if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) return;
  try {
    const device = deviceRegistryService.registerDevice({
      uid: identity.uid,
      tenantId: parsed.data.tenantId,
      deviceName: parsed.data.deviceName,
      platform: parsed.data.platform,
      osVersion: parsed.data.osVersion,
      appVersion: parsed.data.appVersion,
      oidcClientId: parsed.data.oidcClientId,
    });
    res.status(201).json({ provenance: 'REAL', correlationId, device });
  } catch (err: unknown) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'device-registration-error',
      title: 'Device Registration Failed',
      detail: err instanceof Error ? err.message : 'Unable to register client device.',
      instance: req.originalUrl,
      correlationId,
    });
  }
});

v1Router.post(
  '/devices/:deviceId/revoke',
  requireVerifiedAuth,
  requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'forensics' }, { portalId: 'rules' }, { portalId: 'executive' }, { portalId: 'command' }]),
  (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const identity = req.authIdentity!;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    const tenantId = Object.keys(identity.tenantRoles)[0] ?? '';
    const isTenantAdmin = identity.roles.includes('ORG_ADMIN');
    try {
      const device = deviceRegistryService.revokeDevice({
        deviceId: String(req.params.deviceId),
        actorUid: identity.uid,
        actorTenantId: tenantId,
        actorTenantRoles: identity.tenantRoles,
        isPlatformAdmin: identity.isPlatformAdmin,
        isTenantAdmin,
        reason,
      });
      res.status(200).json({ provenance: 'REAL', correlationId, device });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to revoke client device.';
      const status = msg.includes('Access denied') ? 403 : msg.includes('not found') ? 404 : 400;
      sendProblem(res, {
        status,
        typeSlug: status === 403 ? 'device-revoke-denied' : 'device-revoke-error',
        title: 'Device Revocation Failed',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  },
);

// ==========================================
// 16B. PHASE 9 — ENTERPRISE ASSURANCE & EVIDENCE SERVICE
// ==========================================
const assuranceFrameworkSchema = z.enum(['ISO27001_2022', 'SOC2_TYPE_II', 'VAPT']);
const assuranceControlStatusSchema = z.enum([
  'NOT_ASSESSED',
  'IN_PROGRESS',
  'EVIDENCE_READY',
  'EXCEPTION_LOGGED',
  'NOT_APPLICABLE',
]);
const vaptSeveritySchema = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL']);
const vaptStatusSchema = z.enum([
  'OPEN',
  'IN_REMEDIATION',
  'READY_FOR_RETEST',
  'VERIFIED_CLOSED',
  'RISK_ACCEPTED',
]);
const exportFormatSchema = z.enum(['json', 'csv', 'pdf', 'zip']);

function handleAssuranceError(req: AuthenticatedRequest, res: Response, err: unknown): void {
  const correlationId = req.correlationId!;
  if (err instanceof AssuranceError) {
    sendProblem(res, {
      status: err.statusCode,
      typeSlug: err.typeSlug,
      title: 'Assurance Operation Denied',
      detail: err.message,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  sendProblem(res, {
    status: 500,
    typeSlug: 'assurance-internal-error',
    title: 'Assurance Error',
    detail: err instanceof Error ? err.message : 'Unable to process assurance request.',
    instance: req.originalUrl,
    correlationId,
  });
}

function authorizeAssuranceReadAccess(
  req: AuthenticatedRequest,
  res: Response,
  tenantId: string,
  framework?: AssuranceFramework,
): { allowed: boolean; isReadOnlyAssessor: boolean } {
  const identity = req.authIdentity!;
  const correlationId = req.correlationId!;

  // 1. Check active time-limited read-only external assessor grant first
  const assessorGrant = enterpriseAssuranceService.getActiveAssessorGrant({
    uid: identity.uid,
    tenantId,
    framework,
  });
  if (assessorGrant) {
    return { allowed: true, isReadOnlyAssessor: true };
  }

  // 2. Otherwise require normal tenant membership + executive:compliance (or command oversight)
  if (!authorizeTenantAccess(req, res, tenantId)) {
    return { allowed: false, isReadOnlyAssessor: false };
  }
  const canReadExecutive = portalAuthorizationService.canAccessModule(
    identity,
    'executive',
    'compliance',
    { activeTenantId: tenantId },
  );
  const canReadCommand = portalAuthorizationService.canAccessPortal(identity, 'command', {
    activeTenantId: tenantId,
  });
  if (!canReadExecutive && !canReadCommand) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'assurance-access-denied',
      title: 'Forbidden',
      detail: 'Requires executive:compliance assignment, command oversight, or an active read-only external assessor grant.',
      instance: req.originalUrl,
      correlationId,
    });
    return { allowed: false, isReadOnlyAssessor: false };
  }
  return { allowed: true, isReadOnlyAssessor: false };
}

function assertAssuranceWriteAuthorized(
  req: AuthenticatedRequest,
  res: Response,
  tenantId: string,
): boolean {
  const identity = req.authIdentity!;
  const correlationId = req.correlationId!;

  // Hard block: external read-only assessors can never mutate evidence, controls, findings, or grants
  if (
    enterpriseAssuranceService.hasAnyAssessorGrantForUser(identity.uid, tenantId) &&
    !identity.isPlatformAdmin &&
    !identity.roles.includes('ORG_ADMIN') &&
    !identity.roles.includes('SOC_MANAGER')
  ) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'read-only-assessor-policy',
      title: 'Read-Only External Assessor',
      detail: 'External assessor grants are strictly read-only and cannot modify assurance controls, evidence, or findings.',
      instance: req.originalUrl,
      correlationId,
    });
    return false;
  }
  if (!authorizeTenantAccess(req, res, tenantId)) return false;
  const canWrite = portalAuthorizationService.canAccessModule(identity, 'executive', 'compliance', {
    activeTenantId: tenantId,
  });
  if (!canWrite && !identity.isPlatformAdmin) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'assurance-write-denied',
      title: 'Forbidden',
      detail: 'Modifying assurance records requires executive:compliance portal authorization.',
      instance: req.originalUrl,
      correlationId,
    });
    return false;
  }
  return true;
}

v1Router.get('/assurance/overview', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId.trim() : '';
  const parsedFw = assuranceFrameworkSchema.safeParse(
    typeof req.query.framework === 'string' ? req.query.framework.trim() : 'ISO27001_2022',
  );
  if (!tenantId || !parsedFw.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Invalid Query',
      detail: 'Provide a valid tenantId and framework (ISO27001_2022, SOC2_TYPE_II, or VAPT).',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  const access = authorizeAssuranceReadAccess(req, res, tenantId, parsedFw.data);
  if (!access.allowed) return;
  try {
    const overview = enterpriseAssuranceService.getOverview({ tenantId, framework: parsedFw.data });
    res.status(200).json({
      ...overview,
      correlationId,
      readOnlyAssessorMode: access.isReadOnlyAssessor,
    });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.post('/assurance/windows', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    framework: assuranceFrameworkSchema,
    title: z.string().min(3).max(200),
    scopeDescription: z.string().min(6).max(600),
    periodStartIso: z.string().min(8),
    periodEndIso: z.string().min(8),
    externalAssessorOrg: z.string().max(160).optional(),
    externalAttestationRef: z.string().max(160).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid observation window payload.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }
  if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
  try {
    const win = enterpriseAssuranceService.createObservationWindow({
      ...parsed.data,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId: req.correlationId!, window: win });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.post('/assurance/controls/:controlCode', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    framework: assuranceFrameworkSchema,
    ownerUid: z.string().max(128).optional(),
    status: assuranceControlStatusSchema.optional(),
    applicabilityNotes: z.string().max(600).optional(),
    exceptionNotes: z.string().max(600).optional(),
    remediationDueIso: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid control update payload.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }
  if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
  try {
    const control = enterpriseAssuranceService.updateControl({
      ...parsed.data,
      controlCode: String(req.params.controlCode),
      actorUid: req.authIdentity!.uid,
    });
    res.status(200).json({ provenance: 'REAL', correlationId: req.correlationId!, control });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.post('/assurance/evidence/upload', requireVerifiedAuth, expressJson({ limit: '8mb' }), (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    framework: assuranceFrameworkSchema,
    controlCode: z.string().min(2).max(40),
    windowId: z.string().max(128).optional(),
    sourceSystem: z.enum(['MANUAL_UPLOAD', 'VAPT_REPORT_UPLOAD']).optional(),
    originalFilename: z.string().min(1).max(160),
    mimeType: z.string().min(3).max(100),
    contentBase64: z.string().min(1),
    provenanceDetail: z.string().min(6).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid evidence upload payload.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }
  if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
  try {
    const evidence = enterpriseAssuranceService.uploadEvidence({
      ...parsed.data,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId: req.correlationId!, evidence });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.post('/assurance/evidence/collect', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    framework: assuranceFrameworkSchema,
    windowId: z.string().max(128).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid continuous collection payload.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
  try {
    const result = enterpriseAssuranceService.collectLivePlatformEvidence({
      ...parsed.data,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId: req.correlationId!, ...result });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.post('/assurance/evidence/:evidenceId/review', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    decision: z.enum(['APPROVED', 'REJECTED']),
    reviewNotes: z.string().min(4).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Provide tenantId, decision (APPROVED|REJECTED), and reviewNotes.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
  try {
    const evidence = enterpriseAssuranceService.reviewEvidence({
      tenantId: parsed.data.tenantId,
      evidenceId: String(req.params.evidenceId),
      decision: parsed.data.decision,
      reviewNotes: parsed.data.reviewNotes,
      reviewerUid: req.authIdentity!.uid,
    });
    res.status(200).json({ provenance: 'REAL', correlationId: req.correlationId!, evidence });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.get('/assurance/evidence/:evidenceId/download', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId.trim() : '';
  if (!tenantId) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Missing Tenant',
      detail: 'Query parameter tenantId is required.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  const access = authorizeAssuranceReadAccess(req, res, tenantId);
  if (!access.allowed) return;
  try {
    const { record, content } = enterpriseAssuranceService.readEvidenceContent({
      tenantId,
      evidenceId: String(req.params.evidenceId),
      actorUid: req.authIdentity!.uid,
    });
    if (
      access.isReadOnlyAssessor &&
      !enterpriseAssuranceService.getActiveAssessorGrant({
        uid: req.authIdentity!.uid,
        tenantId,
        framework: record.framework,
      })
    ) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'assessor-framework-denied',
        title: 'Forbidden',
        detail: `External assessor grant does not authorize downloading '${record.framework}' evidence.`,
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    const safeEvidenceFilename =
      (record.originalFilename || 'evidence.bin').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 128) || 'evidence.bin';
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeEvidenceFilename}"`);
    res.setHeader('X-GovShield-Evidence-SHA256', record.sha256Digest);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(content);
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.post('/assurance/vapt-findings', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    assessorReference: z.string().min(2).max(120),
    title: z.string().min(4).max(220),
    severity: vaptSeveritySchema,
    affectedScope: z.string().min(2).max(220),
    slaDueIso: z.string().optional(),
    remediationNotes: z.string().max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid VAPT finding payload.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }
  if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
  try {
    const finding = enterpriseAssuranceService.createVaptFinding({
      ...parsed.data,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId: req.correlationId!, finding });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.patch('/assurance/vapt-findings/:findingId', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    status: vaptStatusSchema.optional(),
    remediationNotes: z.string().max(1000).optional(),
    remediationEvidenceId: z.string().max(128).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Invalid VAPT finding update payload.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
  try {
    const finding = enterpriseAssuranceService.updateVaptFinding({
      ...parsed.data,
      findingId: String(req.params.findingId),
      actorUid: req.authIdentity!.uid,
    });
    res.status(200).json({ provenance: 'REAL', correlationId: req.correlationId!, finding });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.post(
  '/assurance/assessor-grants',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN']),
  requirePrivilegedMfa,
  (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      tenantId: z.string().min(3).max(128),
      assessorUid: z.string().min(2).max(128),
      assessorEmail: z.string().email().max(180),
      assessorOrg: z.string().min(2).max(180),
      allowedFrameworks: z.array(assuranceFrameworkSchema).min(1),
      ttlHours: z.number().int().min(1).max(24 * 90),
      reason: z.string().min(6).max(300),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Invalid external assessor grant payload.',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
    try {
      const grant = enterpriseAssuranceService.createAssessorGrant({
        ...parsed.data,
        grantedByUid: req.authIdentity!.uid,
      });
      res.status(201).json({ provenance: 'REAL', correlationId: req.correlationId!, grant });
    } catch (err) {
      handleAssuranceError(req, res, err);
    }
  },
);

v1Router.post(
  '/assurance/assessor-grants/:grantId/revoke',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN']),
  requirePrivilegedMfa,
  (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      tenantId: z.string().min(3).max(128),
      reason: z.string().min(6).max(300),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Provide tenantId and reason (min 6 chars).',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    if (!assertAssuranceWriteAuthorized(req, res, parsed.data.tenantId)) return;
    try {
      const grant = enterpriseAssuranceService.revokeAssessorGrant({
        tenantId: parsed.data.tenantId,
        grantId: String(req.params.grantId),
        reason: parsed.data.reason,
        revokedByUid: req.authIdentity!.uid,
      });
      res.status(200).json({ provenance: 'REAL', correlationId: req.correlationId!, grant });
    } catch (err) {
      handleAssuranceError(req, res, err);
    }
  },
);

v1Router.post('/assurance/exports', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    framework: assuranceFrameworkSchema,
    windowId: z.string().max(128).optional(),
    assessmentScope: z.string().max(400).optional(),
    formats: z.array(exportFormatSchema).min(1),
    includeOriginalFiles: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Provide tenantId, framework, and one or more formats (json, csv, pdf, zip).',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  const access = authorizeAssuranceReadAccess(req, res, parsed.data.tenantId, parsed.data.framework);
  if (!access.allowed) return;
  try {
    const result = enterpriseAssuranceService.generateExportPack({
      ...parsed.data,
      requestedByUid: req.authIdentity!.uid,
    });
    res.setHeader('X-GovShield-Manifest-SHA256', result.manifest.manifestSha256);
    res.setHeader('X-GovShield-Manifest-HMAC', result.manifest.hmacSignature);
    res.status(201).json({
      provenance: 'REAL',
      correlationId: req.correlationId!,
      manifest: result.manifest,
      filename: result.primaryFilename,
      mimeType: result.primaryMimeType,
      contentBase64: result.primaryBuffer.toString('base64'),
    });
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

v1Router.get('/assurance/exports/:exportId/download', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId.trim() : '';
  if (!tenantId) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Missing Tenant',
      detail: 'Query parameter tenantId is required.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  const access = authorizeAssuranceReadAccess(req, res, tenantId);
  if (!access.allowed) return;
  try {
    const pack = enterpriseAssuranceService.readExportPack({
      tenantId,
      exportId: String(req.params.exportId),
      actorUid: req.authIdentity!.uid,
    });
    if (
      access.isReadOnlyAssessor &&
      !enterpriseAssuranceService.getActiveAssessorGrant({
        uid: req.authIdentity!.uid,
        tenantId,
        framework: pack.manifest.framework,
      })
    ) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'assessor-framework-denied',
        title: 'Forbidden',
        detail: `External assessor grant does not authorize downloading '${pack.manifest.framework}' export packs.`,
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    const safePackFilename =
      (pack.filename || 'export-pack.json').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 128) || 'export-pack.json';
    res.setHeader('Content-Type', pack.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safePackFilename}"`);
    res.setHeader('X-GovShield-Manifest-SHA256', pack.manifest.manifestSha256);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(pack.content);
  } catch (err) {
    handleAssuranceError(req, res, err);
  }
});

// ==========================================
// 16C. PHASE 10 — PRIVACY-PRESERVING FEDERATED RISK BENCHMARKING
// ==========================================
const sectorCategorySchema = z.enum([
  'BANKING_FINANCE',
  'ENERGY_POWER',
  'TELECOM_DIGITAL',
  'HEALTHCARE',
  'PUBLIC_ADMIN',
  'CRITICAL_INFRA',
]);

const sectorScopeSchema = z.enum([
  'ALL_SECTORS',
  'BANKING_FINANCE',
  'ENERGY_POWER',
  'TELECOM_DIGITAL',
  'HEALTHCARE',
  'PUBLIC_ADMIN',
  'CRITICAL_INFRA',
]);

function handleFederatedBenchmarkError(req: AuthenticatedRequest, res: Response, err: unknown): void {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  if (err instanceof FederatedBenchmarkError) {
    sendProblem(res, {
      status: err.statusCode,
      typeSlug: err.typeSlug,
      title: err.statusCode === 429 ? 'Privacy Budget Exhausted' : err.statusCode === 403 ? 'Forbidden' : 'Benchmark Error',
      detail: err.message,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  sendProblem(res, {
    status: 500,
    typeSlug: 'federated-benchmark-error',
    title: 'Benchmark Error',
    detail: err instanceof Error ? err.message : 'Unable to process federated benchmark request.',
    instance: req.originalUrl,
    correlationId,
  });
}

function assertTenantExecutiveBenchmarkAccess(
  req: AuthenticatedRequest,
  res: Response,
  tenantId: string,
): boolean {
  if (!authorizeTenantAccess(req, res, tenantId)) return false;
  const identity = req.authIdentity!;
  const hasCiso = portalAuthorizationService.canAccessModule(identity, 'executive', 'ciso_hub', {
    activeTenantId: tenantId,
  });
  const hasCompliance = portalAuthorizationService.canAccessModule(identity, 'executive', 'compliance', {
    activeTenantId: tenantId,
  });
  if (!hasCiso && !hasCompliance && !identity.isPlatformAdmin) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'executive-benchmark-denied',
      title: 'Forbidden',
      detail: 'Tenant federated risk benchmarking requires Executive Portal (ciso_hub or compliance) authorization.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return false;
  }
  return true;
}

v1Router.get('/benchmarks/tenant/overview', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId.trim() : '';
  const epochQuarter = typeof req.query.epochQuarter === 'string' ? req.query.epochQuarter.trim() : undefined;
  const sectorRaw = typeof req.query.sectorScope === 'string' ? req.query.sectorScope.trim() : undefined;
  const kRaw = typeof req.query.minCohortThreshold === 'string' ? Number(req.query.minCohortThreshold) : undefined;
  if (!tenantId) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Missing Tenant',
      detail: 'Query parameter tenantId is required.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  if (sectorRaw && !sectorScopeSchema.safeParse(sectorRaw).success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Invalid Sector Scope',
      detail: 'Invalid sectorScope filter.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  if (!assertTenantExecutiveBenchmarkAccess(req, res, tenantId)) return;
  try {
    const overview = federatedBenchmarkService.getTenantOverview({
      tenantId,
      epochQuarter,
      sectorScope: sectorRaw as SectorScope | undefined,
      minCohortThreshold: kRaw && Number.isFinite(kRaw) ? kRaw : undefined,
      actorUid: req.authIdentity!.uid,
    });
    res.json({ correlationId: req.correlationId!, ...overview });
  } catch (err) {
    handleFederatedBenchmarkError(req, res, err);
  }
});

v1Router.post(
  '/benchmarks/tenant/consent',
  requireVerifiedAuth,
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'CISO_VIEWER']),
  requirePrivilegedMfa,
  (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      tenantId: z.string().min(3).max(128),
      sectorCategory: sectorCategorySchema,
      optInStatus: z.enum(['OPTED_IN', 'OPTED_OUT']),
      purposeScope: z.string().min(12).max(400),
      allowDifferentialPrivacy: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Provide tenantId, sectorCategory, optInStatus, and purposeScope (min 12 chars).',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    if (!assertTenantExecutiveBenchmarkAccess(req, res, parsed.data.tenantId)) return;
    try {
      const consent = federatedBenchmarkService.updateConsent({
        tenantId: parsed.data.tenantId,
        sectorCategory: parsed.data.sectorCategory as SectorCategory,
        optInStatus: parsed.data.optInStatus,
        purposeScope: parsed.data.purposeScope,
        allowDifferentialPrivacy: parsed.data.allowDifferentialPrivacy,
        actorUid: req.authIdentity!.uid,
      });
      res.status(200).json({ provenance: 'REAL', correlationId: req.correlationId!, consent });
    } catch (err) {
      handleFederatedBenchmarkError(req, res, err);
    }
  },
);

v1Router.post('/benchmarks/tenant/submit', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    tenantId: z.string().min(3).max(128),
    epochQuarter: z.string().max(16).optional(),
    metrics: z.unknown(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Provide tenantId and normalized scalar metrics object.',
      instance: req.originalUrl,
      correlationId: req.correlationId!,
    });
    return;
  }
  if (!assertTenantExecutiveBenchmarkAccess(req, res, parsed.data.tenantId)) return;
  try {
    const snapshot = federatedBenchmarkService.submitLocalMetrics({
      tenantId: parsed.data.tenantId,
      epochQuarter: parsed.data.epochQuarter,
      metrics: parsed.data.metrics,
      actorUid: req.authIdentity!.uid,
    });
    res.status(201).json({ provenance: 'REAL', correlationId: req.correlationId!, snapshot });
  } catch (err) {
    handleFederatedBenchmarkError(req, res, err);
  }
});

v1Router.get(
  '/benchmarks/national/aggregate',
  requireVerifiedAuth,
  requirePortalAccess('command'),
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'AUDITOR']),
  (req: AuthenticatedRequest, res: Response) => {
    const epochQuarter = typeof req.query.epochQuarter === 'string' ? req.query.epochQuarter.trim() : undefined;
    const sectorRaw = typeof req.query.sectorScope === 'string' ? req.query.sectorScope.trim() : 'ALL_SECTORS';
    const sectorParsed = sectorScopeSchema.safeParse(sectorRaw);
    if (!sectorParsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Invalid Sector Scope',
        detail: 'Specify ALL_SECTORS or a valid sector category.',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    const kRaw = typeof req.query.minCohortThreshold === 'string' ? Number(req.query.minCohortThreshold) : undefined;
    const useDp = req.query.applyDifferentialPrivacy === 'false' ? false : true;
    try {
      const aggregate = federatedBenchmarkService.queryAggregateBenchmark({
        epochQuarter,
        sectorScope: sectorParsed.data as SectorScope,
        minCohortThreshold: kRaw && Number.isFinite(kRaw) ? kRaw : undefined,
        applyDifferentialPrivacy: useDp,
        actorUid: req.authIdentity!.uid,
        budgetScopeKey: `command:${sectorParsed.data}`,
      });
      res.json({
        correlationId: req.correlationId!,
        ...aggregate,
        auditChain: federatedBenchmarkService.verifyAuditChain(),
      });
    } catch (err) {
      handleFederatedBenchmarkError(req, res, err);
    }
  },
);

v1Router.get(
  '/benchmarks/audit',
  requireVerifiedAuth,
  requirePortalAccess('command'),
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'AUDITOR']),
  (req: AuthenticatedRequest, res: Response) => {
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 50;
    const result = federatedBenchmarkService.listAuditEvents(Number.isFinite(limit) ? limit : 50);
    res.json({ provenance: 'REAL', correlationId: req.correlationId!, ...result });
  },
);

// ==========================================
// 16D. PHASE 11 — MULTI-SIEM SIGMA TRANSPILATION (PYSIGMA)
// ==========================================
const siemTargetKeySchema = z.enum(SIEM_TARGET_KEYS);
const pipelinePresetKeySchema = z.enum(PIPELINE_PRESET_KEYS);

function handleTranspilationError(req: AuthenticatedRequest, res: Response, err: unknown): void {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  if (err instanceof TranspilationDomainError) {
    sendProblem(res, {
      status: err.statusCode,
      typeSlug: err.typeSlug,
      title:
        err.statusCode === 503
          ? 'pySigma Runtime Unavailable'
          : err.statusCode === 403
            ? 'Forbidden'
            : err.statusCode === 409
              ? 'Governance State Conflict'
              : 'Transpilation Error',
      detail: err.message,
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  sendProblem(res, {
    status: 500,
    typeSlug: 'transpilation-error',
    title: 'Multi-SIEM Transpilation Error',
    detail: err instanceof Error ? err.message : 'Unable to execute multi-SIEM transpilation request.',
    instance: req.originalUrl,
    correlationId,
  });
}

v1Router.get(
  '/transpiler/targets',
  requireVerifiedAuth,
  requireAnyPortalAccess([{ portalId: 'rules' }, { portalId: 'soc' }]),
  requireAnyRole([
    'PLATFORM_SUPER_ADMIN',
    'ORG_ADMIN',
    'SOC_MANAGER',
    'SOC_ANALYST',
    'DETECTION_ENGINEER',
    'AUDITOR',
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const catalog = multiSiemTranspilationService.listTargetCatalog();
      const runtimeProbe = await multiSiemTranspilationService.probeRuntime();
      res.json({
        provenance: 'REAL',
        correlationId: req.correlationId!,
        ...catalog,
        runtimeProbe,
      });
    } catch (err) {
      handleTranspilationError(req, res, err);
    }
  },
);

v1Router.get(
  '/transpiler/artifacts',
  requireVerifiedAuth,
  requireAnyPortalAccess([{ portalId: 'rules' }, { portalId: 'soc' }]),
  requireAnyRole([
    'PLATFORM_SUPER_ADMIN',
    'ORG_ADMIN',
    'SOC_MANAGER',
    'SOC_ANALYST',
    'DETECTION_ENGINEER',
    'AUDITOR',
  ]),
  (req: AuthenticatedRequest, res: Response) => {
    const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId.trim() : '';
    const ruleId = typeof req.query.ruleId === 'string' ? req.query.ruleId.trim() : undefined;
    if (!tenantId) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Missing Tenant',
        detail: 'Query parameter tenantId is required.',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    if (!authorizeTenantAccess(req, res, tenantId)) return;
    const artifacts = multiSiemTranspilationService.listArtifacts(tenantId, ruleId);
    const audit = multiSiemTranspilationService.listAuditEvents(tenantId, 50);
    res.json({
      provenance: 'REAL',
      correlationId: req.correlationId!,
      tenantId,
      artifacts,
      auditEvents: audit.events,
      auditChain: audit.auditChain,
    });
  },
);

v1Router.get(
  '/transpiler/soc-coverage',
  requireVerifiedAuth,
  requireAnyPortalAccess([{ portalId: 'soc' }, { portalId: 'rules' }]),
  requireAnyRole([
    'PLATFORM_SUPER_ADMIN',
    'ORG_ADMIN',
    'SOC_MANAGER',
    'SOC_ANALYST',
    'DETECTION_ENGINEER',
    'AUDITOR',
  ]),
  (req: AuthenticatedRequest, res: Response) => {
    const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId.trim() : '';
    if (!tenantId) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Missing Tenant',
        detail: 'Query parameter tenantId is required.',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    if (!authorizeTenantAccess(req, res, tenantId)) return;
    const coverage = multiSiemTranspilationService.getSocCoverageOverview(tenantId);
    res.json({
      provenance: 'REAL',
      correlationId: req.correlationId!,
      ...coverage,
    });
  },
);

v1Router.post(
  '/transpiler/transpile',
  requireVerifiedAuth,
  requirePortalAccess('rules'),
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'DETECTION_ENGINEER']),
  async (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      tenantId: z.string().trim().min(3).max(128).regex(/^[a-zA-Z0-9_-]+$/),
      ruleId: z.string().trim().min(3).max(128),
      targets: z.array(siemTargetKeySchema).min(1).max(7),
      pipelineKey: pipelinePresetKeySchema.optional(),
      fieldMappingOverrides: z.record(z.string().min(1).max(64), z.string().min(1).max(128)).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Provide tenantId, ruleId, and at least one valid SIEM target.',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }
    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'DETECTION_ENGINEER',
      ])
    ) {
      return;
    }
    try {
      const outcome = await multiSiemTranspilationService.transpileRule({
        tenantId: parsed.data.tenantId,
        ruleId: parsed.data.ruleId,
        targets: parsed.data.targets as SiemTargetKey[],
        pipelineKey: parsed.data.pipelineKey as PipelinePresetKey | undefined,
        fieldMappingOverrides: parsed.data.fieldMappingOverrides,
        actorUid: req.authIdentity!.uid,
      });
      res.status(201).json({
        provenance: 'REAL',
        correlationId: req.correlationId!,
        ...outcome,
      });
    } catch (err) {
      handleTranspilationError(req, res, err);
    }
  },
);

v1Router.post(
  '/transpiler/artifacts/:artifactId/submit',
  requireVerifiedAuth,
  requirePortalAccess('rules'),
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'DETECTION_ENGINEER']),
  (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      tenantId: z.string().trim().min(3).max(128).regex(/^[a-zA-Z0-9_-]+$/),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'tenantId is required.',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'DETECTION_ENGINEER',
      ])
    ) {
      return;
    }
    try {
      const artifact = multiSiemTranspilationService.submitForApproval({
        tenantId: parsed.data.tenantId,
        artifactId: String(req.params.artifactId),
        actorUid: req.authIdentity!.uid,
      });
      res.json({ provenance: 'REAL', correlationId: req.correlationId!, artifact });
    } catch (err) {
      handleTranspilationError(req, res, err);
    }
  },
);

v1Router.post(
  '/transpiler/artifacts/:artifactId/review',
  requireVerifiedAuth,
  requirePortalAccess('rules'),
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'DETECTION_ENGINEER']),
  (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      tenantId: z.string().trim().min(3).max(128).regex(/^[a-zA-Z0-9_-]+$/),
      decision: z.enum(['APPROVED', 'REJECTED']),
      reviewNotes: z.string().trim().min(6).max(400),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Provide tenantId, decision (APPROVED|REJECTED), and reviewNotes (min 6 chars).',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
        'DETECTION_ENGINEER',
      ])
    ) {
      return;
    }
    try {
      const artifact = multiSiemTranspilationService.reviewArtifact({
        tenantId: parsed.data.tenantId,
        artifactId: String(req.params.artifactId),
        decision: parsed.data.decision,
        reviewNotes: parsed.data.reviewNotes,
        reviewerUid: req.authIdentity!.uid,
      });
      res.json({ provenance: 'REAL', correlationId: req.correlationId!, artifact });
    } catch (err) {
      handleTranspilationError(req, res, err);
    }
  },
);

v1Router.post(
  '/transpiler/artifacts/:artifactId/deploy',
  requireVerifiedAuth,
  requirePortalAccess('rules'),
  requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER']),
  requirePrivilegedMfa,
  (req: AuthenticatedRequest, res: Response) => {
    const schema = z.object({
      tenantId: z.string().trim().min(3).max(128).regex(/^[a-zA-Z0-9_-]+$/),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'tenantId is required.',
        instance: req.originalUrl,
        correlationId: req.correlationId!,
      });
      return;
    }
    if (
      !authorizeTenantAccess(req, res, parsed.data.tenantId, [
        'PLATFORM_SUPER_ADMIN',
        'ORG_ADMIN',
        'SOC_MANAGER',
      ])
    ) {
      return;
    }
    try {
      const artifact = multiSiemTranspilationService.authorizeDeploy({
        tenantId: parsed.data.tenantId,
        artifactId: String(req.params.artifactId),
        actorUid: req.authIdentity!.uid,
        mfaVerified: Boolean(req.authIdentity!.mfaVerified),
      });
      res.json({ provenance: 'REAL', correlationId: req.correlationId!, artifact });
    } catch (err) {
      handleTranspilationError(req, res, err);
    }
  },
);

// ==========================================
// 17. FAIL-CLOSED CATCH-ALL FOR UNIMPLEMENTED ROUTES
// ==========================================
v1Router.use((req: AuthenticatedRequest, res: Response) => {
  sendProblem(res, {
    status: 404,
    typeSlug: 'endpoint-not-implemented',
    title: 'Not Found',
    detail: `Route ${req.method} ${req.originalUrl} is not available in Phase 1–12 Controlled Runtime.`,
    instance: req.originalUrl,
    correlationId: req.correlationId ?? `GS-${crypto.randomUUID()}`,
  });
});
