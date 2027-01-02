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
import { distributedRateLimiter } from '../rateLimiter.ts';
import {
  createBackupRequestSchema,
  createBulletinRequestSchema,
  operationsVault,
} from '../operationsService.ts';
import { formatZodErrors, SOC_APPROVER_ROLES } from './routerHelpers.ts';

export function registerOperationsVaultRoutes(v1Router: Router): void {
  v1Router.get(
    '/operations/backups',
    requireVerifiedAuth,
    requirePortalAccess('command'),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const tenantId =
        typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
          ? req.query.tenantId.trim()
          : 'tenant-bd-sovereign-pilot';

      if (!authorizeTenantAccess(req, res, tenantId)) {
        return;
      }

      const backups = operationsVault.listBackups(tenantId);
      const drills = operationsVault.listDrills(tenantId);
      res.status(200).json({
        provenance: 'REAL',
        source: 'govshield-server-backup-engine',
        environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
        fetchedAtIso: new Date().toISOString(),
        tenantId,
        correlationId,
        backups,
        drills,
      });
    },
  );

  v1Router.post(
    '/operations/backups',
    requireVerifiedAuth,
    requirePrivilegedMfa,
    requirePortalAccess('command'),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = createBackupRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Backup request failed schema validation or attempted to assert verification fields.',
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
        ])
      ) {
        return;
      }

      const rateCheck = await distributedRateLimiter.consume(
        { routeClass: 'ops-backup', windowMs: 5 * 60 * 1000, maxRequests: 15 },
        { uid: req.authIdentity!.uid, tenantId: parsed.data.tenantId, ip: req.ip },
      );
      if (!rateCheck.allowed) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
        const isFailClosed = rateCheck.backend === 'FAIL_CLOSED_DENIED';
        sendProblem(res, {
          status: isFailClosed ? 503 : 429,
          typeSlug: isFailClosed ? 'rate-limiter-unavailable' : 'rate-limit-exceeded',
          title: isFailClosed ? 'Rate Limiter Unavailable' : 'Too Many Requests',
          detail: isFailClosed
            ? 'Distributed limiter unavailable in strict mode.'
            : 'Backup creation rate limit exceeded.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const backup = operationsVault.createAndVerifyBackup({
        tenantId: parsed.data.tenantId,
        type: parsed.data.type,
        storageTier: parsed.data.storageTier,
        actorUid: req.authIdentity!.uid,
        retentionDays: parsed.data.retentionDays,
      });

      res.status(201).json({
        provenance: 'REAL',
        correlationId,
        backup,
      });
    },
  );

  v1Router.post(
    '/operations/backups/:id/drill',
    requireVerifiedAuth,
    requirePrivilegedMfa,
    requirePortalAccess('command'),
    (req: AuthenticatedRequest, res: Response) => {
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
        ])
      ) {
        return;
      }

      try {
        const drill = operationsVault.runIsolatedRestoreDrill({
          backupId: String(req.params.id),
          tenantId,
          actorUid: req.authIdentity!.uid,
        });
        res.status(200).json({
          provenance: drill.provenance,
          correlationId,
          drill,
        });
      } catch (err) {
        sendProblem(res, {
          status: 404,
          typeSlug: 'backup-not-found',
          title: 'Backup Not Found',
          detail: err instanceof Error ? err.message : 'Backup artifact could not be located for drill.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  v1Router.get(
    '/operations/bulletins',
    requireVerifiedAuth,
    requirePortalAccess('command'),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const tenantId =
        typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
          ? req.query.tenantId.trim()
          : 'tenant-bd-sovereign-pilot';

      if (!authorizeTenantAccess(req, res, tenantId)) {
        return;
      }

      const bulletins = operationsVault.listBulletins(tenantId);
      res.status(200).json({
        provenance: 'REAL',
        source: 'govshield-server-comms-api',
        environment: process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview',
        fetchedAtIso: new Date().toISOString(),
        tenantId,
        correlationId,
        bulletins,
      });
    },
  );

  v1Router.post(
    '/operations/bulletins',
    requireVerifiedAuth,
    requireAnyRole(SOC_APPROVER_ROLES),
    requirePrivilegedMfa,
    requirePortalAccess('command'),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = createBulletinRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Tactical bulletin payload failed validation.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      if (!authorizeTenantAccess(req, res, parsed.data.tenantId, [...SOC_APPROVER_ROLES])) {
        return;
      }

      const bulletin = operationsVault.createBulletin({
        tenantId: parsed.data.tenantId,
        priority: parsed.data.priority,
        title: parsed.data.title,
        message: parsed.data.message,
        authorUid: req.authIdentity!.uid,
        authorDisplayName: req.authIdentity!.displayName,
        department: parsed.data.department,
      });

      res.status(201).json({
        provenance: 'REAL',
        correlationId,
        bulletin,
      });
    },
  );

  v1Router.post(
    '/operations/bulletins/:id/ack',
    requireVerifiedAuth,
    requirePortalAccess('command'),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const tenantId =
        typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
          ? req.body.tenantId.trim()
          : 'tenant-bd-sovereign-pilot';

      if (!authorizeTenantAccess(req, res, tenantId)) {
        return;
      }

      try {
        const bulletin = operationsVault.acknowledgeBulletin({
          bulletinId: String(req.params.id),
          tenantId,
          actorUid: req.authIdentity!.uid,
        });
        res.status(200).json({
          provenance: 'REAL',
          correlationId,
          bulletin,
        });
      } catch (err) {
        sendProblem(res, {
          status: 404,
          typeSlug: 'bulletin-not-found',
          title: 'Bulletin Not Found',
          detail: err instanceof Error ? err.message : 'Bulletin not found.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );
}
