/**
 * GovShield AI — Authoritative Server-Side Portal & Module Authorization Engine
 *
 * Enforces Assigned-Portal-Only visibility and access across backend endpoints,
 * SSE telemetry streams, navigation resolution, and cross-portal security gates.
 */

import type { VerifiedServerIdentity } from './authMiddleware.ts';
import { identityGovernance, type PortalAccessResolution } from './identityGovernanceService.ts';
import {
  ALL_PORTAL_IDS,
  PORTAL_OWNED_MODULES,
  type ModuleGrant,
  type PortalId,
} from '../shared/portalAccess.ts';

export interface AuthorizedNavigationPayload {
  assignedPortals: PortalId[];
  defaultPortal: PortalId | null;
  authorizedModules: Partial<Record<PortalId, string[]>>;
  moduleGrants: ModuleGrant[];
  isPlatformAdmin: boolean;
  assignmentSource: 'EXPLICIT' | 'ROLE_BOOTSTRAP' | 'NONE';
  assignments: Array<{
    id: string;
    portalId: PortalId;
    tenantId: string;
    scopeType: 'STANDARD' | 'TEMPORARY' | 'EMERGENCY';
    authorizedModules: string[];
    expiresAtIso?: string;
  }>;
}

export class PortalAuthorizationService {
  public resolveForIdentity(
    identity: VerifiedServerIdentity,
    activeTenantId?: string,
  ): PortalAccessResolution {
    // Re-evaluate against live store so admin revocations and TTL expiries take immediate effect
    return identityGovernance.resolvePortalAccess({
      uid: identity.uid,
      roles: identity.roles,
      isPlatformAdmin: identity.isPlatformAdmin,
      tenantRoles: identity.tenantRoles,
      activeTenantId,
    });
  }

  public buildNavigationPayload(
    identity: VerifiedServerIdentity,
    activeTenantId?: string,
  ): AuthorizedNavigationPayload {
    const resolved = this.resolveForIdentity(identity, activeTenantId);
    return {
      assignedPortals: resolved.assignedPortals,
      defaultPortal: resolved.defaultPortal,
      authorizedModules: resolved.authorizedModules,
      moduleGrants: resolved.moduleGrants,
      isPlatformAdmin: identity.isPlatformAdmin,
      assignmentSource: resolved.assignmentSource,
      assignments: resolved.activeAssignments.map((a) => ({
        id: a.id,
        portalId: a.portalId,
        tenantId: a.tenantId,
        scopeType: a.scopeType,
        authorizedModules: a.authorizedModules,
        expiresAtIso: a.expiresAtIso,
      })),
    };
  }

  public resolveAuthorizedNavigation(
    identity: VerifiedServerIdentity,
    context?: { activeTenantId?: string },
  ): AuthorizedNavigationPayload {
    return this.buildNavigationPayload(identity, context?.activeTenantId);
  }

  public canAccessPortal(
    identity: VerifiedServerIdentity,
    portalId: PortalId,
    context?: { activeTenantId?: string },
  ): boolean {
    return this.isPortalModuleAuthorized(identity, portalId, undefined, context?.activeTenantId);
  }

  public canAccessModule(
    identity: VerifiedServerIdentity,
    portalId: PortalId,
    moduleId: string,
    context?: { activeTenantId?: string },
  ): boolean {
    return this.isPortalModuleAuthorized(identity, portalId, moduleId, context?.activeTenantId);
  }

  public isPortalModuleAuthorized(
    identity: VerifiedServerIdentity,
    portalId: PortalId,
    moduleId?: string,
    activeTenantId?: string,
  ): boolean {
    const resolved = this.resolveForIdentity(identity, activeTenantId);
    if (!resolved.assignedPortals.includes(portalId)) {
      return false;
    }
    const allowedModules = resolved.authorizedModules[portalId] ?? [];
    if (allowedModules.length === 0) {
      return false;
    }
    if (!moduleId) {
      return true;
    }
    if (moduleId === 'platform_admin' && !identity.isPlatformAdmin) {
      return false;
    }
    const portalValid = new Set(PORTAL_OWNED_MODULES[portalId]);
    if (!portalValid.has(moduleId)) {
      return false;
    }
    return allowedModules.includes(moduleId);
  }

  public isAnyPortalRequirementSatisfied(
    identity: VerifiedServerIdentity,
    requirements: ReadonlyArray<{ portalId: PortalId; moduleId?: string }>,
    activeTenantId?: string,
  ): boolean {
    for (const reqSpec of requirements) {
      if (this.isPortalModuleAuthorized(identity, reqSpec.portalId, reqSpec.moduleId, activeTenantId)) {
        return true;
      }
    }
    return false;
  }

  public hasAssignedCommandPortal(identity: VerifiedServerIdentity, activeTenantId?: string): boolean {
    return this.isPortalModuleAuthorized(identity, 'command', undefined, activeTenantId);
  }

  public getDeniedPortalDiagnostic(
    identity: VerifiedServerIdentity,
    requestedPortal: PortalId,
    requestedModule?: string,
  ): string {
    if (!ALL_PORTAL_IDS.includes(requestedPortal)) {
      return `Portal '${String(requestedPortal)}' is not a valid GovShield portal.`;
    }
    if (requestedModule) {
      return `Operator '${identity.uid}' is not assigned to portal '${requestedPortal}' module '${requestedModule}'.`;
    }
    return `Operator '${identity.uid}' is not assigned to portal '${requestedPortal}'.`;
  }
}

export const portalAuthorizationService = new PortalAuthorizationService();
