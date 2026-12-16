import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { adminAuth } from './firebaseAdmin.ts';
import { sendProblem } from './problemDetails.ts';
import {
  type GovShieldRole,
  identityGovernance,
} from './identityGovernanceService.ts';

export interface VerifiedServerIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  isPlatformAdmin: boolean;
  roles: GovShieldRole[];
  tenantRoles: Record<string, GovShieldRole[]>;
  roleSource: 'CUSTOM_CLAIMS' | 'SERVER_GOVERNANCE_STORE' | 'ENV_INITIAL_UID' | 'DEFAULT_OPERATOR';
  activeBreakGlassId?: string;
  mfaVerified: boolean;
  mfaMethod: string;
  issuedAt: number;
  expiresAt: number;
}

export interface AuthenticatedRequest extends Request {
  correlationId?: string;
  authIdentity?: VerifiedServerIdentity;
}

export function attachCorrelationId(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const incomingId = req.headers['x-correlation-id'];
  const correlationId =
    typeof incomingId === 'string' && /^[a-zA-Z0-9_\-]{6,64}$/.test(incomingId.trim())
      ? incomingId.trim()
      : `GS-${crypto.randomUUID()}`;
  req.correlationId = correlationId;
  res.setHeader('X-Correlation-Id', correlationId);
  next();
}

export async function requireVerifiedAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendProblem(res, {
      status: 401,
      typeSlug: 'unauthorized',
      title: 'Unauthorized',
      detail: 'A valid Bearer identity token is required to access this endpoint.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 32) {
    sendProblem(res, {
      status: 401,
      typeSlug: 'invalid-token',
      title: 'Unauthorized',
      detail: 'The supplied Bearer token is malformed or empty.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }

  try {
    const checkRevoked = process.env.GOVSHIELD_CHECK_TOKEN_REVOKED !== 'false';
    const decoded = await adminAuth.verifyIdToken(token, checkRevoked);
    const email = typeof decoded.email === 'string' ? decoded.email.toLowerCase() : '';
    const emailVerified = decoded.email_verified === true;

    if (!emailVerified) {
      sendProblem(res, {
        status: 403,
        typeSlug: 'email-not-verified',
        title: 'Forbidden',
        detail: 'A verified institutional email address is required for authenticated operations.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }

    const mfaAssertionHeader =
      typeof req.headers['x-govshield-mfa-assertion'] === 'string'
        ? req.headers['x-govshield-mfa-assertion']
        : undefined;

    const resolved = identityGovernance.resolveIdentity({
      uid: decoded.uid,
      tokenClaims: decoded as Record<string, unknown>,
      mfaAssertionHeader,
    });

    req.authIdentity = {
      uid: decoded.uid,
      email,
      emailVerified,
      displayName:
        typeof decoded.name === 'string' && decoded.name.trim()
          ? decoded.name.trim()
          : email.split('@')[0] || 'Operator',
      isPlatformAdmin: resolved.isPlatformAdmin,
      roles: resolved.roles,
      tenantRoles: resolved.tenantRoles,
      roleSource: resolved.roleSource,
      activeBreakGlassId: resolved.activeBreakGlassId,
      mfaVerified: resolved.mfaVerified,
      mfaMethod: resolved.mfaMethod,
      issuedAt: decoded.iat,
      expiresAt: decoded.exp,
    };

    next();
  } catch {
    sendProblem(res, {
      status: 401,
      typeSlug: 'token-verification-failed',
      title: 'Unauthorized',
      detail: 'Identity token signature verification failed or token has expired.',
      instance: req.originalUrl,
      correlationId,
    });
  }
}

export function requirePlatformAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  if (!req.authIdentity?.isPlatformAdmin) {
    sendProblem(res, {
      status: 403,
      typeSlug: 'forbidden-admin-required',
      title: 'Forbidden',
      detail: 'Platform Administrator authority (via custom claims or server governance store) is required.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  next();
}

export function requireAnyRole(allowedRoles: readonly GovShieldRole[]) {
  const allowedSet = new Set<GovShieldRole>(allowedRoles);
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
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
    if (identity.isPlatformAdmin) {
      next();
      return;
    }
    const allRoles = new Set<GovShieldRole>(identity.roles);
    for (const roleList of Object.values(identity.tenantRoles)) {
      for (const r of roleList) allRoles.add(r);
    }
    const permitted = Array.from(allRoles).some((r) => allowedSet.has(r));
    if (!permitted) {
      identityGovernance.recordSecurityDeny({
        eventType: 'TENANT_ACCESS_DENIED',
        actorUid: identity.uid,
        tenantId: '*',
        detail: `Role gate denied access to ${req.originalUrl}; required one of [${allowedRoles.join(', ')}]`,
      });
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-role-required',
        title: 'Forbidden',
        detail: `Caller lacks required operational role (${allowedRoles.join(' | ')}) for this endpoint.`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    next();
  };
}

export function requirePrivilegedMfa(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  const strictMode =
    process.env.GOVSHIELD_MFA_MODE === 'strict' ||
    process.env.NODE_ENV === 'production' ||
    req.headers['x-govshield-enforce-mfa'] === 'true';

  if (strictMode && !req.authIdentity?.mfaVerified) {
    if (req.authIdentity?.uid) {
      identityGovernance.recordSecurityDeny({
        eventType: 'MFA_STEP_UP_DENIED',
        actorUid: req.authIdentity.uid,
        tenantId: '*',
        detail: `MFA step-up denied for privileged route ${req.originalUrl}`,
      });
    }
    sendProblem(res, {
      status: 403,
      typeSlug: 'mfa-step-up-required',
      title: 'MFA Step-Up Required',
      detail: 'Privileged operation requires verified multi-factor authentication or a valid step-up assertion.',
      instance: req.originalUrl,
      correlationId,
    });
    return;
  }
  next();
}

export function authorizeTenantAccess(
  req: AuthenticatedRequest,
  res: Response,
  tenantId: string,
  allowedRoles?: GovShieldRole[],
): boolean {
  const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
  if (!req.authIdentity) {
    sendProblem(res, {
      status: 401,
      typeSlug: 'unauthorized',
      title: 'Unauthorized',
      detail: 'Verified authentication context is missing.',
      instance: req.originalUrl,
      correlationId,
    });
    return false;
  }

  const authorized = identityGovernance.isTenantAuthorized(
    {
      uid: req.authIdentity.uid,
      roles: req.authIdentity.roles,
      isPlatformAdmin: req.authIdentity.isPlatformAdmin,
      tenantRoles: req.authIdentity.tenantRoles,
      activeBreakGlassId: req.authIdentity.activeBreakGlassId,
      roleSource: req.authIdentity.roleSource,
      mfaVerified: req.authIdentity.mfaVerified,
      mfaMethod: req.authIdentity.mfaMethod,
    },
    tenantId,
    allowedRoles,
  );

  if (!authorized) {
    identityGovernance.recordSecurityDeny({
      eventType: 'TENANT_ACCESS_DENIED',
      actorUid: req.authIdentity.uid,
      tenantId,
      detail: `Blocked cross-tenant or insufficient-role access to ${req.originalUrl}`,
    });
    sendProblem(res, {
      status: 403,
      typeSlug: 'forbidden-tenant-isolation',
      title: 'Forbidden',
      detail: `Caller does not hold required authority within tenant '${tenantId}'.`,
      instance: req.originalUrl,
      correlationId,
    });
    return false;
  }

  return true;
}
