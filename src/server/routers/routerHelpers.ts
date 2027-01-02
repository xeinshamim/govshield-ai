import { z } from 'zod';
import { type AuthenticatedRequest } from '../authMiddleware.ts';
import { type GovShieldRole } from '../identityGovernanceService.ts';
import { distributedRateLimiter, type RateLimitResult } from '../rateLimiter.ts';

export const safeIdSchema = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/);

export function resolveSocActorRole(req: AuthenticatedRequest): string {
  const identity = req.authIdentity!;
  return identity.isPlatformAdmin ? 'PLATFORM_SUPER_ADMIN' : (identity.roles[0] || 'SOC_ANALYST');
}

export function formatZodErrors(err: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export const SOC_ANALYST_ROLES: readonly GovShieldRole[] = [
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
  'SOC_ANALYST',
  'FORENSIC_INVESTIGATOR',
];

export const SOC_APPROVER_ROLES: readonly GovShieldRole[] = [
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
];

export const AUDIT_ROLES: readonly GovShieldRole[] = [
  'PLATFORM_SUPER_ADMIN',
  'ORG_ADMIN',
  'SOC_MANAGER',
  'SOC_ANALYST',
  'AUDITOR',
];

const AI_RATE_WINDOW_MS = 5 * 60 * 1000;
const AI_RATE_MAX = 12;

export async function checkAiRateLimit(
  uid: string,
  tenantId = 'global',
  ip?: string,
): Promise<RateLimitResult> {
  return distributedRateLimiter.consume(
    { routeClass: 'ai-analysis', windowMs: AI_RATE_WINDOW_MS, maxRequests: AI_RATE_MAX },
    { uid, tenantId, ip },
  );
}

const SIEM_RATE_WINDOW_MS = 5 * 60 * 1000;
const SIEM_RATE_MAX = 30;

export async function checkSiemRateLimit(
  uid: string,
  tenantId = 'global',
  ip?: string,
): Promise<RateLimitResult> {
  return distributedRateLimiter.consume(
    { routeClass: 'siem-ingest', windowMs: SIEM_RATE_WINDOW_MS, maxRequests: SIEM_RATE_MAX },
    { uid, tenantId, ip },
  );
}
