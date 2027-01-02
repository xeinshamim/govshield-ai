import { type Router, type Response } from 'express';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyRole,
  requirePortalAccess,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { SovereignPolicyError } from '../sovereignAiGateway.ts';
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
} from '../../shared/forensicSchema.ts';
import {
  buildForensicExportPackage,
  computeCustodyEntryHash,
  generateCitedForensicSynthesis,
  sealEvidenceManifest,
  verifyCustodyChain,
} from '../forensicService.ts';
import { ForensicDomainError, forensicStoreService } from '../forensicStoreService.ts';
import { AUDIT_ROLES, checkAiRateLimit, formatZodErrors, resolveSocActorRole, SOC_ANALYST_ROLES, SOC_APPROVER_ROLES } from './routerHelpers.ts';

export function registerForensicsCustodyRoutes(v1Router: Router): void {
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

}
