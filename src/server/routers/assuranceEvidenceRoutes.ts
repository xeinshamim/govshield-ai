import { json as expressJson, type Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyRole,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { portalAuthorizationService } from '../portalAuthorizationService.ts';
import {
  AssuranceError,
  enterpriseAssuranceService,
  type AssuranceFramework,
} from '../assuranceService.ts';
import { formatZodErrors } from './routerHelpers.ts';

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

  const assessorGrant = enterpriseAssuranceService.getActiveAssessorGrant({
    uid: identity.uid,
    tenantId,
    framework,
  });
  if (assessorGrant) {
    return { allowed: true, isReadOnlyAssessor: true };
  }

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
      detail:
        'Requires executive:compliance assignment, command oversight, or an active read-only external assessor grant.',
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
      detail:
        'External assessor grants are strictly read-only and cannot modify assurance controls, evidence, or findings.',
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

export function registerAssuranceEvidenceRoutes(router: Router): void {
  router.get(
    '/assurance/overview',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
        const overview = enterpriseAssuranceService.getOverview({
          tenantId,
          framework: parsedFw.data,
        });
        res.status(200).json({
          ...overview,
          correlationId,
          readOnlyAssessorMode: access.isReadOnlyAssessor,
        });
      } catch (err) {
        handleAssuranceError(req, res, err);
      }
    },
  );

  router.post(
    '/assurance/windows',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
    },
  );

  router.post(
    '/assurance/controls/:controlCode',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
    },
  );

  router.post(
    '/assurance/evidence/upload',
    requireVerifiedAuth,
    expressJson({ limit: '8mb' }),
    (req: AuthenticatedRequest, res: Response) => {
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
    },
  );

  router.post(
    '/assurance/evidence/collect',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
    },
  );

  router.post(
    '/assurance/evidence/:evidenceId/review',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
    },
  );

  router.get(
    '/assurance/evidence/:evidenceId/download',
    requireVerifiedAuth,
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
          (record.originalFilename || 'evidence.bin')
            .replace(/[^a-zA-Z0-9._-]/g, '_')
            .slice(0, 128) || 'evidence.bin';
        res.setHeader('Content-Type', record.mimeType);
        res.setHeader('Content-Disposition', `attachment; filename="${safeEvidenceFilename}"`);
        res.setHeader('X-GovShield-Evidence-SHA256', record.sha256Digest);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(content);
      } catch (err) {
        handleAssuranceError(req, res, err);
      }
    },
  );

  router.post(
    '/assurance/vapt-findings',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
    },
  );

  router.patch(
    '/assurance/vapt-findings/:findingId',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
    },
  );

  router.post(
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

  router.post(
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

  router.post(
    '/assurance/exports',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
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
      const access = authorizeAssuranceReadAccess(
        req,
        res,
        parsed.data.tenantId,
        parsed.data.framework,
      );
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
    },
  );

  router.get(
    '/assurance/exports/:exportId/download',
    requireVerifiedAuth,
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
          (pack.filename || 'export-pack.json')
            .replace(/[^a-zA-Z0-9._-]/g, '_')
            .slice(0, 128) || 'export-pack.json';
        res.setHeader('Content-Type', pack.mimeType);
        res.setHeader('Content-Disposition', `attachment; filename="${safePackFilename}"`);
        res.setHeader('X-GovShield-Manifest-SHA256', pack.manifest.manifestSha256);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(pack.content);
      } catch (err) {
        handleAssuranceError(req, res, err);
      }
    },
  );
}
