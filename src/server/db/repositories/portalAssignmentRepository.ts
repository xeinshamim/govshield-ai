import crypto from 'crypto';
import type { QueryResultRow } from 'pg';
import {
  BaseTenantRepository,
  type QueryExecutorLike,
  type TenantTransactionRunnerLike,
} from './baseTenantRepository.ts';
import type {
  PortalAssignment,
  PortalAssignmentScope,
  PortalAssignmentStatus,
  PortalId,
} from '../../../shared/portalAccess.ts';

export type PortalAssignmentAuditEventType =
  | 'PORTAL_ASSIGNED'
  | 'PORTAL_REVOKED'
  | 'PORTAL_EXPIRED'
  | 'PORTAL_EMERGENCY_ASSIGNED'
  | 'PORTAL_ACCESS_DENIED';

export interface PortalAssignmentAuditRow {
  id: string;
  occurredAtIso: string;
  eventType: PortalAssignmentAuditEventType;
  actorUid: string;
  targetUid: string;
  tenantKey: string;
  portalId: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

interface PortalAssignmentDbRow extends QueryResultRow {
  id: string;
  uid: string;
  tenant_key: string;
  portal_id: PortalId;
  authorized_modules: string[] | null;
  scope_type: PortalAssignmentScope;
  status: PortalAssignmentStatus;
  granted_by_uid: string;
  approved_by_uid: string | null;
  reason: string;
  incident_ticket_ref: string | null;
  granted_at: string | Date;
  expires_at: string | Date | null;
  revoked_by_uid: string | null;
  revoked_at: string | Date | null;
  revoke_reason: string | null;
}

interface PortalAuditDbRow extends QueryResultRow {
  id: string;
  occurred_at: string | Date;
  event_type: PortalAssignmentAuditEventType;
  actor_uid: string;
  target_uid: string;
  tenant_key: string;
  portal_id: string;
  detail: string;
  prev_hash: string;
  entry_hash: string;
}

export const PORTAL_AUDIT_GENESIS_HASH = '0'.repeat(64);
const ASSIGNMENT_TENANT_KEY_PATTERN = /^(\*|[a-zA-Z0-9_-]{3,128})$/;

function toIsoString(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function computePortalAuditEntryHash(input: {
  prevHash: string;
  id: string;
  eventType: PortalAssignmentAuditEventType;
  actorUid: string;
  targetUid: string;
  tenantKey: string;
  portalId: string;
  detail: string;
  occurredAtIso: string;
}): string {
  const canonical = JSON.stringify({
    prevHash: input.prevHash,
    id: input.id,
    eventType: input.eventType,
    actorUid: input.actorUid,
    targetUid: input.targetUid,
    tenantKey: input.tenantKey,
    portalId: input.portalId,
    detail: input.detail,
    occurredAtIso: input.occurredAtIso,
  });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function mapAssignmentDbRow(row: PortalAssignmentDbRow): PortalAssignment {
  return {
    id: row.id,
    uid: row.uid,
    tenantId: row.tenant_key,
    portalId: row.portal_id,
    authorizedModules: Array.isArray(row.authorized_modules) ? row.authorized_modules : [],
    scopeType: row.scope_type,
    status: row.status,
    grantedByUid: row.granted_by_uid,
    approvedByUid: row.approved_by_uid ?? undefined,
    reason: row.reason,
    incidentTicketRef: row.incident_ticket_ref ?? undefined,
    grantedAtIso: toIsoString(row.granted_at),
    expiresAtIso: row.expires_at ? toIsoString(row.expires_at) : undefined,
    revokedByUid: row.revoked_by_uid ?? undefined,
    revokedAtIso: row.revoked_at ? toIsoString(row.revoked_at) : undefined,
    revokeReason: row.revoke_reason ?? undefined,
  };
}

/**
 * Parameterized PostgreSQL repository for Migration 018 (`soc.portal_assignments`
 * and `soc.portal_assignment_audit_events`), enforcing transaction-local RLS GUC
 * binding and append-only SHA-256 hash-chained audit logging.
 */
export class PortalAssignmentRepository extends BaseTenantRepository {
  constructor(runner?: TenantTransactionRunnerLike) {
    super(runner);
  }

  private assertValidAssignmentTenantKey(tenantKey: string): string {
    const normalized = tenantKey.trim();
    if (!ASSIGNMENT_TENANT_KEY_PATTERN.test(normalized)) {
      throw new Error(`Invalid portal assignment tenant key '${tenantKey}'.`);
    }
    return normalized;
  }

  private resolveTransactionScopeKey(tenantKey: string, roleContext?: string): string {
    const valid = this.assertValidAssignmentTenantKey(tenantKey);
    if (valid === '*') {
      if (roleContext !== 'platform_superadmin') {
        throw new Error(
          'Platform-wide portal assignment scope (*) requires platform_superadmin RLS context.',
        );
      }
      return 'platform_global';
    }
    return valid;
  }

  private async appendAuditInsideTx(
    client: QueryExecutorLike,
    params: {
      id: string;
      eventType: PortalAssignmentAuditEventType;
      actorUid: string;
      targetUid: string;
      tenantKey: string;
      portalId: string;
      detail: string;
      occurredAtIso: string;
    },
  ): Promise<PortalAssignmentAuditRow> {
    const prevResult = await client.query<{ entry_hash: string }>(
      `SELECT entry_hash
       FROM soc.portal_assignment_audit_events
       ORDER BY occurred_at DESC, id DESC
       LIMIT 1`,
      [],
    );
    const prevHash = prevResult.rows[0]?.entry_hash || PORTAL_AUDIT_GENESIS_HASH;
    const entryHash = computePortalAuditEntryHash({
      prevHash,
      id: params.id,
      eventType: params.eventType,
      actorUid: params.actorUid,
      targetUid: params.targetUid,
      tenantKey: params.tenantKey,
      portalId: params.portalId,
      detail: params.detail,
      occurredAtIso: params.occurredAtIso,
    });

    await client.query(
      `INSERT INTO soc.portal_assignment_audit_events (
          id, occurred_at, event_type, actor_uid, target_uid, tenant_key, portal_id, detail, prev_hash, entry_hash
       ) VALUES ($1, $2::timestamptz, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        params.id,
        params.occurredAtIso,
        params.eventType,
        params.actorUid,
        params.targetUid,
        params.tenantKey,
        params.portalId,
        params.detail,
        prevHash,
        entryHash,
      ],
    );

    return {
      id: params.id,
      occurredAtIso: params.occurredAtIso,
      eventType: params.eventType,
      actorUid: params.actorUid,
      targetUid: params.targetUid,
      tenantKey: params.tenantKey,
      portalId: params.portalId,
      detail: params.detail,
      prevHash,
      entryHash,
    };
  }

  public async listAssignments(filters?: {
    uid?: string;
    tenantKey?: string;
    portalId?: PortalId;
    status?: PortalAssignmentStatus;
    roleContext?: string;
  }): Promise<PortalAssignment[]> {
    const scopeTenant = filters?.tenantKey?.trim() || '*';
    const roleContext = filters?.roleContext ?? (scopeTenant === '*' ? 'platform_superadmin' : undefined);
    const txScope = this.resolveTransactionScopeKey(scopeTenant, roleContext);

    return this.runInTenantScope(
      txScope,
      async (client) => {
        const clauses: string[] = [];
        const params: unknown[] = [];

        if (filters?.uid) {
          params.push(filters.uid.trim());
          clauses.push(`uid = $${params.length}`);
        }
        if (filters?.tenantKey && filters.tenantKey.trim() !== '*') {
          params.push(filters.tenantKey.trim());
          clauses.push(`(tenant_key = $${params.length} OR tenant_key = '*')`);
        }
        if (filters?.portalId) {
          params.push(filters.portalId);
          clauses.push(`portal_id = $${params.length}`);
        }
        if (filters?.status) {
          params.push(filters.status);
          clauses.push(`status = $${params.length}`);
        }

        const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
        const res = await client.query<PortalAssignmentDbRow>(
          `SELECT id, uid, tenant_key, portal_id, authorized_modules, scope_type, status,
                  granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                  granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason
           FROM soc.portal_assignments
           ${whereSql}
           ORDER BY granted_at DESC`,
          params,
        );
        return res.rows.map(mapAssignmentDbRow);
      },
      { roleContext },
    );
  }

  public async createAndSupersedeAssignment(
    record: PortalAssignment,
    auditId: string,
    roleContext: string = 'platform_superadmin',
  ): Promise<PortalAssignment> {
    const validTenantKey = this.assertValidAssignmentTenantKey(record.tenantId);
    const txScope = this.resolveTransactionScopeKey(validTenantKey, roleContext);
    const tenantUuid = this.parseOptionalTenantUuid(validTenantKey);

    return this.runInTenantScope(
      txScope,
      async (client) => {
        await client.query(
          `UPDATE soc.portal_assignments
           SET status = 'REVOKED',
               revoked_by_uid = $4,
               revoked_at = $5::timestamptz,
               revoke_reason = 'Superseded by updated portal assignment',
               updated_at = NOW()
           WHERE uid = $1
             AND tenant_key = $2
             AND portal_id = $3
             AND status = 'ACTIVE'`,
          [record.uid, validTenantKey, record.portalId, record.grantedByUid, record.grantedAtIso],
        );

        const inserted = await client.query<PortalAssignmentDbRow>(
          `INSERT INTO soc.portal_assignments (
              id, uid, tenant_key, tenant_id, portal_id, authorized_modules,
              scope_type, status, granted_by_uid, approved_by_uid, reason,
              incident_ticket_ref, granted_at, expires_at, updated_at
           ) VALUES (
              $1, $2, $3, $4, $5, $6::text[],
              $7, $8, $9, $10, $11,
              $12, $13::timestamptz, $14::timestamptz, NOW()
           )
           RETURNING id, uid, tenant_key, portal_id, authorized_modules, scope_type, status,
                     granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                     granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason`,
          [
            record.id,
            record.uid,
            validTenantKey,
            tenantUuid,
            record.portalId,
            record.authorizedModules,
            record.scopeType,
            record.status,
            record.grantedByUid,
            record.approvedByUid ?? record.grantedByUid,
            record.reason,
            record.incidentTicketRef ?? null,
            record.grantedAtIso,
            record.expiresAtIso ?? null,
          ],
        );

        await this.appendAuditInsideTx(client, {
          id: auditId,
          eventType:
            record.scopeType === 'EMERGENCY' ? 'PORTAL_EMERGENCY_ASSIGNED' : 'PORTAL_ASSIGNED',
          actorUid: record.grantedByUid,
          targetUid: record.uid,
          tenantKey: validTenantKey,
          portalId: record.portalId,
          detail: `Assigned portal '${record.portalId}' (${record.scopeType}, modules=[${record.authorizedModules.join(', ')}]): ${record.reason}`,
          occurredAtIso: record.grantedAtIso,
        });

        return inserted.rows[0] ? mapAssignmentDbRow(inserted.rows[0]) : record;
      },
      { roleContext },
    );
  }

  public async revokeAssignment(params: {
    assignmentId: string;
    tenantKey: string;
    revokedByUid: string;
    revokedAtIso: string;
    revokeReason: string;
    auditId: string;
    roleContext?: string;
  }): Promise<PortalAssignment | null> {
    const roleContext = params.roleContext ?? 'platform_superadmin';
    const validTenantKey = this.assertValidAssignmentTenantKey(params.tenantKey);
    const txScope = this.resolveTransactionScopeKey(validTenantKey, roleContext);

    return this.runInTenantScope(
      txScope,
      async (client) => {
        const res = await client.query<PortalAssignmentDbRow>(
          `UPDATE soc.portal_assignments
           SET status = 'REVOKED',
               revoked_by_uid = $2,
               revoked_at = $3::timestamptz,
               revoke_reason = $4,
               updated_at = NOW()
           WHERE id = $1
           RETURNING id, uid, tenant_key, portal_id, authorized_modules, scope_type, status,
                     granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                     granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason`,
          [
            params.assignmentId,
            params.revokedByUid,
            params.revokedAtIso,
            params.revokeReason,
          ],
        );
        const row = res.rows[0];
        if (!row) {
          return null;
        }
        await this.appendAuditInsideTx(client, {
          id: params.auditId,
          eventType: 'PORTAL_REVOKED',
          actorUid: params.revokedByUid,
          targetUid: row.uid,
          tenantKey: row.tenant_key,
          portalId: row.portal_id,
          detail: `Revoked portal '${row.portal_id}' assignment ${row.id}: ${params.revokeReason}`,
          occurredAtIso: params.revokedAtIso,
        });
        return mapAssignmentDbRow(row);
      },
      { roleContext },
    );
  }

  public async renewAssignment(params: {
    assignmentId: string;
    tenantKey: string;
    renewedByUid: string;
    renewedAtIso: string;
    nextExpiresAtIso: string;
    reason: string;
    auditId: string;
    roleContext?: string;
  }): Promise<PortalAssignment | null> {
    const roleContext = params.roleContext ?? 'platform_superadmin';
    const validTenantKey = this.assertValidAssignmentTenantKey(params.tenantKey);
    const txScope = this.resolveTransactionScopeKey(validTenantKey, roleContext);

    return this.runInTenantScope(
      txScope,
      async (client) => {
        const res = await client.query<PortalAssignmentDbRow>(
          `UPDATE soc.portal_assignments
           SET status = 'ACTIVE',
               expires_at = $2::timestamptz,
               approved_by_uid = $3,
               reason = $4,
               updated_at = NOW()
           WHERE id = $1
             AND status <> 'REVOKED'
           RETURNING id, uid, tenant_key, portal_id, authorized_modules, scope_type, status,
                     granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                     granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason`,
          [params.assignmentId, params.nextExpiresAtIso, params.renewedByUid, params.reason],
        );
        const row = res.rows[0];
        if (!row) {
          return null;
        }
        await this.appendAuditInsideTx(client, {
          id: params.auditId,
          eventType: 'PORTAL_ASSIGNED',
          actorUid: params.renewedByUid,
          targetUid: row.uid,
          tenantKey: row.tenant_key,
          portalId: row.portal_id,
          detail: `Renewed portal '${row.portal_id}' assignment ${row.id} until ${params.nextExpiresAtIso}: ${params.reason}`,
          occurredAtIso: params.renewedAtIso,
        });
        return mapAssignmentDbRow(row);
      },
      { roleContext },
    );
  }

  public async expireStaleAssignments(
    nowIso: string = new Date().toISOString(),
    roleContext: string = 'platform_superadmin',
  ): Promise<PortalAssignment[]> {
    return this.runInTenantScope(
      'platform_global',
      async (client) => {
        const res = await client.query<PortalAssignmentDbRow>(
          `UPDATE soc.portal_assignments
           SET status = 'EXPIRED',
               updated_at = NOW()
           WHERE status = 'ACTIVE'
             AND expires_at IS NOT NULL
             AND expires_at <= $1::timestamptz
           RETURNING id, uid, tenant_key, portal_id, authorized_modules, scope_type, status,
                     granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                     granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason`,
          [nowIso],
        );
        const expired = res.rows.map(mapAssignmentDbRow);
        for (const item of expired) {
          await this.appendAuditInsideTx(client, {
            id: `paud-${crypto.randomUUID().slice(0, 12)}`,
            eventType: 'PORTAL_EXPIRED',
            actorUid: 'system-ttl-enforcer',
            targetUid: item.uid,
            tenantKey: item.tenantId,
            portalId: item.portalId,
            detail: `Portal assignment ${item.id} (${item.portalId}) expired at ${item.expiresAtIso ?? nowIso}`,
            occurredAtIso: nowIso,
          });
        }
        return expired;
      },
      { roleContext },
    );
  }

  public async recordAuditEvent(params: {
    id: string;
    eventType: PortalAssignmentAuditEventType;
    actorUid: string;
    targetUid: string;
    tenantKey: string;
    portalId: string;
    detail: string;
    occurredAtIso?: string;
    roleContext?: string;
  }): Promise<PortalAssignmentAuditRow> {
    const validTenantKey = this.assertValidAssignmentTenantKey(params.tenantKey);
    const roleContext = params.roleContext ?? 'platform_superadmin';
    const txScope = this.resolveTransactionScopeKey(validTenantKey, roleContext);
    return this.runInTenantScope(
      txScope,
      (client) =>
        this.appendAuditInsideTx(client, {
          id: params.id,
          eventType: params.eventType,
          actorUid: params.actorUid,
          targetUid: params.targetUid,
          tenantKey: validTenantKey,
          portalId: params.portalId,
          detail: params.detail,
          occurredAtIso: params.occurredAtIso ?? new Date().toISOString(),
        }),
      { roleContext },
    );
  }

  public async listAuditEvents(
    limit: number = 100,
    tenantKey: string = '*',
    roleContext: string = 'platform_superadmin',
  ): Promise<PortalAssignmentAuditRow[]> {
    const clampedLimit = Math.max(1, Math.min(Math.round(limit), 500));
    const txScope = this.resolveTransactionScopeKey(tenantKey, roleContext);
    return this.runInTenantScope(
      txScope,
      async (client) => {
        const res = await client.query<PortalAuditDbRow>(
          `SELECT id, occurred_at, event_type, actor_uid, target_uid, tenant_key, portal_id, detail, prev_hash, entry_hash
           FROM soc.portal_assignment_audit_events
           ORDER BY occurred_at DESC, id DESC
           LIMIT $1`,
          [clampedLimit],
        );
        return res.rows.map((r) => ({
          id: r.id,
          occurredAtIso: toIsoString(r.occurred_at),
          eventType: r.event_type,
          actorUid: r.actor_uid,
          targetUid: r.target_uid,
          tenantKey: r.tenant_key,
          portalId: r.portal_id,
          detail: r.detail,
          prevHash: r.prev_hash,
          entryHash: r.entry_hash,
        }));
      },
      { roleContext },
    );
  }
}

export const portalAssignmentRepository = new PortalAssignmentRepository();
