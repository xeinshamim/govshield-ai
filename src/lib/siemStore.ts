import {
  auth,
  authFetch,
  requireVerifiedAuthUid,
} from './firebase';
import {
  AlertStatus,
  canTransitionAlert,
  canTransitionIncident,
  ConnectorAuthMode,
  ConnectorRetryPolicy,
  ConnectorStatus,
  ConnectorType,
  EventOutcome,
  EventQuarantineStatus,
  IncidentPriority,
  IncidentStatus,
  OCSF_SCHEMA_VERSION,
  OcsfEventCategory,
  SiemProvenance,
  SiemSeverity,
} from '../shared/siemSchema';

export interface TelemetryConnectorRecord {
  id: string;
  tenantId: string;
  name: string;
  connectorType: ConnectorType;
  authMode: ConnectorAuthMode;
  retryPolicy: ConnectorRetryPolicy;
  rateLimitPerMin: number;
  otPassiveEnforced: boolean;
  status: ConnectorStatus;
  lastIngestedAtMs: number;
  ingestedEventCount: number;
  quarantinedEventCount: number;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SecurityEventRecord {
  id: string;
  tenantId: string;
  connectorId: string;
  schemaVersion: typeof OCSF_SCHEMA_VERSION;
  idempotencyKey: string;
  rawDigestSha256: string;
  category: OcsfEventCategory;
  severity: SiemSeverity;
  quarantineStatus: EventQuarantineStatus;
  quarantineReason: string;
  provenance: SiemProvenance;
  sourceHost: string;
  sourceIp: string;
  targetAsset: string;
  actorLabel: string;
  action: string;
  outcome: EventOutcome;
  summary: string;
  mitreTechniques: string[];
  occurredAtMs: number;
  ingestedBy: string;
  createdAtMs: number;
}

export interface SecurityAlertRecord {
  id: string;
  tenantId: string;
  ruleId: string;
  ruleVersion: string;
  titleEn: string;
  titleBn: string;
  mitreTechnique: string;
  severity: SiemSeverity;
  confidence: number;
  status: AlertStatus;
  eventIds: string[];
  targetAsset: string;
  provenance: SiemProvenance;
  incidentId: string;
  triageNotes: string;
  assignedToUid: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SecurityIncidentRecord {
  id: string;
  tenantId: string;
  titleEn: string;
  titleBn: string;
  severity: SiemSeverity;
  priority: IncidentPriority;
  status: IncidentStatus;
  linkedAlertIds: string[];
  relatedAssets: string[];
  evidenceRefs: string[];
  analystNotes: string;
  postIncidentSummary: string;
  assignedToUid: string;
  closedByUid: string;
  provenance: SiemProvenance;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MitreCoverageTechnique {
  techniqueId: string;
  tactic: string;
  ruleIds: string[];
  ruleTitles: string[];
  activeAlertCount: number;
  resolvedAlertCount: number;
  matchedEventCount: number;
  maxSeverity: SiemSeverity;
  coverageStatus: 'DETECTED' | 'MONITORED';
}

export interface MitreCoverageResponse {
  tenantId: string;
  techniques: MitreCoverageTechnique[];
  summary: {
    totalMappedTechniques: number;
    detectedTechniquesCount: number;
    totalActiveAlerts: number;
    totalEventsMatched: number;
  };
}

export interface SocAuditEntry {
  id: string;
  tenantId: string;
  sequence: number;
  correlationId: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  decision: 'ALLOW' | 'DENY';
  summary: string;
  prevHash: string;
  entryHash: string;
  createdAtIso: string;
}

export interface SocAuditTrailResponse {
  tenantId: string;
  logs: SocAuditEntry[];
  chainVerification: {
    status: 'VERIFIED' | 'TAMPER_DETECTED';
    checkedCount: number;
    headHash: string;
    brokenSequences: { sequence: number; reason: string }[];
  };
}

export interface SiemPipelineResponse {
  provenance: 'REAL';
  correlationId: string;
  actorUid: string;
  tenantId: string;
  connectorId: string;
  connectorType: ConnectorType;
  otPassiveEnforced: boolean;
  schemaVersion: typeof OCSF_SCHEMA_VERSION;
  processedAt: string;
  pipelineStages: {
    stage: string;
    status: 'OK' | 'WARNING';
    detail: string;
  }[];
  summary: {
    receivedCount: number;
    acceptedCount: number;
    quarantinedCount: number;
    duplicateWithinBatchCount: number;
    alertCandidateCount: number;
  };
  persisted?: {
    persistedAccepted: number;
    persistedQuarantined: number;
    skippedExistingDuplicates: number;
    persistedAlerts: number;
  };
  normalizedEvents: {
    suggestedEventId: string;
    tenantId: string;
    connectorId: string;
    schemaVersion: typeof OCSF_SCHEMA_VERSION;
    idempotencyKey: string;
    rawDigestSha256: string;
    category: OcsfEventCategory;
    severity: SiemSeverity;
    quarantineStatus: EventQuarantineStatus;
    quarantineReason: string;
    provenance: SiemProvenance;
    sourceHost: string;
    sourceIp: string;
    targetAsset: string;
    actorLabel: string;
    action: string;
    outcome: EventOutcome;
    summary: string;
    mitreTechniques: string[];
    occurredAtMs: number;
  }[];
  duplicateKeys: string[];
  generatedAlerts: {
    suggestedAlertId: string;
    ruleId: string;
    ruleVersion: string;
    titleEn: string;
    titleBn: string;
    mitreTechnique: string;
    severity: SiemSeverity;
    confidence: number;
    eventIds: string[];
    targetAsset: string;
    provenance: SiemProvenance;
  }[];
}

export interface IngestCommitResult {
  pipeline: SiemPipelineResponse;
  persistedAccepted: number;
  persistedQuarantined: number;
  skippedExistingDuplicates: number;
  persistedAlerts: number;
}

async function parseApiError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as {
      detail?: string;
      error?: string;
      title?: string;
      fieldErrors?: Record<string, string>;
    };
    const fieldMsg = body.fieldErrors ? Object.values(body.fieldErrors).join('; ') : '';
    return body.detail || body.error || fieldMsg || body.title || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

// ============================================================================
// 1. TELEMETRY CONNECTORS (SERVER-AUTHORITATIVE /api/v1/siem/connectors)
// ============================================================================

export async function listTelemetryConnectors(tenantId: string): Promise<TelemetryConnectorRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];

  const res = await authFetch(`/api/v1/siem/connectors?tenantId=${encodeURIComponent(tenantId)}`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  const data = (await res.json()) as { connectors?: TelemetryConnectorRecord[] };
  return Array.isArray(data.connectors) ? data.connectors : [];
}

export async function registerTelemetryConnector(input: {
  tenantId: string;
  name: string;
  connectorType: ConnectorType;
  authMode: ConnectorAuthMode;
  retryPolicy: ConnectorRetryPolicy;
  rateLimitPerMin: number;
  otPassiveEnforced: boolean;
  provenance: SiemProvenance;
  actorRole: string;
}): Promise<string> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const res = await authFetch('/api/v1/siem/connectors', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      name: input.name.trim().slice(0, 120),
      connectorType: input.connectorType,
      authMode: input.authMode,
      retryPolicy: input.retryPolicy,
      rateLimitPerMin: Math.max(1, Math.min(100000, Math.round(input.rateLimitPerMin))),
      otPassiveEnforced: input.connectorType === 'ot_passive_tap' ? true : Boolean(input.otPassiveEnforced),
      provenance: input.provenance,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  const data = (await res.json()) as { connector: TelemetryConnectorRecord };
  return data.connector.id;
}

export async function updateConnectorStatus(input: {
  tenantId: string;
  connector: TelemetryConnectorRecord;
  nextStatus: ConnectorStatus;
  actorRole: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');
  if (input.nextStatus === 'DEGRADED') {
    throw new Error('Only ACTIVE, PAUSED, or REVOKED status transitions are supported via API.');
  }

  const res = await authFetch(`/api/v1/siem/connectors/${encodeURIComponent(input.connector.id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({
      tenantId: input.tenantId,
      nextStatus: input.nextStatus,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
}

// ============================================================================
// 2. OCSF-1.1 INGESTION PIPELINE & EVENT EXPLORER
// ============================================================================

export async function ingestTelemetryBatch(input: {
  tenantId: string;
  connector: TelemetryConnectorRecord;
  provenance: SiemProvenance;
  rawEvents: unknown[];
  actorRole: string;
}): Promise<IngestCommitResult> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');
  if (input.connector.status !== 'ACTIVE') {
    throw new Error(`Connector "${input.connector.name}" is ${input.connector.status}; only ACTIVE connectors may ingest telemetry.`);
  }

  const res = await authFetch('/api/v1/siem/ingest', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      connectorId: input.connector.id,
      connectorType: input.connector.connectorType,
      otPassiveEnforced: input.connector.otPassiveEnforced,
      rateLimitPerMin: input.connector.rateLimitPerMin,
      provenance: input.provenance,
      events: input.rawEvents,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }

  const pipeline = (await res.json()) as SiemPipelineResponse;
  return {
    pipeline,
    persistedAccepted: pipeline.persisted?.persistedAccepted ?? pipeline.summary.acceptedCount,
    persistedQuarantined: pipeline.persisted?.persistedQuarantined ?? pipeline.summary.quarantinedCount,
    skippedExistingDuplicates:
      pipeline.persisted?.skippedExistingDuplicates ?? pipeline.summary.duplicateWithinBatchCount,
    persistedAlerts: pipeline.persisted?.persistedAlerts ?? pipeline.summary.alertCandidateCount,
  };
}

export async function listSecurityEvents(tenantId: string): Promise<SecurityEventRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];

  const res = await authFetch(`/api/v1/siem/events?tenantId=${encodeURIComponent(tenantId)}&limit=150`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  const data = (await res.json()) as { events?: SecurityEventRecord[] };
  return Array.isArray(data.events) ? data.events : [];
}

// ============================================================================
// 3. ALERTS WORKBENCH, CORRELATION & PROMOTION TO INCIDENT
// ============================================================================

export async function listSecurityAlerts(tenantId: string): Promise<SecurityAlertRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];

  const res = await authFetch(`/api/v1/siem/alerts?tenantId=${encodeURIComponent(tenantId)}`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  const data = (await res.json()) as { alerts?: SecurityAlertRecord[] };
  return Array.isArray(data.alerts) ? data.alerts : [];
}

export async function runAlertCorrelation(input: {
  tenantId: string;
  windowHours?: number;
}): Promise<{
  evaluatedEventCount: number;
  newAlertsCreated: SecurityAlertRecord[];
  totalTenantAlerts: number;
}> {
  const uid = await requireVerifiedAuthUid();
  if (!uid) throw new Error('Verified signed-in session required.');

  const res = await authFetch('/api/v1/siem/correlate', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      windowHours: input.windowHours ?? 24,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  return (await res.json()) as {
    evaluatedEventCount: number;
    newAlertsCreated: SecurityAlertRecord[];
    totalTenantAlerts: number;
  };
}

export async function transitionSecurityAlert(input: {
  tenantId: string;
  alert: SecurityAlertRecord;
  nextStatus: AlertStatus;
  triageNotes: string;
  assignToSelf?: boolean;
  actorRole: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  if (!canTransitionAlert(input.alert.status, input.nextStatus)) {
    throw new Error(`Invalid alert transition: ${input.alert.status} -> ${input.nextStatus}`);
  }

  const res = await authFetch(`/api/v1/siem/alerts/${encodeURIComponent(input.alert.id)}/triage`, {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      nextStatus: input.nextStatus,
      triageNotes: input.triageNotes.trim().slice(0, 500),
      assignToSelf: input.assignToSelf ?? true,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
}

export async function promoteAlertToIncident(input: {
  tenantId: string;
  alert: SecurityAlertRecord;
  priority: IncidentPriority;
  analystNotes: string;
  actorRole: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  const res = await authFetch(`/api/v1/siem/alerts/${encodeURIComponent(input.alert.id)}/promote`, {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      priority: input.priority,
      analystNotes: input.analystNotes.trim().slice(0, 1500),
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  const data = (await res.json()) as { incident: SecurityIncidentRecord };
  return data.incident.id;
}

// ============================================================================
// 4. INCIDENT LIFECYCLE MANAGER
// ============================================================================

export async function listSecurityIncidents(tenantId: string): Promise<SecurityIncidentRecord[]> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return [];

  const res = await authFetch(`/api/v1/siem/incidents?tenantId=${encodeURIComponent(tenantId)}`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  const data = (await res.json()) as { incidents?: SecurityIncidentRecord[] };
  return Array.isArray(data.incidents) ? data.incidents : [];
}

export async function createSecurityIncident(input: {
  tenantId: string;
  titleEn: string;
  titleBn: string;
  severity: SiemSeverity;
  priority: IncidentPriority;
  relatedAssets: string[];
  evidenceRefs: string[];
  analystNotes: string;
  provenance: SiemProvenance;
  actorRole: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  const res = await authFetch('/api/v1/siem/incidents', {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      titleEn: input.titleEn.trim().slice(0, 200),
      titleBn: input.titleBn.trim().slice(0, 200),
      severity: input.severity,
      priority: input.priority,
      relatedAssets: input.relatedAssets.map((s) => s.trim()).filter(Boolean).slice(0, 12),
      evidenceRefs: input.evidenceRefs.map((s) => s.trim()).filter(Boolean).slice(0, 12),
      analystNotes: input.analystNotes.trim().slice(0, 1500),
      provenance: input.provenance,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  const data = (await res.json()) as { incident: SecurityIncidentRecord };
  return data.incident.id;
}

export async function updateSecurityIncident(input: {
  tenantId: string;
  incident: SecurityIncidentRecord;
  nextStatus: IncidentStatus;
  priority: IncidentPriority;
  analystNotes: string;
  postIncidentSummary: string;
  newEvidenceRef?: string;
  actorRole: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Signed-in session required.');

  if (
    input.nextStatus !== input.incident.status &&
    !canTransitionIncident(input.incident.status, input.nextStatus)
  ) {
    throw new Error(
      `Invalid incident lifecycle transition: ${input.incident.status} -> ${input.nextStatus}`,
    );
  }

  const trimmedClosure = input.postIncidentSummary.trim().slice(0, 1500);
  if (input.nextStatus === 'CLOSED' && trimmedClosure.length < 8) {
    throw new Error('Closing an incident requires a documented post-incident summary (minimum 8 characters).');
  }

  const res = await authFetch(`/api/v1/siem/incidents/${encodeURIComponent(input.incident.id)}/transition`, {
    method: 'POST',
    body: JSON.stringify({
      tenantId: input.tenantId,
      nextStatus: input.nextStatus,
      priority: input.priority,
      analystNotes: input.analystNotes.trim().slice(0, 1500),
      postIncidentSummary: trimmedClosure,
      newEvidenceRef: input.newEvidenceRef?.trim() || undefined,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
}

// ============================================================================
// 5. MITRE ATT&CK COVERAGE & WORM AUDIT TRAIL
// ============================================================================

export async function fetchMitreCoverage(tenantId: string): Promise<MitreCoverageResponse | null> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return null;

  const res = await authFetch(`/api/v1/siem/mitre-coverage?tenantId=${encodeURIComponent(tenantId)}`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  return (await res.json()) as MitreCoverageResponse;
}

export async function fetchSocAuditLogs(tenantId: string): Promise<SocAuditTrailResponse | null> {
  const uid = await requireVerifiedAuthUid();
  if (!uid || !tenantId) return null;

  const res = await authFetch(`/api/v1/siem/audit-logs?tenantId=${encodeURIComponent(tenantId)}&limit=100`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res));
  }
  return (await res.json()) as SocAuditTrailResponse;
}
