import crypto from 'crypto';
import type { Router, Response } from 'express';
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
  auditAiInferenceRequestSchema,
  createCaseRequestSchema,
  scanSurfaceRequestSchema,
  sealCaseDossierRequestSchema,
  transitionCaseRequestSchema,
} from '../../shared/caseAsmSchema.ts';
import { caseAsmService } from '../caseAsmService.ts';
import { safeIdSchema, SOC_ANALYST_ROLES, SOC_APPROVER_ROLES } from './routerHelpers.ts';

/**
 * Registers Sections 14–16 routes (Security Case Management, ASM & AI Model Governance).
 * Extracted from src/server/v1Router.ts to reduce router monolith size (F-16).
 */
export function registerCaseAsmAiGovRoutes(router: Router): void {
  // ==========================================
  // 14. SECURITY CASE MANAGEMENT & THREAT HUNTING
  // ==========================================
  router.post(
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

  router.get('/cases/list', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const parsedTenant = safeIdSchema.safeParse(String(req.query.tenantId || '').trim());
    if (!parsedTenant.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Invalid Tenant Identifier',
        detail: 'Query parameter tenantId must be a valid alphanumeric/hyphen/underscore identifier.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const tenantId = parsedTenant.data;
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

  router.post(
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

  router.post(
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
  router.post(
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

  router.get('/asm/findings', requireVerifiedAuth, requirePortalAccess('soc'), (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    const parsedTenant = safeIdSchema.safeParse(String(req.query.tenantId || '').trim());
    if (!parsedTenant.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Invalid Tenant Identifier',
        detail: 'Query parameter tenantId must be a valid alphanumeric/hyphen/underscore identifier.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    const tenantId = parsedTenant.data;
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
  router.post(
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

  router.get(
    '/ai/governance/list-logs',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
      const parsedTenant = safeIdSchema.safeParse(String(req.query.tenantId || '').trim());
      if (!parsedTenant.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Invalid Tenant Identifier',
          detail: 'Query parameter tenantId must be a valid alphanumeric/hyphen/underscore identifier.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      const tenantId = parsedTenant.data;
      if (!authorizeTenantAccess(req, res, tenantId)) return;

      const logs = caseAsmService.listAiAuditLogs(tenantId);
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        tenantId,
        logsCount: logs.length,
        logs,
      });
    },
  );
}
