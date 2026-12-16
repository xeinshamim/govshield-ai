from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from app.core.security import ActorPrincipal, AuthorizationError

APPROVAL_CATEGORIES = frozenset(
    {"production_deploy", "privileged_operation", "incident_response"}
)
APPROVAL_DECISIONS = frozenset({"approved", "rejected"})


class HumanApprovalRegistry:
    """
    Enforces strict dual-control (four-eyes) human authorization before any
    production deployment, privileged configuration operation, or incident
    response containment action can proceed.
    """

    def __init__(self) -> None:
        self._requests: dict[str, dict[str, dict[str, Any]]] = {}

    def create_request(
        self,
        *,
        tenant_id: str,
        actor: ActorPrincipal,
        category: str,
        action_name: str,
        target_resource: str,
        justification: str,
        ttl_minutes: int = 120,
    ) -> dict[str, Any]:
        norm_cat = (category or "").strip().lower()
        if norm_cat not in APPROVAL_CATEGORIES:
            raise ValueError(
                f"Invalid approval category '{category}'. Allowed: {sorted(APPROVAL_CATEGORIES)}"
            )
        clean_action = (action_name or "").strip()
        clean_target = (target_resource or "").strip()
        clean_reason = (justification or "").strip()
        if not clean_action or len(clean_action) > 80:
            raise ValueError("action_name must be 1-80 characters.")
        if not clean_target or len(clean_target) > 160:
            raise ValueError("target_resource must be 1-160 characters.")
        if len(clean_reason) < 8 or len(clean_reason) > 500:
            raise ValueError("justification must be 8-500 characters.")
        if ttl_minutes < 5 or ttl_minutes > 1440:
            raise ValueError("ttl_minutes must be between 5 and 1440.")

        now = datetime.now(timezone.utc)
        approval_id = str(uuid.uuid4())
        record = {
            "approval_id": approval_id,
            "tenant_id": tenant_id,
            "category": norm_cat,
            "action_name": clean_action,
            "target_resource": clean_target,
            "justification": clean_reason,
            "status": "pending",
            "requested_by_sub": actor.sub,
            "requested_by_role": actor.role,
            "created_at": now.isoformat(),
            "expires_at": (now + timedelta(minutes=ttl_minutes)).isoformat(),
            "decided_by_sub": None,
            "decided_by_role": None,
            "decision_note": None,
            "decided_at": None,
            "executed_at": None,
        }
        tenant_bucket = self._requests.setdefault(tenant_id, {})
        tenant_bucket[approval_id] = record
        return dict(record)

    def decide_request(
        self,
        *,
        tenant_id: str,
        approval_id: str,
        approver: ActorPrincipal,
        decision: str,
        note: str = "",
        now_utc: datetime | None = None,
    ) -> dict[str, Any]:
        norm_decision = (decision or "").strip().lower()
        if norm_decision not in APPROVAL_DECISIONS:
            raise ValueError(
                f"Invalid decision '{decision}'. Allowed: {sorted(APPROVAL_DECISIONS)}"
            )

        tenant_bucket = self._requests.get(tenant_id, {})
        record = tenant_bucket.get(approval_id)
        if record is None:
            raise KeyError(f"Approval request '{approval_id}' not found in tenant scope.")

        if record["status"] != "pending":
            raise ValueError(
                f"Approval request '{approval_id}' is already finalized as '{record['status']}'."
            )

        now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)
        expires_at = datetime.fromisoformat(record["expires_at"])
        if now >= expires_at:
            record["status"] = "expired"
            raise ValueError(f"Approval request '{approval_id}' has expired.")

        if norm_decision == "approved" and approver.sub == record["requested_by_sub"]:
            raise AuthorizationError(
                "Four-eyes human approval policy prohibits self-approval by the original requester."
            )

        record["status"] = norm_decision
        record["decided_by_sub"] = approver.sub
        record["decided_by_role"] = approver.role
        record["decision_note"] = (note or "").strip()[:500]
        record["decided_at"] = now.isoformat()
        return dict(record)

    def consume_approved_execution(
        self,
        *,
        tenant_id: str,
        approval_id: str,
        expected_category: str,
        now_utc: datetime | None = None,
    ) -> dict[str, Any]:
        tenant_bucket = self._requests.get(tenant_id, {})
        record = tenant_bucket.get(approval_id)
        if record is None:
            raise AuthorizationError(
                f"Human approval '{approval_id}' not found; privileged/response execution blocked."
            )
        if record["category"] != expected_category:
            raise AuthorizationError(
                f"Approval '{approval_id}' category '{record['category']}' does not authorize '{expected_category}'."
            )
        if record["status"] != "approved":
            raise AuthorizationError(
                f"Human approval required before execution (current status='{record['status']}')."
            )
        if record["executed_at"] is not None:
            raise ValueError(f"Approval '{approval_id}' has already been consumed.")

        now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)
        expires_at = datetime.fromisoformat(record["expires_at"])
        if now >= expires_at:
            record["status"] = "expired"
            raise AuthorizationError(
                f"Approval '{approval_id}' expired before execution."
            )

        record["executed_at"] = now.isoformat()
        return dict(record)

    def list_requests(self, tenant_id: str) -> list[dict[str, Any]]:
        return [dict(r) for r in self._requests.get(tenant_id, {}).values()]

    def close(self) -> None:
        return None


class PostgresHumanApprovalRegistry:
    """
    PostgreSQL-backed four-eyes dual-control approval registry for HA deployments.
    Uses pooled connections (psycopg_pool), row-level locking (FOR UPDATE), and
    per-transaction RLS isolation so all API replicas enforce single-use execution
    and separation of duties atomically.
    """

    def __init__(
        self,
        database_url: str,
        min_size: int = 1,
        max_size: int = 10,
        statement_timeout_ms: int = 10000,
    ) -> None:
        if not database_url:
            raise ValueError("GOVSHIELD_DATABASE_URL is required for PostgresHumanApprovalRegistry.")
        self._database_url = database_url
        self._min_size = max(1, min_size)
        self._max_size = max(self._min_size, max_size)
        self._statement_timeout_ms = max(1000, statement_timeout_ms)
        self._pool: Any = None
        self._pool_lock = __import__("threading").Lock()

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
        pool = self._get_pool()
        if pool:
            return pool.connection()
        import psycopg  # type: ignore

        return psycopg.connect(
            self._database_url,
            connect_timeout=5,
            options=f"-c statement_timeout={self._statement_timeout_ms}",
        )

    def close(self) -> None:
        with self._pool_lock:
            if self._pool and hasattr(self._pool, "close"):
                self._pool.close()
            self._pool = None

    def _row_to_dict(self, row: Any) -> dict[str, Any]:
        return {
            "approval_id": str(row[0]),
            "tenant_id": str(row[1]),
            "category": row[2],
            "action_name": row[3],
            "target_resource": row[4],
            "justification": row[5],
            "status": row[6],
            "requested_by_sub": row[7],
            "requested_by_role": row[8],
            "created_at": row[9].isoformat(),
            "expires_at": row[10].isoformat(),
            "decided_by_sub": row[11],
            "decided_by_role": row[12],
            "decision_note": row[13],
            "decided_at": row[14].isoformat() if row[14] is not None else None,
            "executed_at": row[15].isoformat() if row[15] is not None else None,
        }

    def create_request(
        self,
        *,
        tenant_id: str,
        actor: ActorPrincipal,
        category: str,
        action_name: str,
        target_resource: str,
        justification: str,
        ttl_minutes: int = 120,
    ) -> dict[str, Any]:
        norm_cat = (category or "").strip().lower()
        if norm_cat not in APPROVAL_CATEGORIES:
            raise ValueError(
                f"Invalid approval category '{category}'. Allowed: {sorted(APPROVAL_CATEGORIES)}"
            )
        clean_action = (action_name or "").strip()
        clean_target = (target_resource or "").strip()
        clean_reason = (justification or "").strip()
        if not clean_action or len(clean_action) > 80:
            raise ValueError("action_name must be 1-80 characters.")
        if not clean_target or len(clean_target) > 160:
            raise ValueError("target_resource must be 1-160 characters.")
        if len(clean_reason) < 8 or len(clean_reason) > 500:
            raise ValueError("justification must be 8-500 characters.")
        if ttl_minutes < 5 or ttl_minutes > 1440:
            raise ValueError("ttl_minutes must be between 5 and 1440.")

        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(minutes=ttl_minutes)
        approval_id = str(uuid.uuid4())
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    INSERT INTO human_approvals (
                        approval_id, tenant_id, category, action_name, target_resource,
                        justification, status, requested_by_sub, requested_by_role,
                        created_at, expires_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, 'pending', %s, %s, %s, %s)
                    RETURNING approval_id, tenant_id, category, action_name, target_resource,
                              justification, status, requested_by_sub, requested_by_role,
                              created_at, expires_at, decided_by_sub, decided_by_role,
                              decision_note, decided_at, executed_at
                    """,
                    (
                        approval_id,
                        tenant_id,
                        norm_cat,
                        clean_action,
                        clean_target,
                        clean_reason,
                        actor.sub,
                        actor.role,
                        now,
                        expires_at,
                    ),
                )
                return self._row_to_dict(cur.fetchone())

    def decide_request(
        self,
        *,
        tenant_id: str,
        approval_id: str,
        approver: ActorPrincipal,
        decision: str,
        note: str = "",
        now_utc: datetime | None = None,
    ) -> dict[str, Any]:
        norm_decision = (decision or "").strip().lower()
        if norm_decision not in APPROVAL_DECISIONS:
            raise ValueError(
                f"Invalid decision '{decision}'. Allowed: {sorted(APPROVAL_DECISIONS)}"
            )

        now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    SELECT approval_id, tenant_id, category, action_name, target_resource,
                           justification, status, requested_by_sub, requested_by_role,
                           created_at, expires_at, decided_by_sub, decided_by_role,
                           decision_note, decided_at, executed_at
                    FROM human_approvals
                    WHERE approval_id = %s
                    FOR UPDATE
                    """,
                    (approval_id,),
                )
                row = cur.fetchone()
                if row is None:
                    raise KeyError(f"Approval request '{approval_id}' not found in tenant scope.")
                record = self._row_to_dict(row)
                if record["status"] != "pending":
                    raise ValueError(
                        f"Approval request '{approval_id}' is already finalized as '{record['status']}'."
                    )
                if now >= row[10].astimezone(timezone.utc):
                    cur.execute(
                        "UPDATE human_approvals SET status = 'expired' WHERE approval_id = %s",
                        (approval_id,),
                    )
                    raise ValueError(f"Approval request '{approval_id}' has expired.")
                if norm_decision == "approved" and approver.sub == record["requested_by_sub"]:
                    raise AuthorizationError(
                        "Four-eyes human approval policy prohibits self-approval by the original requester."
                    )

                clean_note = (note or "").strip()[:500]
                cur.execute(
                    """
                    UPDATE human_approvals
                    SET status = %s, decided_by_sub = %s, decided_by_role = %s,
                        decision_note = %s, decided_at = %s
                    WHERE approval_id = %s
                    RETURNING approval_id, tenant_id, category, action_name, target_resource,
                              justification, status, requested_by_sub, requested_by_role,
                              created_at, expires_at, decided_by_sub, decided_by_role,
                              decision_note, decided_at, executed_at
                    """,
                    (norm_decision, approver.sub, approver.role, clean_note, now, approval_id),
                )
                return self._row_to_dict(cur.fetchone())

    def consume_approved_execution(
        self,
        *,
        tenant_id: str,
        approval_id: str,
        expected_category: str,
        now_utc: datetime | None = None,
    ) -> dict[str, Any]:
        now = (now_utc or datetime.now(timezone.utc)).astimezone(timezone.utc)
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    SELECT approval_id, tenant_id, category, action_name, target_resource,
                           justification, status, requested_by_sub, requested_by_role,
                           created_at, expires_at, decided_by_sub, decided_by_role,
                           decision_note, decided_at, executed_at
                    FROM human_approvals
                    WHERE approval_id = %s
                    FOR UPDATE
                    """,
                    (approval_id,),
                )
                row = cur.fetchone()
                if row is None:
                    raise AuthorizationError(
                        f"Human approval '{approval_id}' not found; privileged/response execution blocked."
                    )
                if row[2] != expected_category:
                    raise AuthorizationError(
                        f"Approval '{approval_id}' category '{row[2]}' does not authorize '{expected_category}'."
                    )
                if row[6] != "approved":
                    raise AuthorizationError(
                        f"Human approval required before execution (current status='{row[6]}')."
                    )
                if row[15] is not None:
                    raise ValueError(f"Approval '{approval_id}' has already been consumed.")
                if now >= row[10].astimezone(timezone.utc):
                    cur.execute(
                        "UPDATE human_approvals SET status = 'expired' WHERE approval_id = %s",
                        (approval_id,),
                    )
                    raise AuthorizationError(f"Approval '{approval_id}' expired before execution.")

                cur.execute(
                    """
                    UPDATE human_approvals
                    SET executed_at = %s
                    WHERE approval_id = %s
                    RETURNING approval_id, tenant_id, category, action_name, target_resource,
                              justification, status, requested_by_sub, requested_by_role,
                              created_at, expires_at, decided_by_sub, decided_by_role,
                              decision_note, decided_at, executed_at
                    """,
                    (now, approval_id),
                )
                return self._row_to_dict(cur.fetchone())

    def list_requests(self, tenant_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    SELECT approval_id, tenant_id, category, action_name, target_resource,
                           justification, status, requested_by_sub, requested_by_role,
                           created_at, expires_at, decided_by_sub, decided_by_role,
                           decision_note, decided_at, executed_at
                    FROM human_approvals
                    ORDER BY created_at DESC
                    LIMIT 200
                    """
                )
                return [self._row_to_dict(r) for r in cur.fetchall()]

