export const EVENT_SCHEMA_VERSION = '0.1.0' as const;

export type TelemetryEventType =
  | 'process_exec'
  | 'file_integrity'
  | 'network_conn'
  | 'auth_event'
  | 'agent_heartbeat';

export type EventSeverityHint = 'info' | 'low' | 'medium' | 'high' | 'critical';
export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
export type AlertStatus = 'open' | 'triaged' | 'in_progress' | 'resolved' | 'false_positive';

export interface TelemetryHostInfo {
  hostname: string;
  os: 'linux' | 'windows';
  distro?: string;
  kernel?: string;
  arch: 'amd64' | 'arm64';
  ip_v4?: string;
}

export interface TelemetryEventV0 {
  schema_version: typeof EVENT_SCHEMA_VERSION;
  event_id: string;
  tenant_id: string;
  agent_id: string;
  host: TelemetryHostInfo;
  event_type: TelemetryEventType;
  severity_hint: EventSeverityHint;
  occurred_at: string;
  received_at?: string;
  payload: Record<string, unknown>;
}

export interface CorrelatedAlertV0 {
  schema_version: typeof EVENT_SCHEMA_VERSION;
  alert_id: string;
  tenant_id: string;
  rule_id: string;
  rule_version: string;
  title_bn: string;
  title_en: string;
  severity: AlertSeverity;
  status: AlertStatus;
  mitre_techniques: string[];
  source_event_ids: string[];
  detected_at: string;
  ai_advisory_only?: true;
}

export function buildTenantEventSubject(tenantId: string, eventType: TelemetryEventType): string {
  return `govshield.v0.tenants.${tenantId}.events.${eventType}`;
}
