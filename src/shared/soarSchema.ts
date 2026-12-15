import { z } from 'zod';
import { ASSET_CRITICALITY_VALUES } from './threatVulnSchema.ts';

export const SOAR_ACTION_TYPES = [
  'PASSIVE_NOTIFY_CERT',
  'CREATE_TICKET_ONLY',
  'ENRICH_IOC_LOOKUP',
  'BLOCK_IP_EDGE',
  'SINKHOLE_DNS',
  'REVOKE_SESSION',
  'QUARANTINE_WORKLOAD',
  'ISOLATE_HOST',
  'DISABLE_ACCOUNT',
] as const;
export type SoarActionType = (typeof SOAR_ACTION_TYPES)[number];

export const PASSIVE_ONLY_ACTIONS: readonly SoarActionType[] = [
  'PASSIVE_NOTIFY_CERT',
  'CREATE_TICKET_ONLY',
  'ENRICH_IOC_LOOKUP',
];

export const CRITICAL_INFRA_ACTIONS: readonly SoarActionType[] = [
  'ISOLATE_HOST',
  'DISABLE_ACCOUNT',
];

export const SOAR_RISK_TIERS = ['LOW_PASSIVE', 'HIGH_CONTAINMENT', 'CRITICAL_INFRA'] as const;
export type SoarRiskTier = (typeof SOAR_RISK_TIERS)[number];

export const PLAYBOOK_STATUS_VALUES = ['DRAFT', 'ACTIVE', 'SUSPENDED', 'DEPRECATED'] as const;
export type PlaybookStatus = (typeof PLAYBOOK_STATUS_VALUES)[number];

export const APPROVAL_STATUS_VALUES = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUS_VALUES)[number];

export const EXECUTION_MODES = ['DRY_RUN', 'LIVE_EXECUTE'] as const;
export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const EXECUTION_STATUS_VALUES = [
  'DRY_RUN_PASSED',
  'EXECUTED',
  'ROLLED_BACK',
  'BLOCKED_POLICY',
] as const;
export type ExecutionStatus = (typeof EXECUTION_STATUS_VALUES)[number];

export const TRIGGER_SOURCES = [
  'SOC_ANALYST_TRIGGER',
  'INCIDENT_RESPONSE',
  'PLAYBOOK_DRILL',
  'AI_AUTONOMOUS',
] as const;
export type TriggerSource = (typeof TRIGGER_SOURCES)[number];

const safeIdRegex = /^[a-zA-Z0-9_\-]+$/;
const sha256Regex = /^[0-9a-f]{64}$/;

export const soarStepSchema = z.object({
  stepOrder: z.number().int().min(1).max(8),
  actionType: z.enum(SOAR_ACTION_TYPES),
  title: z.string().trim().min(3).max(140),
  targetScope: z.string().trim().min(2).max(160),
  rollbackAction: z.string().trim().min(3).max(160),
  timeoutSec: z.number().int().min(5).max(600),
});

export type SoarPlaybookStep = z.infer<typeof soarStepSchema>;

export const validatePlaybookRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  titleEn: z.string().trim().min(4).max(180),
  titleBn: z.string().trim().max(180).default(''),
  description: z.string().trim().min(8).max(500),
  declaredRiskTier: z.enum(SOAR_RISK_TIERS),
  otSafeOnly: z.boolean().default(false),
  mitreTechniques: z.array(z.string().trim().min(3).max(20)).max(8).default([]),
  steps: z.array(soarStepSchema).min(1).max(8),
});

export type ValidatePlaybookRequest = z.infer<typeof validatePlaybookRequestSchema>;

export const simulateDryRunRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  playbookId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  playbookTitle: z.string().trim().min(3).max(180),
  riskTier: z.enum(SOAR_RISK_TIERS),
  triggerSource: z.enum(TRIGGER_SOURCES),
  targetAssetId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  targetAssetIdentifier: z.string().trim().min(2).max(255),
  targetAssetCriticality: z.enum(ASSET_CRITICALITY_VALUES),
  targetAssetOtPassive: z.boolean(),
  incidentId: z.string().trim().max(128).default(''),
  steps: z.array(soarStepSchema).min(1).max(8),
});

export type SimulateDryRunRequest = z.infer<typeof simulateDryRunRequestSchema>;

export const evaluateExecutionGateRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  playbookId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  playbookTitle: z.string().trim().min(3).max(180),
  riskTier: z.enum(SOAR_RISK_TIERS),
  executionMode: z.enum(EXECUTION_MODES),
  triggerSource: z.enum(TRIGGER_SOURCES),
  targetAssetId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  targetAssetIdentifier: z.string().trim().min(2).max(255),
  targetAssetCriticality: z.enum(ASSET_CRITICALITY_VALUES),
  targetAssetOtPassive: z.boolean(),
  incidentId: z.string().trim().max(128).default(''),
  authorizationGrantId: z.string().trim().max(128).default(''),
  dryRunDigestSha256: z.string().trim().regex(sha256Regex),
  approvalRequest: z
    .object({
      approvalId: z.string().trim().min(1).max(128).regex(safeIdRegex),
      status: z.enum(APPROVAL_STATUS_VALUES),
      requestedByUid: z.string().trim().min(1).max(128).regex(safeIdRegex),
      approverUid: z.string().trim().max(128),
      expiresAtMs: z.number().int().positive(),
    })
    .nullable()
    .default(null),
  steps: z.array(soarStepSchema).min(1).max(8),
});

export type EvaluateExecutionGateRequest = z.infer<typeof evaluateExecutionGateRequestSchema>;

export const buildRollbackPlanRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  executionId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  playbookId: z.string().trim().min(1).max(128).regex(safeIdRegex),
  executionStatus: z.enum(EXECUTION_STATUS_VALUES),
  executionPlanDigestSha256: z.string().trim().regex(sha256Regex),
  targetAssetIdentifier: z.string().trim().min(2).max(255),
  rollbackReason: z.string().trim().min(8).max(400),
  steps: z.array(soarStepSchema).min(1).max(8),
});

export type BuildRollbackPlanRequest = z.infer<typeof buildRollbackPlanRequestSchema>;

export interface SoarPlaybookTemplate {
  key: string;
  titleEn: string;
  titleBn: string;
  description: string;
  declaredRiskTier: SoarRiskTier;
  otSafeOnly: boolean;
  mitreTechniques: string[];
  steps: SoarPlaybookStep[];
}

export const SAMPLE_PLAYBOOK_TEMPLATES: SoarPlaybookTemplate[] = [
  {
    key: 'c2-edge-block-dual',
    titleEn: 'C2 IPv4 Edge Block & Session Revocation (Dual-Control)',
    titleBn: 'C2 IPv4 এজ ব্লক ও সেশন প্রত্যাহার (ডুয়াল-কন্ট্রোল)',
    description:
      'Blocks confirmed Command-and-Control IPv4 indicators at perimeter WAF/firewall, revokes compromised IAM sessions, and notifies BGD e-GOV CIRT with reversible rollback controls.',
    declaredRiskTier: 'HIGH_CONTAINMENT',
    otSafeOnly: false,
    mitreTechniques: ['T1071.001', 'T1078'],
    steps: [
      {
        stepOrder: 1,
        actionType: 'ENRICH_IOC_LOOKUP',
        title: 'Verify active STIX 2.1 IOC confidence & TTL',
        targetScope: 'Tenant IOC Ledger',
        rollbackAction: 'No state change (read-only lookup)',
        timeoutSec: 30,
      },
      {
        stepOrder: 2,
        actionType: 'BLOCK_IP_EDGE',
        title: 'Insert temporary egress deny policy on perimeter firewall',
        targetScope: 'Edge Firewall / WAF Policy Group',
        rollbackAction: 'Remove temporary egress deny rule by execution ID',
        timeoutSec: 60,
      },
      {
        stepOrder: 3,
        actionType: 'REVOKE_SESSION',
        title: 'Invalidate active federated tokens on affected asset',
        targetScope: 'IAM Session Broker',
        rollbackAction: 'Re-enable user authentication policy after password reset',
        timeoutSec: 45,
      },
      {
        stepOrder: 4,
        actionType: 'PASSIVE_NOTIFY_CERT',
        title: 'Transmit TLP:AMBER containment notice to BGD e-GOV CIRT',
        targetScope: 'BGD e-GOV CIRT Coordination Desk',
        rollbackAction: 'Issue follow-up retraction advisory if false positive',
        timeoutSec: 30,
      },
    ],
  },
  {
    key: 'ot-scada-passive-advisory',
    titleEn: 'OT/SCADA Passive Anomaly Escalation & CIRT Advisory',
    titleBn: 'OT/SCADA প্যাসিভ অ্যানোমালি এসক্যালেশন ও CIRT অ্যাডভাইজরি',
    description:
      'Strictly passive industrial safety playbook for power grid, substation, and SCADA telemetry anomalies. Never performs active host isolation or PLC mutations.',
    declaredRiskTier: 'LOW_PASSIVE',
    otSafeOnly: true,
    mitreTechniques: ['T0846', 'T0869'],
    steps: [
      {
        stepOrder: 1,
        actionType: 'ENRICH_IOC_LOOKUP',
        title: 'Cross-check passive OT tap source against known APT feeds',
        targetScope: 'Passive OT Telemetry Lake',
        rollbackAction: 'No state change (passive observation)',
        timeoutSec: 30,
      },
      {
        stepOrder: 2,
        actionType: 'CREATE_TICKET_ONLY',
        title: 'Open OT Plant Safety Engineer inspection work order',
        targetScope: 'Industrial Control Safety Queue',
        rollbackAction: 'Close inspection work order with engineer sign-off',
        timeoutSec: 30,
      },
      {
        stepOrder: 3,
        actionType: 'PASSIVE_NOTIFY_CERT',
        title: 'Escalate passive OT indicator dossier to National CII Desk',
        targetScope: 'National CII Protection Desk',
        rollbackAction: 'Send status update notice on ticket closure',
        timeoutSec: 30,
      },
    ],
  },
  {
    key: 'cii-host-isolation-emergency',
    titleEn: 'Critical CII Host Containment & Account Lock (4-Eyes Emergency)',
    titleBn: 'ক্রিটিক্যাল CII হোস্ট আইসোলেশন ও অ্যাকাউন্ট লক (৪-আইজ জরুরি)',
    description:
      'Emergency network micro-segmentation and privileged account lock for confirmed ransomware or web-shell compromise on non-OT Critical Information Infrastructure.',
    declaredRiskTier: 'CRITICAL_INFRA',
    otSafeOnly: false,
    mitreTechniques: ['T1486', 'T1505.003'],
    steps: [
      {
        stepOrder: 1,
        actionType: 'ISOLATE_HOST',
        title: 'Apply micro-segmentation quarantine VLAN to compromised node',
        targetScope: 'CII Application Tier Switch / EDR',
        rollbackAction: 'Restore baseline production VLAN tag & verify health probes',
        timeoutSec: 90,
      },
      {
        stepOrder: 2,
        actionType: 'DISABLE_ACCOUNT',
        title: 'Suspend compromised privileged service principal',
        targetScope: 'Directory Services / OIDC Provider',
        rollbackAction: 'Re-enable rotated service credential after forensic clearance',
        timeoutSec: 60,
      },
      {
        stepOrder: 3,
        actionType: 'PASSIVE_NOTIFY_CERT',
        title: 'Dispatch mandatory 2-hour CII incident notification',
        targetScope: 'BGD e-GOV CIRT & Sector Regulator',
        rollbackAction: 'Transmit post-recovery clearance bulletin',
        timeoutSec: 30,
      },
    ],
  },
];
