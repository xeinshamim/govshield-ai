/**
 * GovShield AI — Shared Cross-Track Governance, Security & Kill Switch Contracts (v1.0.0)
 * Authoritative shared types for Track A (FastAPI + Next.js) and Track B (Express + Vite).
 * Note: Shared types NEVER substitute for server-side RBAC/ABAC authorization.
 */

export const GOVERNANCE_CONTRACT_VERSION = '1.0.0' as const;

export type KillSwitchScopeContract =
  | 'GLOBAL'
  | 'EXTERNAL_EGRESS'
  | 'MODEL'
  | 'FEATURE'
  | 'AGENCY';

export type AiFeatureContract =
  | 'forensic_summarization'
  | 'sigma_rule_drafting'
  | 'threat_triage_assist'
  | 'vuln_exploit_assess'
  | 'deepfake_triage'
  | 'rag_retrieval';

export type CriticalActionTypeContract =
  | 'GLOBAL_AI_SHUTDOWN'
  | 'EXTERNAL_AI_EGRESS_SHUTDOWN'
  | 'GLOBAL_AI_REACTIVATION'
  | 'DETECTION_RULE_PUBLISH'
  | 'PRIVILEGED_POLICY_CHANGE';

export interface DeterministicFallbackContract {
  active: boolean;
  availableCapabilities: string[];
  unavailableCapabilities: string[];
  disclosure: string;
}

export interface CriticalActionProposalContract {
  id: string;
  actionType: CriticalActionTypeContract;
  tenantId: string;
  targetResource: string;
  scope: string;
  configVersion: number;
  bindingSha256: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'EXECUTED' | 'EXPIRED' | 'INVALIDATED';
  requesterUid: string;
  approverUid?: string;
  requestedAtIso: string;
  expiresAtIso: string;
}

export interface SessionLogoutResponseContract {
  signedOut: boolean;
  scope: 'current_session' | 'all_devices';
  idpRefreshTokensRevoked?: boolean;
}

export interface ProblemDetailsContract {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  correlationId?: string;
}
