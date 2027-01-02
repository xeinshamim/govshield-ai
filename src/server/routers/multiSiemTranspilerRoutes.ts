import crypto from 'crypto';
import { type Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requireAnyRole,
  requirePortalAccess,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  multiSiemTranspilationService,
  PIPELINE_PRESET_KEYS,
  SIEM_TARGET_KEYS,
  TranspilationDomainError,
  type PipelinePresetKey,
  type SiemTargetKey,
} from '../transpilationService.ts';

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

export function registerMultiSiemTranspilerRoutes(
  v1Router: Router,
  deps: { formatZodErrors: (err: z.ZodError) => Record<string, string> },
): void {
  const { formatZodErrors } = deps;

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
}
