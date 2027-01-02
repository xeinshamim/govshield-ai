import type { PortalId } from '../../shared/portalAccess';

export interface KillSwitchControlEntry {
  disabled: boolean;
  reason: string;
  updatedByUid: string;
  updatedAtIso: string;
  approvalId?: string;
  breakGlassUsed?: boolean;
  retrospectiveReviewPending?: boolean;
  approvedAlternativeModel?: string;
}

export interface KillSwitchResponse {
  activeJobsCount: number;
  auditChain: { valid: boolean; totalEvents: number };
  state: {
    configVersion: number;
    global: KillSwitchControlEntry;
    externalEgress: KillSwitchControlEntry;
    models: Record<string, KillSwitchControlEntry>;
    features: Record<string, KillSwitchControlEntry>;
    agencies: Record<string, KillSwitchControlEntry>;
    notifications: Array<{
      id: string;
      severity: string;
      eventType: string;
      actorUid: string;
      summary: string;
      createdAtIso: string;
    }>;
    auditLog: Array<{
      id: string;
      timestampIso: string;
      scope: string;
      target: string;
      action: string;
      actorUid: string;
      reason: string;
      entryHash: string;
    }>;
  };
}

export interface CriticalProposal {
  id: string;
  actionType: string;
  targetResource: string;
  scope: string;
  configVersion: number;
  status: string;
  requesterUid: string;
  approverUid?: string;
  justification: string;
  requestedAtIso: string;
  expiresAtIso: string;
  bindingSha256: string;
}

export const PORTAL_DISPLAY_NAMES: Record<PortalId, { en: string; bn: string }> = {
  soc: { en: 'SOC Analyst Console', bn: 'SOC অ্যানালিস্ট কনসোল' },
  forensics: { en: 'AI Forensic Studio', bn: 'AI ফরেনসিক স্টুডিও' },
  rules: { en: 'AI Rule Builder', bn: 'AI রুল বিল্ডার' },
  executive: { en: 'Executive CISO & Governance', bn: 'এক্সিকিউটিভ CISO ও গভর্নেন্স' },
  command: { en: 'National Command Portal', bn: 'জাতীয় কমান্ড পোর্টাল' },
};

export const AI_GOVERNANCE_FEATURE_LIST = [
  { key: 'forensic_summarization', en: 'AI Forensic Summarization', bn: 'AI ফরেনসিক সারসংক্ষেপ' },
  { key: 'sigma_rule_drafting', en: 'AI Sigma Rule Drafting', bn: 'AI সিগমা রুল ড্রাফটিং' },
  { key: 'threat_triage_assist', en: 'SOC Threat Triage Assist', bn: 'SOC থ্রেট ট্রায়াজ অ্যাসিস্ট' },
  { key: 'vuln_exploit_assess', en: 'Vulnerability Exploit Assessment', bn: 'ভালনারেবিলিটি ঝুঁকি মূল্যায়ন' },
  { key: 'deepfake_triage', en: 'Deepfake Media Triage', bn: 'ডিপফেক মিডিয়া ট্রায়াজ' },
  { key: 'rag_retrieval', en: 'Sovereign RAG Retrieval', bn: 'সার্বভৌম RAG রিট্রিভাল' },
] as const;
