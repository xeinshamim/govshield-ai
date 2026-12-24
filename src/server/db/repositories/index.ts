import {
  CANONICAL_TRACK_B_DOMAINS,
  DomainStateRepository,
  domainStateRepository,
  type CanonicalDomainCounts,
  type DomainSnapshotRow,
  type TrackBDomainName,
} from './domainStateRepository.ts';
import {
  BaseTenantRepository,
  type QueryExecutorLike,
  type TenantTransactionRunnerLike,
} from './baseTenantRepository.ts';
import {
  WriteThroughPersistenceAdapter,
  type WriteThroughPersistenceOptions,
} from './writeThroughPersistence.ts';
import {
  PORTAL_AUDIT_GENESIS_HASH,
  PortalAssignmentRepository,
  computePortalAuditEntryHash,
  portalAssignmentRepository,
  type PortalAssignmentAuditEventType,
  type PortalAssignmentAuditRow,
} from './portalAssignmentRepository.ts';

export {
  BaseTenantRepository,
  CANONICAL_TRACK_B_DOMAINS,
  DomainStateRepository,
  PORTAL_AUDIT_GENESIS_HASH,
  PortalAssignmentRepository,
  WriteThroughPersistenceAdapter,
  computePortalAuditEntryHash,
  domainStateRepository,
  portalAssignmentRepository,
  type CanonicalDomainCounts,
  type DomainSnapshotRow,
  type PortalAssignmentAuditEventType,
  type PortalAssignmentAuditRow,
  type QueryExecutorLike,
  type TenantTransactionRunnerLike,
  type TrackBDomainName,
  type WriteThroughPersistenceOptions,
};

/**
 * Convenience factory creating a domain-scoped repository facade for each Track B store
 * (`socStoreService`, `forensicStoreService`, `detectionStoreService`, `governanceStoreService`,
 * `caseAsmStoreService`, `opsGovernanceStore`, `identityGovernanceService`,
 * `governancePolicyService`, `deviceRegistryService`).
 */
export function createScopedDomainRepository<TState>(
  domainName: TrackBDomainName,
  repo: DomainStateRepository = domainStateRepository,
) {
  return {
    domainName,
    isPostgresActive: () => repo.isPostgresActive(),
    load: (tenantKey: string, roleContext?: string) =>
      repo.loadSnapshot<TState>(domainName, tenantKey, roleContext),
    save: (tenantKey: string, payload: TState, updatedByUid: string, roleContext?: string) =>
      repo.saveSnapshot<TState>({ domainName, tenantKey, payload, updatedByUid, roleContext }),
  };
}

export const trackBRepositories = {
  socSiem: createScopedDomainRepository('soc_siem'),
  forensicsVault: createScopedDomainRepository('forensics_vault'),
  detectionRules: createScopedDomainRepository('detection_rules'),
  governanceCompliance: createScopedDomainRepository('governance_compliance'),
  securityCasesAsm: createScopedDomainRepository('security_cases_asm'),
  opsGovernance: createScopedDomainRepository('ops_governance'),
  identityGovernance: createScopedDomainRepository('identity_governance'),
  governancePolicyRisk: createScopedDomainRepository('governance_policy_risk'),
  deviceRegistry: createScopedDomainRepository('device_registry'),
} as const;
