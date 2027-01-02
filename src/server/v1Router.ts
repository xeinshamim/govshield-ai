import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import crypto from 'crypto';
import { attachCorrelationId, type AuthenticatedRequest } from './authMiddleware.ts';
import { sendProblem } from './problemDetails.ts';
import { distributedRateLimiter } from './rateLimiter.ts';
import { expressIdempotencyStore } from './idempotencyStore.ts';
import { registerDocsCatalogRoutes } from './routers/docsCatalogRoutes.ts';
import { registerOperationsVaultRoutes } from './routers/operationsVaultRoutes.ts';
import { registerFederatedBenchmarkRoutes } from './routers/federatedBenchmarkRoutes.ts';
import { registerMultiSiemTranspilerRoutes } from './routers/multiSiemTranspilerRoutes.ts';
import { registerSiemSocRoutes } from './routers/siemSocRoutes.ts';
import { registerDetectionEngineeringRoutes } from './routers/detectionEngineeringRoutes.ts';
import { registerForensicsCustodyRoutes } from './routers/forensicsCustodyRoutes.ts';
import { registerIntelVulnSoarRoutes } from './routers/intelVulnSoarRoutes.ts';
import { registerSectorAndLiveSensorsRoutes } from './routers/sectorAndLiveSensorsRoutes.ts';
import {
  AUDIT_ROLES,
  checkAiRateLimit,
  checkSiemRateLimit,
  formatZodErrors,
} from './routers/routerHelpers.ts';
import { registerCaseAsmAiGovRoutes } from './routers/caseAsmAiGovRoutes.ts';
import { aiAnalysisRequestSchema, registerAiGatewayRoutes } from './routers/aiGatewayRoutes.ts';
import { registerAssetRegistryRoutes } from './routers/assetRegistryRoutes.ts';
import { handleEventsStream, registerSseStreamRoutes } from './routers/sseStreamRoutes.ts';
import { registerTrack1SecurityHardeningRoutes } from './routers/track1SecurityHardeningRoutes.ts';
import { registerGovernancePolicyDeviceRoutes } from './routers/governancePolicyDeviceRoutes.ts';
import { registerAssuranceEvidenceRoutes } from './routers/assuranceEvidenceRoutes.ts';
import { registerEnterpriseGovernanceSuiteRoutes } from './routers/enterpriseGovernanceSuiteRoutes.ts';
import {
  type AuditDigestDiagnostic,
  type CanonicalAuditHashPayload,
  computeCanonicalAuditHash,
  computeCanonicalAuditPayloadString,
  diagnoseAuditDigestMismatch,
  registerAuditWormChainRoutes,
  verifyCanonicalEventDigest,
} from './routers/auditWormChainRoutes.ts';
import { registerCommandReadinessRoutes } from './routers/commandReadinessRoutes.ts';
import { registerIdentityGovernanceAdminRoutes } from './routers/identityGovernanceAdminRoutes.ts';

export const v1Router = Router();

// Canonical 64-zero genesis hash preserved in root router for cross-track contract parity
export const AUDIT_GENESIS_PREV_HASH = '0'.repeat(64);

export {
  aiAnalysisRequestSchema,
  checkAiRateLimit,
  checkSiemRateLimit,
  computeCanonicalAuditHash,
  computeCanonicalAuditPayloadString,
  diagnoseAuditDigestMismatch,
  handleEventsStream,
  verifyCanonicalEventDigest,
  type AuditDigestDiagnostic,
  type CanonicalAuditHashPayload,
};

v1Router.use(attachCorrelationId);

// Standard rate-limiting middleware recognized by CodeQL AST analyzer (js/missing-rate-limiting)
const standardApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.GOVSHIELD_API_RATE_LIMIT_MAX || 600),
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: false,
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
    routeClass = 'v1-kill-switch-status';
    maxRequests = Number(process.env.GOVSHIELD_KILL_SWITCH_STATUS_RPM || 600);
  } else if (reqPath.includes('/ai/') || reqPath.endsWith('/ai-draft') || reqPath.endsWith('/ai-synthesize')) {
    routeClass = 'v1-ai-gate';
    maxRequests = 15;
  }

  // Pre-auth rate limiter MUST NOT trust unauthenticated client-supplied tenantId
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

  const authHeader =
    typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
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

  const respondFromEntry = (existing: { statusCode: number; body: unknown; payloadSha256: string }): void => {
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
  };

  const attachWriterAndContinue = (): void => {
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        expressIdempotencyStore.setSync(scopedCacheKey, {
          statusCode: res.statusCode,
          body,
          payloadSha256,
        });
        if (expressIdempotencyStore.isDistributedConfigured()) {
          void expressIdempotencyStore.set(scopedCacheKey, {
            statusCode: res.statusCode,
            body,
            payloadSha256,
          });
        }
      }
      return origJson(body);
    }) as typeof res.json;
    next();
  };

  const localHit = expressIdempotencyStore.getSync(scopedCacheKey);
  if (localHit) {
    respondFromEntry(localHit);
    return;
  }
  if (!expressIdempotencyStore.isDistributedConfigured()) {
    attachWriterAndContinue();
    return;
  }

  void expressIdempotencyStore
    .get(scopedCacheKey)
    .then(({ entry }) => {
      if (entry) {
        respondFromEntry(entry);
        return;
      }
      attachWriterAndContinue();
    })
    .catch(() => {
      attachWriterAndContinue();
    });
}

v1Router.use(expressIdempotencyMiddleware);

// ==========================================
// MODULAR DOMAIN SUB-ROUTER COMPOSITION (PHASES 1–12)
// ==========================================
registerCommandReadinessRoutes(v1Router);
registerAuditWormChainRoutes(v1Router);
registerAiGatewayRoutes(v1Router);
registerAssetRegistryRoutes(v1Router);
registerSiemSocRoutes(v1Router);
registerDetectionEngineeringRoutes(v1Router);
registerForensicsCustodyRoutes(v1Router);
registerIntelVulnSoarRoutes(v1Router);
registerSectorAndLiveSensorsRoutes(v1Router);
registerIdentityGovernanceAdminRoutes(v1Router);
registerOperationsVaultRoutes(v1Router);
registerDocsCatalogRoutes(v1Router, { auditRoles: AUDIT_ROLES });
registerCaseAsmAiGovRoutes(v1Router);
registerSseStreamRoutes(v1Router);
registerTrack1SecurityHardeningRoutes(v1Router);
registerGovernancePolicyDeviceRoutes(v1Router);
registerAssuranceEvidenceRoutes(v1Router);
registerEnterpriseGovernanceSuiteRoutes(v1Router);
registerFederatedBenchmarkRoutes(v1Router);
registerMultiSiemTranspilerRoutes(v1Router, { formatZodErrors });

// Fail-closed catch-all for unimplemented routes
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
