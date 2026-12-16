import { Router, type Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import {
  attachCorrelationId,
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyRole,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from './authMiddleware.ts';
import { sendProblem } from './problemDetails.ts';
import {
  type GovShieldRole,
  identityGovernance,
} from './identityGovernanceService.ts';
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
  getRestrictedRunbooksForRoles,
  listMasterDocsCatalog,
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

export function computeCanonicalAuditHash(payload: CanonicalAuditHashPayload): string {
  const canonical = JSON.stringify({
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
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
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
  } else if (reqPath.includes('/ai') || reqPath.endsWith('/ai-draft') || reqPath.endsWith('/ai-synthesize')) {
    routeClass = 'v1-ai-gate';
    maxRequests = 15;
  }

  const tenantHint =
    typeof req.query.tenantId === 'string'
      ? req.query.tenantId
      : typeof req.body?.tenantId === 'string'
        ? req.body.tenantId
        : 'global';

  const result = await distributedRateLimiter.consume(
    {
      routeClass,
      windowMs,
      maxRequests,
      failMode: isMutation ? 'fail-closed' : 'fail-open',
    },
    {
      tenantId: tenantHint,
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
  const actorScope =
    req.authIdentity?.uid ||
    (authHeader
      ? `tok:${crypto.createHash('sha256').update(authHeader).digest('hex').slice(0, 24)}`
      : 'unauthenticated');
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
    },
  });
});

// ==========================================
// 2. VERIFIED SESSION & IDENTITY (/me, /session)
// ==========================================
function handleSessionIdentity(req: AuthenticatedRequest, res: Response): void {
  const identity = req.authIdentity!;
  res.json({
    provenance: 'REAL',
    phase: 'PHASE_8_SECTOR_MODULES_ACTIVE',
    trustZone: 'Z2-SOC-Operations',
    correlationId: req.correlationId,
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
    },
  });
}

v1Router.get('/me', requireVerifiedAuth, handleSessionIdentity);
v1Router.get('/session', requireVerifiedAuth, handleSessionIdentity);

// ==========================================
// 3. HONEST PHASE 1–8 PLATFORM READINESS
// ==========================================
v1Router.get('/platform/readiness', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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
v1Router.post('/audit/hash-entry', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/audit/verify-jobs', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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
  const sorted = [...events].sort((a, b) => a.sequence - b.sequence);
  const brokenSequences: { sequence: number; reason: string }[] = [];

  let expectedPrevHash = AUDIT_GENESIS_PREV_HASH;
  let expectedSequence = 1;
  const rootHasher = crypto.createHash('sha256');

  for (const ev of sorted) {
    if (ev.tenantId !== tenantId) {
      brokenSequences.push({ sequence: ev.sequence, reason: 'Tenant boundary mismatch inside chain' });
    }
    if (ev.sequence !== expectedSequence) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: `Sequence gap or duplicate: expected #${expectedSequence}, found #${ev.sequence}`,
      });
    }
    if (ev.prevHash !== expectedPrevHash) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: 'Broken prevHash pointer relative to preceding entry',
      });
    }

    const recomputed = computeCanonicalAuditHash({
      tenantId: ev.tenantId,
      sequence: ev.sequence,
      correlationId: ev.correlationId,
      actorUid: ev.actorUid,
      actorRole: ev.actorRole,
      action: ev.action,
      targetType: ev.targetType,
      targetId: ev.targetId,
      decision: ev.decision,
      summary: ev.summary,
      prevHash: ev.prevHash,
    });

    const aBuf = Buffer.from(recomputed, 'hex');
    const bBuf = Buffer.from(ev.entryHash, 'hex');
    if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
      brokenSequences.push({
        sequence: ev.sequence,
        reason: 'SHA-256 entryHash digest mismatch (payload tampering detected)',
      });
    }

    rootHasher.update(ev.entryHash, 'utf8');
    expectedPrevHash = ev.entryHash;
    expectedSequence = ev.sequence + 1;
  }

  const checkpointRootSha256 = rootHasher.digest('hex');
  const headHash = sorted.length > 0 ? sorted[sorted.length - 1].entryHash : AUDIT_GENESIS_PREV_HASH;

  res.status(200).json({
    provenance: 'REAL',
    tenantId,
    status: brokenSequences.length === 0 ? 'VERIFIED' : 'TAMPER_DETECTED',
    checkedCount: sorted.length,
    brokenSequences,
    headHash,
    checkpointRootSha256,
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
    const inferenceResult = await executeSovereignAiInference({
      mode: parsed.data.mode,
      scenarioKey: safeScenarioKey,
      contextText: parsed.data.contextText,
      executionSnapshot: parsed.data.executionSnapshot,
      declaredClassification: parsed.data.declaredClassification,
      apiKey: process.env.GEMINI_API_KEY,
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
v1Router.get('/registry/taxonomy', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/siem/pipeline-spec', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/siem/connectors', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/siem/connectors', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.patch('/siem/connectors/:connectorId/status', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/siem/events', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/siem/ingest', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/siem/alerts', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/siem/correlate', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/siem/alerts/:alertId/triage', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/siem/alerts/:alertId/promote', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/siem/incidents', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/siem/incidents', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/siem/incidents/:incidentId/transition', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/siem/mitre-coverage', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/siem/audit-logs', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/detections/rules', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/detections/rules', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/detections/rules/:ruleId/validate', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/detections/rules/:ruleId/test-run', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/detections/rules/:ruleId/submit-approval', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/detections/rules/:ruleId/approve', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/detections/rules/:ruleId/deploy', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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
    const out = detectionStoreService.deploySignedRule({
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

v1Router.post('/detections/rules/:ruleId/rollback', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/detections/rules/:ruleId/versions', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/detections/test-runs', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/forensics/cases', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/forensics/cases/:caseId/evidence', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases/:caseId/evidence', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/forensics/cases/:caseId/custody', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases/:caseId/custody', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases/:caseId/verify-custody', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/forensics/cases/:caseId/timeline', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases/:caseId/timeline', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/forensics/cases/:caseId/syntheses', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/syntheses/:synthesisId/review', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases/:caseId/submit-signoff', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases/:caseId/signoff', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/forensics/cases/:caseId/seal-export', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/forensics/cases/:caseId/dossiers', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/forensics/dossiers/:dossierId/verify', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const verification = forensicStoreService.verifyExportDossierWorm(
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

v1Router.get('/governance/executive-summary', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/governance/attestations', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/governance/attestations', requireVerifiedAuth, async (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/governance/attestations/:attestationId/verify', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const tenantId =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  try {
    const verification = governanceStoreService.verifyAttestationSignature(
      tenantId,
      String(req.params.attestationId),
    );
    res.status(200).json({ provenance: 'REAL', correlationId, ...verification });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.get('/sector/profiles', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/sector/profiles', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/sector/profiles/:profileId/sign-off', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/sector/ot-observations', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/sector/ot-observations', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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
    const observation = governanceStoreService.recordOtPassiveObservation(
      parsed.data,
      req.authIdentity!.uid,
    );
    res.status(201).json({ provenance: 'REAL', correlationId, observation });
  } catch (err) {
    handleGovernanceDomainError(res, req, err);
  }
});

v1Router.get('/sector/pqc-assets', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/sector/pqc-assets', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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
  requireAnyRole(SOC_ANALYST_ROLES),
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
  requireAnyRole(SOC_ANALYST_ROLES),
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
  (req: AuthenticatedRequest, res: Response) => {
  const correlationId = req.correlationId!;
  const parsed = liveAttestationRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendProblem(res, {
      status: 400,
      typeSlug: 'validation-error',
      title: 'Validation Failed',
      detail: 'Compliance attestation metrics payload failed schema validation.',
      instance: req.originalUrl,
      correlationId,
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  const attested = evaluateLiveAttestation(parsed.data, req.authIdentity!.uid);
  res.status(200).json({ ...attested, correlationId });
});

v1Router.get(
  '/live/runtime-stack',
  requireVerifiedAuth,
  requireAnyRole(AUDIT_ROLES),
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

v1Router.get('/admin/roles', requireVerifiedAuth, requirePlatformAdmin, (req: AuthenticatedRequest, res: Response) => {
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

// ==========================================
// 13C. AUTHORITATIVE OPERATIONS VAULT & BULLETINS (F-02, F-03, F-05, F-10)
// ==========================================
v1Router.get('/operations/backups', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/operations/bulletins', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.post('/operations/bulletins/:id/ack', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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
    documents: listMasterDocsCatalog(),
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

v1Router.get('/docs/restricted', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/cases/list', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/asm/findings', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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

v1Router.get('/ai/governance/list-logs', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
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
export function handleEventsStream(req: AuthenticatedRequest, res: Response): void {
  const tenantId =
    typeof req.query?.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : 'tenant-bd-sovereign-pilot';
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  const once = String(req.query?.once || '').trim().toLowerCase() === 'true';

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
    emitSnapshot();
    res.write(`event: heartbeat\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`);
  }, 15_000);

  req.on('close', () => {
    clearInterval(heartbeatTimer);
    res.end();
  });
}

v1Router.get('/events/stream', requireVerifiedAuth, handleEventsStream);

// ==========================================
// 17. FAIL-CLOSED CATCH-ALL FOR UNIMPLEMENTED ROUTES
// ==========================================
v1Router.use((req: AuthenticatedRequest, res: Response) => {
  sendProblem(res, {
    status: 404,
    typeSlug: 'endpoint-not-implemented',
    title: 'Not Found',
    detail: `Route ${req.method} ${req.originalUrl} is not available in Phase 1–8 Controlled Runtime.`,
    instance: req.originalUrl,
    correlationId: req.correlationId ?? `GS-${crypto.randomUUID()}`,
  });
});
