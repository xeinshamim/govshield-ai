import crypto from 'crypto';
import {
  BASELINE_CORRELATION_RULES,
  type ConnectorType,
  type EventOutcome,
  type EventQuarantineStatus,
  OCSF_CATEGORY_VALUES,
  OCSF_SCHEMA_VERSION,
  type OcsfEventCategory,
  rawTelemetryEventSchema,
  SIEM_SEVERITY_VALUES,
  type SiemIngestRequest,
  type SiemProvenance,
  type SiemSeverity,
} from '../shared/siemSchema.ts';

// ============================================================================
// GovShield AI — Phase 3: Deterministic OCSF-1.1 Event Ingestion, Quarantine,
// Enrichment, Deduplication & Baseline Correlation Engine
// ============================================================================

export interface NormalizedSecurityEvent {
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
}

export interface GeneratedAlertCandidate {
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
}

export interface SiemPipelineBatchResult {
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
  normalizedEvents: NormalizedSecurityEvent[];
  duplicateKeys: string[];
  generatedAlerts: GeneratedAlertCandidate[];
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function sanitizeText(val: string | undefined, maxLen: number): string {
  if (!val) return '';
  return val
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function containsUnsafeControlMarkup(raw: string): boolean {
  return /<script[\s>]|javascript:|data:text\/html/i.test(raw);
}

function normalizeCategory(
  rawCat: string | undefined,
  connectorType: ConnectorType,
  otPassiveEnforced: boolean,
  combinedText: string,
): OcsfEventCategory {
  if (connectorType === 'ot_passive_tap' || otPassiveEnforced) {
    if (
      /modbus|iec[-_\s]?104|scada|plc|dnp3|s7comm|ot[_\s-]/i.test(combinedText) ||
      connectorType === 'ot_passive_tap'
    ) {
      return 'OT_PASSIVE_TELEMETRY';
    }
  }

  const upper = (rawCat ?? '').trim().toUpperCase();
  if ((OCSF_CATEGORY_VALUES as readonly string[]).includes(upper)) {
    return upper as OcsfEventCategory;
  }

  if (connectorType === 'identity_idp') return 'AUTHENTICATION';
  if (connectorType === 'web_application') return 'WEB_APPLICATION';
  if (connectorType === 'cloud_audit') return 'CLOUD_AUDIT';
  if (connectorType === 'firewall' || connectorType === 'ids_ips' || connectorType === 'network_security') {
    return 'NETWORK_ACTIVITY';
  }
  if (connectorType === 'edr' || connectorType === 'endpoint_telemetry' || connectorType === 'linux_audit') {
    return 'PROCESS_ACTIVITY';
  }

  if (/login|logon|auth|ssh|kerberos|oauth|mfa|password/i.test(combinedText)) return 'AUTHENTICATION';
  if (/webroot|fim|checksum|hash mismatch|deface|webshell|\/var\/www/i.test(combinedText)) return 'FILE_INTEGRITY';
  if (/iam|rolebinding|kms|federation|bucket|cloudtrail/i.test(combinedText)) return 'CLOUD_AUDIT';
  if (/http|waf|sql injection|xss|uri|nginx|apache/i.test(combinedText)) return 'WEB_APPLICATION';
  if (/tcp|udp|firewall|port scan|dns|tls|cidr/i.test(combinedText)) return 'NETWORK_ACTIVITY';

  return 'PROCESS_ACTIVITY';
}

function normalizeSeverity(rawSev: string | undefined): SiemSeverity {
  const upper = (rawSev ?? '').trim().toUpperCase();
  if ((SIEM_SEVERITY_VALUES as readonly string[]).includes(upper)) {
    return upper as SiemSeverity;
  }
  if (upper === 'ERROR' || upper === 'ALERT' || upper === 'EMERGENCY') return 'HIGH';
  if (upper === 'WARN' || upper === 'WARNING') return 'MEDIUM';
  if (upper === 'NOTICE' || upper === 'DEBUG') return 'INFO';
  return 'MEDIUM';
}

function normalizeOutcome(rawOutcome: string | undefined): EventOutcome {
  const upper = (rawOutcome ?? '').trim().toUpperCase();
  if (upper === 'SUCCESS' || upper === 'OK' || upper === 'ALLOWED' || upper === 'ALLOW') return 'SUCCESS';
  if (upper === 'FAILURE' || upper === 'FAILED' || upper === 'FAIL' || upper === 'ERROR') return 'FAILURE';
  if (upper === 'BLOCKED' || upper === 'DENIED' || upper === 'DENY' || upper === 'DROPPED') return 'BLOCKED';
  return 'UNKNOWN';
}

function parseOccurredAtMs(rawTs: string | undefined, fallbackMs: number): { ms: number; valid: boolean } {
  if (!rawTs) return { ms: fallbackMs, valid: true };
  const parsed = Date.parse(rawTs);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { ms: fallbackMs, valid: false };
  }
  // Reject wildly out-of-range timestamps (> 10 years past or > 1 day future)
  const tenYearsMs = 10 * 365 * 24 * 60 * 60 * 1000;
  const oneDayMs = 24 * 60 * 60 * 1000;
  if (parsed < fallbackMs - tenYearsMs || parsed > fallbackMs + oneDayMs) {
    return { ms: fallbackMs, valid: false };
  }
  return { ms: Math.round(parsed), valid: true };
}

function deriveMitreTags(category: OcsfEventCategory, combinedText: string): string[] {
  const tags = new Set<string>();
  if (/(\/dev\/tcp|nc\s+-e|bash\s+-i|reverse[_\s-]?shell|powershell\s+-enc)/i.test(combinedText)) {
    tags.add('T1059.004');
  }
  if (/(webroot|\/var\/www|webshell|defacement|file[_\s-]?integrity|hash[_\s-]?mismatch)/i.test(combinedText)) {
    tags.add('T1491.002');
  }
  if (category === 'AUTHENTICATION' && /(fail|invalid|brute|spray|denied|lockout)/i.test(combinedText)) {
    tags.add('T1110.001');
  }
  if (/(vssadmin\s+delete|shadow[_\s-]?copy|wbadmin|snapshot[_\s-]?delete|backup[_\s-]?(stop|wipe|tamper))/i.test(combinedText)) {
    tags.add('T1490');
  }
  if (
    category === 'OT_PASSIVE_TELEMETRY' &&
    /(modbus|iec[-_\s]?104|write[_\s-]?coil|write[_\s-]?register|control[_\s-]?frame|unauthorized[_\s-]?write|trip[_\s-]?breaker)/i.test(
      combinedText,
    )
  ) {
    tags.add('T0855');
  }
  if (/(iam|rolebinding|super[_\s-]?admin|privilege[_\s-]?escalat|setiampolicy|policy[_\s-]?grant)/i.test(combinedText)) {
    tags.add('T1098');
  }
  return Array.from(tags).slice(0, 8);
}

export function processSiemIngestionBatch(
  input: SiemIngestRequest,
  actorUid: string,
  correlationId: string,
): { ok: true; result: SiemPipelineBatchResult } | { ok: false; statusCode: number; error: string } {
  // Enforce connector OT passive invariant at backend API boundary
  if (input.connectorType === 'ot_passive_tap' && !input.otPassiveEnforced) {
    return {
      ok: false,
      statusCode: 403,
      error: 'OT/SCADA passive tap connectors must enforce passive-only telemetry (otPassiveEnforced=true).',
    };
  }

  // Enforce connector rate ceiling per batch
  if (input.events.length > input.rateLimitPerMin) {
    return {
      ok: false,
      statusCode: 429,
      error: `Batch size (${input.events.length}) exceeds connector rateLimitPerMin (${input.rateLimitPerMin}).`,
    };
  }

  const nowMs = Date.now();
  const seenKeys = new Set<string>();
  const duplicateKeys: string[] = [];
  const normalizedEvents: NormalizedSecurityEvent[] = [];

  let acceptedCount = 0;
  let quarantinedCount = 0;

  for (let idx = 0; idx < input.events.length; idx += 1) {
    const rawItem = input.events[idx];
    let serializedRaw = '';
    try {
      serializedRaw = JSON.stringify(rawItem) ?? 'null';
    } catch {
      serializedRaw = String(rawItem);
    }
    const rawDigestSha256 = sha256Hex(serializedRaw);

    const buildQuarantinedEvent = (reason: string): NormalizedSecurityEvent => {
      const idempotencyKey = sha256Hex(
        `quarantine|${input.tenantId}|${input.connectorId}|${rawDigestSha256}|${idx}`,
      );
      return {
        suggestedEventId: `evt_${idempotencyKey.slice(0, 24)}`,
        tenantId: input.tenantId,
        connectorId: input.connectorId,
        schemaVersion: OCSF_SCHEMA_VERSION,
        idempotencyKey,
        rawDigestSha256,
        category: input.connectorType === 'ot_passive_tap' ? 'OT_PASSIVE_TELEMETRY' : 'PROCESS_ACTIVITY',
        severity: 'LOW',
        quarantineStatus: 'QUARANTINED',
        quarantineReason: sanitizeText(reason, 240) || 'Malformed telemetry record',
        provenance: input.provenance,
        sourceHost: 'quarantine-parser',
        sourceIp: '',
        targetAsset: 'unparsed-telemetry',
        actorLabel: 'unknown',
        action: 'telemetry.quarantined',
        outcome: 'FAILURE',
        summary: sanitizeText(`Quarantined telemetry item #${idx + 1}: ${reason}`, 600),
        mitreTechniques: [],
        occurredAtMs: nowMs,
      };
    };

    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      const qEv = buildQuarantinedEvent('Payload entry is not a JSON object');
      if (seenKeys.has(qEv.idempotencyKey)) {
        duplicateKeys.push(qEv.idempotencyKey);
      } else {
        seenKeys.add(qEv.idempotencyKey);
        normalizedEvents.push(qEv);
        quarantinedCount += 1;
      }
      continue;
    }

    if (containsUnsafeControlMarkup(serializedRaw)) {
      const qEv = buildQuarantinedEvent('Blocked unsafe script/markup content in telemetry payload');
      if (seenKeys.has(qEv.idempotencyKey)) {
        duplicateKeys.push(qEv.idempotencyKey);
      } else {
        seenKeys.add(qEv.idempotencyKey);
        normalizedEvents.push(qEv);
        quarantinedCount += 1;
      }
      continue;
    }

    const parsed = rawTelemetryEventSchema.safeParse(rawItem);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const issueMsg = firstIssue
        ? `${firstIssue.path.join('.') || 'event'}: ${firstIssue.message}`
        : 'Schema validation failed';
      const qEv = buildQuarantinedEvent(`Validation error (${issueMsg})`);
      if (seenKeys.has(qEv.idempotencyKey)) {
        duplicateKeys.push(qEv.idempotencyKey);
      } else {
        seenKeys.add(qEv.idempotencyKey);
        normalizedEvents.push(qEv);
        quarantinedCount += 1;
      }
      continue;
    }

    const ev = parsed.data;
    const summaryClean = sanitizeText(ev.summary, 600);
    const actionClean = sanitizeText(ev.action, 120);

    // Require minimum operational signal (either summary >= 4 chars or action >= 2 chars)
    if (summaryClean.length < 4 && actionClean.length < 2) {
      const qEv = buildQuarantinedEvent('Missing required telemetry signal (action and summary are empty)');
      if (seenKeys.has(qEv.idempotencyKey)) {
        duplicateKeys.push(qEv.idempotencyKey);
      } else {
        seenKeys.add(qEv.idempotencyKey);
        normalizedEvents.push(qEv);
        quarantinedCount += 1;
      }
      continue;
    }

    const tsCheck = parseOccurredAtMs(ev.occurredAt, nowMs);
    if (!tsCheck.valid) {
      const qEv = buildQuarantinedEvent(`Invalid or out-of-window occurredAt timestamp (${ev.occurredAt})`);
      if (seenKeys.has(qEv.idempotencyKey)) {
        duplicateKeys.push(qEv.idempotencyKey);
      } else {
        seenKeys.add(qEv.idempotencyKey);
        normalizedEvents.push(qEv);
        quarantinedCount += 1;
      }
      continue;
    }

    const sourceHost = sanitizeText(ev.sourceHost, 160) || 'unspecified-host';
    const sourceIp = sanitizeText(ev.sourceIp, 64);
    const targetAsset = sanitizeText(ev.targetAsset, 255) || sourceHost;
    const actorLabel = sanitizeText(ev.actorLabel, 120) || 'system';
    const action = actionClean || 'telemetry.event';
    const outcome = normalizeOutcome(ev.outcome);
    const summary = summaryClean || `${action} on ${targetAsset} by ${actorLabel}`;
    const combinedText = `${action} ${summary} ${targetAsset} ${actorLabel} ${ev.category ?? ''}`;

    const category = normalizeCategory(ev.category, input.connectorType, input.otPassiveEnforced, combinedText);
    const severity = normalizeSeverity(ev.severity);
    const mitreTechniques = deriveMitreTags(category, combinedText);

    // Deterministic SHA-256 Idempotency Key (dedup across retries and within batch)
    const idempotencyBasis = ev.sourceEventId
      ? `src|${input.tenantId}|${input.connectorId}|${sanitizeText(ev.sourceEventId, 128)}`
      : `hash|${input.tenantId}|${input.connectorId}|${category}|${sourceHost}|${targetAsset}|${actorLabel}|${action}|${outcome}|${tsCheck.ms}|${rawDigestSha256}`;

    const idempotencyKey = sha256Hex(idempotencyBasis);

    if (seenKeys.has(idempotencyKey)) {
      duplicateKeys.push(idempotencyKey);
      continue;
    }
    seenKeys.add(idempotencyKey);

    normalizedEvents.push({
      suggestedEventId: `evt_${idempotencyKey.slice(0, 24)}`,
      tenantId: input.tenantId,
      connectorId: input.connectorId,
      schemaVersion: OCSF_SCHEMA_VERSION,
      idempotencyKey,
      rawDigestSha256,
      category,
      severity,
      quarantineStatus: 'ACCEPTED',
      quarantineReason: '',
      provenance: input.provenance,
      sourceHost,
      sourceIp,
      targetAsset,
      actorLabel,
      action,
      outcome,
      summary,
      mitreTechniques,
      occurredAtMs: tsCheck.ms,
    });
    acceptedCount += 1;
  }

  // ==========================================================================
  // Baseline Correlation & Detection Engine (GS-SIEM-001 .. GS-SIEM-006)
  // ==========================================================================
  const acceptedEvents = normalizedEvents.filter((e) => e.quarantineStatus === 'ACCEPTED');
  const generatedAlerts: GeneratedAlertCandidate[] = [];
  const emittedAlertKeys = new Set<string>();

  const pushAlert = (
    ruleId: string,
    eventIds: string[],
    targetAsset: string,
    confidence: number,
    dedupSeed: string,
  ): void => {
    const rule = BASELINE_CORRELATION_RULES.find((r) => r.ruleId === ruleId);
    if (!rule || eventIds.length === 0) return;
    const alertHash = sha256Hex(`${input.tenantId}|${ruleId}|${targetAsset}|${dedupSeed}`);
    if (emittedAlertKeys.has(alertHash)) return;
    emittedAlertKeys.add(alertHash);

    generatedAlerts.push({
      suggestedAlertId: `alt_${alertHash.slice(0, 22)}`,
      ruleId: rule.ruleId,
      ruleVersion: rule.version,
      titleEn: rule.titleEn,
      titleBn: rule.titleBn,
      mitreTechnique: rule.mitreTechnique,
      severity: rule.severity,
      confidence: Math.max(0, Math.min(100, Math.round(confidence))),
      eventIds: eventIds.slice(0, 12),
      targetAsset: targetAsset.slice(0, 255),
      provenance: input.provenance,
    });
  };

  // Single-event high-signal rules (GS-SIEM-001, 002, 004, 005, 006)
  for (const ev of acceptedEvents) {
    const blob = `${ev.action} ${ev.summary} ${ev.targetAsset} ${ev.actorLabel}`;

    if (
      ev.mitreTechniques.includes('T1059.004') ||
      /(\/dev\/tcp|nc\s+-e|bash\s+-i|reverse[_\s-]?shell)/i.test(blob)
    ) {
      pushAlert('GS-SIEM-001', [ev.suggestedEventId], ev.targetAsset, 94, ev.suggestedEventId);
    }

    if (
      ev.mitreTechniques.includes('T1491.002') ||
      (ev.category === 'FILE_INTEGRITY' && /(webroot|\/var\/www|deface|webshell|modified|hash)/i.test(blob))
    ) {
      pushAlert('GS-SIEM-002', [ev.suggestedEventId], ev.targetAsset, 92, ev.suggestedEventId);
    }

    if (
      ev.mitreTechniques.includes('T1490') ||
      /(vssadmin\s+delete|shadow[_\s-]?copy|snapshot[_\s-]?delete|backup[_\s-]?(wipe|tamper|stop))/i.test(blob)
    ) {
      pushAlert('GS-SIEM-004', [ev.suggestedEventId], ev.targetAsset, 96, ev.suggestedEventId);
    }

    if (
      ev.category === 'OT_PASSIVE_TELEMETRY' &&
      (ev.mitreTechniques.includes('T0855') ||
        /(modbus|iec[-_\s]?104|write[_\s-]?coil|write[_\s-]?register|control[_\s-]?frame|unauthorized[_\s-]?write|trip)/i.test(
          blob,
        ))
    ) {
      pushAlert('GS-SIEM-005', [ev.suggestedEventId], ev.targetAsset, 95, ev.suggestedEventId);
    }

    if (
      (ev.category === 'CLOUD_AUDIT' || ev.category === 'AUTHENTICATION') &&
      (ev.mitreTechniques.includes('T1098') ||
        /(super[_\s-]?admin|rolebinding|setiampolicy|privilege[_\s-]?escalat|unauthorized[_\s-]?grant)/i.test(blob))
    ) {
      pushAlert('GS-SIEM-006', [ev.suggestedEventId], ev.targetAsset, 88, ev.suggestedEventId);
    }
  }

  // Multi-event threshold correlation rule (GS-SIEM-003: >=3 auth failures targeting same asset)
  const authFailBuckets = new Map<string, NormalizedSecurityEvent[]>();
  for (const ev of acceptedEvents) {
    if (
      ev.category === 'AUTHENTICATION' &&
      (ev.outcome === 'FAILURE' || ev.outcome === 'BLOCKED')
    ) {
      const bucketKey = ev.targetAsset.toLowerCase();
      const list = authFailBuckets.get(bucketKey) ?? [];
      list.push(ev);
      authFailBuckets.set(bucketKey, list);
    }
  }

  for (const [, bucketEvents] of authFailBuckets.entries()) {
    if (bucketEvents.length >= 3) {
      const ids = bucketEvents.map((e) => e.suggestedEventId);
      const confidence = Math.min(98, 80 + bucketEvents.length * 4);
      pushAlert(
        'GS-SIEM-003',
        ids,
        bucketEvents[0].targetAsset,
        confidence,
        ids.slice().sort().join(','),
      );
    }
  }

  const pipelineStages: SiemPipelineBatchResult['pipelineStages'] = [
    {
      stage: '1. SOURCE & AUTHENTICATION',
      status: 'OK',
      detail: `Verified bearer actor ${actorUid} for connector ${input.connectorId} (${input.connectorType})`,
    },
    {
      stage: '2. VALIDATION & QUARANTINE',
      status: quarantinedCount > 0 ? 'WARNING' : 'OK',
      detail: `${acceptedCount} accepted, ${quarantinedCount} quarantined to DLQ (zero silent drops)`,
    },
    {
      stage: '3. OCSF-1.1 NORMALIZATION & ENRICHMENT',
      status: 'OK',
      detail: `Normalized ${normalizedEvents.length} records to ${OCSF_SCHEMA_VERSION} with MITRE ATT&CK enrichment`,
    },
    {
      stage: '4. IDEMPOTENCY & DEDUPLICATION',
      status: duplicateKeys.length > 0 ? 'WARNING' : 'OK',
      detail: `${duplicateKeys.length} intra-batch duplicates skipped via SHA-256 idempotencyKey`,
    },
    {
      stage: '5. DETECTION & CORRELATION',
      status: generatedAlerts.length > 0 ? 'WARNING' : 'OK',
      detail: `${generatedAlerts.length} alert candidate(s) matched across ${BASELINE_CORRELATION_RULES.length} deterministic baseline rules`,
    },
  ];

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      correlationId,
      actorUid,
      tenantId: input.tenantId,
      connectorId: input.connectorId,
      connectorType: input.connectorType,
      otPassiveEnforced: input.otPassiveEnforced,
      schemaVersion: OCSF_SCHEMA_VERSION,
      processedAt: new Date(nowMs).toISOString(),
      pipelineStages,
      summary: {
        receivedCount: input.events.length,
        acceptedCount,
        quarantinedCount,
        duplicateWithinBatchCount: duplicateKeys.length,
        alertCandidateCount: generatedAlerts.length,
      },
      normalizedEvents,
      duplicateKeys,
      generatedAlerts,
    },
  };
}
