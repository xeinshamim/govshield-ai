import { type Response, type Router } from 'express';
import {
  type AuthenticatedRequest,
  authorizeTenantAccess,
  requireAnyPortalAccess,
  requirePortalAccess,
  requireVerifiedAuth,
} from '../authMiddleware.ts';
import { sendProblem } from '../problemDetails.ts';
import { identityGovernance } from '../identityGovernanceService.ts';
import { portalAuthorizationService } from '../portalAuthorizationService.ts';
import { COMMAND_DOMAIN_SPECS, type PortalId } from '../../shared/portalAccess.ts';
import { aiKillSwitchService } from '../aiKillSwitchService.ts';
import { criticalActionAuthService } from '../criticalActionAuthService.ts';
import { governancePolicyService } from '../governancePolicyService.ts';
import { distributedRateLimiter } from '../rateLimiter.ts';
import { operationsVault } from '../operationsService.ts';
import { V1_OPENAPI_SPEC } from './openapiV1Spec.ts';
import { getSovereignAiRuntimeConfig } from '../sovereignAiGateway.ts';
import { socStoreService } from '../socStoreService.ts';
import { detectionStoreService } from '../detectionStoreService.ts';
import { forensicStoreService } from '../forensicStoreService.ts';
import { governanceStoreService } from '../governanceStoreService.ts';

const PORTAL_PUBLIC_META: Record<PortalId, { titleEn: string; titleBn: string; route: string }> = {
  soc: {
    titleEn: 'SOC Analyst Console',
    titleBn: 'এসওসি অ্যানালিস্ট কনসোল',
    route: '/console/soc_siem',
  },
  forensics: {
    titleEn: 'AI Forensic Studio',
    titleBn: 'এআই ফরেনসিক স্টুডিও',
    route: '/console/forensic_custody',
  },
  rules: {
    titleEn: 'AI Rule Builder & Detection',
    titleBn: 'এআই রুল বিল্ডার ও ডিটেকশন',
    route: '/console/detection_workbench',
  },
  executive: {
    titleEn: 'Executive CISO & Governance',
    titleBn: 'এক্সিকিউটিভ সিআইএসও ও গভর্নেন্স',
    route: '/console/ciso_hub',
  },
  command: {
    titleEn: 'Command Portal',
    titleBn: 'কমান্ড পোর্টাল',
    route: '/command',
  },
};

function handleSessionIdentity(req: AuthenticatedRequest, res: Response): void {
  const identity = req.authIdentity!;
  const requestedTenant =
    typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
      ? req.query.tenantId.trim()
      : undefined;
  const navigation = portalAuthorizationService.buildNavigationPayload(identity, requestedTenant);
  const assignedPortalMetadata = navigation.assignedPortals.map((pid) => ({
    id: pid,
    ...PORTAL_PUBLIC_META[pid],
  }));

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    provenance: 'REAL',
    phase: 'PHASE_8_SECTOR_MODULES_ACTIVE',
    trustZone: 'Z2-SOC-Operations',
    correlationId: req.correlationId,
    navigation: {
      ...navigation,
      portalLabels: assignedPortalMetadata,
    },
    identity: {
      uid: identity.uid,
      email: identity.email,
      emailVerified: identity.emailVerified,
      displayName: identity.displayName,
      isPlatformAdmin: identity.isPlatformAdmin,
      roles: identity.roles,
      tenantRoles: identity.tenantRoles,
      roleSource: identity.roleSource,
      activeBreakGlassId: identity.activeBreakGlassId ?? null,
      mfaVerified: identity.mfaVerified,
      mfaMethod: identity.mfaMethod,
      issuedAtIso: new Date(identity.issuedAt * 1000).toISOString(),
      expiresAtIso: new Date(identity.expiresAt * 1000).toISOString(),
      assignedPortals: navigation.assignedPortals,
      defaultPortal: navigation.defaultPortal,
      authorizedModules: navigation.authorizedModules,
      moduleGrants: navigation.moduleGrants,
      assignments: navigation.assignments,
      assignmentSource: navigation.assignmentSource,
    },
  });
}

export function registerCommandReadinessRoutes(router: Router): void {
  router.get('/openapi.json', requireVerifiedAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json(V1_OPENAPI_SPEC);
  });

  router.get('/me', requireVerifiedAuth, handleSessionIdentity);
  router.get('/session', requireVerifiedAuth, handleSessionIdentity);
  router.get('/navigation', requireVerifiedAuth, (req: AuthenticatedRequest, res: Response) => {
    const identity = req.authIdentity!;
    const requestedTenant =
      typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
        ? req.query.tenantId.trim()
        : undefined;
    const navigation = portalAuthorizationService.buildNavigationPayload(identity, requestedTenant);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      provenance: 'REAL',
      correlationId: req.correlationId,
      ...navigation,
      portalLabels: navigation.assignedPortals.map((pid) => ({
        id: pid,
        ...PORTAL_PUBLIC_META[pid],
      })),
    });
  });

  router.get(
    '/command/overview',
    requireVerifiedAuth,
    requirePortalAccess('command'),
    async (req: AuthenticatedRequest, res: Response) => {
      const correlationId = req.correlationId!;
      const identity = req.authIdentity!;
      const requestedTenant =
        typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
          ? req.query.tenantId.trim()
          : Object.keys(identity.tenantRoles)[0] ||
            (identity.isPlatformAdmin ? 'tenant-bd-sovereign-pilot' : '');

      if (!requestedTenant) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'tenant-membership-required',
          title: 'Forbidden',
          detail: 'Caller has no verified tenant scope for Command Portal overview.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      if (requestedTenant === '*' && !identity.isPlatformAdmin) {
        sendProblem(res, {
          status: 403,
          typeSlug: 'forbidden-cross-tenant',
          title: 'Forbidden',
          detail: 'Global wildcard tenant overview requires PLATFORM_SUPER_ADMIN privileges.',
          instance: req.originalUrl,
          correlationId,
        });
        return;
      }

      if (requestedTenant !== '*' && !authorizeTenantAccess(req, res, requestedTenant)) {
        return;
      }

      const isGlobalWildcard = requestedTenant === '*';
      const [rateLimiterHealth] = await Promise.all([distributedRateLimiter.getHealthStatus()]);
      const killSwitch = aiKillSwitchService.getPublicSnapshot();
      const govSnapshot = identityGovernance.getGovernanceSnapshot();
      const proposals = identity.isPlatformAdmin
        ? criticalActionAuthService.listProposals(isGlobalWildcard ? undefined : requestedTenant)
        : criticalActionAuthService.listProposals(requestedTenant);
      const pendingProposals = proposals.filter((p) => p.status === 'PENDING_APPROVAL');
      const policies = governancePolicyService.listPolicies();
      const risks = governancePolicyService.listRisks(
        identity.isPlatformAdmin && isGlobalWildcard ? '*' : requestedTenant,
      );

      // Real cross-tenant fan-out aggregation for authorized Platform Super Admins (F-09)
      const targetTenants = new Set<string>();
      if (isGlobalWildcard) {
        targetTenants.add('tenant-bd-sovereign-pilot');
        for (const b of govSnapshot.roleBindings) {
          if (b.tenantId && b.tenantId !== '*') targetTenants.add(b.tenantId);
        }
        for (const pa of govSnapshot.portalAssignments) {
          if (pa.tenantId && pa.tenantId !== '*') targetTenants.add(pa.tenantId);
        }
        for (const p of proposals) {
          if (p.tenantId && p.tenantId !== '*') targetTenants.add(p.tenantId);
        }
      } else {
        targetTenants.add(requestedTenant);
      }
      const aggregatedTenantIds = [...targetTenants].slice(0, 100);

      const backups = aggregatedTenantIds.flatMap((tid) => operationsVault.listBackups(tid));
      const bulletins = aggregatedTenantIds.flatMap((tid) => operationsVault.listBulletins(tid));
      const activeAlerts = aggregatedTenantIds.flatMap((tid) => socStoreService.listAlerts({ tenantId: tid }));
      const activeIncidents = aggregatedTenantIds.flatMap((tid) => socStoreService.listIncidents(tid));
      const forensicCases = aggregatedTenantIds.flatMap((tid) => forensicStoreService.listCases(tid));
      const detectionRules = aggregatedTenantIds.flatMap((tid) => detectionStoreService.listRules(tid));
      const complianceProfiles = aggregatedTenantIds.flatMap((tid) => governanceStoreService.listComplianceProfiles(tid));
      const pqcAssets = aggregatedTenantIds.flatMap((tid) => governanceStoreService.listPqcAssets(tid));
      const recentPortalDenials = govSnapshot.recentAuditEvents
        .filter(
          (e) =>
            e.eventType === 'PORTAL_ACCESS_DENIED' &&
            (identity.isPlatformAdmin || e.tenantId === requestedTenant),
        )
        .slice(0, 10);

      res.status(200).json({
        provenance: 'REAL',
        trustZone: 'Z4-Privileged-Management',
        correlationId,
        tenantId: requestedTenant,
        scopeMode: isGlobalWildcard ? 'GLOBAL_CROSS_TENANT_FANOUT' : 'SINGLE_TENANT',
        aggregatedTenantCount: aggregatedTenantIds.length,
        aggregatedTenantIds,
        domains: COMMAND_DOMAIN_SPECS,
        metrics: {
          openAlerts: activeAlerts.filter((a) => a.status === 'OPEN' || a.status === 'TRIAGED').length,
          activeIncidents: activeIncidents.filter((i) => i.status !== 'CLOSED').length,
          openForensicCases: forensicCases.filter((c) => c.status !== 'SEALED').length,
          deployedDetections: detectionRules.filter((r) => r.status === 'DEPLOYED').length,
          pendingApprovals: pendingProposals.length,
          activePolicies: policies.policies.filter((p) => p.status === 'ACTIVE').length,
          openHighRisks: risks.filter((r) => r.status !== 'CLOSED' && r.residualScore >= 15).length,
          verifiedComplianceProfiles: complianceProfiles.filter((p) => p.status === 'VERIFIED').length,
          pqcAssetsTracked: pqcAssets.length,
          backupsVerified: backups.filter(
            (b) => b.status === 'CHECKSUM_VERIFIED' || b.status === 'RESTORE_TESTED',
          ).length,
          totalBackups: backups.length,
          bulletinsCount: bulletins.length,
          recentPortalDenials: recentPortalDenials.length,
        },
        killSwitchSummary: {
          globalDisabled: killSwitch.global.disabled,
          externalEgressDisabled: killSwitch.externalEgress.disabled,
          configVersion: killSwitch.configVersion,
        },
        rateLimiterReady: rateLimiterHealth.distributedReady,
        telemetryStatus:
          activeAlerts.length === 0 && activeIncidents.length === 0
            ? 'CONNECTED_EMPTY_TENANT'
            : 'ACTIVE',
        fetchedAtIso: new Date().toISOString(),
      });
    },
  );

  router.get(
    '/platform/readiness',
    requireVerifiedAuth,
    requireAnyPortalAccess([
      { portalId: 'soc' },
      { portalId: 'forensics' },
      { portalId: 'rules' },
      { portalId: 'executive' },
      { portalId: 'command' },
    ]),
    async (req: AuthenticatedRequest, res: Response) => {
      const aiCfg = getSovereignAiRuntimeConfig();
      const rateLimiterHealth = await distributedRateLimiter.getHealthStatus();
      res.json({
        provenance: 'REAL',
        phase: 'PHASE_8_SECTOR_MODULES_ACTIVE',
        correlationId: req.correlationId,
        verifiedAt: new Date().toISOString(),
        aiProviderConfigured: aiCfg.provider === 'gemini' ? aiCfg.geminiKeyConfigured : aiCfg.localEndpointConfigured,
        rateLimiterHealth,
        activeControls: [
          { id: 'AUTH_JWT_VERIFY', status: 'ENFORCED', detail: 'Cryptographic Bearer ID token verification with verified email gate' },
          { id: 'IDENTITY_GOVERNANCE_RBAC', status: 'ENFORCED', detail: 'Server-controlled role claims/store with revocation, MFA step-up gate, and TTL break-glass' },
          { id: 'DISTRIBUTED_RATE_LIMITER', status: rateLimiterHealth.distributedReady ? 'ENFORCED' : 'DEGRADED_SINGLE_NODE', detail: `Rate-limit backend mode: ${rateLimiterHealth.mode}` },
          { id: 'TENANT_ISOLATION', status: 'ENFORCED', detail: 'Per-tenant membership rules and strict field-level validation' },
          { id: 'WORM_AUDIT_LEDGER', status: 'ENFORCED', detail: 'Append-only audit events with server-verified SHA-256 hash chain' },
          { id: 'SOVEREIGN_AI_GATEWAY', status: 'ENFORCED', detail: 'Classification egress gate (deny RESTRICTED/SECRET), PII redaction, human sign-off' },
          { id: 'NATIONAL_ASSET_REGISTRY_29', status: 'ENFORCED', detail: '29-category Bangladesh registry with non-auto-verifying staging import and state-machine workflow' },
          { id: 'EXECUTION_AUTHZ_GATE', status: 'ENFORCED', detail: 'Fail-closed execution-time authorization gate separating verification from scanning authority + OT passive default' },
          { id: 'SIEM_OCSF_PIPELINE', status: 'ENFORCED', detail: 'OCSF-1.1 ingestion pipeline with 13 connector types, quarantine DLQ, SHA-256 idempotency deduplication, and 6 baseline correlation rules' },
          { id: 'ALERT_INCIDENT_LIFECYCLE', status: 'ENFORCED', detail: 'Persisted SOC alert triage state machine and incident lifecycle with mandatory post-incident closure summaries' },
          { id: 'DETECTION_ENGINEERING_SIGMA', status: 'ENFORCED', detail: 'User-space Sigma YAML validator (strictly separated from kernel eBPF), ReDoS guard, and positive/negative test runner' },
          { id: 'DUAL_CONTROL_RULE_RELEASE', status: 'ENFORCED', detail: 'Dual-control rule approval, cryptographic SHA-256 signed release, rollback governance, and zero auto-deployed AI rules' },
          { id: 'FORENSIC_EVIDENCE_CUSTODY', status: 'ENFORCED', detail: 'Immutable SHA-256 evidence manifests, chained custody logs with timing-safe verification, evidence-cited AI synthesis, and fail-closed court export dossiers' },
          { id: 'THREAT_INTEL_STIX_VULN_SLA', status: 'ENFORCED', detail: 'STIX 2.1 ingestion/deduplication, TLP-governed sharing export, deterministic IOC correlation, and CVSS/EPSS/KEV/CII vulnerability SLA engine' },
          { id: 'SOAR_DRY_RUN_DUAL_CONTROL', status: 'ENFORCED', detail: 'Dry-run blast-radius simulation, 4-eyes dual-control approvals, OT passive interlock, zero autonomous AI execution, and reversible rollback proof' },
          { id: 'SECTOR_CII_BANKING_OT_PQC', status: 'ENFORCED', detail: 'CII & Bangladesh Bank compliance scoring, strict passive-only OT/SCADA telemetry diode guard, and NIST FIPS 203/204/205 PQC readiness grading' },
          { id: 'RFC9457_ERRORS', status: 'ENFORCED', detail: 'Standardized Problem Details responses with correlation IDs' },
        ],
        gatedPhases: [
          { phase: 1, name: 'Platform Foundation (Auth, Tenant RBAC, WORM Audit, AI Gateway)', status: 'UNIT_TESTED' },
          { phase: 2, name: 'National Digital Asset Registry & Authorization Gate', status: 'UNIT_TESTED' },
          { phase: 3, name: 'SOC Core, OCSF-1.1 Ingestion Pipeline, Alerts & Incidents', status: 'UNIT_TESTED' },
          { phase: 4, name: 'Detection Engineering & AI Rule Builder Workbench', status: 'UNIT_TESTED' },
          { phase: 5, name: 'AI Forensic Studio & Evidence Custody', status: 'UNIT_TESTED' },
          { phase: 6, name: 'Threat Intelligence (STIX 2.1) & Vulnerability Management', status: 'UNIT_TESTED' },
          { phase: 7, name: 'SOAR Playbooks & Dual-Control Approvals', status: 'UNIT_TESTED' },
          { phase: 8, name: 'Sector Modules (CII, Banking, OT/SCADA Passive, PQC)', status: 'IMPLEMENTED' },
        ],
      });
    },
  );
}
