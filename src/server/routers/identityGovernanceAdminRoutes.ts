import { type Response, type Router } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  type GovShieldRole,
  identityGovernance,
  type PortalAssignmentScopeType,
} from '../identityGovernanceService.ts';
import {
  ALL_PORTAL_IDS,
  COMMAND_DOMAIN_SPECS,
  PORTAL_OWNED_MODULES,
  isValidPortalId,
  type PortalId,
} from '../../shared/portalAccess.ts';
import { formatZodErrors, safeIdSchema } from './routerHelpers.ts';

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

const roleRequestSchema = z.object({
  targetUid: safeIdSchema,
  tenantId: z.string().min(1).max(128).regex(/^(\*|[a-zA-Z0-9_\-]+)$/),
  roles: z.array(z.string().min(2).max(40)).min(1).max(6),
  justification: z.string().min(6).max(400),
  mfaRequired: z.boolean().optional(),
});

const roleRequestDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  reviewNotes: z.string().min(6).max(400),
});

const revokeSessionSchema = z.object({
  targetUid: z.string().trim().min(3).max(128),
  reason: z.string().trim().min(8).max(500),
});

const assignPortalAccessSchema = z.object({
  targetUid: safeIdSchema,
  tenantId: z.string().min(1).max(128).regex(/^(\*|[a-zA-Z0-9_\-]+)$/),
  portalId: z.enum(ALL_PORTAL_IDS as [PortalId, ...PortalId[]]),
  authorizedModules: z.array(z.string().min(2).max(64)).min(1).max(32),
  scopeType: z.enum(['STANDARD', 'TEMPORARY', 'EMERGENCY']).default('STANDARD'),
  reason: z.string().min(6).max(400),
  incidentTicketRef: z.string().min(3).max(80).optional(),
  ttlMinutes: z.number().int().min(15).max(43200).optional(),
});

const revokePortalAccessSchema = z.object({
  reason: z.string().min(6).max(300),
  revokeActiveSessions: z.boolean().optional(),
});

const renewPortalAccessSchema = z.object({
  ttlMinutes: z.number().int().min(15).max(43200),
  reason: z.string().min(6).max(300),
});

export function registerIdentityGovernanceAdminRoutes(router: Router): void {
  router.get('/roles/requests', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
    const requests = identityGovernance.listRoleRequests({
      callerUid: req.authIdentity!.uid,
      isPlatformAdmin: req.authIdentity!.isPlatformAdmin,
    });
    res.status(200).json({
      provenance: 'REAL',
      correlationId: req.correlationId,
      requests,
    });
  });

  router.post('/roles/requests', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
    const correlationId = req.correlationId!;
    const parsed = roleRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendProblem(res, {
        status: 400,
        typeSlug: 'validation-error',
        title: 'Validation Failed',
        detail: 'Role request payload failed validation.',
        instance: req.originalUrl,
        correlationId,
        fieldErrors: formatZodErrors(parsed.error),
      });
      return;
    }

    const caller = req.authIdentity!;
    const requestsSuperAdmin = parsed.data.roles.some(
      (role) => role.trim().toUpperCase() === 'PLATFORM_SUPER_ADMIN',
    );
    if ((parsed.data.tenantId === '*' || requestsSuperAdmin) && !caller.isPlatformAdmin) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-privileged-role-request',
        title: 'Forbidden',
        detail: 'Wildcard tenant or PLATFORM_SUPER_ADMIN role requests may only be submitted by a Platform Super Admin.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    if (parsed.data.targetUid !== caller.uid && !caller.isPlatformAdmin) {
      if (!authorizeTenantAccess(req, res, parsed.data.tenantId, ['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN'])) {
        return;
      }
    }

    try {
      const requestRecord = identityGovernance.submitRoleRequest({
        targetUid: parsed.data.targetUid,
        tenantId: parsed.data.tenantId,
        roles: parsed.data.roles as GovShieldRole[],
        justification: parsed.data.justification,
        requestedByUid: req.authIdentity!.uid,
        requestedByDisplayLabel: req.authIdentity!.displayName,
        mfaRequired: parsed.data.mfaRequired,
      });
      res.status(201).json({ provenance: 'REAL', correlationId, request: requestRecord });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit role request.';
      const status = msg.includes('already exists') ? 409 : 400;
      sendProblem(res, {
        status,
        typeSlug: 'role-request-rejected',
        title: status === 409 ? 'Duplicate Role Request' : 'Role Request Rejected',
        detail: msg,
        instance: req.originalUrl,
        correlationId,
      });
    }
  });

  router.post(
    '/admin/roles/requests/:id/decision',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const requestId = safeIdSchema.safeParse(String(req.params.id || ''));
      if (!requestId.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Invalid role request identifier.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      const parsed = roleRequestDecisionSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Role request decision payload failed validation.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }
      try {
        const outcome = identityGovernance.decideRoleRequest({
          requestId: requestId.data,
          decidedByUid: req.authIdentity!.uid,
          decision: parsed.data.decision,
          reviewNotes: parsed.data.reviewNotes,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, ...outcome });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to decide role request.';
        const status = msg.includes('not found')
          ? 404
          : msg.includes('already been decided')
            ? 409
            : 403;
        sendProblem(res, {
          status,
          typeSlug: 'role-request-decision-rejected',
          title: status === 404 ? 'Not Found' : status === 409 ? 'Conflict' : 'Decision Rejected',
          detail: msg,
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.get(
    '/admin/roles',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
    (req: AuthenticatedRequest, res: Response) => {
      res.status(200).json({
        provenance: 'REAL',
        correlationId: req.correlationId,
        ...identityGovernance.getGovernanceSnapshot(),
      });
    },
  );

  router.post(
    '/admin/roles/grant',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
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

  router.post(
    '/admin/roles/revoke',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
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

  router.post(
    '/admin/break-glass',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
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

  router.post(
    '/admin/break-glass/:id/revoke',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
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

  router.post(
    '/admin/break-glass/:id/review',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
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

  router.post(
    '/admin/sessions/revoke',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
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

  router.get(
    '/admin/portal-assignments',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const uid = typeof req.query.uid === 'string' && req.query.uid.trim() ? req.query.uid.trim() : undefined;
      const tenantId =
        typeof req.query.tenantId === 'string' && req.query.tenantId.trim() ? req.query.tenantId.trim() : undefined;
      const rawPortal = typeof req.query.portalId === 'string' ? req.query.portalId.trim() : '';
      const portalId = isValidPortalId(rawPortal) ? rawPortal : undefined;
      const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
      const statusFilter =
        rawStatus === 'ACTIVE' || rawStatus === 'EXPIRED' || rawStatus === 'REVOKED'
          ? rawStatus
          : undefined;
      const rawScope = typeof req.query.scopeType === 'string' ? req.query.scopeType.trim().toUpperCase() : '';
      const scopeFilter =
        rawScope === 'STANDARD' || rawScope === 'TEMPORARY' || rawScope === 'EMERGENCY'
          ? rawScope
          : undefined;

      const allScopedAssignments = identityGovernance.listPortalAssignments({ uid, tenantId, portalId });
      const nowMs = Date.now();
      const dayAheadMs = nowMs + 24 * 60 * 60 * 1000;
      const snapshot = identityGovernance.getGovernanceSnapshot();
      const portalAuditEvents = snapshot.recentAuditEvents.filter(
        (entry) => entry.eventType.startsWith('PORTAL_') || entry.eventType === 'TENANT_ACCESS_DENIED',
      );
      const denialEvents = portalAuditEvents.filter(
        (entry) => entry.eventType === 'PORTAL_ACCESS_DENIED' || entry.eventType === 'TENANT_ACCESS_DENIED',
      ).length;

      const summary = {
        total: allScopedAssignments.length,
        active: allScopedAssignments.filter((a) => a.status === 'ACTIVE').length,
        expiringSoon24h: allScopedAssignments.filter((a) => {
          if (a.status !== 'ACTIVE' || !a.expiresAtIso) return false;
          const expMs = Date.parse(a.expiresAtIso);
          return Number.isFinite(expMs) && expMs > nowMs && expMs <= dayAheadMs;
        }).length,
        expired: allScopedAssignments.filter((a) => a.status === 'EXPIRED').length,
        revoked: allScopedAssignments.filter((a) => a.status === 'REVOKED').length,
        emergency: allScopedAssignments.filter((a) => a.scopeType === 'EMERGENCY').length,
        denialEvents,
      };

      const assignments = allScopedAssignments.filter((a) => {
        if (statusFilter && a.status !== statusFilter) return false;
        if (scopeFilter && a.scopeType !== scopeFilter) return false;
        return true;
      });

      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        portalCatalog: PORTAL_OWNED_MODULES,
        commandDomains: COMMAND_DOMAIN_SPECS,
        summary,
        assignments,
        portalAuditEvents,
      });
    },
  );

  router.post(
    '/admin/portal-assignments',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = assignPortalAccessSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Portal assignment payload failed schema validation.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      try {
        const assignment = identityGovernance.assignPortalAccess({
          targetUid: parsed.data.targetUid,
          tenantId: parsed.data.tenantId,
          portalId: parsed.data.portalId,
          authorizedModules: parsed.data.authorizedModules,
          scopeType: parsed.data.scopeType as PortalAssignmentScopeType,
          grantedByUid: req.authIdentity!.uid,
          reason: parsed.data.reason,
          incidentTicketRef: parsed.data.incidentTicketRef,
          ttlMinutes: parsed.data.ttlMinutes,
        });
        res.status(201).json({ provenance: 'REAL', correlationId, assignment });
      } catch (err) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'portal-assignment-rejected',
          title: 'Portal Assignment Rejected',
          detail: err instanceof Error ? err.message : 'Unable to assign portal access.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/admin/portal-assignments/:id/revoke',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = revokePortalAccessSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Portal revocation reason (6+ chars) is required.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      try {
        const assignment = identityGovernance.revokePortalAccess({
          assignmentId: String(req.params.id),
          revokedByUid: req.authIdentity!.uid,
          reason: parsed.data.reason,
        });
        let sessionRevocation = null;
        if (parsed.data.revokeActiveSessions) {
          sessionRevocation = await identityGovernance.revokeUserSessionsAsync({
            targetUid: assignment.uid,
            revokedByUid: req.authIdentity!.uid,
            reason: `Portal '${assignment.portalId}' access revoked: ${parsed.data.reason}`,
          });
        }
        res.status(200).json({ provenance: 'REAL', correlationId, assignment, sessionRevocation });
      } catch (err) {
        const isUnavailable =
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: string }).code === 'identity/revocation-store-unavailable';
        const msg = err instanceof Error ? err.message : 'Unable to revoke portal assignment.';
        const status = isUnavailable ? 503 : msg.includes('not found') ? 404 : 400;
        sendProblem(res, {
          status,
          typeSlug: status === 404 ? 'portal-assignment-not-found' : 'portal-revocation-failed',
          title: status === 404 ? 'Not Found' : 'Portal Revocation Failed',
          detail: msg,
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/admin/portal-assignments/:id/renew',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive', moduleId: 'platform_admin' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = renewPortalAccessSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Portal renewal requires ttlMinutes (15..43200) and reason (6+ chars).',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      try {
        const assignment = identityGovernance.renewPortalAccess({
          assignmentId: String(req.params.id),
          renewedByUid: req.authIdentity!.uid,
          ttlMinutes: parsed.data.ttlMinutes,
          reason: parsed.data.reason,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, assignment });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to renew portal assignment.';
        const status = msg.includes('not found')
          ? 404
          : msg.includes('Separation-of-duties')
            ? 403
            : 400;
        sendProblem(res, {
          status,
          typeSlug:
            status === 404
              ? 'portal-assignment-not-found'
              : status === 403
                ? 'portal-renewal-forbidden'
                : 'portal-renewal-failed',
          title:
            status === 404
              ? 'Not Found'
              : status === 403
                ? 'Forbidden'
                : 'Portal Renewal Failed',
          detail: msg,
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );
}
