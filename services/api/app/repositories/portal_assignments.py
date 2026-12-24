from __future__ import annotations

import hashlib
import json
import re
import threading
import uuid
from datetime import datetime, timezone
from typing import Any, Callable

PORTAL_AUDIT_GENESIS_HASH = "0" * 64
_ASSIGNMENT_TENANT_RE = re.compile(r"^(\*|[a-zA-Z0-9_-]{3,128})$")
_UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)


def compute_portal_assignment_audit_hash(
    *,
    prev_hash: str,
    event_id: str,
    event_type: str,
    actor_sub: str,
    target_sub: str,
    tenant_key: str,
    portal_id: str,
    detail: str,
    occurred_at_iso: str,
) -> str:
    canonical = json.dumps(
        {
            "prev_hash": prev_hash,
            "id": event_id,
            "event_type": event_type,
            "actor_uid": actor_sub,
            "target_uid": target_sub,
            "tenant_key": tenant_key,
            "portal_id": portal_id,
            "detail": detail,
            "occurred_at_iso": occurred_at_iso,
        },
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


class PostgresPortalAssignmentStore:
    """
    PostgreSQL repository backing Migration 018 (`soc.portal_assignments` and
    `soc.portal_assignment_audit_events`) for Track A HA FastAPI replicas.
    Enforces parameterized SQL, transaction-local RLS GUC binding, and
    hash-chained append-only audit logs.
    """

    def __init__(
        self,
        database_url: str,
        *,
        min_size: int = 1,
        max_size: int = 10,
        statement_timeout_ms: int = 10000,
        connect_fn: Callable[[], Any] | None = None,
    ) -> None:
        if not database_url and connect_fn is None:
            raise ValueError("GOVSHIELD_DATABASE_URL is required for PostgresPortalAssignmentStore.")
        self._database_url = database_url
        self._min_size = max(1, min_size)
        self._max_size = max(self._min_size, max_size)
        self._statement_timeout_ms = max(1000, statement_timeout_ms)
        self._connect_fn = connect_fn
        self._pool: Any = None
        self._pool_lock = threading.Lock()

    def _get_pool(self) -> Any:
        if self._pool is not None:
            return self._pool
        with self._pool_lock:
            if self._pool is not None:
                return self._pool
            try:
                from psycopg_pool import ConnectionPool  # type: ignore

                self._pool = ConnectionPool(
                    conninfo=self._database_url,
                    min_size=self._min_size,
                    max_size=self._max_size,
                    kwargs={
                        "connect_timeout": 5,
                        "options": f"-c statement_timeout={self._statement_timeout_ms}",
                    },
                    open=True,
                )
            except ImportError:
                self._pool = False
        return self._pool

    def _connect(self) -> Any:
        if self._connect_fn is not None:
            return self._connect_fn()
        pool = self._get_pool()
        if pool:
            return pool.connection()
        import psycopg  # type: ignore

        return psycopg.connect(
            self._database_url,
            connect_timeout=5,
            options=f"-c statement_timeout={self._statement_timeout_ms}",
        )

    def _bind_rls(self, cur: Any, *, tenant_key: str, role_context: str | None = None) -> None:
        clean_tenant = (tenant_key or "*").strip()
        if not _ASSIGNMENT_TENANT_RE.match(clean_tenant):
            raise ValueError(f"Invalid tenant_key '{tenant_key}' blocked before RLS query.")
        scope_key = "platform_global" if clean_tenant == "*" else clean_tenant
        if clean_tenant == "*" and role_context != "platform_superadmin":
            raise PermissionError("Platform-wide portal assignment scope (*) requires platform_superadmin RLS context.")
        cur.execute("SELECT set_config('app.current_tenant_key', %s, true)", (scope_key,))
        if _UUID_RE.match(clean_tenant):
            cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (clean_tenant,))
        else:
            cur.execute("SELECT set_config('app.current_tenant_id', '', true)")
        if role_context:
            cur.execute("SELECT set_config('app.current_role', %s, true)", (role_context,))

    def _append_audit_in_tx(
        self,
        cur: Any,
        *,
        event_id: str,
        event_type: str,
        actor_sub: str,
        target_sub: str,
        tenant_key: str,
        portal_id: str,
        detail: str,
        occurred_at_iso: str,
    ) -> dict[str, Any]:
        cur.execute(
            """
            SELECT entry_hash
            FROM soc.portal_assignment_audit_events
            ORDER BY occurred_at DESC, id DESC
            LIMIT 1
            """
        )
        row = cur.fetchone()
        prev_hash = str(row[0]) if row and row[0] else PORTAL_AUDIT_GENESIS_HASH
        entry_hash = compute_portal_assignment_audit_hash(
            prev_hash=prev_hash,
            event_id=event_id,
            event_type=event_type,
            actor_sub=actor_sub,
            target_sub=target_sub,
            tenant_key=tenant_key,
            portal_id=portal_id,
            detail=detail,
            occurred_at_iso=occurred_at_iso,
        )
        cur.execute(
            """
            INSERT INTO soc.portal_assignment_audit_events (
                id, occurred_at, event_type, actor_uid, target_uid,
                tenant_key, portal_id, detail, prev_hash, entry_hash
            ) VALUES (%s, %s::timestamptz, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                event_id,
                occurred_at_iso,
                event_type,
                actor_sub,
                target_sub,
                tenant_key,
                portal_id,
                detail,
                prev_hash,
                entry_hash,
            ),
        )
        return {
            "id": event_id,
            "event_type": event_type,
            "actor_sub": actor_sub,
            "target_sub": target_sub,
            "tenant_id": tenant_key,
            "portal_id": portal_id,
            "detail": detail,
            "prev_hash": prev_hash,
            "entry_hash": entry_hash,
            "timestamp_iso": occurred_at_iso,
        }

    @staticmethod
    def _row_to_assignment_dict(row: tuple[Any, ...]) -> dict[str, Any]:
        granted_at = row[11]
        expires_at = row[12]
        revoked_at = row[14]
        return {
            "id": str(row[0]),
            "sub": str(row[1]),
            "tenant_id": str(row[2]),
            "portal_id": str(row[3]),
            "authorized_modules": tuple(row[4] or ()),
            "scope_type": str(row[5]),
            "status": str(row[6]),
            "granted_by_sub": str(row[7]),
            "approved_by_sub": str(row[8]) if row[8] else None,
            "reason": str(row[9]),
            "incident_ticket_ref": str(row[10]) if row[10] else None,
            "granted_at_iso": granted_at.isoformat() if hasattr(granted_at, "isoformat") else str(granted_at),
            "expires_at_iso": expires_at.isoformat() if expires_at and hasattr(expires_at, "isoformat") else (str(expires_at) if expires_at else None),
            "revoked_by_sub": str(row[13]) if row[13] else None,
            "revoked_at_iso": revoked_at.isoformat() if revoked_at and hasattr(revoked_at, "isoformat") else (str(revoked_at) if revoked_at else None),
            "revoke_reason": str(row[15]) if row[15] else None,
        }

    def list_assignments(
        self,
        *,
        sub: str | None = None,
        tenant_id: str | None = None,
        portal_id: str | None = None,
        role_context: str | None = "platform_superadmin",
    ) -> list[dict[str, Any]]:
        scope_tenant = (tenant_id or "*").strip()
        with self._connect() as conn:
            with conn.cursor() as cur:
                self._bind_rls(cur, tenant_key=scope_tenant, role_context=role_context)
                clauses: list[str] = []
                params: list[Any] = []
                if sub:
                    clauses.append("uid = %s")
                    params.append(sub.strip())
                if tenant_id and tenant_id.strip() != "*":
                    clauses.append("(tenant_key = %s OR tenant_key = '*')")
                    params.append(tenant_id.strip())
                if portal_id:
                    clauses.append("portal_id = %s")
                    params.append(portal_id)
                where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
                cur.execute(
                    f"""
                    SELECT id, uid, tenant_key, portal_id, authorized_modules, scope_type,
                           status, granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                           granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason
                    FROM soc.portal_assignments
                    {where_sql}
                    ORDER BY granted_at DESC
                    """,
                    tuple(params),
                )
                return [self._row_to_assignment_dict(r) for r in cur.fetchall()]

    def create_and_supersede(
        self,
        *,
        assignment: dict[str, Any],
        event_id: str,
        role_context: str = "platform_superadmin",
    ) -> dict[str, Any]:
        tenant_key = str(assignment["tenant_id"]).strip() or "*"
        tenant_uuid = tenant_key if _UUID_RE.match(tenant_key) else None
        with self._connect() as conn:
            with conn.cursor() as cur:
                self._bind_rls(cur, tenant_key=tenant_key, role_context=role_context)
                cur.execute(
                    """
                    UPDATE soc.portal_assignments
                    SET status = 'REVOKED',
                        revoked_by_uid = %s,
                        revoked_at = %s::timestamptz,
                        revoke_reason = 'Superseded by updated portal assignment',
                        updated_at = NOW()
                    WHERE uid = %s AND tenant_key = %s AND portal_id = %s AND status = 'ACTIVE'
                    """,
                    (
                        assignment["granted_by_sub"],
                        assignment["granted_at_iso"],
                        assignment["sub"],
                        tenant_key,
                        assignment["portal_id"],
                    ),
                )
                cur.execute(
                    """
                    INSERT INTO soc.portal_assignments (
                        id, uid, tenant_key, tenant_id, portal_id, authorized_modules,
                        scope_type, status, granted_by_uid, approved_by_uid, reason,
                        incident_ticket_ref, granted_at, expires_at, updated_at
                    ) VALUES (
                        %s, %s, %s, %s::uuid, %s, %s::text[],
                        %s, %s, %s, %s, %s,
                        %s, %s::timestamptz, %s::timestamptz, NOW()
                    )
                    """,
                    (
                        assignment["id"],
                        assignment["sub"],
                        tenant_key,
                        tenant_uuid,
                        assignment["portal_id"],
                        list(assignment["authorized_modules"]),
                        assignment["scope_type"],
                        assignment["status"],
                        assignment["granted_by_sub"],
                        assignment.get("approved_by_sub") or assignment["granted_by_sub"],
                        assignment["reason"],
                        assignment.get("incident_ticket_ref"),
                        assignment["granted_at_iso"],
                        assignment.get("expires_at_iso"),
                    ),
                )
                event_type = (
                    "PORTAL_EMERGENCY_ASSIGNED"
                    if assignment["scope_type"] == "EMERGENCY"
                    else "PORTAL_ASSIGNED"
                )
                self._append_audit_in_tx(
                    cur,
                    event_id=event_id,
                    event_type=event_type,
                    actor_sub=assignment["granted_by_sub"],
                    target_sub=assignment["sub"],
                    tenant_key=tenant_key,
                    portal_id=assignment["portal_id"],
                    detail=(
                        f"Assigned portal '{assignment['portal_id']}' "
                        f"({assignment['scope_type']}, modules=[{', '.join(assignment['authorized_modules'])}]): "
                        f"{assignment['reason']}"
                    ),
                    occurred_at_iso=assignment["granted_at_iso"],
                )
        return assignment

    def revoke(
        self,
        *,
        assignment_id: str,
        tenant_key: str,
        revoked_by_sub: str,
        revoked_at_iso: str,
        reason: str,
        event_id: str,
        role_context: str = "platform_superadmin",
    ) -> dict[str, Any] | None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                self._bind_rls(cur, tenant_key=tenant_key, role_context=role_context)
                cur.execute(
                    """
                    UPDATE soc.portal_assignments
                    SET status = 'REVOKED',
                        revoked_by_uid = %s,
                        revoked_at = %s::timestamptz,
                        revoke_reason = %s,
                        updated_at = NOW()
                    WHERE id = %s
                    RETURNING id, uid, tenant_key, portal_id, authorized_modules, scope_type,
                              status, granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                              granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason
                    """,
                    (revoked_by_sub, revoked_at_iso, reason, assignment_id),
                )
                row = cur.fetchone()
                if not row:
                    return None
                mapped = self._row_to_assignment_dict(row)
                self._append_audit_in_tx(
                    cur,
                    event_id=event_id,
                    event_type="PORTAL_REVOKED",
                    actor_sub=revoked_by_sub,
                    target_sub=mapped["sub"],
                    tenant_key=mapped["tenant_id"],
                    portal_id=mapped["portal_id"],
                    detail=f"Revoked portal '{mapped['portal_id']}' assignment {assignment_id}: {reason}",
                    occurred_at_iso=revoked_at_iso,
                )
                return mapped

    def renew(
        self,
        *,
        assignment_id: str,
        tenant_key: str,
        renewed_by_sub: str,
        renewed_at_iso: str,
        next_expires_at_iso: str,
        reason: str,
        event_id: str,
        role_context: str = "platform_superadmin",
    ) -> dict[str, Any] | None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                self._bind_rls(cur, tenant_key=tenant_key, role_context=role_context)
                cur.execute(
                    """
                    UPDATE soc.portal_assignments
                    SET status = 'ACTIVE',
                        expires_at = %s::timestamptz,
                        approved_by_uid = %s,
                        reason = %s,
                        updated_at = NOW()
                    WHERE id = %s AND status <> 'REVOKED'
                    RETURNING id, uid, tenant_key, portal_id, authorized_modules, scope_type,
                              status, granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                              granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason
                    """,
                    (next_expires_at_iso, renewed_by_sub, reason, assignment_id),
                )
                row = cur.fetchone()
                if not row:
                    return None
                mapped = self._row_to_assignment_dict(row)
                self._append_audit_in_tx(
                    cur,
                    event_id=event_id,
                    event_type="PORTAL_ASSIGNED",
                    actor_sub=renewed_by_sub,
                    target_sub=mapped["sub"],
                    tenant_key=mapped["tenant_id"],
                    portal_id=mapped["portal_id"],
                    detail=(
                        f"Renewed portal '{mapped['portal_id']}' assignment {assignment_id} "
                        f"until {next_expires_at_iso}: {reason}"
                    ),
                    occurred_at_iso=renewed_at_iso,
                )
                return mapped

    def expire_stale(self, now_iso: str | None = None) -> list[dict[str, Any]]:
        effective_iso = now_iso or datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            with conn.cursor() as cur:
                self._bind_rls(cur, tenant_key="*", role_context="platform_superadmin")
                cur.execute(
                    """
                    UPDATE soc.portal_assignments
                    SET status = 'EXPIRED',
                        updated_at = NOW()
                    WHERE status = 'ACTIVE'
                      AND expires_at IS NOT NULL
                      AND expires_at <= %s::timestamptz
                    RETURNING id, uid, tenant_key, portal_id, authorized_modules, scope_type,
                              status, granted_by_uid, approved_by_uid, reason, incident_ticket_ref,
                              granted_at, expires_at, revoked_by_uid, revoked_at, revoke_reason
                    """,
                    (effective_iso,),
                )
                expired = [self._row_to_assignment_dict(r) for r in cur.fetchall()]
                for rec in expired:
                    self._append_audit_in_tx(
                        cur,
                        event_id=f"paud-{uuid.uuid4().hex[:12]}",
                        event_type="PORTAL_EXPIRED",
                        actor_sub="system-ttl-enforcer",
                        target_sub=rec["sub"],
                        tenant_key=rec["tenant_id"],
                        portal_id=rec["portal_id"],
                        detail=(
                            f"Portal assignment {rec['id']} ({rec['portal_id']}) "
                            f"expired at {rec.get('expires_at_iso') or effective_iso}"
                        ),
                        occurred_at_iso=effective_iso,
                    )
                return expired

    def record_audit_event(
        self,
        *,
        event_id: str,
        event_type: str,
        actor_sub: str,
        target_sub: str,
        tenant_key: str,
        portal_id: str,
        detail: str,
        occurred_at_iso: str | None = None,
    ) -> dict[str, Any]:
        ts = occurred_at_iso or datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            with conn.cursor() as cur:
                self._bind_rls(cur, tenant_key=tenant_key or "*", role_context="platform_superadmin")
                return self._append_audit_in_tx(
                    cur,
                    event_id=event_id,
                    event_type=event_type,
                    actor_sub=actor_sub,
                    target_sub=target_sub,
                    tenant_key=tenant_key or "*",
                    portal_id=portal_id,
                    detail=detail,
                    occurred_at_iso=ts,
                )

    def list_audit_events(self, limit: int = 100) -> list[dict[str, Any]]:
        safe_limit = max(1, min(int(limit), 500))
        with self._connect() as conn:
            with conn.cursor() as cur:
                self._bind_rls(cur, tenant_key="*", role_context="platform_superadmin")
                cur.execute(
                    """
                    SELECT id, occurred_at, event_type, actor_uid, target_uid,
                           tenant_key, portal_id, detail, prev_hash, entry_hash
                    FROM soc.portal_assignment_audit_events
                    ORDER BY occurred_at DESC, id DESC
                    LIMIT %s
                    """,
                    (safe_limit,),
                )
                return [
                    {
                        "id": str(r[0]),
                        "timestamp_iso": r[1].isoformat() if hasattr(r[1], "isoformat") else str(r[1]),
                        "event_type": str(r[2]),
                        "actor_sub": str(r[3]),
                        "target_sub": str(r[4]),
                        "tenant_id": str(r[5]),
                        "portal_id": str(r[6]),
                        "detail": str(r[7]),
                        "prev_hash": str(r[8]),
                        "entry_hash": str(r[9]),
                    }
                    for r in cur.fetchall()
                ]

    def close(self) -> None:
        with self._pool_lock:
            if self._pool and hasattr(self._pool, "close"):
                self._pool.close()
            self._pool = None
