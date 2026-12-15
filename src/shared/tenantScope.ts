/**
 * GovShield AI — Sovereign Tenant & Organization Scope Enforcement
 * Addresses Audit Finding 5 & Section 10/11 Tenant Isolation Requirements.
 */

export interface SovereignIdentityContext {
  sub: string;
  email: string;
  tenantId: string;
  organizationId: string;
  roles: string[];
  mfaVerified: boolean;
  clearanceLevel: 'PUBLIC' | 'RESTRICTED' | 'CONFIDENTIAL' | 'SECRET';
}

export function validateTenantAccess(
  callerContext: SovereignIdentityContext,
  targetTenantId: string,
  targetOrgId?: string
): boolean {
  if (!callerContext || !callerContext.tenantId) {
    return false;
  }

  // Superadmin / National CIRT Command can access all tenants
  if (callerContext.roles.includes('platform_superadmin') || callerContext.roles.includes('cirt_commander')) {
    return true;
  }

  // Exact tenant match required for standard roles
  if (callerContext.tenantId !== targetTenantId) {
    return false;
  }

  if (targetOrgId && callerContext.organizationId !== targetOrgId) {
    return false;
  }

  return true;
}

export function sanitizeTenantQueryParam(param: unknown): string {
  if (typeof param !== 'string') return '';
  // UUID v4 format validation regex
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(param.trim()) ? param.trim() : '';
}
