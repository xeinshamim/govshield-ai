import { type Router, type Response } from 'express';
import {
  type AuthenticatedRequest,
  requireAnyRole,
  requirePortalAccess,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  correlateIocsRequestSchema,
  exportStixBundleRequestSchema,
  parseStixBundleRequestSchema,
  scoreVulnerabilityRequestSchema,
} from '../../shared/threatVulnSchema.ts';
import {
  assessVulnerabilityRisk,
  buildTlpGovernedStixExport,
  correlateIocsDeterministic,
  parseAndNormalizeStixBundle,
} from '../threatVulnService.ts';
import {
  buildRollbackPlanRequestSchema,
  evaluateExecutionGateRequestSchema,
  simulateDryRunRequestSchema,
  validatePlaybookRequestSchema,
} from '../../shared/soarSchema.ts';
import {
  buildReversibleRollbackPlan,
  evaluateExecutionGate,
  simulatePlaybookDryRun,
  validateSoarPlaybookDefinition,
} from '../soarService.ts';
import { formatZodErrors, SOC_ANALYST_ROLES, SOC_APPROVER_ROLES } from './routerHelpers.ts';

export function registerIntelVulnSoarRoutes(v1Router: Router): void {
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

}
