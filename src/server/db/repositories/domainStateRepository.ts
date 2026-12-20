import crypto from 'crypto';
import type { QueryResultRow } from 'pg';
import {
  BaseTenantRepository,
  type TenantTransactionRunnerLike,
} from './baseTenantRepository.ts';

export const CANONICAL_TRACK_B_DOMAINS = [
  'soc_siem',
  'forensics_vault',
  'detection_rules',
  'governance_compliance',
  'security_cases_asm',
  'ops_governance',
  'identity_governance',
  'governance_policy_risk',
  'device_registry',
] as const;

export type TrackBDomainName = (typeof CANONICAL_TRACK_B_DOMAINS)[number];

export interface DomainSnapshotRow<TState = unknown> {
  domainName: TrackBDomainName;
  tenantKey: string;
  stateVersion: number;
  payload: TState;
  payloadSha256: string;
  updatedByUid: string;
  updatedAt: string;
}

interface SnapshotDbRow extends QueryResultRow {
  domain_name: TrackBDomainName;
  tenant_key: string;
  state_version: string | number;
  payload_json: unknown;
  payload_sha256: string;
  updated_by_uid: string;
  updated_at: string | Date;
}

export interface CanonicalDomainCounts {
  events: number;
  alerts: number;
  rules: number;
  incidents: number;
  evidenceRecords: number;
  approvals: number;
}

function assertCanonicalDomain(domainName: string): TrackBDomainName {
  if (!(CANONICAL_TRACK_B_DOMAINS as readonly string[]).includes(domainName)) {
    throw new Error(`Unsupported Track B domain '${domainName}'.`);
  }
  return domainName as TrackBDomainName;
}

function computeCanonicalPayloadSha256(payload: unknown): string {
  const serialized = JSON.stringify(payload ?? {});
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

/**
 * Parameterized PostgreSQL repository backing Track B domain stores (`soc_siem`,
 * `forensics_vault`, `detection_rules`, `governance_compliance`, `security_cases_asm`,
 * `ops_governance`, `identity_governance`, `governance_policy_risk`, `device_registry`)
 * via Migration 016 `soc.domain_state_snapshots` with FORCE ROW LEVEL SECURITY and
 * Migration 016 `security_invoker` canonical domain views.
 */
export class DomainStateRepository extends BaseTenantRepository {
  constructor(runner?: TenantTransactionRunnerLike) {
    super(runner);
  }

  public async loadSnapshot<TState>(
    domainName: TrackBDomainName,
    tenantKey: string,
    roleContext?: string,
  ): Promise<DomainSnapshotRow<TState> | null> {
    const validDomain = assertCanonicalDomain(domainName);
    return this.runInTenantScope(
      tenantKey,
      async (client) => {
        const result = await client.query<SnapshotDbRow>(
          `SELECT domain_name, tenant_key, state_version, payload_json, payload_sha256, updated_by_uid, updated_at
           FROM soc.domain_state_snapshots
           WHERE domain_name = $1 AND tenant_key = $2
           LIMIT 1`,
          [validDomain, tenantKey],
        );
        const row = result.rows[0];
        if (!row) {
          return null;
        }
        const computed = computeCanonicalPayloadSha256(row.payload_json);
        if (computed !== row.payload_sha256) {
          throw new Error(
            `Integrity violation: SHA-256 digest mismatch on soc.domain_state_snapshots (${validDomain}/${tenantKey}).`,
          );
        }
        return {
          domainName: row.domain_name,
          tenantKey: row.tenant_key,
          stateVersion: Number(row.state_version),
          payload: row.payload_json as TState,
          payloadSha256: row.payload_sha256,
          updatedByUid: row.updated_by_uid,
          updatedAt:
            row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
        };
      },
      { roleContext },
    );
  }

  public async saveSnapshot<TState>(params: {
    domainName: TrackBDomainName;
    tenantKey: string;
    payload: TState;
    updatedByUid: string;
    roleContext?: string;
  }): Promise<DomainSnapshotRow<TState>> {
    const validDomain = assertCanonicalDomain(params.domainName);
    const updatedByUid = params.updatedByUid.trim();
    if (!updatedByUid || updatedByUid.length > 128) {
      throw new Error('Valid updatedByUid (1-128 chars) is required for domain state persistence.');
    }
    const payloadSha256 = computeCanonicalPayloadSha256(params.payload);
    const serialized = JSON.stringify(params.payload ?? {});
    const tenantUuid = this.parseOptionalTenantUuid(params.tenantKey);

    return this.runInTenantScope(
      params.tenantKey,
      async (client) => {
        const result = await client.query<SnapshotDbRow>(
          `INSERT INTO soc.domain_state_snapshots (
              domain_name, tenant_key, tenant_id, state_version, payload_json, payload_sha256, updated_by_uid, updated_at
           ) VALUES ($1, $2, $3, 1, $4::jsonb, $5, $6, NOW())
           ON CONFLICT (domain_name, tenant_key) DO UPDATE SET
              state_version = soc.domain_state_snapshots.state_version + 1,
              payload_json = EXCLUDED.payload_json,
              payload_sha256 = EXCLUDED.payload_sha256,
              updated_by_uid = EXCLUDED.updated_by_uid,
              updated_at = NOW()
           RETURNING domain_name, tenant_key, state_version, payload_json, payload_sha256, updated_by_uid, updated_at`,
          [validDomain, params.tenantKey, tenantUuid, serialized, payloadSha256, updatedByUid],
        );
        const row = result.rows[0];
        return {
          domainName: row.domain_name,
          tenantKey: row.tenant_key,
          stateVersion: Number(row.state_version),
          payload: row.payload_json as TState,
          payloadSha256: row.payload_sha256,
          updatedByUid: row.updated_by_uid,
          updatedAt:
            row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
        };
      },
      { roleContext: params.roleContext },
    );
  }

  /**
   * Queries Migration 016 security_invoker canonical views inside an RLS-bound tenant transaction
   * to provide unified Track A + Track B operational posture counts.
   */
  public async getCanonicalDomainCounts(
    tenantKey: string,
    roleContext?: string,
  ): Promise<CanonicalDomainCounts> {
    return this.runInTenantScope(
      tenantKey,
      async (client) => {
        const result = await client.query<{
          events_count: string | number;
          alerts_count: string | number;
          rules_count: string | number;
          incidents_count: string | number;
          evidence_count: string | number;
          approvals_count: string | number;
        }>(
          `SELECT
             (SELECT COUNT(*) FROM soc.v_canonical_security_events) AS events_count,
             (SELECT COUNT(*) FROM soc.v_canonical_security_alerts) AS alerts_count,
             (SELECT COUNT(*) FROM soc.v_canonical_detection_rules) AS rules_count,
             (SELECT COUNT(*) FROM soc.v_canonical_incidents) AS incidents_count,
             (SELECT COUNT(*) FROM soc.v_canonical_evidence_records) AS evidence_count,
             (SELECT COUNT(*) FROM soc.v_canonical_approvals) AS approvals_count`,
          [],
        );
        const row = result.rows[0];
        return {
          events: Number(row?.events_count ?? 0),
          alerts: Number(row?.alerts_count ?? 0),
          rules: Number(row?.rules_count ?? 0),
          incidents: Number(row?.incidents_count ?? 0),
          evidenceRecords: Number(row?.evidence_count ?? 0),
          approvals: Number(row?.approvals_count ?? 0),
        };
      },
      { roleContext },
    );
  }
}

export const domainStateRepository = new DomainStateRepository();
