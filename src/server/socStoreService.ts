import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  type AlertStatus,
  BASELINE_CORRELATION_RULES,
  canTransitionAlert,
  canTransitionIncident,
  type ConnectorAuthMode,
  type ConnectorRetryPolicy,
  type ConnectorStatus,
  type ConnectorType,
  type EventOutcome,
  type EventQuarantineStatus,
  type IncidentPriority,
  type IncidentStatus,
  OCSF_SCHEMA_VERSION,
  type OcsfEventCategory,
  type SiemProvenance,
  type SiemSeverity,
} from '../shared/siemSchema.ts';
import { type SiemPipelineBatchResult } from './siemService.ts';
import { pgClientManager } from './db/pgClient.ts';

export interface SocConnectorRecord {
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

export interface SocEventRecord {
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

export interface SocAlertRecord {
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

export interface SocIncidentRecord {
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

export interface SocAuditLogRecord {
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

export interface MitreTechniqueCoverageItem {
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

interface SocStoreState {
  version: number;
  connectors: SocConnectorRecord[];
  events: SocEventRecord[];
  alerts: SocAlertRecord[];
  incidents: SocIncidentRecord[];
  auditLogs: SocAuditLogRecord[];
}

const GENESIS_HASH = '0'.repeat(64);
const MAX_EVENTS_STORED = 5000;
const MAX_AUDIT_STORED = 5000;

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function severityRank(sev: SiemSeverity): number {
  switch (sev) {
    case 'CRITICAL':
      return 5;
    case 'HIGH':
      return 4;
    case 'MEDIUM':
      return 3;
    case 'LOW':
      return 2;
    default:
      return 1;
  }
}

export class SocDomainError extends Error {
  public readonly statusCode: number;
  public readonly typeSlug: string;

  constructor(statusCode: number, typeSlug: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.typeSlug = typeSlug;
  }
}

export class SocConsoleStoreService {
  private readonly storePath: string;
  private state: SocStoreState;

  constructor(baseDir?: string) {
    const dataDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(dataDir, { recursive: true });
    this.storePath = path.join(dataDir, 'soc-console-store.json');
    this.state = this.loadState();
  }

  private assertPersistenceAllowed(): void {
    const localAllowed =
      process.env.NODE_ENV !== 'production' ||
      process.env.GOVSHIELD_ALLOW_LOCAL_PERSISTENCE === 'true';
    if (!pgClientManager.isConfigured() && !localAllowed) {
      throw new SocDomainError(
        503,
        'persistence-unavailable',
        'Production persistence requires DATABASE_URL (PostgreSQL/TimescaleDB).',
      );
    }
  }

  private loadState(): SocStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<SocStoreState>;
        return {
          version: 1,
          connectors: Array.isArray(parsed.connectors) ? parsed.connectors : [],
          events: Array.isArray(parsed.events) ? parsed.events : [],
          alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
          incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
      }
    } catch {
      // Fallback to clean state if unreadable
    }
    const clean: SocStoreState = {
      version: 1,
      connectors: [],
      events: [],
      alerts: [],
      incidents: [],
      auditLogs: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(nextState: SocStoreState = this.state): void {
    const tmpPath = `${this.storePath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  private appendTenantAudit(params: {
    tenantId: string;
    correlationId: string;
    actorUid: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    decision: 'ALLOW' | 'DENY';
    summary: string;
  }): SocAuditLogRecord {
    const tenantLogs = this.state.auditLogs.filter((l) => l.tenantId === params.tenantId);
    const prevEntry = tenantLogs[tenantLogs.length - 1];
    const sequence = prevEntry ? prevEntry.sequence + 1 : 1;
    const prevHash = prevEntry ? prevEntry.entryHash : GENESIS_HASH;
    const summaryClean = params.summary.trim().slice(0, 400);

    const canonical = JSON.stringify({
      tenantId: params.tenantId,
      sequence,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      decision: params.decision,
      summary: summaryClean,
      prevHash,
    });
    const entryHash = sha256Hex(canonical);

    const record: SocAuditLogRecord = {
      id: `saud_${crypto.randomUUID().slice(0, 14)}`,
      tenantId: params.tenantId,
      sequence,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      decision: params.decision,
      summary: summaryClean,
      prevHash,
      entryHash,
      createdAtIso: new Date().toISOString(),
    };

    this.state.auditLogs.push(record);
    if (this.state.auditLogs.length > MAX_AUDIT_STORED) {
      this.state.auditLogs = this.state.auditLogs.slice(-MAX_AUDIT_STORED);
    }
    return record;
  }

  private async tryPgSync(
    tenantId: string,
    operationName: string,
    fn: (query: (sql: string, params: readonly unknown[]) => Promise<unknown>) => Promise<void>,
  ): Promise<void> {
    if (!pgClientManager.isConfigured()) return;
    try {
      await pgClientManager.withTenantTransaction(tenantId, async (client) => {
        await fn((sql, params) => client.query(sql, [...params]));
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PostgreSQL sync error';
      console.error(JSON.stringify({ event: 'soc_pg_sync_warning', operationName, tenantId, msg }));
    }
  }

  // --------------------------------------------------------------------------
  // 1. Telemetry Connectors
  // --------------------------------------------------------------------------
  public listConnectors(tenantId: string): SocConnectorRecord[] {
    this.assertPersistenceAllowed();
    return this.state.connectors
      .filter((c) => c.tenantId === tenantId)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  public async registerConnector(params: {
    tenantId: string;
    name: string;
    connectorType: ConnectorType;
    authMode: ConnectorAuthMode;
    retryPolicy: ConnectorRetryPolicy;
    rateLimitPerMin: number;
    otPassiveEnforced: boolean;
    provenance: SiemProvenance;
    actorUid: string;
    actorRole: string;
    correlationId: string;
  }): Promise<SocConnectorRecord> {
    this.assertPersistenceAllowed();
    const nowMs = Date.now();
    const enforcedOtPassive = params.connectorType === 'ot_passive_tap' ? true : Boolean(params.otPassiveEnforced);
    const id = `conn_${params.connectorType.slice(0, 12)}_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;

    const record: SocConnectorRecord = {
      id,
      tenantId: params.tenantId,
      name: params.name.trim().slice(0, 120),
      connectorType: params.connectorType,
      authMode: enforcedOtPassive && params.connectorType === 'ot_passive_tap' ? 'PASSIVE_TAP' : params.authMode,
      retryPolicy: params.retryPolicy,
      rateLimitPerMin: Math.max(1, Math.min(100000, Math.round(params.rateLimitPerMin))),
      otPassiveEnforced: enforcedOtPassive,
      status: 'ACTIVE',
      lastIngestedAtMs: 0,
      ingestedEventCount: 0,
      quarantinedEventCount: 0,
      provenance: params.provenance,
      createdBy: params.actorUid,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.state.connectors.unshift(record);
    this.appendTenantAudit({
      tenantId: params.tenantId,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: 'siem.connector_registered',
      targetType: 'telemetry_connector',
      targetId: record.id,
      decision: 'ALLOW',
      summary: `Registered connector "${record.name}" (${record.connectorType}, ${record.authMode}, otPassive=${record.otPassiveEnforced})`,
    });
    this.persistState();

    await this.tryPgSync(params.tenantId, 'registerConnector', async (query) => {
      await query(
        `INSERT INTO soc_telemetry_connectors
           (connector_id, tenant_key, name, connector_type, auth_mode, retry_policy, rate_limit_per_min, ot_passive_enforced, status, provenance, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (connector_id) DO NOTHING`,
        [
          record.id,
          record.tenantId,
          record.name,
          record.connectorType,
          record.authMode,
          record.retryPolicy,
          record.rateLimitPerMin,
          record.otPassiveEnforced,
          record.status,
          record.provenance,
          record.createdBy,
        ],
      );
    });

    return record;
  }

  public async updateConnectorStatus(params: {
    tenantId: string;
    connectorId: string;
    nextStatus: 'ACTIVE' | 'PAUSED' | 'REVOKED';
    actorUid: string;
    actorRole: string;
    correlationId: string;
  }): Promise<SocConnectorRecord> {
    this.assertPersistenceAllowed();
    const connector = this.state.connectors.find(
      (c) => c.id === params.connectorId && c.tenantId === params.tenantId,
    );
    if (!connector) {
      throw new SocDomainError(
        404,
        'connector-not-found',
        `Telemetry connector '${params.connectorId}' not found for tenant '${params.tenantId}'.`,
      );
    }
    if (connector.status === 'REVOKED') {
      throw new SocDomainError(
        409,
        'connector-revoked',
        'Revoked connectors are terminal and cannot be reactivated.',
      );
    }

    const prevStatus = connector.status;
    connector.status = params.nextStatus;
    connector.updatedAtMs = Date.now();

    this.appendTenantAudit({
      tenantId: params.tenantId,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: 'siem.connector_status_updated',
      targetType: 'telemetry_connector',
      targetId: connector.id,
      decision: params.nextStatus === 'REVOKED' ? 'DENY' : 'ALLOW',
      summary: `Connector "${connector.name}" status: ${prevStatus} -> ${params.nextStatus}`,
    });
    this.persistState();

    await this.tryPgSync(params.tenantId, 'updateConnectorStatus', async (query) => {
      await query(
        `UPDATE soc_telemetry_connectors
            SET status = $1, updated_at = NOW()
          WHERE connector_id = $2 AND tenant_key = $3`,
        [connector.status, connector.id, connector.tenantId],
      );
    });

    return connector;
  }

  // --------------------------------------------------------------------------
  // 2. Event Ingestion Persistence & Querying
  // --------------------------------------------------------------------------
  public async commitIngestedBatch(params: {
    batch: SiemPipelineBatchResult;
    actorUid: string;
    actorRole: string;
  }): Promise<{
    persistedAccepted: number;
    persistedQuarantined: number;
    skippedExistingDuplicates: number;
    persistedAlerts: number;
  }> {
    this.assertPersistenceAllowed();
    const { batch, actorUid, actorRole } = params;
    const nowMs = Date.now();

    const existingEventKeys = new Set(
      this.state.events
        .filter((e) => e.tenantId === batch.tenantId)
        .map((e) => e.idempotencyKey),
    );
    const existingAlertIds = new Set(
      this.state.alerts
        .filter((a) => a.tenantId === batch.tenantId)
        .map((a) => a.id),
    );

    let persistedAccepted = 0;
    let persistedQuarantined = 0;
    let skippedExistingDuplicates = 0;

    for (const ev of batch.normalizedEvents) {
      if (existingEventKeys.has(ev.idempotencyKey)) {
        skippedExistingDuplicates += 1;
        continue;
      }
      existingEventKeys.add(ev.idempotencyKey);

      const stored: SocEventRecord = {
        id: ev.suggestedEventId,
        tenantId: batch.tenantId,
        connectorId: ev.connectorId,
        schemaVersion: ev.schemaVersion,
        idempotencyKey: ev.idempotencyKey,
        rawDigestSha256: ev.rawDigestSha256,
        category: ev.category,
        severity: ev.severity,
        quarantineStatus: ev.quarantineStatus,
        quarantineReason: ev.quarantineReason,
        provenance: ev.provenance,
        sourceHost: ev.sourceHost,
        sourceIp: ev.sourceIp,
        targetAsset: ev.targetAsset,
        actorLabel: ev.actorLabel,
        action: ev.action,
        outcome: ev.outcome,
        summary: ev.summary,
        mitreTechniques: [...ev.mitreTechniques],
        occurredAtMs: ev.occurredAtMs,
        ingestedBy: actorUid,
        createdAtMs: nowMs,
      };
      this.state.events.unshift(stored);
      if (stored.quarantineStatus === 'QUARANTINED') {
        persistedQuarantined += 1;
      } else {
        persistedAccepted += 1;
      }
    }

    if (this.state.events.length > MAX_EVENTS_STORED) {
      this.state.events = this.state.events.slice(0, MAX_EVENTS_STORED);
    }

    let persistedAlerts = 0;
    for (const candidate of batch.generatedAlerts) {
      if (existingAlertIds.has(candidate.suggestedAlertId)) {
        continue;
      }
      existingAlertIds.add(candidate.suggestedAlertId);

      const alertRecord: SocAlertRecord = {
        id: candidate.suggestedAlertId,
        tenantId: batch.tenantId,
        ruleId: candidate.ruleId,
        ruleVersion: candidate.ruleVersion,
        titleEn: candidate.titleEn,
        titleBn: candidate.titleBn,
        mitreTechnique: candidate.mitreTechnique,
        severity: candidate.severity,
        confidence: candidate.confidence,
        status: 'OPEN',
        eventIds: [...candidate.eventIds],
        targetAsset: candidate.targetAsset,
        provenance: candidate.provenance,
        incidentId: '',
        triageNotes: '',
        assignedToUid: '',
        createdBy: actorUid,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };
      this.state.alerts.unshift(alertRecord);
      persistedAlerts += 1;
    }

    const conn = this.state.connectors.find(
      (c) => c.id === batch.connectorId && c.tenantId === batch.tenantId,
    );
    if (conn) {
      conn.lastIngestedAtMs = nowMs;
      conn.ingestedEventCount += persistedAccepted;
      conn.quarantinedEventCount += persistedQuarantined;
      conn.updatedAtMs = nowMs;
    }

    this.appendTenantAudit({
      tenantId: batch.tenantId,
      correlationId: batch.correlationId,
      actorUid,
      actorRole,
      action: 'siem.batch_ingested',
      targetType: 'telemetry_connector',
      targetId: batch.connectorId,
      decision: 'ALLOW',
      summary: `Ingested batch (accepted=${persistedAccepted}, quarantined=${persistedQuarantined}, dedupSkipped=${skippedExistingDuplicates + batch.summary.duplicateWithinBatchCount}, alerts=${persistedAlerts})`,
    });
    this.persistState();

    await this.tryPgSync(batch.tenantId, 'commitIngestedBatch', async (query) => {
      if (conn) {
        await query(
          `UPDATE soc_telemetry_connectors
              SET last_ingested_at = NOW(),
                  ingested_event_count = $1,
                  quarantined_event_count = $2,
                  updated_at = NOW()
            WHERE connector_id = $3 AND tenant_key = $4`,
          [conn.ingestedEventCount, conn.quarantinedEventCount, conn.id, conn.tenantId],
        );
      }
    });

    return {
      persistedAccepted,
      persistedQuarantined,
      skippedExistingDuplicates,
      persistedAlerts,
    };
  }

  public listEvents(params: {
    tenantId: string;
    category?: string;
    severity?: string;
    quarantineStatus?: string;
    search?: string;
    limit?: number;
  }): SocEventRecord[] {
    this.assertPersistenceAllowed();
    const maxItems = Math.min(Math.max(params.limit ?? 100, 1), 250);
    const searchQ = params.search?.trim().toLowerCase() || '';

    return this.state.events
      .filter((ev) => {
        if (ev.tenantId !== params.tenantId) return false;
        if (params.category && params.category !== 'ALL' && ev.category !== params.category) return false;
        if (params.severity && params.severity !== 'ALL' && ev.severity !== params.severity) return false;
        if (
          params.quarantineStatus &&
          params.quarantineStatus !== 'ALL' &&
          ev.quarantineStatus !== params.quarantineStatus
        ) {
          return false;
        }
        if (searchQ) {
          const hay = `${ev.summary} ${ev.action} ${ev.targetAsset} ${ev.sourceHost} ${ev.actorLabel} ${ev.idempotencyKey} ${ev.mitreTechniques.join(' ')}`.toLowerCase();
          if (!hay.includes(searchQ)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, maxItems);
  }

  // --------------------------------------------------------------------------
  // 3. Alerts, Cross-Batch Correlation, Triage & Promotion
  // --------------------------------------------------------------------------
  public listAlerts(params: {
    tenantId: string;
    status?: string;
    severity?: string;
  }): SocAlertRecord[] {
    this.assertPersistenceAllowed();
    return this.state.alerts
      .filter((al) => {
        if (al.tenantId !== params.tenantId) return false;
        if (params.status && params.status !== 'ALL' && al.status !== params.status) return false;
        if (params.severity && params.severity !== 'ALL' && al.severity !== params.severity) return false;
        return true;
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  public runCrossBatchCorrelation(params: {
    tenantId: string;
    windowHours: number;
    actorUid: string;
    actorRole: string;
    correlationId: string;
    provenanceOverride?: SiemProvenance;
  }): {
    evaluatedEventCount: number;
    newAlertsCreated: SocAlertRecord[];
    totalTenantAlerts: number;
  } {
    this.assertPersistenceAllowed();
    const nowMs = Date.now();
    const cutoffMs = nowMs - params.windowHours * 60 * 60 * 1000;

    const acceptedEvents = this.state.events.filter(
      (ev) =>
        ev.tenantId === params.tenantId &&
        ev.quarantineStatus === 'ACCEPTED' &&
        ev.occurredAtMs >= cutoffMs,
    );

    const existingAlertIds = new Set(
      this.state.alerts.filter((a) => a.tenantId === params.tenantId).map((a) => a.id),
    );
    const newAlerts: SocAlertRecord[] = [];

    const createAlertIfNew = (
      ruleId: string,
      eventIds: string[],
      targetAsset: string,
      confidence: number,
      provenance: SiemProvenance,
      dedupSeed: string,
    ): void => {
      const rule = BASELINE_CORRELATION_RULES.find((r) => r.ruleId === ruleId);
      if (!rule || eventIds.length === 0) return;
      const hash = sha256Hex(`${params.tenantId}|${ruleId}|${targetAsset}|${dedupSeed}`);
      const alertId = `alt_${hash.slice(0, 22)}`;
      if (existingAlertIds.has(alertId)) return;
      existingAlertIds.add(alertId);

      const record: SocAlertRecord = {
        id: alertId,
        tenantId: params.tenantId,
        ruleId: rule.ruleId,
        ruleVersion: rule.version,
        titleEn: rule.titleEn,
        titleBn: rule.titleBn,
        mitreTechnique: rule.mitreTechnique,
        severity: rule.severity,
        confidence: Math.max(0, Math.min(100, Math.round(confidence))),
        status: 'OPEN',
        eventIds: eventIds.slice(0, 12),
        targetAsset: targetAsset.slice(0, 255),
        provenance: params.provenanceOverride ?? provenance,
        incidentId: '',
        triageNotes: '',
        assignedToUid: '',
        createdBy: params.actorUid,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };
      this.state.alerts.unshift(record);
      newAlerts.push(record);
    };

    // Multi-event cross-batch authentication brute-force correlation (GS-SIEM-003)
    const authFailBuckets = new Map<string, SocEventRecord[]>();
    for (const ev of acceptedEvents) {
      if (ev.category === 'AUTHENTICATION' && (ev.outcome === 'FAILURE' || ev.outcome === 'BLOCKED')) {
        const key = ev.targetAsset.toLowerCase();
        const arr = authFailBuckets.get(key) ?? [];
        arr.push(ev);
        authFailBuckets.set(key, arr);
      }
    }
    for (const [, bucket] of authFailBuckets.entries()) {
      if (bucket.length >= 3) {
        const ids = bucket.map((e) => e.id).sort();
        createAlertIfNew(
          'GS-SIEM-003',
          ids,
          bucket[0].targetAsset,
          Math.min(99, 80 + bucket.length * 4),
          bucket[0].provenance,
          ids.join(','),
        );
      }
    }

    // Single-event baseline catch-up across stored window
    for (const ev of acceptedEvents) {
      const blob = `${ev.action} ${ev.summary} ${ev.targetAsset} ${ev.actorLabel}`;
      if (ev.mitreTechniques.includes('T1059.004') || /(\/dev\/tcp|nc\s+-e|bash\s+-i|reverse[_\s-]?shell)/i.test(blob)) {
        createAlertIfNew('GS-SIEM-001', [ev.id], ev.targetAsset, 94, ev.provenance, ev.id);
      }
      if (ev.mitreTechniques.includes('T1491.002')) {
        createAlertIfNew('GS-SIEM-002', [ev.id], ev.targetAsset, 92, ev.provenance, ev.id);
      }
      if (ev.mitreTechniques.includes('T1490')) {
        createAlertIfNew('GS-SIEM-004', [ev.id], ev.targetAsset, 96, ev.provenance, ev.id);
      }
      if (ev.category === 'OT_PASSIVE_TELEMETRY' && ev.mitreTechniques.includes('T0855')) {
        createAlertIfNew('GS-SIEM-005', [ev.id], ev.targetAsset, 95, ev.provenance, ev.id);
      }
      if (ev.mitreTechniques.includes('T1098')) {
        createAlertIfNew('GS-SIEM-006', [ev.id], ev.targetAsset, 88, ev.provenance, ev.id);
      }
    }

    this.appendTenantAudit({
      tenantId: params.tenantId,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: 'siem.correlation_executed',
      targetType: 'soc_correlation_engine',
      targetId: params.tenantId,
      decision: 'ALLOW',
      summary: `Executed ${params.windowHours}h correlation across ${acceptedEvents.length} accepted event(s), generating ${newAlerts.length} new alert(s)`,
    });
    this.persistState();

    return {
      evaluatedEventCount: acceptedEvents.length,
      newAlertsCreated: newAlerts,
      totalTenantAlerts: this.state.alerts.filter((a) => a.tenantId === params.tenantId).length,
    };
  }

  public async triageAlert(params: {
    tenantId: string;
    alertId: string;
    nextStatus: AlertStatus;
    triageNotes: string;
    assignToSelf?: boolean;
    actorUid: string;
    actorRole: string;
    correlationId: string;
  }): Promise<SocAlertRecord> {
    this.assertPersistenceAllowed();
    const alert = this.state.alerts.find(
      (a) => a.id === params.alertId && a.tenantId === params.tenantId,
    );
    if (!alert) {
      throw new SocDomainError(
        404,
        'alert-not-found',
        `Security alert '${params.alertId}' not found for tenant '${params.tenantId}'.`,
      );
    }

    if (!canTransitionAlert(alert.status, params.nextStatus)) {
      throw new SocDomainError(
        409,
        'invalid-alert-transition',
        `Invalid alert state transition: ${alert.status} -> ${params.nextStatus}.`,
      );
    }

    const fromStatus = alert.status;
    alert.status = params.nextStatus;
    alert.triageNotes = params.triageNotes.trim().slice(0, 500);
    alert.updatedAtMs = Date.now();
    if (params.assignToSelf) {
      alert.assignedToUid = params.actorUid;
    }

    this.appendTenantAudit({
      tenantId: params.tenantId,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: 'siem.alert_transitioned',
      targetType: 'security_alert',
      targetId: alert.id,
      decision: 'ALLOW',
      summary: `Alert ${alert.ruleId} (${alert.targetAsset}): ${fromStatus} -> ${params.nextStatus} (${alert.triageNotes || 'triaged'})`,
    });
    this.persistState();

    await this.tryPgSync(params.tenantId, 'triageAlert', async (query) => {
      await query(
        `INSERT INTO soc_alert_triage_events
           (tenant_key, alert_id, from_status, to_status, actor_uid, triage_notes, correlation_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          params.tenantId,
          alert.id,
          fromStatus,
          alert.status,
          params.actorUid,
          alert.triageNotes,
          params.correlationId,
        ],
      );
    });

    return alert;
  }

  public async promoteAlertToIncident(params: {
    tenantId: string;
    alertId: string;
    priority: IncidentPriority;
    analystNotes: string;
    actorUid: string;
    actorRole: string;
    correlationId: string;
  }): Promise<{ alert: SocAlertRecord; incident: SocIncidentRecord }> {
    this.assertPersistenceAllowed();
    const alert = this.state.alerts.find(
      (a) => a.id === params.alertId && a.tenantId === params.tenantId,
    );
    if (!alert) {
      throw new SocDomainError(
        404,
        'alert-not-found',
        `Security alert '${params.alertId}' not found for tenant '${params.tenantId}'.`,
      );
    }
    if (alert.incidentId) {
      throw new SocDomainError(
        409,
        'alert-already-promoted',
        `Alert '${alert.id}' is already linked to incident '${alert.incidentId}'.`,
      );
    }

    const nowMs = Date.now();
    const incidentId = `inc_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;
    const notesClean = params.analystNotes.trim().slice(0, 1500);

    const incident: SocIncidentRecord = {
      id: incidentId,
      tenantId: params.tenantId,
      titleEn: `[${alert.ruleId}] ${alert.titleEn}`.slice(0, 200),
      titleBn: `[${alert.ruleId}] ${alert.titleBn}`.slice(0, 200),
      severity: alert.severity,
      priority: params.priority,
      status: 'NEW',
      linkedAlertIds: [alert.id],
      relatedAssets: [alert.targetAsset].slice(0, 12),
      evidenceRefs: alert.eventIds.slice(0, 12),
      analystNotes: notesClean || `Promoted from alert ${alert.id} (${alert.mitreTechnique}).`,
      postIncidentSummary: '',
      assignedToUid: params.actorUid,
      closedByUid: '',
      provenance: alert.provenance,
      createdBy: params.actorUid,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    const prevStatus = alert.status;
    alert.status = 'ESCALATED';
    alert.incidentId = incidentId;
    alert.triageNotes = (notesClean || `Promoted to incident ${incidentId}`).slice(0, 500);
    alert.assignedToUid = params.actorUid;
    alert.updatedAtMs = nowMs;

    this.state.incidents.unshift(incident);
    this.appendTenantAudit({
      tenantId: params.tenantId,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: 'siem.alert_promoted_to_incident',
      targetType: 'security_incident',
      targetId: incident.id,
      decision: 'ALLOW',
      summary: `Promoted alert ${alert.id} (${alert.ruleId}) from ${prevStatus} -> ESCALATED into ${incident.priority} incident ${incident.id}`,
    });
    this.persistState();

    await this.tryPgSync(params.tenantId, 'promoteAlertToIncident', async (query) => {
      await query(
        `INSERT INTO soc_security_incidents
           (incident_id, tenant_key, title_en, title_bn, severity, priority, status, linked_alert_ids, related_assets, evidence_refs, analyst_notes, assigned_to_uid, provenance, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          incident.id,
          incident.tenantId,
          incident.titleEn,
          incident.titleBn,
          incident.severity,
          incident.priority,
          incident.status,
          incident.linkedAlertIds,
          incident.relatedAssets,
          incident.evidenceRefs,
          incident.analystNotes,
          incident.assignedToUid,
          incident.provenance,
          incident.createdBy,
        ],
      );
      await query(
        `INSERT INTO soc_alert_triage_events
           (tenant_key, alert_id, from_status, to_status, actor_uid, triage_notes, linked_incident_id, correlation_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          params.tenantId,
          alert.id,
          prevStatus,
          'ESCALATED',
          params.actorUid,
          alert.triageNotes,
          incident.id,
          params.correlationId,
        ],
      );
    });

    return { alert, incident };
  }

  // --------------------------------------------------------------------------
  // 4. Incidents Lifecycle
  // --------------------------------------------------------------------------
  public listIncidents(tenantId: string): SocIncidentRecord[] {
    this.assertPersistenceAllowed();
    return this.state.incidents
      .filter((i) => i.tenantId === tenantId)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  public async createIncident(params: {
    tenantId: string;
    titleEn: string;
    titleBn?: string;
    severity: SiemSeverity;
    priority: IncidentPriority;
    relatedAssets: string[];
    evidenceRefs: string[];
    analystNotes: string;
    provenance: SiemProvenance;
    actorUid: string;
    actorRole: string;
    correlationId: string;
  }): Promise<SocIncidentRecord> {
    this.assertPersistenceAllowed();
    const nowMs = Date.now();
    const id = `inc_${nowMs}_${crypto.randomBytes(4).toString('hex')}`;
    const titleEn = params.titleEn.trim().slice(0, 200);
    const titleBn = (params.titleBn?.trim() || titleEn).slice(0, 200);

    const record: SocIncidentRecord = {
      id,
      tenantId: params.tenantId,
      titleEn,
      titleBn,
      severity: params.severity,
      priority: params.priority,
      status: 'NEW',
      linkedAlertIds: [],
      relatedAssets: params.relatedAssets.map((s) => s.trim().slice(0, 255)).filter(Boolean).slice(0, 12),
      evidenceRefs: params.evidenceRefs.map((s) => s.trim().slice(0, 255)).filter(Boolean).slice(0, 12),
      analystNotes: params.analystNotes.trim().slice(0, 1500),
      postIncidentSummary: '',
      assignedToUid: params.actorUid,
      closedByUid: '',
      provenance: params.provenance,
      createdBy: params.actorUid,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    this.state.incidents.unshift(record);
    this.appendTenantAudit({
      tenantId: params.tenantId,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: 'siem.incident_created',
      targetType: 'security_incident',
      targetId: record.id,
      decision: 'ALLOW',
      summary: `Created ${record.priority} (${record.severity}) incident "${record.titleEn}"`,
    });
    this.persistState();

    await this.tryPgSync(params.tenantId, 'createIncident', async (query) => {
      await query(
        `INSERT INTO soc_security_incidents
           (incident_id, tenant_key, title_en, title_bn, severity, priority, status, linked_alert_ids, related_assets, evidence_refs, analyst_notes, assigned_to_uid, provenance, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          record.id,
          record.tenantId,
          record.titleEn,
          record.titleBn,
          record.severity,
          record.priority,
          record.status,
          record.linkedAlertIds,
          record.relatedAssets,
          record.evidenceRefs,
          record.analystNotes,
          record.assignedToUid,
          record.provenance,
          record.createdBy,
        ],
      );
    });

    return record;
  }

  public async transitionIncident(params: {
    tenantId: string;
    incidentId: string;
    nextStatus: IncidentStatus;
    priority: IncidentPriority;
    analystNotes: string;
    postIncidentSummary: string;
    newEvidenceRef?: string;
    actorUid: string;
    actorRole: string;
    correlationId: string;
  }): Promise<SocIncidentRecord> {
    this.assertPersistenceAllowed();
    const incident = this.state.incidents.find(
      (i) => i.id === params.incidentId && i.tenantId === params.tenantId,
    );
    if (!incident) {
      throw new SocDomainError(
        404,
        'incident-not-found',
        `Security incident '${params.incidentId}' not found for tenant '${params.tenantId}'.`,
      );
    }

    if (
      params.nextStatus !== incident.status &&
      !canTransitionIncident(incident.status, params.nextStatus)
    ) {
      throw new SocDomainError(
        409,
        'invalid-incident-transition',
        `Invalid incident lifecycle transition: ${incident.status} -> ${params.nextStatus}.`,
      );
    }

    const summaryClean = params.postIncidentSummary.trim().slice(0, 1500);
    if (params.nextStatus === 'CLOSED' && summaryClean.length < 8) {
      throw new SocDomainError(
        422,
        'closure-summary-required',
        'Closing an incident requires a documented post-incident summary (minimum 8 characters).',
      );
    }

    const prevStatus = incident.status;
    incident.status = params.nextStatus;
    incident.priority = params.priority;
    incident.analystNotes = params.analystNotes.trim().slice(0, 1500);
    incident.postIncidentSummary = summaryClean;
    incident.updatedAtMs = Date.now();
    if (params.nextStatus === 'CLOSED') {
      incident.closedByUid = params.actorUid;
    }

    const cleanEvidence = params.newEvidenceRef?.trim().slice(0, 255);
    if (cleanEvidence && !incident.evidenceRefs.includes(cleanEvidence) && incident.evidenceRefs.length < 12) {
      incident.evidenceRefs.push(cleanEvidence);
    }

    this.appendTenantAudit({
      tenantId: params.tenantId,
      correlationId: params.correlationId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: params.nextStatus === 'CLOSED' ? 'siem.incident_closed' : 'siem.incident_updated',
      targetType: 'security_incident',
      targetId: incident.id,
      decision: 'ALLOW',
      summary: `Incident ${incident.id}: ${prevStatus} -> ${incident.status} (${incident.priority})`,
    });
    this.persistState();

    await this.tryPgSync(params.tenantId, 'transitionIncident', async (query) => {
      await query(
        `UPDATE soc_security_incidents
            SET status = $1,
                priority = $2,
                analyst_notes = $3,
                post_incident_summary = $4,
                evidence_refs = $5,
                closed_by_uid = $6,
                updated_at = NOW()
          WHERE incident_id = $7 AND tenant_key = $8`,
        [
          incident.status,
          incident.priority,
          incident.analystNotes,
          incident.postIncidentSummary,
          incident.evidenceRefs,
          incident.closedByUid,
          incident.id,
          incident.tenantId,
        ],
      );
    });

    return incident;
  }

  // --------------------------------------------------------------------------
  // 5. MITRE ATT&CK Coverage Matrix & WORM Audit Verification
  // --------------------------------------------------------------------------
  public getMitreCoverage(tenantId: string): {
    tenantId: string;
    techniques: MitreTechniqueCoverageItem[];
    summary: {
      totalMappedTechniques: number;
      detectedTechniquesCount: number;
      totalActiveAlerts: number;
      totalEventsMatched: number;
    };
  } {
    this.assertPersistenceAllowed();
    const map = new Map<string, MitreTechniqueCoverageItem>();

    for (const rule of BASELINE_CORRELATION_RULES) {
      const existing = map.get(rule.mitreTechnique);
      if (existing) {
        existing.ruleIds.push(rule.ruleId);
        existing.ruleTitles.push(rule.titleEn);
        if (severityRank(rule.severity) > severityRank(existing.maxSeverity)) {
          existing.maxSeverity = rule.severity;
        }
      } else {
        map.set(rule.mitreTechnique, {
          techniqueId: rule.mitreTechnique,
          tactic: rule.tactic,
          ruleIds: [rule.ruleId],
          ruleTitles: [rule.titleEn],
          activeAlertCount: 0,
          resolvedAlertCount: 0,
          matchedEventCount: 0,
          maxSeverity: rule.severity,
          coverageStatus: 'MONITORED',
        });
      }
    }

    const tenantEvents = this.state.events.filter((e) => e.tenantId === tenantId);
    for (const ev of tenantEvents) {
      for (const tech of ev.mitreTechniques) {
        const entry =
          map.get(tech) ??
          {
            techniqueId: tech,
            tactic: 'Telemetry Observed',
            ruleIds: [],
            ruleTitles: [],
            activeAlertCount: 0,
            resolvedAlertCount: 0,
            matchedEventCount: 0,
            maxSeverity: ev.severity,
            coverageStatus: 'MONITORED' as const,
          };
        entry.matchedEventCount += 1;
        entry.coverageStatus = 'DETECTED';
        if (severityRank(ev.severity) > severityRank(entry.maxSeverity)) {
          entry.maxSeverity = ev.severity;
        }
        map.set(tech, entry);
      }
    }

    const tenantAlerts = this.state.alerts.filter((a) => a.tenantId === tenantId);
    for (const al of tenantAlerts) {
      const entry =
        map.get(al.mitreTechnique) ??
        {
          techniqueId: al.mitreTechnique,
          tactic: 'Rule Triggered',
          ruleIds: [al.ruleId],
          ruleTitles: [al.titleEn],
          activeAlertCount: 0,
          resolvedAlertCount: 0,
          matchedEventCount: 0,
          maxSeverity: al.severity,
          coverageStatus: 'DETECTED' as const,
        };
      if (['RESOLVED', 'FALSE_POSITIVE', 'SUPPRESSED'].includes(al.status)) {
        entry.resolvedAlertCount += 1;
      } else {
        entry.activeAlertCount += 1;
      }
      entry.coverageStatus = 'DETECTED';
      if (severityRank(al.severity) > severityRank(entry.maxSeverity)) {
        entry.maxSeverity = al.severity;
      }
      map.set(al.mitreTechnique, entry);
    }

    const techniques = Array.from(map.values()).sort(
      (a, b) =>
        b.activeAlertCount - a.activeAlertCount ||
        b.matchedEventCount - a.matchedEventCount ||
        a.techniqueId.localeCompare(b.techniqueId),
    );

    return {
      tenantId,
      techniques,
      summary: {
        totalMappedTechniques: techniques.length,
        detectedTechniquesCount: techniques.filter((t) => t.coverageStatus === 'DETECTED').length,
        totalActiveAlerts: techniques.reduce((acc, t) => acc + t.activeAlertCount, 0),
        totalEventsMatched: techniques.reduce((acc, t) => acc + t.matchedEventCount, 0),
      },
    };
  }

  public getAuditTrailAndVerify(tenantId: string, limitCount = 100): {
    tenantId: string;
    logs: SocAuditLogRecord[];
    chainVerification: {
      status: 'VERIFIED' | 'TAMPER_DETECTED';
      checkedCount: number;
      headHash: string;
      brokenSequences: { sequence: number; reason: string }[];
    };
  } {
    this.assertPersistenceAllowed();
    const tenantLogs = this.state.auditLogs
      .filter((l) => l.tenantId === tenantId)
      .sort((a, b) => a.sequence - b.sequence);

    const brokenSequences: { sequence: number; reason: string }[] = [];
    let expectedPrev = GENESIS_HASH;
    let expectedSeq = 1;

    for (const item of tenantLogs) {
      if (item.sequence !== expectedSeq) {
        brokenSequences.push({
          sequence: item.sequence,
          reason: `Expected sequence ${expectedSeq}, found ${item.sequence}`,
        });
      }
      if (item.prevHash !== expectedPrev) {
        brokenSequences.push({
          sequence: item.sequence,
          reason: 'Broken prevHash link in SOC WORM ledger',
        });
      }
      const recomputed = sha256Hex(
        JSON.stringify({
          tenantId: item.tenantId,
          sequence: item.sequence,
          correlationId: item.correlationId,
          actorUid: item.actorUid,
          actorRole: item.actorRole,
          action: item.action,
          targetType: item.targetType,
          targetId: item.targetId,
          decision: item.decision,
          summary: item.summary,
          prevHash: item.prevHash,
        }),
      );
      const aBuf = Buffer.from(recomputed, 'hex');
      const bBuf = Buffer.from(item.entryHash, 'hex');
      if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
        brokenSequences.push({
          sequence: item.sequence,
          reason: 'SHA-256 entryHash mismatch',
        });
      }
      expectedPrev = item.entryHash;
      expectedSeq = item.sequence + 1;
    }

    const safeLimit = Math.min(Math.max(limitCount, 1), 250);
    return {
      tenantId,
      logs: [...tenantLogs].reverse().slice(0, safeLimit),
      chainVerification: {
        status: brokenSequences.length === 0 ? 'VERIFIED' : 'TAMPER_DETECTED',
        checkedCount: tenantLogs.length,
        headHash: tenantLogs.length > 0 ? tenantLogs[tenantLogs.length - 1].entryHash : GENESIS_HASH,
        brokenSequences,
      },
    };
  }
}

export const socStoreService = new SocConsoleStoreService();
