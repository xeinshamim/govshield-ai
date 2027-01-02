import crypto from 'crypto';
import { type Router, type Response } from 'express';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import { portalAuthorizationService } from '../portalAuthorizationService.ts';
import { socStoreService } from '../socStoreService.ts';

const sseConnectionsByUser = new Map<string, number>();
const sseConnectionsByTenant = new Map<string, number>();
const MAX_SSE_PER_USER = 4;
const MAX_SSE_PER_TENANT = 20;

const SSE_PORTAL_REQUIREMENTS = [
  { portalId: 'soc' as const, moduleId: 'alerts' },
  { portalId: 'soc' as const, moduleId: 'soc_siem' },
  { portalId: 'command' as const },
] as const;

export function handleEventsStream(req: AuthenticatedRequest, res: Response): void {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const identity = req.authIdentity;
  if (!identity) {
    sendProblem(res, {
      status: 401,
      typeSlug: 'unauthorized',
      title: 'Unauthorized',
      detail: 'Verified authentication context is missing.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const tenantId =
    (typeof req.query?.tenantId === 'string' && req.query.tenantId.trim()) ||
    Object.keys(identity.tenantRoles)[0] ||
    (identity.isPlatformAdmin ? 'tenant-bd-sovereign-pilot' : '');

  if (!tenantId) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'tenant-membership-required',
      title: 'Forbidden',
      detail: 'Caller has no verified tenant scope for real-time telemetry streams.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  if (!authorizeTenantAccess(req, res, tenantId)) return;

  if (
    !portalAuthorizationService.isAnyPortalRequirementSatisfied(
      identity,
      SSE_PORTAL_REQUIREMENTS,
      tenantId,
    )
  ) {
    identityGovernance.recordSecurityDeny({
      eventType: 'PORTAL_ACCESS_DENIED',
      actorUid: identity.uid,
      tenantId,
      portalId: 'soc:alerts|soc:soc_siem|command',
      detail:
        'SSE telemetry stream denied: operator lacks assigned SOC (alerts/soc_siem) or Command portal access.',
    });
    sendProblem(res, {
      status: 403,
      typeSlug: 'forbidden-portal-not-assigned',
      title: 'Forbidden',
      detail:
        'Assigned SOC Analyst Console (alerts/soc_siem) or Command Portal access is required for real-time telemetry streams.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  const once = String(req.query?.once || '').trim().toLowerCase() === 'true';

  if (!once) {
    const userActive = sseConnectionsByUser.get(identity.uid) ?? 0;
    const tenantActive = sseConnectionsByTenant.get(tenantId) ?? 0;
    if (userActive >= MAX_SSE_PER_USER || tenantActive >= MAX_SSE_PER_TENANT) {
      sendProblem(res, {
        status: 429,
        typeSlug: 'sse-connection-limit-exceeded',
        title: 'Too Many Concurrent Streams',
        detail: `Concurrent SSE stream limit exceeded (max ${MAX_SSE_PER_USER}/user, ${MAX_SSE_PER_TENANT}/tenant).`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    sseConnectionsByUser.set(identity.uid, userActive + 1);
    sseConnectionsByTenant.set(tenantId, tenantActive + 1);
  }

  let released = false;
  const releaseConnectionSlot = () => {
    if (once || released) return;
    released = true;
    const u = (sseConnectionsByUser.get(identity.uid) ?? 1) - 1;
    if (u <= 0) sseConnectionsByUser.delete(identity.uid);
    else sseConnectionsByUser.set(identity.uid, u);

    const t = (sseConnectionsByTenant.get(tenantId) ?? 1) - 1;
    if (t <= 0) sseConnectionsByTenant.delete(tenantId);
    else sseConnectionsByTenant.set(tenantId, t);
  };

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const emitSnapshot = () => {
    const alerts = socStoreService.listAlerts({ tenantId });
    const snapshot = {
      tenantId,
      alertCount: alerts.length,
      openAlerts: alerts
        .filter((a) => a.status === 'OPEN' || a.status === 'TRIAGED')
        .slice(0, 10),
      timestamp: new Date().toISOString(),
    };
    res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);
  };

  emitSnapshot();
  if (once) {
    res.end();
    return;
  }

  const heartbeatTimer = setInterval(() => {
    void (async () => {
      try {
        const nowEpoch = Math.floor(Date.now() / 1000);
        const expired =
          typeof identity.expiresAt === 'number' && identity.expiresAt <= nowEpoch;
        const revoked = await identityGovernance.isSessionRevokedAsync(
          identity.uid,
          identity.issuedAt,
        );
        const portalStillAuthorized =
          portalAuthorizationService.isAnyPortalRequirementSatisfied(
            identity,
            SSE_PORTAL_REQUIREMENTS,
            tenantId,
          );
        if (expired || revoked || !portalStillAuthorized) {
          const termReason = revoked
            ? 'session_revoked'
            : expired
              ? 'token_expired'
              : 'portal_assignment_revoked_or_expired';
          res.write(
            `event: ${portalStillAuthorized ? 'session_terminated' : 'authorization_revoked'}\ndata: ${JSON.stringify({ reason: termReason, timestamp: new Date().toISOString() })}\n\n`,
          );
          clearInterval(heartbeatTimer);
          releaseConnectionSlot();
          res.end();
          return;
        }
        emitSnapshot();
        res.write(
          `event: heartbeat\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`,
        );
      } catch {
        clearInterval(heartbeatTimer);
        releaseConnectionSlot();
        res.end();
      }
    })();
  }, 15_000);

  req.on('close', () => {
    clearInterval(heartbeatTimer);
    releaseConnectionSlot();
    res.end();
  });
}

export function registerSseStreamRoutes(router: Router): void {
  router.get('/events/stream', requireVerifiedAuth, handleEventsStream);
}
