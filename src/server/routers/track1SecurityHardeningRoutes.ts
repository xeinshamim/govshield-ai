import crypto from 'crypto';
import { type Router, type Response } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requireAnyRole,
  requirePlatformAdmin,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import {
  identityGovernance,
  IdentityServiceUnavailableError,
} from '../identityGovernanceService.ts';
import { portalAuthorizationService } from '../portalAuthorizationService.ts';
import { adminAuth } from '../firebaseAdmin.ts';
import {
  aiKillSwitchService,
  VALID_AI_FEATURES,
  type AiFeatureKey,
} from '../aiKillSwitchService.ts';
import {
  CRITICAL_ACTION_TYPES,
  criticalActionAuthService,
  CriticalActionError,
  type CriticalActionType,
} from '../criticalActionAuthService.ts';
import { formatZodErrors } from './routerHelpers.ts';

const STEP_UP_MAX_AUTH_AGE_SEC = 300;

function hasFreshIdpMfaSession(
  identity: NonNullable<AuthenticatedRequest['authIdentity']>,
  nowSec: number,
): boolean {
  const idpMfa =
    identity.tokenMfaVerified === true ||
    (identity.mfaVerified === true && identity.mfaMethod !== 'STEP_UP_HMAC_ASSERTION');
  if (!idpMfa) return false;
  if (typeof identity.authTime !== 'number' || !Number.isFinite(identity.authTime)) {
    return false;
  }
  const ageSec = nowSec - identity.authTime;
  return ageSec >= -60 && ageSec <= STEP_UP_MAX_AUTH_AGE_SEC;
}

async function isFreshStepUpVerified(
  req: AuthenticatedRequest,
  requiredAction?: string,
): Promise<boolean> {
  const identity = req.authIdentity;
  if (!identity) return false;
  const headerVal =
    typeof req.headers['x-govshield-mfa-assertion'] === 'string'
      ? req.headers['x-govshield-mfa-assertion']
      : undefined;
  if (
    headerVal &&
    (await identityGovernance.verifyStepUpAssertionAsync(identity.uid, headerVal, Date.now(), {
      requiredAction,
      consumeSingleUse: true,
    }))
  ) {
    return true;
  }
  const nowSec = Math.floor(Date.now() / 1000);
  return hasFreshIdpMfaSession(identity, nowSec);
}

function sendStepUpUnavailableProblem(
  req: AuthenticatedRequest,
  res: Response,
  err: IdentityServiceUnavailableError,
): void {
  sendProblem(res, {
    status: 503,
    typeSlug: 'identity-revocation-service-unavailable',
    title: 'Identity Service Unavailable',
    detail: err.message,
    instance: req.originalUrl,
    correlationId: req.correlationId ?? `GS-${crypto.randomUUID()}`,
  });
}

const stepUpMintSchema = z.object({
  actionScope: z.string().min(2).max(64).default('PRIVILEGED'),
  reauthConfirmationPhrase: z.string().min(4).max(80),
});

const createCriticalProposalSchema = z.object({
  actionType: z.enum(CRITICAL_ACTION_TYPES as [CriticalActionType, ...CriticalActionType[]]),
  tenantId: z.string().min(1).max(128).default('*'),
  targetResource: z.string().min(1).max(200),
  scope: z.string().min(1).max(80),
  configVersion: z.number().int().min(1).optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  justification: z.string().min(10).max(600),
  ttlMinutes: z.number().int().min(5).max(240).optional(),
});

const decideCriticalProposalSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  decisionNotes: z.string().min(8).max(600),
});

const globalKillSwitchSchema = z.object({
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
  approvalId: z.string().min(6).max(64).optional(),
  breakGlass: z.boolean().optional(),
});

const egressKillSwitchSchema = z.object({
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
  approvalId: z.string().min(6).max(64),
});

const modelKillSwitchSchema = z.object({
  model: z.string().min(2).max(120),
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
  approvedAlternativeModel: z.string().max(120).optional(),
});

const featureKillSwitchSchema = z.object({
  feature: z.enum(VALID_AI_FEATURES as [AiFeatureKey, ...AiFeatureKey[]]),
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
});

const agencyKillSwitchSchema = z.object({
  tenantId: z.string().min(2).max(128),
  disabled: z.boolean(),
  reason: z.string().min(8).max(500),
});

export function registerTrack1SecurityHardeningRoutes(router: Router): void {
  router.post(
    '/auth/step-up/verify',
    requireVerifiedAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const parsed = stepUpMintSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'actionScope and reauthConfirmationPhrase are required for step-up authentication.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const hasIdpMfa =
        identity.tokenMfaVerified === true ||
        (identity.mfaVerified === true && identity.mfaMethod !== 'STEP_UP_HMAC_ASSERTION');
      if (!hasIdpMfa) {
        identityGovernance.recordSecurityDeny({
          eventType: 'MFA_STEP_UP_DENIED',
          actorUid: identity.uid,
          tenantId: '*',
          detail: 'Step-up assertion minting rejected: verified IdP multi-factor claim is absent.',
        });
        sendProblem(res, {
          status: 403,
          typeSlug: 'mfa-factor-required',
          title: 'Multi-Factor Authentication Required',
          detail:
            'Step-up assertion minting requires a cryptographically verified second authentication factor from the Identity Provider.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const nowSec = Math.floor(Date.now() / 1000);
      if (
        typeof identity.authTime !== 'number' ||
        !Number.isFinite(identity.authTime) ||
        nowSec - identity.authTime > STEP_UP_MAX_AUTH_AGE_SEC ||
        nowSec - identity.authTime < -60
      ) {
        identityGovernance.recordSecurityDeny({
          eventType: 'MFA_STEP_UP_DENIED',
          actorUid: identity.uid,
          tenantId: '*',
          detail: 'Step-up assertion minting rejected: IdP auth_time is missing or older than 300 seconds.',
        });
        sendProblem(res, {
          status: 403,
          typeSlug: 'fresh-reauthentication-required',
          title: 'Fresh Re-Authentication Required',
          detail:
            'Your Identity Provider authentication is older than 5 minutes. Re-authenticate with MFA at your Identity Provider before requesting a step-up assertion.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const expectedPhrase = identity.email.toLowerCase();
      const providedPhrase = parsed.data.reauthConfirmationPhrase.trim().toLowerCase();
      if (!expectedPhrase || providedPhrase !== expectedPhrase) {
        identityGovernance.recordSecurityDeny({
          eventType: 'MFA_STEP_UP_DENIED',
          actorUid: identity.uid,
          tenantId: '*',
          detail: 'Step-up confirmation phrase did not match verified operator email.',
        });
        sendProblem(res, {
          status: 403,
          typeSlug: 'step-up-verification-failed',
          title: 'Step-Up Verification Failed',
          detail: 'Re-authentication confirmation did not match verified operator identity.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const configuredSecret = process.env.GOVSHIELD_MFA_STEPUP_SECRET?.trim() ?? '';
      if (process.env.NODE_ENV === 'production') {
        if (configuredSecret.length < 32) {
          sendProblem(res, {
            status: 503,
            typeSlug: 'step-up-secret-unconfigured',
            title: 'Step-Up Unavailable',
            detail:
              'GOVSHIELD_MFA_STEPUP_SECRET (minimum 32 characters) must be configured in production.',
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
      } else if (configuredSecret.length < 16) {
        process.env.GOVSHIELD_MFA_STEPUP_SECRET = crypto.randomBytes(32).toString('hex');
      }

      const assertion = identityGovernance.createStepUpAssertion(
        identity.uid,
        300,
        parsed.data.actionScope,
      );
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        assertion,
        actionScope: parsed.data.actionScope.toUpperCase(),
        expiresInSec: 300,
      });
    },
  );

  router.post(
    '/auth/logout',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 4
          ? req.body.reason.trim().slice(0, 200)
          : 'Operator initiated secure session logout';

      try {
        const revocation = await identityGovernance.revokeUserSessionsAsync({
          targetUid: identity.uid,
          revokedByUid: identity.uid,
          reason,
          revokedAfterEpochSec: identity.issuedAt,
        });
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Clear-Site-Data', '"cookies", "storage"');
        res.status(200).json({
          provenance: 'REAL',
          correlationId,
          signedOut: true,
          scope: 'current_session',
          revocation,
        });
      } catch (err: unknown) {
        sendProblem(res, {
          status: 503,
          typeSlug: 'session-logout-failed',
          title: 'Logout Revocation Error',
          detail: err instanceof Error ? err.message : 'Unable to revoke operator session.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/auth/logout-all',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 4
          ? req.body.reason.trim().slice(0, 200)
          : 'Operator initiated global logout across all devices';

      let idpRefreshTokensRevoked = false;
      try {
        if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
          await adminAuth.revokeRefreshTokens(identity.uid);
          idpRefreshTokensRevoked = true;
        }
      } catch {
        idpRefreshTokensRevoked = false;
      }

      try {
        const revocation = await identityGovernance.revokeUserSessionsAsync({
          targetUid: identity.uid,
          revokedByUid: identity.uid,
          reason,
          revokedAfterEpochSec: Math.floor(Date.now() / 1000),
        });
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Clear-Site-Data', '"cookies", "storage"');
        res.status(200).json({
          provenance: 'REAL',
          correlationId,
          signedOut: true,
          scope: 'all_devices',
          idpRefreshTokensRevoked,
          revocation,
        });
      } catch (err: unknown) {
        sendProblem(res, {
          status: 503,
          typeSlug: 'global-logout-failed',
          title: 'Global Logout Revocation Error',
          detail: err instanceof Error ? err.message : 'Unable to revoke all operator sessions.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.get(
    '/critical-actions',
    requireVerifiedAuth,
    requireAnyRole([
      'PLATFORM_SUPER_ADMIN',
      'ORG_ADMIN',
      'SOC_MANAGER',
      'DETECTION_ENGINEER',
      'AUDITOR',
      'CISO_VIEWER',
    ]),
    requireAnyPortalAccess([
      { portalId: 'soc' },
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
          : undefined;

      if (requestedTenant === '*' && !identity.isPlatformAdmin) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'forbidden-cross-tenant',
          title: 'Forbidden',
          detail:
            'Platform Administrator authority is required to query platform-wide critical actions.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      if (
        requestedTenant &&
        requestedTenant !== '*' &&
        !authorizeTenantAccess(req, res, requestedTenant, [
          'PLATFORM_SUPER_ADMIN',
          'ORG_ADMIN',
          'SOC_MANAGER',
          'DETECTION_ENGINEER',
          'AUDITOR',
          'CISO_VIEWER',
        ])
      ) {
        return;
      }

      const authorizedTenants = new Set(Object.keys(identity.tenantRoles));
      const proposals = identity.isPlatformAdmin
        ? criticalActionAuthService.listProposals(requestedTenant)
        : criticalActionAuthService
            .listProposals(requestedTenant)
            .filter((p) => p.tenantId !== '*' && authorizedTenants.has(p.tenantId));

      const recentAudit = identity.isPlatformAdmin
        ? criticalActionAuthService.listAuditEntries(50)
        : (() => {
            const allowedIds = new Set(proposals.map((p) => p.id));
            return criticalActionAuthService
              .listAuditEntries(250)
              .filter((entry) => allowedIds.has(entry.approvalId))
              .slice(0, 50);
          })();

      res.status(200).json({
        provenance: 'REAL',
        correlationId,
        proposals,
        auditChain: criticalActionAuthService.verifyAuditChain(),
        recentAudit,
      });
    },
  );

  router.post(
    '/critical-actions/proposals',
    requireVerifiedAuth,
    requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER', 'DETECTION_ENGINEER', 'ORG_ADMIN']),
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const parsed = createCriticalProposalSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'Invalid critical action proposal payload.',
          instance: req.originalUrl,
          correlationId,
          fieldErrors: formatZodErrors(parsed.error),
        });
        return;
      }

      if (parsed.data.tenantId === '*') {
        if (!identity.isPlatformAdmin) {
          sendProblem(res, {
            status: 403,
            typeSlug: 'forbidden-admin-required',
            title: 'Forbidden',
            detail:
              'Platform Administrator authority is required to propose platform-wide critical actions.',
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
      } else if (
        !authorizeTenantAccess(req, res, parsed.data.tenantId, [
          'PLATFORM_SUPER_ADMIN',
          'SOC_MANAGER',
          'DETECTION_ENGINEER',
          'ORG_ADMIN',
        ])
      ) {
        return;
      }

      let stepUpOk = false;
      try {
        stepUpOk = await isFreshStepUpVerified(req, parsed.data.actionType);
      } catch (err: unknown) {
        if (err instanceof IdentityServiceUnavailableError) {
          sendStepUpUnavailableProblem(req, res, err);
          return;
        }
        throw err;
      }
      const currentKillSwitchVersion = aiKillSwitchService.getPublicSnapshot().configVersion;
      try {
        const proposal = criticalActionAuthService.createProposal({
          actionType: parsed.data.actionType,
          tenantId: parsed.data.tenantId,
          targetResource: parsed.data.targetResource,
          scope: parsed.data.scope,
          configVersion: parsed.data.configVersion ?? currentKillSwitchVersion,
          payload: parsed.data.payload,
          justification: parsed.data.justification,
          requesterUid: identity.uid,
          stepUpVerified: stepUpOk,
          ttlMinutes: parsed.data.ttlMinutes,
        });
        res.status(201).json({ provenance: 'REAL', correlationId, proposal });
      } catch (err: unknown) {
        if (err instanceof CriticalActionError) {
          sendProblem(res, {
            status: err.statusCode,
            typeSlug: err.typeSlug,
            title: 'Critical Action Proposal Denied',
            detail: err.message,
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
        sendProblem(res, {
          status: 400,
          typeSlug: 'critical-action-error',
          title: 'Critical Action Error',
          detail: err instanceof Error ? err.message : 'Failed to create proposal.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/critical-actions/proposals/:id/decide',
    requireVerifiedAuth,
    requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER']),
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const parsed = decideCriticalProposalSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'decision (APPROVE|REJECT) and decisionNotes (8+ chars) are required.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const approvalId = String(req.params.id || '');
      const existingProposal = criticalActionAuthService.getProposal(approvalId);
      if (!existingProposal) {
        sendProblem(res, {
          status: 404,
          typeSlug: 'approval-not-found',
          title: 'Not Found',
          detail: `Critical action proposal '${approvalId}' not found.`,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      if (existingProposal.tenantId === '*') {
        if (!identity.isPlatformAdmin) {
          sendProblem(res, {
            status: 403,
            typeSlug: 'forbidden-admin-required',
            title: 'Forbidden',
            detail:
              'Platform Administrator authority is required to decide platform-wide critical actions.',
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
      } else if (
        !authorizeTenantAccess(req, res, existingProposal.tenantId, [
          'PLATFORM_SUPER_ADMIN',
          'SOC_MANAGER',
        ])
      ) {
        return;
      }

      let stepUpOk = false;
      try {
        stepUpOk = await isFreshStepUpVerified(req, 'CRITICAL_ACTION_DECIDE');
      } catch (err: unknown) {
        if (err instanceof IdentityServiceUnavailableError) {
          sendStepUpUnavailableProblem(req, res, err);
          return;
        }
        throw err;
      }
      try {
        const proposal = criticalActionAuthService.decideProposal({
          approvalId,
          approverUid: identity.uid,
          decision: parsed.data.decision,
          decisionNotes: parsed.data.decisionNotes,
          stepUpVerified: stepUpOk,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, proposal });
      } catch (err: unknown) {
        if (err instanceof CriticalActionError) {
          sendProblem(res, {
            status: err.statusCode,
            typeSlug: err.typeSlug,
            title: 'Critical Action Decision Denied',
            detail: err.message,
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
        sendProblem(res, {
          status: 400,
          typeSlug: 'critical-action-error',
          title: 'Critical Action Decision Error',
          detail: err instanceof Error ? err.message : 'Failed to decide proposal.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.get(
    '/ai/kill-switch/status',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    (req: AuthenticatedRequest, res: Response) => {
      const identity = req.authIdentity!;
      const snapshot = aiKillSwitchService.getPublicSnapshot();
      const canInspectFullAudit =
        portalAuthorizationService.isAnyPortalRequirementSatisfied(identity, [
          { portalId: 'command' },
          { portalId: 'executive', moduleId: 'platform_admin' },
        ]);
      const redactEntryMap = (
        entries: Record<string, (typeof snapshot.models)[string]>,
      ) =>
        Object.fromEntries(
          Object.entries(entries).map(([k, v]) => [k, { ...v, updatedByUid: 'REDACTED' }]),
        );
      const sanitizedState = canInspectFullAudit
        ? snapshot
        : {
            ...snapshot,
            global: { ...snapshot.global, updatedByUid: 'REDACTED' },
            externalEgress: { ...snapshot.externalEgress, updatedByUid: 'REDACTED' },
            notifications: [],
            auditLog: [],
            models: redactEntryMap(snapshot.models),
            features: redactEntryMap(snapshot.features),
            agencies: redactEntryMap(snapshot.agencies),
          };
      res.status(200).json({
        provenance: 'REAL',
        correlationId: req.correlationId,
        activeJobsCount: aiKillSwitchService.getActiveJobCount(),
        auditChain: aiKillSwitchService.verifyAuditChain(),
        state: sanitizedState,
        redactedAuditDetails: !canInspectFullAudit,
      });
    },
  );

  router.post(
    '/ai/kill-switch/global',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requireAnyPortalAccess([
      { portalId: 'command' },
      { portalId: 'executive', moduleId: 'platform_admin' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const parsed = globalKillSwitchSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'disabled (boolean) and reason (8+ chars) are required.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const actionType: CriticalActionType = parsed.data.disabled
        ? 'GLOBAL_AI_SHUTDOWN'
        : 'GLOBAL_AI_REACTIVATION';
      let stepUpOk = false;
      try {
        stepUpOk = await isFreshStepUpVerified(req, actionType);
      } catch (err: unknown) {
        if (err instanceof IdentityServiceUnavailableError) {
          sendStepUpUnavailableProblem(req, res, err);
          return;
        }
        throw err;
      }
      if (!stepUpOk) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'step-up-auth-required',
          title: 'Step-Up Authentication Required',
          detail: 'Fresh step-up authentication is mandatory for global AI kill-switch operations.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      const currentSnapshot = aiKillSwitchService.getPublicSnapshot();
      const isBreakGlassShutdown = Boolean(parsed.data.disabled && parsed.data.breakGlass);

      try {
        if (!isBreakGlassShutdown) {
          if (!parsed.data.approvalId) {
            sendProblem(res, {
              status: 403,
              typeSlug: 'dual-control-approval-required',
              title: 'Dual-Control Approval Required',
              detail: parsed.data.disabled
                ? 'Global AI shutdown requires a verified dual-control approvalId (or explicit breakGlass=true emergency path).'
                : 'Global AI reactivation ALWAYS requires a verified dual-control approvalId.',
              instance: req.originalUrl,
              correlationId,
            });
            return;
          }
          criticalActionAuthService.verifyAndConsumeApproval({
            approvalId: parsed.data.approvalId,
            executorUid: identity.uid,
            expectedActionType: actionType,
            expectedTenantId: '*',
            expectedTargetResource: 'ai:global',
            expectedScope: 'GLOBAL',
            currentConfigVersion: currentSnapshot.configVersion,
            expectedPayload: { disabled: parsed.data.disabled },
            stepUpVerified: true,
          });
        } else {
          criticalActionAuthService.recordBreakGlassAudit({
            actorUid: identity.uid,
            actionType: 'GLOBAL_AI_SHUTDOWN',
            targetResource: 'ai:global',
            reason: parsed.data.reason,
          });
        }

        const result = await aiKillSwitchService.setGlobalShutdown({
          disabled: parsed.data.disabled,
          actorUid: identity.uid,
          reason: parsed.data.reason,
          approvalId: parsed.data.approvalId,
          breakGlass: isBreakGlassShutdown,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, ...result });
      } catch (err: unknown) {
        if (err instanceof CriticalActionError) {
          sendProblem(res, {
            status: err.statusCode,
            typeSlug: err.typeSlug,
            title: 'Critical Action Authorization Denied',
            detail: err.message,
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
        sendProblem(res, {
          status: 400,
          typeSlug: 'ai-kill-switch-error',
          title: 'AI Kill Switch Error',
          detail: err instanceof Error ? err.message : 'Unable to update global AI kill switch.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/ai/kill-switch/external-egress',
    requireVerifiedAuth,
    requirePlatformAdmin,
    requireAnyPortalAccess([
      { portalId: 'command' },
      { portalId: 'executive', moduleId: 'platform_admin' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const parsed = egressKillSwitchSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'disabled, reason (8+ chars), and dual-control approvalId are required.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      let egressStepUpOk = false;
      try {
        egressStepUpOk = await isFreshStepUpVerified(req, 'EXTERNAL_AI_EGRESS_SHUTDOWN');
      } catch (err: unknown) {
        if (err instanceof IdentityServiceUnavailableError) {
          sendStepUpUnavailableProblem(req, res, err);
          return;
        }
        throw err;
      }
      if (!egressStepUpOk) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'step-up-auth-required',
          title: 'Step-Up Authentication Required',
          detail:
            'Fresh step-up authentication is required to modify external AI egress controls.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      const currentSnapshot = aiKillSwitchService.getPublicSnapshot();
      try {
        criticalActionAuthService.verifyAndConsumeApproval({
          approvalId: parsed.data.approvalId,
          executorUid: identity.uid,
          expectedActionType: 'EXTERNAL_AI_EGRESS_SHUTDOWN',
          expectedTenantId: '*',
          expectedTargetResource: 'ai:external-egress',
          expectedScope: 'EXTERNAL_EGRESS',
          currentConfigVersion: currentSnapshot.configVersion,
          expectedPayload: { disabled: parsed.data.disabled },
          stepUpVerified: true,
        });
        const result = await aiKillSwitchService.setExternalEgressBlocked({
          disabled: parsed.data.disabled,
          actorUid: identity.uid,
          reason: parsed.data.reason,
          approvalId: parsed.data.approvalId,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, ...result });
      } catch (err: unknown) {
        if (err instanceof CriticalActionError) {
          sendProblem(res, {
            status: err.statusCode,
            typeSlug: err.typeSlug,
            title: 'External Egress Action Denied',
            detail: err.message,
            instance: req.originalUrl,
            correlationId,
          });
          return;
        }
        sendProblem(res, {
          status: 400,
          typeSlug: 'ai-kill-switch-error',
          title: 'AI Kill Switch Error',
          detail:
            err instanceof Error ? err.message : 'Unable to update external AI egress control.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/ai/kill-switch/model',
    requireVerifiedAuth,
    requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER']),
    requireAnyPortalAccess([
      { portalId: 'command' },
      { portalId: 'executive', moduleId: 'platform_admin' },
      { portalId: 'soc' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = modelKillSwitchSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'model, disabled, and reason (8+ chars) are required.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      try {
        const result = await aiKillSwitchService.setModelDisabled({
          model: parsed.data.model,
          disabled: parsed.data.disabled,
          actorUid: req.authIdentity!.uid,
          reason: parsed.data.reason,
          approvedAlternativeModel: parsed.data.approvedAlternativeModel,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, ...result });
      } catch (err: unknown) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'ai-kill-switch-error',
          title: 'Model Isolation Error',
          detail: err instanceof Error ? err.message : 'Unable to update model isolation.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/ai/kill-switch/feature',
    requireVerifiedAuth,
    requireAnyRole(['PLATFORM_SUPER_ADMIN', 'SOC_MANAGER']),
    requireAnyPortalAccess([
      { portalId: 'command' },
      { portalId: 'executive', moduleId: 'platform_admin' },
      { portalId: 'soc' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const parsed = featureKillSwitchSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: `feature (${VALID_AI_FEATURES.join(', ')}), disabled, and reason (8+ chars) are required.`,
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      try {
        const result = await aiKillSwitchService.setFeatureDisabled({
          feature: parsed.data.feature,
          disabled: parsed.data.disabled,
          actorUid: req.authIdentity!.uid,
          reason: parsed.data.reason,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, ...result });
      } catch (err: unknown) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'ai-kill-switch-error',
          title: 'Feature Isolation Error',
          detail: err instanceof Error ? err.message : 'Unable to update feature isolation.',
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/ai/kill-switch/agency',
    requireVerifiedAuth,
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive' }]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const parsed = agencyKillSwitchSchema.safeParse(req.body);
      if (!parsed.success) {
        sendProblem(res, {
          status: 400,
          typeSlug: 'validation-error',
          title: 'Validation Failed',
          detail: 'tenantId, disabled, and reason (8+ chars) are required.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }
      if (
        !authorizeTenantAccess(req, res, parsed.data.tenantId, [
          'PLATFORM_SUPER_ADMIN',
          'ORG_ADMIN',
        ])
      ) {
        return;
      }
      try {
        const result = await aiKillSwitchService.setAgencyDisabled({
          tenantId: parsed.data.tenantId,
          disabled: parsed.data.disabled,
          actorUid: identity.uid,
          reason: parsed.data.reason,
          isNationalAdmin: identity.isPlatformAdmin,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, ...result });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to update agency AI restriction.';
        const status = msg.includes('Hierarchy safeguard') ? 403 : 400;
        sendProblem(res, {
          status,
          typeSlug: status === 403 ? 'hierarchy-override-denied' : 'ai-kill-switch-error',
          title:
            status === 403
              ? 'National Restriction Override Denied'
              : 'Agency AI Restriction Error',
          detail: msg,
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );

  router.post(
    '/ai/kill-switch/break-glass/review',
    requireVerifiedAuth,
    requireAnyRole(['PLATFORM_SUPER_ADMIN', 'AUDITOR']),
    requireAnyPortalAccess([{ portalId: 'command' }, { portalId: 'executive' }]),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const reviewNotes = typeof req.body?.reviewNotes === 'string' ? req.body.reviewNotes : '';
      try {
        const state = await aiKillSwitchService.recordBreakGlassRetrospectiveReview({
          reviewerUid: req.authIdentity!.uid,
          reviewNotes,
        });
        res.status(200).json({ provenance: 'REAL', correlationId, state });
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Failed to record retrospective review.';
        const status = msg.includes('Separation-of-duties') ? 403 : 400;
        sendProblem(res, {
          status,
          typeSlug: 'break-glass-review-error',
          title: 'Break-Glass Retrospective Review Error',
          detail: msg,
          instance: req.originalUrl,
          correlationId,
        });
      }
    },
  );
}
