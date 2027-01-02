import { type Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requireAnyRole,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import { portalAuthorizationService } from '../portalAuthorizationService.ts';
import {
  executeSovereignAiInference,
  SovereignPolicyError,
} from '../sovereignAiGateway.ts';
import { caseAsmService } from '../caseAsmService.ts';
import {
  checkAiRateLimit,
  formatZodErrors,
  SOC_ANALYST_ROLES,
} from './routerHelpers.ts';

export const aiAnalysisRequestSchema = z.object({
  mode: z.enum(['forensic_report', 'stride_assessment', 'gate_audit', 'sigma_draft']),
  scenarioKey: z.string().min(1).max(64).optional(),
  contextText: z.string().min(10).max(4000),
  executionSnapshot: z.string().max(1500).optional(),
  declaredClassification: z
    .enum(['PUBLIC', 'OFFICIAL', 'CONFIDENTIAL', 'RESTRICTED', 'SECRET'])
    .optional(),
});

export function registerAiGatewayRoutes(router: Router): void {
  router.post(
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
      const requestedTenant =
        typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
          ? req.body.tenantId.trim()
          : '';

      if (requestedTenant && !/^[a-zA-Z0-9_-]{1,128}$/.test(requestedTenant)) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Invalid Tenant Identifier',
          detail: 'Field tenantId must contain only alphanumeric characters, hyphens, or underscores.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      if (
        requestedTenant &&
        !authorizeTenantAccess(req, res, requestedTenant, [...SOC_ANALYST_ROLES])
      ) {
        return;
      }

      const assignedTenant = Object.keys(req.authIdentity!.tenantRoles)[0] || '';
      const verifiedTenantId =
        requestedTenant ||
        assignedTenant ||
        (req.authIdentity!.isPlatformAdmin ? 'tenant-bd-sovereign-pilot' : '');

      if (!verifiedTenantId) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'tenant-membership-required',
          title: 'Forbidden',
          detail: 'Caller has no authorized tenant membership for AI analysis.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const rateCheck = await checkAiRateLimit(uid, verifiedTenantId, req.ip);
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

      const modePortalMap: Record<string, 'soc' | 'forensics' | 'rules'> = {
        forensic_report: 'forensics',
        sigma_draft: 'rules',
        stride_assessment: 'soc',
        gate_audit: 'soc',
      };
      const requiredPortal = modePortalMap[parsed.data.mode] ?? 'soc';
      const portalAuthorizedForTenant =
        portalAuthorizationService.isAnyPortalRequirementSatisfied(
          req.authIdentity!,
          [{ portalId: requiredPortal }, { portalId: 'command' }],
          verifiedTenantId,
        );
      if (!portalAuthorizedForTenant) {
        identityGovernance.recordSecurityDeny({
          eventType: 'PORTAL_ACCESS_DENIED',
          actorUid: uid,
          tenantId: verifiedTenantId,
          portalId: requiredPortal,
          detail: `AI analysis mode '${parsed.data.mode}' denied on tenant '${verifiedTenantId}': missing live tenant-scoped assignment for portal '${requiredPortal}' or 'command'.`,
        });
        sendProblem(res, {
          status: 403,
          typeSlug: 'forbidden-portal-not-assigned',
          title: 'Forbidden',
          detail: `Access denied: '${parsed.data.mode}' inference requires assigned access to portal '${requiredPortal}' for tenant '${verifiedTenantId}'.`,
          instance: req.originalUrl,
          correlationId,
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
          tenantId: verifiedTenantId,
          actorUid: uid,
        });

        const decisionTypeMap: Record<
          string,
          'THREAT_TRIAGE_ASSIST' | 'FORENSIC_SUMMARY' | 'SIGMA_RULE_DRAFT' | 'VULN_EXPLOIT_ASSESS'
        > = {
          forensic_report: 'FORENSIC_SUMMARY',
          sigma_draft: 'SIGMA_RULE_DRAFT',
          stride_assessment: 'VULN_EXPLOIT_ASSESS',
          gate_audit: 'THREAT_TRIAGE_ASSIST',
        };
        caseAsmService.auditAiInference(
          {
            tenantId: verifiedTenantId,
            decisionType: decisionTypeMap[parsed.data.mode] ?? 'THREAT_TRIAGE_ASSIST',
            promptContext: parsed.data.contextText.slice(0, 10_000),
            modelGeneratedOutput: JSON.stringify(inferenceResult).slice(0, 10_000),
            groundedTelemetryIds: [
              correlationId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
            ],
            claimedMitreTechniques: [],
            humanApproverUid: '',
          },
          uid,
        );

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
            title:
              error.statusCode === 403
                ? 'Policy Egress Denied'
                : 'Sovereign AI Service Unavailable',
            detail: error.message,
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }

        const message =
          error instanceof Error ? error.message : 'Unexpected upstream AI gateway error';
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
    },
  );
}
