/**
 * GovShield AI — Canonical OCSF (Open Cybersecurity Schema Framework) Event Envelope
 * Compliant with OCSF v1.1.0 and Sovereign Data Classification Guidelines
 */

export type DataClassification = 'PUBLIC' | 'RESTRICTED' | 'CONFIDENTIAL' | 'SECRET';

export type EventSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export interface OcsfProvenance {
  source: string;
  sensor_version: string;
  collector_id: string;
  host_fingerprint?: string;
  signature_valid: boolean;
}

export interface CanonicalOcsfEvent<T = Record<string, unknown>> {
  event_id: string;
  tenant_id: string;
  source_id: string;
  event_type: string;
  event_time: string;
  ingest_time: string;
  schema_version: string;
  severity: EventSeverity;
  confidence: number; // 0.00 to 1.00
  classification: DataClassification;
  provenance: OcsfProvenance;
  idempotency_key: string;
  payload: T;
}

/**
 * Calculates a deterministic idempotency key for deduplication in NATS / Redis
 */
export function generateOcsfIdempotencyKey(
  tenantId: string,
  eventType: string,
  sourceId: string,
  eventTime: string,
  uniquePayloadHash: string
): string {
  return `${tenantId}:${eventType}:${sourceId}:${eventTime}:${uniquePayloadHash}`;
}

/**
 * Validates OCSF event envelope integrity before processing
 */
export function validateOcsfEnvelope(event: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Event must be a non-null object'] };
  }

  const e = event as Partial<CanonicalOcsfEvent>;

  if (!e.event_id || typeof e.event_id !== 'string') errors.push('Missing or invalid event_id');
  if (!e.tenant_id || typeof e.tenant_id !== 'string') errors.push('Missing or invalid tenant_id');
  if (!e.event_type || typeof e.event_type !== 'string') errors.push('Missing or invalid event_type');
  if (!e.event_time || isNaN(Date.parse(e.event_time))) errors.push('Missing or invalid ISO event_time');
  if (typeof e.confidence !== 'number' || e.confidence < 0 || e.confidence > 1) {
    errors.push('confidence must be a float between 0.0 and 1.0');
  }

  return { valid: errors.length === 0, errors };
}
