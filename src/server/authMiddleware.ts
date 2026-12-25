import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { adminAuth } from './firebaseAdmin.ts';
import { sendProblem } from './problemDetails.ts';
import {
  type GovShieldRole,
  type IdentityGovernanceService,
  identityGovernance,
} from './identityGovernanceService.ts';
import { portalAuthorizationService } from './portalAuthorizationService.ts';
import type { PortalId } from '../shared/portalAccess.ts';
import { resolvedFirebaseProjectId } from './firebaseAdmin.ts';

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
  tokenMfaVerified?: boolean;
  mfaMethod: string;
  authTime?: number;
  issuedAt: number;
  expiresAt: number;
  assignedPortals?: PortalId[];
  defaultPortal?: PortalId | null;
  authorizedModules?: Partial<Record<PortalId, string[]>>;
  assignmentSource?: 'EXPLICIT' | 'ROLE_BOOTSTRAP' | 'NONE';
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

const UPSTREAM_IAM_ERROR_CODES = new Set([
  'auth/internal-error',
  'auth/insufficient-permission',
  'auth/project-not-found',
  'app/invalid-credential',
  'app/network-error',
  'identity/revocation-store-unavailable',
]);

/**
 * Determines whether firebase-admin should invoke the Identity Toolkit Admin REST API
 * (`verifyIdToken(token, true)`). Calling with checkRevoked=true requires GCP IAM credentials
 * (`GOOGLE_APPLICATION_CREDENTIALS` or explicit opt-in via `GOVSHIELD_CHECK_TOKEN_REVOKED=true`).
 * In zero-IAM / public-cert-only runtimes, verifyIdToken(token, false) still performs full RS256
 * cryptographic signature, iss, aud, exp, and iat verification against Google's public x509 certs,
 * complemented by local/distributed server-authoritative session revocation in IdentityGovernanceService.
 */
export function shouldCheckFirebaseRevocation(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const explicit = env.GOVSHIELD_CHECK_TOKEN_REVOKED?.trim().toLowerCase();
  if (explicit === 'true') return true;
  if (explicit === 'false') return false;
  return Boolean(env.GOOGLE_APPLICATION_CREDENTIALS?.trim());
}

export function assessProductionRevocationPosture(
  env: NodeJS.ProcessEnv = process.env,
): {
  isProduction: boolean;
  firebaseRevocationEnabled: boolean;
  distributedRedisRevocationEnabled: boolean;
  compliant: boolean;
  warning: string | null;
} {
  const isProduction = env.NODE_ENV === 'production';
  const firebaseRevocationEnabled = shouldCheckFirebaseRevocation(env);
  const distributedRedisRevocationEnabled = Boolean(env.REDIS_URL?.trim());
  const compliant = !isProduction || firebaseRevocationEnabled || distributedRedisRevocationEnabled;
  const warning = compliant
    ? null
    : 'SECURITY WARNING (AUD-P2-04): Running in NODE_ENV=production without REDIS_URL or Firebase checkRevoked (GOOGLE_APPLICATION_CREDENTIALS / GOVSHIELD_CHECK_TOKEN_REVOKED=true). Multi-replica token revocation is degraded to single-instance local state.';
  return {
    isProduction,
    firebaseRevocationEnabled,
    distributedRedisRevocationEnabled,
    compliant,
    warning,
  };
}

export function classifyAuthVerifyError(err: unknown): {
  status: number;
  typeSlug: string;
  title: string;
  detail: string;
  wwwAuthenticate?: string;
  isUpstreamIamError: boolean;
  errCode: string;
} {
  const errCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  if (errCode === 'auth/id-token-expired') {
    return {
      status: 401,
      typeSlug: 'token-expired',
      title: 'Unauthorized',
      detail: 'Identity token has expired. Refresh your session token and retry.',
      wwwAuthenticate:
        'Bearer realm="govshield", error="invalid_token", error_description="token_expired"',
      isUpstreamIamError: false,
      errCode,
    };
  }
  if (errCode === 'auth/id-token-revoked') {
    return {
      status: 401,
      typeSlug: 'token-revoked',
      title: 'Unauthorized',
      detail: 'Identity token has been revoked. Please sign in again.',
      wwwAuthenticate:
        'Bearer realm="govshield", error="invalid_token", error_description="token_revoked"',
      isUpstreamIamError: false,
      errCode,
    };
  }
  if (UPSTREAM_IAM_ERROR_CODES.has(errCode)) {
    return {
      status: 503,
      typeSlug: 'identity-revocation-service-unavailable',
      title: 'Identity Service Unavailable',
      detail:
        'Upstream identity verification or revocation service is temporarily unavailable. Authentication failed closed.',
      isUpstreamIamError: true,
      errCode,
    };
  }
  return {
    status: 401,
    typeSlug: 'token-verification-failed',
    title: 'Unauthorized',
    detail: 'Identity token signature verification failed or token has expired.',
    wwwAuthenticate: 'Bearer realm="govshield", error="invalid_token"',
    isUpstreamIamError: false,
    errCode,
  };
}

export interface AuthVerifierLike {
  verifyIdToken(
    idToken: string,
    checkRevoked?: boolean,
  ): Promise<{
    uid: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    iss?: string;
    aud?: string;
    auth_time?: number;
    iat: number;
    exp: number;
    [key: string]: unknown;
  }>;
}

export function createRequireVerifiedAuth(deps?: {
  verifier?: AuthVerifierLike;
  governance?: IdentityGovernanceService;
  expectedProjectId?: string;
  nowEpochSec?: () => number;
  env?: NodeJS.ProcessEnv;
  requireIssuerAndAudience?: boolean;
}) {
  const verifier = deps?.verifier ?? adminAuth;
  const governance = deps?.governance ?? identityGovernance;
  const expectedProjectId = deps?.expectedProjectId ?? resolvedFirebaseProjectId;
  const nowEpochSec = deps?.nowEpochSec ?? (() => Math.floor(Date.now() / 1000));
  const strictIssAud =
    deps?.requireIssuerAndAudience ??
    (!deps?.verifier || deps?.env?.NODE_ENV === 'production');

  return async function requireVerifiedAuth(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const correlationId = req.correlationId ?? `GS-${crypto.randomUUID()}`;
    if (req.authIdentity) {
      return next();
    }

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
      const env = deps?.env ?? process.env;
      const checkRevoked = shouldCheckFirebaseRevocation(env);
      const decoded = await verifier.verifyIdToken(token, checkRevoked);
      const nowSec = nowEpochSec();
      const maxClockSkewSec = 300;

      if (typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
        throw Object.assign(new Error('Token subject UID missing'), { code: 'auth/argument-error' });
      }
      if (typeof decoded.sub === 'string' && decoded.sub !== decoded.uid) {
        throw Object.assign(new Error('Token subject/UID mismatch'), { code: 'auth/argument-error' });
      }
      const fbMeta =
        typeof decoded.firebase === 'object' && decoded.firebase !== null
          ? (decoded.firebase as Record<string, unknown>)
          : undefined;
      if (fbMeta?.sign_in_provider === 'anonymous') {
        throw Object.assign(new Error('Anonymous sessions are not permitted'), { code: 'auth/argument-error' });
      }

      // Defense-in-depth issuer, audience, issuance time, nbf, and expiry validation
      const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
      if (strictIssAud) {
        if (typeof decoded.iss !== 'string' || decoded.iss !== expectedIssuer) {
          throw Object.assign(new Error('Token issuer missing or mismatch'), { code: 'auth/argument-error' });
        }
        if (typeof decoded.aud !== 'string' || decoded.aud !== expectedProjectId) {
          throw Object.assign(new Error('Token audience missing or mismatch'), { code: 'auth/argument-error' });
        }
      } else {
        if (typeof decoded.iss === 'string' && decoded.iss !== expectedIssuer) {
          throw Object.assign(new Error('Token issuer mismatch'), { code: 'auth/argument-error' });
        }
        if (typeof decoded.aud === 'string' && decoded.aud !== expectedProjectId) {
          throw Object.assign(new Error('Token audience mismatch'), { code: 'auth/argument-error' });
        }
      }
      if (typeof decoded.iat !== 'number' || !Number.isFinite(decoded.iat) || decoded.iat > nowSec + maxClockSkewSec) {
        throw Object.assign(new Error('Token issuance timestamp invalid or in future'), { code: 'auth/argument-error' });
      }
      if (typeof decoded.nbf === 'number' && decoded.nbf > nowSec + maxClockSkewSec) {
        throw Object.assign(new Error('Token not yet valid'), { code: 'auth/argument-error' });
      }
      if (typeof decoded.exp !== 'number' || decoded.exp <= nowSec) {
        throw Object.assign(new Error('Token expired'), { code: 'auth/id-token-expired' });
      }

      // Server-authoritative local + multi-instance distributed session revocation check
      if (await governance.isSessionRevokedAsync(decoded.uid, decoded.iat)) {
        res.setHeader(
          'WWW-Authenticate',
          'Bearer realm="govshield", error="invalid_token", error_description="token_revoked"',
        );
        sendProblem(res, {
          status: 401,
          typeSlug: 'token-revoked',
          title: 'Unauthorized',
          detail: 'Operator session has been revoked by security governance. Please sign in again.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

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

      const resolved = governance.resolveIdentity({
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
        tokenMfaVerified: resolved.tokenMfaVerified,
        mfaMethod: resolved.mfaMethod,
        authTime: typeof decoded.auth_time === 'number' ? decoded.auth_time : undefined,
        issuedAt: decoded.iat,
        expiresAt: decoded.exp,
        assignedPortals: resolved.assignedPortals,
        defaultPortal: resolved.defaultPortal,
        authorizedModules: resolved.authorizedModules,
        assignmentSource: resolved.assignmentSource,
      };

      next();
    } catch (err: unknown) {
      const classified = classifyAuthVerifyError(err);
      if (classified.isUpstreamIamError) {
        // Strictly log non-secret structured metadata (never log Authorization header or raw token)
        console.error(
          JSON.stringify({
            event: 'identity_revocation_lookup_failed',
            correlationId,
            code: classified.errCode,
            checkRevoked: shouldCheckFirebaseRevocation(deps?.env ?? process.env),
          }),
        );
      }
      if (classified.wwwAuthenticate) {
        res.setHeader('WWW-Authenticate', classified.wwwAuthenticate);
      }
      sendProblem(res, {
        status: classified.status,
        typeSlug: classified.typeSlug,
        title: classified.title,
        detail: classified.detail,
        instance: req.originalUrl,
        correlationId,
      });
    }
  };
}

export const requireVerifiedAuth = createRequireVerifiedAuth();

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
  const allowedList = Array.from(allowedRoles);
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

    // Automatic per-tenant authorization whenever tenantId is supplied in params, body, or query
    // (excludes /roles/requests where an operator requests access to a tenant they do not yet hold)
    const rawTenantId =
      (typeof req.params?.tenantId === 'string' && req.params.tenantId.trim()) ||
      (typeof (req.body as { tenantId?: unknown } | undefined)?.tenantId === 'string' &&
        String((req.body as { tenantId?: unknown }).tenantId).trim()) ||
      (typeof req.query?.tenantId === 'string' && req.query.tenantId.trim()) ||
      '';

    if (rawTenantId && req.path !== '/roles/requests') {
      if (!authorizeTenantAccess(req, res, rawTenantId, allowedList)) {
        return;
      }
      next();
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

function extractRequestTenantScope(req: AuthenticatedRequest): string | undefined {
  const rawTenantId =
    (typeof req.params?.tenantId === 'string' && req.params.tenantId.trim()) ||
    (typeof (req.body as { tenantId?: unknown } | undefined)?.tenantId === 'string' &&
      String((req.body as { tenantId?: unknown }).tenantId).trim()) ||
    (typeof req.query?.tenantId === 'string' && req.query.tenantId.trim()) ||
    '';
  return rawTenantId || undefined;
}

/**
 * Default-deny backend portal & module authorization gate.
 * Enforces explicit assigned-portal-only boundaries even on direct URL/API calls.
 */
export function requirePortalAccess(portalId: PortalId, moduleId?: string) {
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

    const tenantScope = extractRequestTenantScope(req);
    const allowed = portalAuthorizationService.isPortalModuleAuthorized(
      identity,
      portalId,
      moduleId,
      tenantScope,
    );
    if (!allowed) {
      identityGovernance.recordSecurityDeny({
        eventType: 'PORTAL_ACCESS_DENIED',
        actorUid: identity.uid,
        tenantId: tenantScope ?? '*',
        portalId: moduleId ? `${portalId}:${moduleId}` : portalId,
        detail: `Portal gate denied ${req.method} ${req.originalUrl}: ${portalAuthorizationService.getDeniedPortalDiagnostic(identity, portalId, moduleId)}`,
      });
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-portal-not-assigned',
        title: 'Forbidden',
        detail: `Access denied: you are not assigned to portal '${portalId}'${moduleId ? ` (module '${moduleId}')` : ''}.`,
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    next();
  };
}

export function requireModuleAccess(portalId: PortalId, moduleId: string) {
  return requirePortalAccess(portalId, moduleId);
}

export function requireAnyPortalAccess(
  requirements: ReadonlyArray<{ portalId: PortalId; moduleId?: string }>,
) {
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

    const tenantScope = extractRequestTenantScope(req);
    const allowed = portalAuthorizationService.isAnyPortalRequirementSatisfied(
      identity,
      requirements,
      tenantScope,
    );
    if (!allowed) {
      const portalsLabel = requirements
        .map((r) => (r.moduleId ? `${r.portalId}:${r.moduleId}` : r.portalId))
        .join('|')
        .slice(0, 64);
      identityGovernance.recordSecurityDeny({
        eventType: 'PORTAL_ACCESS_DENIED',
        actorUid: identity.uid,
        tenantId: tenantScope ?? '*',
        portalId: portalsLabel || 'unassigned',
        detail: `Portal gate denied ${req.method} ${req.originalUrl}: requires assigned access to [${portalsLabel}]`,
      });
      sendProblem(res, {
        status: 403,
        typeSlug: 'forbidden-portal-not-assigned',
        title: 'Forbidden',
        detail: 'Access denied: caller does not hold an active portal assignment for this resource.',
        instance: req.originalUrl,
        correlationId,
      });
      return;
    }
    next();
  };
}

