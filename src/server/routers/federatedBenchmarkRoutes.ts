import crypto from 'crypto';
import { type Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyRole,
  requirePortalAccess,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { portalAuthorizationService } from '../portalAuthorizationService.ts';
import {
  FederatedBenchmarkError,
  federatedBenchmarkService,
  type SectorCategory,
  type SectorScope,
} from '../federatedBenchmarkService.ts';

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

export function registerFederatedBenchmarkRoutes(v1Router: Router): void {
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
}
