import { type Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requireAnyRole,
  requirePlatformAdmin,
  requirePrivilegedMfa,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  governancePolicyService,
  type DataClassificationLevel,
  type RiskImpact,
  type RiskLikelihood,
} from '../governancePolicyService.ts';
import {
  deviceRegistryService,
  VALID_CLIENT_PLATFORMS,
  type ClientPlatformType,
} from '../deviceRegistryService.ts';
import { formatZodErrors } from './routerHelpers.ts';

const upsertPolicySchema = z.object({
  code: z.string().regex(/^GS-POL-[A-Z0-9-]{2,24}$/),
  name: z.string().min(4).max(160),
  purpose: z.string().min(10).max(1000),
  scope: z.string().min(3).max(300),
  owner: z.string().min(3).max(160),
  approvingAuthority: z.string().min(3).max(160),
  version: z.string().min(1).max(32),
  status: z.enum(['ACTIVE', 'UNDER_REVIEW', 'DRAFT']),
  reviewDateIso: z.string().min(8).max(40),
  enforcementMechanism: z.string().min(5).max(500),
  relatedStandards: z.array(z.string().min(2).max(80)).max(12).default([]),
});

const createRiskSchema = z.object({
  tenantId: z.string().min(2).max(128),
  title: z.string().min(5).max(180),
  description: z.string().min(10).max(2000),
  affectedSystem: z.string().min(2).max(160),
  classification: z.enum([
    'L1_PUBLIC',
    'L2_INTERNAL',
    'L3_CONFIDENTIAL',
    'L4_RESTRICTED',
    'L5_HIGHLY_RESTRICTED',
  ]),
  likelihood: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  residualLikelihood: z.number().int().min(1).max(5),
  residualImpact: z.number().int().min(1).max(5),
  existingControls: z.string().min(3).max(1000),
  treatmentPlan: z.string().min(3).max(1000),
  ownerUid: z.string().min(2).max(128),
  targetDateIso: z.string().min(8).max(40),
});

const registerDeviceSchema = z.object({
  tenantId: z.string().min(2).max(128),
  deviceName: z.string().min(2).max(120),
  platform: z.enum(VALID_CLIENT_PLATFORMS as [ClientPlatformType, ...ClientPlatformType[]]),
  osVersion: z.string().min(1).max(80),
  appVersion: z.string().min(1).max(40),
  oidcClientId: z.string().min(2).max(80).optional(),
});

export function registerGovernancePolicyDeviceRoutes(router: Router): void {
  router.get(
    '/governance/policies',
    requireVerifiedAuth,
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const result = governancePolicyService.listPolicies();
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        totalPolicies: result.policies.length,
        ...result,
        auditChainIntegrity: governancePolicyService.verifyAuditChain(),
      });
    },
  );

  router.post(
    '/governance/policies',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requirePrivilegedMfa,
    requireAnyPortalAccess([
      { portalId: 'executive', moduleId: 'platform_admin' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = upsertPolicySchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Invalid Sovereign Policy Payload',
          detail: 'Policy code, name, purpose, owner, and enforcement mechanism are required.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }
      try {
        const policy = governancePolicyService.upsertPolicy({
          ...parsed.data,
          actorUid: req.authIdentity!.uid,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, policy });
      } catch (err: unknown) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'governance-policy-error',
          title: 'Policy Update Failed',
          detail: err instanceof Error ? err.message : 'Unable to save sovereign policy.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.get(
    '/governance/data-classification',
    requireVerifiedAuth,
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
    (req: AuthenticatedRequest, res: Response) => {
      res.status(200).json({
        provenance: 'REAL',
        correlationId: req.correlationId!,
        levels: governancePolicyService.getDataClassificationMatrix(),
      });
    },
  );

  router.get(
    '/governance/risks',
    requireVerifiedAuth,
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const requestedTenant =
        typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
          ? req.query.tenantId.trim()
          : Object.keys(identity.tenantRoles)[0] ?? 'tenant-bd-sovereign-pilot';

      if (requestedTenant === '*' && identity.isPlatformAdmin) {
        res.status(200).json({
          provenance: 'REAL',
          correlationId,
          tenantId: '*',
          risks: governancePolicyService.listRisks('*'),
        });
        return;
      }

      if (!authorizeTenantAccess(req, res, requestedTenant)) return;
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        tenantId: requestedTenant,
        risks: governancePolicyService.listRisks(requestedTenant),
      });
    },
  );

  router.post(
    '/governance/risks',
    requireVerifiedAuth,
    requireAnyRole(['PLATFORM_SUPER_ADMIN', 'ORG_ADMIN', 'SOC_MANAGER', 'CISO_VIEWER']),
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = createRiskSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Invalid Risk Register Entry',
          detail:
            'Valid risk title, description, L1-L5 classification, and likelihood/impact scores (1-5) are required.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }
      if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) return;
      try {
        const risk = governancePolicyService.createRisk({
          ...parsed.data,
          classification: parsed.data.classification as DataClassificationLevel,
          likelihood: parsed.data.likelihood as RiskLikelihood,
          impact: parsed.data.impact as RiskImpact,
          residualLikelihood: parsed.data.residualLikelihood as RiskLikelihood,
          residualImpact: parsed.data.residualImpact as RiskImpact,
          actorUid: req.authIdentity!.uid,
        });
        res.status(201).json({ provenance: 'REAL', correlationId, risk });
      } catch (err: unknown) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'risk-registration-error',
          title: 'Risk Registration Failed',
          detail: err instanceof Error ? err.message : 'Unable to register cybersecurity risk.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/governance/risks/:riskId/accept',
    requireVerifiedAuth,
    requireAnyRole(['PLATFORM_SUPER_ADMIN', 'CISO_VIEWER', 'ORG_ADMIN']),
    requirePrivilegedMfa,
    requireAnyPortalAccess([{ portalId: 'executive' }, { portalId: 'command' }]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const justification =
        typeof req.body?.justification === 'string' ? req.body.justification : '';
      const tenantId =
        typeof req.body?.tenantId === 'string' && req.body.tenantId.trim()
          ? req.body.tenantId.trim()
          : Object.keys(identity.tenantRoles)[0] ?? '';
      if (!tenantId || (tenantId === '*' && !identity.isPlatformAdmin)) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'forbidden-cross-tenant',
          title: 'Forbidden',
          detail: 'Explicit tenant authorization is required to accept a cybersecurity risk.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      if (
        tenantId !== '*' &&
        !authorizeTenantAccess(req, res, tenantId, [
          'PLATFORM_SUPER_ADMIN',
          'CISO_VIEWER',
          'ORG_ADMIN',
        ])
      ) {
        return;
      }
      try {
        const risk = governancePolicyService.acceptRisk({
          riskId: String(req.params.riskId),
          tenantId,
          isPlatformAdmin: identity.isPlatformAdmin,
          actorUid: identity.uid,
          justification,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, risk });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to record risk acceptance.';
        const status = msg.includes('violation') ? 403 : msg.includes('not found') ? 404 : 400;
        sendProblem(res, {
          status,
          typeSlug: status === 403 ? 'risk-acceptance-denied' : 'risk-acceptance-error',
          title: 'Risk Acceptance Failed',
          detail: msg,
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.get(
    '/devices',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const requestedTenant =
        typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
          ? req.query.tenantId.trim()
          : Object.keys(identity.tenantRoles)[0] ?? 'tenant-bd-sovereign-pilot';

      if (requestedTenant === '*') {
        if (!identity.isPlatformAdmin) {
          sendProblem(res, {
            status: 403,
            typeSlug: 'forbidden-cross-tenant',
            title: 'Forbidden',
            detail:
              'Platform Administrator authority is required to list devices across all agencies.',
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
      } else if (!authorizeTenantAccess(req, res, requestedTenant)) {
        return;
      }

      const devices = deviceRegistryService.listDevices({
        tenantId: requestedTenant === '*' && identity.isPlatformAdmin ? undefined : requestedTenant,
        uid:
          typeof req.query.uid === 'string' && identity.isPlatformAdmin
            ? req.query.uid.trim()
            : undefined,
        isPlatformAdmin: identity.isPlatformAdmin,
      });

      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        devices,
      });
    },
  );

  router.post(
    '/devices/register',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const parsed = registerDeviceSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Invalid Device Registration Payload',
          detail: 'Valid tenantId, deviceName, platform, osVersion, and appVersion are required.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }
      if (!authorizeTenantAccess(req, res, parsed.data.tenantId)) return;
      try {
        const device = deviceRegistryService.registerDevice({
          uid: identity.uid,
          tenantId: parsed.data.tenantId,
          deviceName: parsed.data.deviceName,
          platform: parsed.data.platform,
          osVersion: parsed.data.osVersion,
          appVersion: parsed.data.appVersion,
          oidcClientId: parsed.data.oidcClientId,
        });
        res.status(201).json({ provenance: 'REAL', correlationId, device });
      } catch (err: unknown) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'device-registration-error',
          title: 'Device Registration Failed',
          detail: err instanceof Error ? err.message : 'Unable to register client device.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/devices/:deviceId/revoke',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
      const tenantId = Object.keys(identity.tenantRoles)[0] ?? '';
      const isTenantAdmin = identity.roles.includes('ORG_ADMIN');
      try {
        const device = deviceRegistryService.revokeDevice({
          deviceId: String(req.params.deviceId),
          actorUid: identity.uid,
          actorTenantId: tenantId,
          actorTenantRoles: identity.tenantRoles,
          isPlatformAdmin: identity.isPlatformAdmin,
          isTenantAdmin,
          reason,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, device });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to revoke client device.';
        const status = msg.includes('Access denied') ? 403 : msg.includes('not found') ? 404 : 400;
        sendProblem(res, {
          status,
          typeSlug: status === 403 ? 'device-revoke-denied' : 'device-revoke-error',
          title: 'Device Revocation Failed',
          detail: msg,
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );
}
