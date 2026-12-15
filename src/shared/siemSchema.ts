import { z } from 'zod';

// ============================================================================
// GovShield AI — Phase 3: SOC Core, OCSF-1.1 Event Pipeline, Alerts & Incidents
// Source: GovShield AI System Architecture Engineering Specification v2.0 §7
// ============================================================================

export const OCSF_SCHEMA_VERSION = 'ocsf-1.1' as const;

export const CONNECTOR_TYPE_VALUES = [
  'syslog',
  'windows_event',
  'linux_audit',
  'endpoint_telemetry',
  'network_security',
  'firewall',
  'ids_ips',
  'edr',
  'cloud_audit',
  'identity_idp',
  'web_application',
  'database_audit',
  'ot_passive_tap',
] as const;
export type ConnectorType = (typeof CONNECTOR_TYPE_VALUES)[number];

export const CONNECTOR_AUTH_MODE_VALUES = [
  'MTLS_CERT',
  'SIGNED_BEARER',
  'SYSLOG_TLS',
  'PASSIVE_TAP',
] as const;
export type ConnectorAuthMode = (typeof CONNECTOR_AUTH_MODE_VALUES)[number];

export const CONNECTOR_RETRY_POLICY_VALUES = [
  'EXPONENTIAL_BACKOFF',
  'FIXED_INTERVAL',
  'DLQ_ONLY',
] as const;
export type ConnectorRetryPolicy = (typeof CONNECTOR_RETRY_POLICY_VALUES)[number];

export const CONNECTOR_STATUS_VALUES = ['ACTIVE', 'PAUSED', 'DEGRADED', 'REVOKED'] as const;
export type ConnectorStatus = (typeof CONNECTOR_STATUS_VALUES)[number];

export const OCSF_CATEGORY_VALUES = [
  'AUTHENTICATION',
  'PROCESS_ACTIVITY',
  'NETWORK_ACTIVITY',
  'FILE_INTEGRITY',
  'WEB_APPLICATION',
  'CLOUD_AUDIT',
  'OT_PASSIVE_TELEMETRY',
] as const;
export type OcsfEventCategory = (typeof OCSF_CATEGORY_VALUES)[number];

export const SIEM_SEVERITY_VALUES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'] as const;
export type SiemSeverity = (typeof SIEM_SEVERITY_VALUES)[number];

export const EVENT_OUTCOME_VALUES = ['SUCCESS', 'FAILURE', 'BLOCKED', 'UNKNOWN'] as const;
export type EventOutcome = (typeof EVENT_OUTCOME_VALUES)[number];

export const EVENT_QUARANTINE_VALUES = ['ACCEPTED', 'QUARANTINED'] as const;
export type EventQuarantineStatus = (typeof EVENT_QUARANTINE_VALUES)[number];

export const SIEM_PROVENANCE_VALUES = ['REAL', 'DEMO', 'SIMULATED', 'UNVERIFIED'] as const;
export type SiemProvenance = (typeof SIEM_PROVENANCE_VALUES)[number];

export const ALERT_STATUS_VALUES = [
  'OPEN',
  'TRIAGED',
  'IN_PROGRESS',
  'ESCALATED',
  'RESOLVED',
  'FALSE_POSITIVE',
  'SUPPRESSED',
] as const;
export type AlertStatus = (typeof ALERT_STATUS_VALUES)[number];

export const INCIDENT_STATUS_VALUES = [
  'NEW',
  'TRIAGING',
  'CONTAINMENT',
  'ERADICATION',
  'RECOVERY',
  'POST_INCIDENT_REVIEW',
  'CLOSED',
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUS_VALUES)[number];

export const INCIDENT_PRIORITY_VALUES = ['P1', 'P2', 'P3', 'P4'] as const;
export type IncidentPriority = (typeof INCIDENT_PRIORITY_VALUES)[number];

export const CONNECTOR_TYPE_LABELS: Record<
  ConnectorType,
  { en: string; bn: string; defaultPassiveOt: boolean }
> = {
  syslog: { en: 'Syslog (RFC 5424 / TLS)', bn: 'সিসলগ (RFC 5424 / TLS)', defaultPassiveOt: false },
  windows_event: { en: 'Windows Event Collection', bn: 'উইন্ডোজ ইভেন্ট কালেকশন', defaultPassiveOt: false },
  linux_audit: { en: 'Linux Audit / System Logs', bn: 'লিনাক্স অডিট ও সিস্টেম লগ', defaultPassiveOt: false },
  endpoint_telemetry: { en: 'Endpoint Telemetry Agent', bn: 'এন্ডপয়েন্ট টেলিমেট্রি এজেন্ট', defaultPassiveOt: false },
  network_security: { en: 'Network Security Sensor', bn: 'নেটওয়ার্ক সিকিউরিটি সেন্সর', defaultPassiveOt: false },
  firewall: { en: 'Next-Gen Firewall Logs', bn: 'ফায়ারওয়াল লগ', defaultPassiveOt: false },
  ids_ips: { en: 'IDS / IPS Sensor', bn: 'আইডিএস / আইপিএস সেন্সর', defaultPassiveOt: false },
  edr: { en: 'EDR Detection Feed', bn: 'ইডিআর ডিটেকশন ফিড', defaultPassiveOt: false },
  cloud_audit: { en: 'Cloud Audit Trail', bn: 'ক্লাউড অডিট ট্রেইল', defaultPassiveOt: false },
  identity_idp: { en: 'Identity / OIDC / IAM Logs', bn: 'আইডেন্টিটি / OIDC / IAM লগ', defaultPassiveOt: false },
  web_application: { en: 'Web Application & WAF Logs', bn: 'ওয়েব অ্যাপ ও WAF লগ', defaultPassiveOt: false },
  database_audit: { en: 'Database Audit Stream', bn: 'ডাটাবেস অডিট স্ট্রিম', defaultPassiveOt: false },
  ot_passive_tap: { en: 'Approved OT/SCADA Passive Tap', bn: 'অনুমোদিত OT/SCADA প্যাসিভ ট্যাপ', defaultPassiveOt: true },
};

export const ALLOWED_ALERT_TRANSITIONS: Record<AlertStatus, readonly AlertStatus[]> = {
  OPEN: ['TRIAGED', 'IN_PROGRESS', 'ESCALATED', 'FALSE_POSITIVE', 'SUPPRESSED'],
  TRIAGED: ['IN_PROGRESS', 'ESCALATED', 'RESOLVED', 'FALSE_POSITIVE', 'SUPPRESSED'],
  IN_PROGRESS: ['ESCALATED', 'RESOLVED', 'FALSE_POSITIVE'],
  ESCALATED: ['IN_PROGRESS', 'RESOLVED'],
  SUPPRESSED: ['OPEN', 'RESOLVED'],
  RESOLVED: [],
  FALSE_POSITIVE: [],
};

export const ALLOWED_INCIDENT_TRANSITIONS: Record<IncidentStatus, readonly IncidentStatus[]> = {
  NEW: ['TRIAGING', 'CONTAINMENT'],
  TRIAGING: ['CONTAINMENT', 'CLOSED'],
  CONTAINMENT: ['ERADICATION', 'RECOVERY'],
  ERADICATION: ['RECOVERY'],
  RECOVERY: ['POST_INCIDENT_REVIEW', 'CLOSED'],
  POST_INCIDENT_REVIEW: ['CLOSED'],
  CLOSED: [],
};

export function canTransitionAlert(from: AlertStatus, to: AlertStatus): boolean {
  return (ALLOWED_ALERT_TRANSITIONS[from] ?? []).includes(to);
}

export function canTransitionIncident(from: IncidentStatus, to: IncidentStatus): boolean {
  return (ALLOWED_INCIDENT_TRANSITIONS[from] ?? []).includes(to);
}

export interface BaselineCorrelationRule {
  ruleId: string;
  version: string;
  titleEn: string;
  titleBn: string;
  mitreTechnique: string;
  tactic: string;
  severity: SiemSeverity;
  category: OcsfEventCategory;
  thresholdCount: number;
  description: string;
}

export const BASELINE_CORRELATION_RULES: readonly BaselineCorrelationRule[] = [
  {
    ruleId: 'GS-SIEM-001',
    version: '1.0.0',
    titleEn: 'Interactive Reverse Shell / Suspicious Process Execution',
    titleBn: 'সন্দেহজনক রিভার্স শেল বা কমান্ড প্রক্রিয়া শনাক্তকরণ',
    mitreTechnique: 'T1059.004',
    tactic: 'Execution',
    severity: 'CRITICAL',
    category: 'PROCESS_ACTIVITY',
    thresholdCount: 1,
    description: 'Detects shell spawning bound to network sockets (/dev/tcp, nc -e, bash -i) or suspicious reverse shell telemetry.',
  },
  {
    ruleId: 'GS-SIEM-002',
    version: '1.0.0',
    titleEn: 'Protected Webroot File Integrity Violation (Defacement)',
    titleBn: 'সুরক্ষিত ওয়েবরুট ফাইল অখণ্ডতা লঙ্ঘন (ডিফেসমেন্ট)',
    mitreTechnique: 'T1491.002',
    tactic: 'Impact',
    severity: 'CRITICAL',
    category: 'FILE_INTEGRITY',
    thresholdCount: 1,
    description: 'Detects unauthorized modification, web-shell drop, or hash mismatch under webroot paths.',
  },
  {
    ruleId: 'GS-SIEM-003',
    version: '1.0.0',
    titleEn: 'Privileged Authentication Spray / Brute-Force Correlation',
    titleBn: 'প্রশাসনিক অ্যাকাউন্টে ব্রুট-ফোর্স ও স্প্রে অ্যাটাক পারস্পরিক সম্পর্ক',
    mitreTechnique: 'T1110.001',
    tactic: 'Credential Access',
    severity: 'HIGH',
    category: 'AUTHENTICATION',
    thresholdCount: 3,
    description: 'Correlates 3 or more failed authentication attempts targeting an asset or actor within an ingestion window.',
  },
  {
    ruleId: 'GS-SIEM-004',
    version: '1.0.0',
    titleEn: 'Backup & Snapshot Destruction Attempt (Ransomware Precursor)',
    titleBn: 'ব্যাকআপ ও স্ন্যাপশট বিনষ্টকরণ প্রচেষ্টা (র‍্যানসমওয়্যার পূর্বলক্ষণ)',
    mitreTechnique: 'T1490',
    tactic: 'Impact',
    severity: 'CRITICAL',
    category: 'PROCESS_ACTIVITY',
    thresholdCount: 1,
    description: 'Detects vssadmin delete shadows, immutable snapshot tamper, or backup daemon termination commands.',
  },
  {
    ruleId: 'GS-SIEM-005',
    version: '1.0.0',
    titleEn: 'OT/SCADA Unauthorized Control Frame Observed (Passive Tap)',
    titleBn: 'OT/SCADA প্যাসিভ ট্যাপে অননুমোদিত কন্ট্রোল ফ্রেম পর্যবেক্ষণ',
    mitreTechnique: 'T0855',
    tactic: 'Impair Process Control',
    severity: 'CRITICAL',
    category: 'OT_PASSIVE_TELEMETRY',
    thresholdCount: 1,
    description: 'Passive telemetry observation of unexpected Modbus/IEC-104 write or control command on segmented OT network.',
  },
  {
    ruleId: 'GS-SIEM-006',
    version: '1.0.0',
    titleEn: 'Cloud / Identity Privilege Escalation Anomaly',
    titleBn: 'ক্লাউড বা আইডেন্টিটি প্রিভিলেজ এস্কেলেশন অসঙ্গতি',
    mitreTechnique: 'T1098',
    tactic: 'Persistence',
    severity: 'HIGH',
    category: 'CLOUD_AUDIT',
    thresholdCount: 1,
    description: 'Detects unauthorized IAM policy grant, superadmin role binding, or anomalous federation key rotation.',
  },
] as const;

// ============================================================================
// Shared Zod Contracts for /api/v1/siem/ingest
// ============================================================================

export const rawTelemetryEventSchema = z.object({
  sourceEventId: z.string().trim().min(1).max(128).optional(),
  occurredAt: z.string().trim().max(64).optional(),
  category: z.string().trim().max(40).optional(),
  severity: z.string().trim().max(16).optional(),
  sourceHost: z.string().trim().max(160).optional(),
  sourceIp: z.string().trim().max(64).optional(),
  targetAsset: z.string().trim().max(255).optional(),
  actorLabel: z.string().trim().max(120).optional(),
  action: z.string().trim().max(120).optional(),
  outcome: z.string().trim().max(24).optional(),
  summary: z.string().trim().max(600).optional(),
});

export const siemIngestRequestSchema = z.object({
  tenantId: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  connectorId: z.string().trim().min(2).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  connectorType: z.enum(CONNECTOR_TYPE_VALUES),
  otPassiveEnforced: z.boolean().default(false),
  rateLimitPerMin: z.number().int().min(1).max(100000).default(500),
  provenance: z.enum(SIEM_PROVENANCE_VALUES),
  events: z.array(z.unknown()).min(1).max(50),
});

export type SiemIngestRequest = z.infer<typeof siemIngestRequestSchema>;

const tenantIdField = z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/);

export const registerConnectorRequestSchema = z.object({
  tenantId: tenantIdField,
  name: z.string().trim().min(3).max(120),
  connectorType: z.enum(CONNECTOR_TYPE_VALUES),
  authMode: z.enum(CONNECTOR_AUTH_MODE_VALUES),
  retryPolicy: z.enum(CONNECTOR_RETRY_POLICY_VALUES),
  rateLimitPerMin: z.number().int().min(1).max(100000).default(1000),
  otPassiveEnforced: z.boolean().default(false),
  provenance: z.enum(SIEM_PROVENANCE_VALUES).default('REAL'),
});

export type RegisterConnectorRequest = z.infer<typeof registerConnectorRequestSchema>;

export const updateConnectorStatusRequestSchema = z.object({
  tenantId: tenantIdField,
  nextStatus: z.enum(['ACTIVE', 'PAUSED', 'REVOKED']),
});

export type UpdateConnectorStatusRequest = z.infer<typeof updateConnectorStatusRequestSchema>;

export const correlateAlertsRequestSchema = z.object({
  tenantId: tenantIdField,
  windowHours: z.number().int().min(1).max(720).default(24),
  provenance: z.enum(SIEM_PROVENANCE_VALUES).optional(),
});

export type CorrelateAlertsRequest = z.infer<typeof correlateAlertsRequestSchema>;

export const triageAlertRequestSchema = z.object({
  tenantId: tenantIdField,
  nextStatus: z.enum(ALERT_STATUS_VALUES),
  triageNotes: z.string().trim().max(500).default(''),
  assignToSelf: z.boolean().optional(),
});

export type TriageAlertRequest = z.infer<typeof triageAlertRequestSchema>;

export const promoteAlertRequestSchema = z.object({
  tenantId: tenantIdField,
  priority: z.enum(INCIDENT_PRIORITY_VALUES),
  analystNotes: z.string().trim().max(1500).default(''),
});

export type PromoteAlertRequest = z.infer<typeof promoteAlertRequestSchema>;

export const createIncidentRequestSchema = z.object({
  tenantId: tenantIdField,
  titleEn: z.string().trim().min(3).max(200),
  titleBn: z.string().trim().max(200).optional(),
  severity: z.enum(SIEM_SEVERITY_VALUES),
  priority: z.enum(INCIDENT_PRIORITY_VALUES),
  relatedAssets: z.array(z.string().trim().min(1).max(255)).max(12).default([]),
  evidenceRefs: z.array(z.string().trim().min(1).max(255)).max(12).default([]),
  analystNotes: z.string().trim().max(1500).default(''),
  provenance: z.enum(SIEM_PROVENANCE_VALUES).default('REAL'),
});

export type CreateIncidentRequest = z.infer<typeof createIncidentRequestSchema>;

export const transitionIncidentRequestSchema = z.object({
  tenantId: tenantIdField,
  nextStatus: z.enum(INCIDENT_STATUS_VALUES),
  priority: z.enum(INCIDENT_PRIORITY_VALUES),
  analystNotes: z.string().trim().max(1500).default(''),
  postIncidentSummary: z.string().trim().max(1500).default(''),
  newEvidenceRef: z.string().trim().max(255).optional(),
});

export type TransitionIncidentRequest = z.infer<typeof transitionIncidentRequestSchema>;

