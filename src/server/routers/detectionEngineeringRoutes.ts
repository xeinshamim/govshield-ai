import { type Router, type Response } from 'express';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyRole,
  requirePortalAccess,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { SovereignPolicyError } from '../sovereignAiGateway.ts';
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
} from '../../shared/detectionSchema.ts';
import {
  generateAiSigmaDraft,
  runDetectionRuleTests,
  signDetectionRelease,
  validateSigmaRule,
} from '../detectionService.ts';
import { DetectionDomainError, detectionStoreService } from '../detectionStoreService.ts';
import { checkAiRateLimit, formatZodErrors, SOC_ANALYST_ROLES, SOC_APPROVER_ROLES } from './routerHelpers.ts';

export function registerDetectionEngineeringRoutes(v1Router: Router): void {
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

}
