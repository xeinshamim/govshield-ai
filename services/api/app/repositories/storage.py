from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Protocol

from app.core.security import compute_audit_entry_hash


class SovereignRepository(Protocol):
    def insert_event(self, tenant_id: str, event: dict[str, Any]) -> bool:
        """Persist event idempotently. Returns False if event_id already exists."""

    def insert_events_batch(self, tenant_id: str, events: list[dict[str, Any]]) -> int:
        """Persist a batch of tenant-scoped events idempotently. Returns newly inserted count."""

    def insert_events_batch_returning_new_ids(
        self, tenant_id: str, events: list[dict[str, Any]]
    ) -> set[str]:
        """Persist a batch of tenant-scoped events idempotently and return newly inserted event_ids."""

    def insert_alert(self, tenant_id: str, alert: dict[str, Any]) -> None: ...

    def list_alerts(
        self,
        tenant_id: str,
        status_filter: str | None = None,
        limit: int = 200,
        offset: int = 0,
    ) -> list[dict[str, Any]]: ...

    def get_alert(self, tenant_id: str, alert_id: str) -> dict[str, Any] | None: ...

    def get_events_by_ids(
        self, tenant_id: str, event_ids: list[str]
    ) -> list[dict[str, Any]]: ...

    def update_alert_status(
        self, tenant_id: str, alert_id: str, new_status: str
    ) -> dict[str, Any] | None: ...

    def append_audit_log(
        self,
        tenant_id: str,
        actor_sub: str,
        actor_role: str,
        action: str,
        resource_type: str,
        resource_id: str,
        request_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]: ...

    def list_audit_logs(
        self,
        tenant_id: str,
        limit: int | None = None,
        after_id: int = 0,
    ) -> list[dict[str, Any]]: ...

    def get_pilot_g6_evidence(self, tenant_id: str) -> dict[str, int]:
        """Return tenant-scoped Gate G6 baseline evidence counts from authoritative stores."""



class InMemorySovereignRepository:
    """
    Deterministic tenant-isolated repository mirroring PostgreSQL RLS and
    WORM append-only hash-chained audit logs for automated integration testing.
    """

    def __init__(self) -> None:
        self._events: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
        self._alerts: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
        self._audit_logs: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self._assets: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self._signed_rules: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self._ai_audit_logs: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self._sector_profiles: dict[str, list[dict[str, Any]]] = defaultdict(list)

    def insert_event(self, tenant_id: str, event: dict[str, Any]) -> bool:
        event_id = str(event["event_id"])
        if event_id in self._events[tenant_id]:
            return False
        self._events[tenant_id][event_id] = dict(event)
        return True

    def insert_events_batch(self, tenant_id: str, events: list[dict[str, Any]]) -> int:
        return len(self.insert_events_batch_returning_new_ids(tenant_id, events))

    def insert_events_batch_returning_new_ids(
        self, tenant_id: str, events: list[dict[str, Any]]
    ) -> set[str]:
        new_ids: set[str] = set()
        for event in events:
            if self.insert_event(tenant_id, event):
                new_ids.add(str(event["event_id"]))
        return new_ids

    def insert_alert(self, tenant_id: str, alert: dict[str, Any]) -> None:
        self._alerts[tenant_id][str(alert["alert_id"])] = dict(alert)

    def list_alerts(
        self,
        tenant_id: str,
        status_filter: str | None = None,
        limit: int = 200,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        alerts = list(self._alerts[tenant_id].values())
        if status_filter:
            alerts = [a for a in alerts if a.get("status") == status_filter]
        ordered = sorted(alerts, key=lambda a: str(a.get("detected_at", "")), reverse=True)
        safe_offset = max(0, int(offset))
        safe_limit = max(1, min(int(limit), 500))
        return ordered[safe_offset : safe_offset + safe_limit]

    def get_alert(self, tenant_id: str, alert_id: str) -> dict[str, Any] | None:
        alert = self._alerts[tenant_id].get(alert_id)
        return dict(alert) if alert is not None else None

    def get_events_by_ids(
        self, tenant_id: str, event_ids: list[str]
    ) -> list[dict[str, Any]]:
        tenant_events = self._events[tenant_id]
        return [dict(tenant_events[eid]) for eid in event_ids if eid in tenant_events]

    def update_alert_status(
        self, tenant_id: str, alert_id: str, new_status: str
    ) -> dict[str, Any] | None:
        alert = self._alerts[tenant_id].get(alert_id)
        if alert is None:
            return None
        updated = dict(alert)
        updated["status"] = new_status
        updated["updated_at"] = datetime.now(timezone.utc).isoformat()
        self._alerts[tenant_id][alert_id] = updated
        return updated

    def append_audit_log(
        self,
        tenant_id: str,
        actor_sub: str,
        actor_role: str,
        action: str,
        resource_type: str,
        resource_id: str,
        request_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        chain = self._audit_logs[tenant_id]
        prev_hash = chain[-1]["entry_hash"] if chain else "GENESIS"
        created_at = datetime.now(timezone.utc).isoformat()
        safe_meta = dict(metadata or {})
        entry_hash = compute_audit_entry_hash(
            prev_hash=prev_hash,
            tenant_id=tenant_id,
            actor_sub=actor_sub,
            action=action,
            resource_id=resource_id,
            created_at_iso=created_at,
            metadata=safe_meta,
        )
        entry = {
            "id": len(chain) + 1,
            "tenant_id": tenant_id,
            "actor_sub": actor_sub,
            "actor_role": actor_role,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "request_id": request_id,
            "metadata": safe_meta,
            "prev_hash": prev_hash,
            "entry_hash": entry_hash,
            "created_at": created_at,
        }
        chain.append(entry)
        return dict(entry)

    def list_audit_logs(
        self,
        tenant_id: str,
        limit: int | None = None,
        after_id: int = 0,
    ) -> list[dict[str, Any]]:
        entries = [dict(e) for e in self._audit_logs[tenant_id] if int(e.get("id", 0)) > int(after_id)]
        if limit is not None:
            safe_limit = max(1, min(int(limit), 500))
            return entries[:safe_limit]
        return entries

    def record_pilot_asset(self, tenant_id: str, asset: dict[str, Any]) -> None:
        self._assets[tenant_id].append(dict(asset))

    def record_signed_rule(self, tenant_id: str, rule: dict[str, Any]) -> None:
        self._signed_rules[tenant_id].append(dict(rule))

    def record_ai_audit_log(self, tenant_id: str, record: dict[str, Any]) -> None:
        self._ai_audit_logs[tenant_id].append(dict(record))

    def approve_ai_audit_log(self, tenant_id: str, audit_id: str, approver_sub: str) -> bool:
        for item in self._ai_audit_logs[tenant_id]:
            if item.get("audit_id") == audit_id:
                item["human_approved"] = True
                item["human_approver_uid"] = approver_sub
                return True
        return False

    def record_sector_profile(self, tenant_id: str, profile: dict[str, Any]) -> None:
        self._sector_profiles[tenant_id].append(dict(profile))

    def get_pilot_g6_evidence(self, tenant_id: str) -> dict[str, int]:
        assets = self._assets[tenant_id]
        rules = self._signed_rules[tenant_id]
        ai_logs = self._ai_audit_logs[tenant_id]
        profiles = self._sector_profiles[tenant_id]
        return {
            "verified_assets": sum(
                1 for a in assets if str(a.get("verification_status", "")).upper() == "VERIFIED"
            ),
            "total_assets": len(assets),
            "deployed_rules": sum(
                1 for r in rules if r.get("enabled", True) and str(r.get("safety_stage", "SIGNED_TEMPLATE")).upper() in ("SIGNED_TEMPLATE", "DEPLOYED")
            ),
            "total_rules": len(rules),
            "ai_analyses_recorded": len(ai_logs),
            "ai_analyses_reviewed": sum(1 for l in ai_logs if bool(l.get("human_approved"))),
            "prompt_injections_neutralized": sum(
                1 for l in ai_logs if bool(l.get("prompt_injection_detected"))
            ),
            "verified_sector_profiles": sum(
                1 for p in profiles if str(p.get("status", "")).upper() == "VERIFIED"
            ),
        }

    def ping(self) -> bool:
        return True

    def close(self) -> None:
        return None


class PostgresSovereignRepository:
    """
    Production PostgreSQL + TimescaleDB repository enforcing parameterized SQL,
    pooled connections (psycopg_pool), per-transaction Row-Level Security
    (app.current_tenant_id), and WORM audit hash chaining.
    """

    def __init__(
        self,
        database_url: str,
        min_size: int = 2,
        max_size: int = 20,
        statement_timeout_ms: int = 10000,
    ) -> None:
        if not database_url:
            raise ValueError("GOVSHIELD_DATABASE_URL is required for PostgresSovereignRepository.")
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

    def ping(self) -> bool:
        try:
            with self._connect() as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
                    row = cur.fetchone()
                    return bool(row and row[0] == 1)
        except Exception:
            return False

    def close(self) -> None:
        with self._pool_lock:
            if self._pool and hasattr(self._pool, "close"):
                self._pool.close()
            self._pool = None

    def insert_event(self, tenant_id: str, event: dict[str, Any]) -> bool:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    INSERT INTO security_events (
                        event_id, tenant_id, agent_id, schema_version, event_type,
                        severity_hint, hostname, occurred_at, payload
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                    ON CONFLICT (tenant_id, occurred_at, event_id) DO NOTHING
                    """,
                    (
                        event["event_id"],
                        tenant_id,
                        event["agent_id"],
                        event["schema_version"],
                        event["event_type"],
                        event["severity_hint"],
                        event["host"]["hostname"],
                        event["occurred_at"],
                        json.dumps(event["payload"]),
                    ),
                )
                return bool(cur.rowcount and cur.rowcount > 0)

    def insert_events_batch(self, tenant_id: str, events: list[dict[str, Any]]) -> int:
        return len(self.insert_events_batch_returning_new_ids(tenant_id, events))

    def insert_events_batch_returning_new_ids(
        self, tenant_id: str, events: list[dict[str, Any]]
    ) -> set[str]:
        if not events:
            return set()
        rows = [
            (
                event["event_id"],
                tenant_id,
                event["agent_id"],
                event["schema_version"],
                event["event_type"],
                event["severity_hint"],
                event["host"]["hostname"],
                event["occurred_at"],
                json.dumps(event["payload"]),
            )
            for event in events
        ]
        new_ids: set[str] = set()
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.executemany(
                    """
                    INSERT INTO security_events (
                        event_id, tenant_id, agent_id, schema_version, event_type,
                        severity_hint, hostname, occurred_at, payload
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                    ON CONFLICT (tenant_id, occurred_at, event_id) DO NOTHING
                    RETURNING event_id
                    """,
                    rows,
                    returning=True,
                )
                while True:
                    row = cur.fetchone()
                    if row:
                        new_ids.add(str(row[0]))
                    if not cur.nextset():
                        break
        return new_ids

    def insert_alert(self, tenant_id: str, alert: dict[str, Any]) -> None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    INSERT INTO security_alerts (
                        alert_id, tenant_id, rule_id, rule_version, title_bn, title_en,
                        severity, status, mitre_techniques, source_event_ids, detected_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::uuid[], %s)
                    """,
                    (
                        alert["alert_id"],
                        tenant_id,
                        alert["rule_id"],
                        alert["rule_version"],
                        alert["title_bn"],
                        alert["title_en"],
                        alert["severity"],
                        alert["status"],
                        alert["mitre_techniques"],
                        alert["source_event_ids"],
                        alert["detected_at"],
                    ),
                )

    def list_alerts(
        self,
        tenant_id: str,
        status_filter: str | None = None,
        limit: int = 200,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        safe_limit = max(1, min(int(limit), 500))
        safe_offset = max(0, int(offset))
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                if status_filter:
                    cur.execute(
                        """
                        SELECT alert_id, tenant_id, rule_id, rule_version, title_bn, title_en,
                               severity, status, mitre_techniques, source_event_ids, detected_at
                        FROM security_alerts
                        WHERE status = %s
                        ORDER BY detected_at DESC
                        LIMIT %s OFFSET %s
                        """,
                        (status_filter, safe_limit, safe_offset),
                    )
                else:
                    cur.execute(
                        """
                        SELECT alert_id, tenant_id, rule_id, rule_version, title_bn, title_en,
                               severity, status, mitre_techniques, source_event_ids, detected_at
                        FROM security_alerts
                        ORDER BY detected_at DESC
                        LIMIT %s OFFSET %s
                        """,
                        (safe_limit, safe_offset),
                    )
                rows = cur.fetchall()
                return [
                    {
                        "schema_version": "0.1.0",
                        "alert_id": str(r[0]),
                        "tenant_id": str(r[1]),
                        "rule_id": r[2],
                        "rule_version": r[3],
                        "title_bn": r[4],
                        "title_en": r[5],
                        "severity": r[6],
                        "status": r[7],
                        "mitre_techniques": list(r[8] or []),
                        "source_event_ids": [str(eid) for eid in (r[9] or [])],
                        "detected_at": r[10].isoformat(),
                        "ai_advisory_only": True,
                    }
                    for r in rows
                ]

    def get_alert(self, tenant_id: str, alert_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    SELECT alert_id, tenant_id, rule_id, rule_version, title_bn, title_en,
                           severity, status, mitre_techniques, source_event_ids, detected_at
                    FROM security_alerts
                    WHERE alert_id = %s
                    LIMIT 1
                    """,
                    (alert_id,),
                )
                row = cur.fetchone()
                if not row:
                    return None
                return {
                    "schema_version": "0.1.0",
                    "alert_id": str(row[0]),
                    "tenant_id": str(row[1]),
                    "rule_id": row[2],
                    "rule_version": row[3],
                    "title_bn": row[4],
                    "title_en": row[5],
                    "severity": row[6],
                    "status": row[7],
                    "mitre_techniques": list(row[8] or []),
                    "source_event_ids": [str(eid) for eid in (row[9] or [])],
                    "detected_at": row[10].isoformat(),
                    "ai_advisory_only": True,
                }

    def get_events_by_ids(
        self, tenant_id: str, event_ids: list[str]
    ) -> list[dict[str, Any]]:
        if not event_ids:
            return []
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    SELECT event_id, tenant_id, agent_id, schema_version, event_type,
                           severity_hint, hostname, occurred_at, payload
                    FROM security_events
                    WHERE event_id = ANY(%s::uuid[])
                    ORDER BY occurred_at DESC
                    LIMIT 25
                    """,
                    (event_ids,),
                )
                return [
                    {
                        "event_id": str(r[0]),
                        "tenant_id": str(r[1]),
                        "agent_id": r[2],
                        "schema_version": r[3],
                        "event_type": r[4],
                        "severity_hint": r[5],
                        "host": {"hostname": r[6]},
                        "occurred_at": r[7].isoformat(),
                        "payload": r[8] if isinstance(r[8], dict) else {},
                    }
                    for r in cur.fetchall()
                ]

    def update_alert_status(
        self, tenant_id: str, alert_id: str, new_status: str
    ) -> dict[str, Any] | None:
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    UPDATE security_alerts
                    SET status = %s, updated_at = NOW()
                    WHERE alert_id = %s
                    RETURNING alert_id, tenant_id, rule_id, rule_version, title_bn, title_en,
                              severity, status, mitre_techniques, source_event_ids, detected_at
                    """,
                    (new_status, alert_id),
                )
                row = cur.fetchone()
                if not row:
                    return None
                return {
                    "schema_version": "0.1.0",
                    "alert_id": str(row[0]),
                    "tenant_id": str(row[1]),
                    "rule_id": row[2],
                    "rule_version": row[3],
                    "title_bn": row[4],
                    "title_en": row[5],
                    "severity": row[6],
                    "status": row[7],
                    "mitre_techniques": list(row[8] or []),
                    "source_event_ids": [str(eid) for eid in (row[9] or [])],
                    "detected_at": row[10].isoformat(),
                    "ai_advisory_only": True,
                }

    def append_audit_log(
        self,
        tenant_id: str,
        actor_sub: str,
        actor_role: str,
        action: str,
        resource_type: str,
        resource_id: str,
        request_id: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        safe_meta = dict(metadata or {})
        created_at = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    "SELECT pg_advisory_xact_lock(hashtext(%s))",
                    (f"audit:{tenant_id}",),
                )
                cur.execute(
                    "SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1"
                )
                prev_row = cur.fetchone()
                prev_hash = str(prev_row[0]) if prev_row else "GENESIS"
                entry_hash = compute_audit_entry_hash(
                    prev_hash=prev_hash,
                    tenant_id=tenant_id,
                    actor_sub=actor_sub,
                    action=action,
                    resource_id=resource_id,
                    created_at_iso=created_at,
                    metadata=safe_meta,
                )
                cur.execute(
                    """
                    INSERT INTO audit_logs (
                        tenant_id, actor_sub, actor_role, action, resource_type,
                        resource_id, request_id, metadata, prev_hash, entry_hash, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s)
                    RETURNING id
                    """,
                    (
                        tenant_id,
                        actor_sub,
                        actor_role,
                        action,
                        resource_type,
                        resource_id,
                        request_id,
                        json.dumps(safe_meta),
                        prev_hash,
                        entry_hash,
                        created_at,
                    ),
                )
                row_id = cur.fetchone()[0]
                return {
                    "id": row_id,
                    "tenant_id": tenant_id,
                    "actor_sub": actor_sub,
                    "actor_role": actor_role,
                    "action": action,
                    "resource_type": resource_type,
                    "resource_id": resource_id,
                    "request_id": request_id,
                    "metadata": safe_meta,
                    "prev_hash": prev_hash,
                    "entry_hash": entry_hash,
                    "created_at": created_at,
                }

    def list_audit_logs(
        self,
        tenant_id: str,
        limit: int | None = None,
        after_id: int = 0,
    ) -> list[dict[str, Any]]:
        safe_after_id = max(0, int(after_id))
        safe_limit = max(1, min(int(limit), 500)) if limit is not None else 500
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute(
                    """
                    SELECT id, tenant_id, actor_sub, actor_role, action, resource_type,
                           resource_id, request_id, metadata, prev_hash, entry_hash, created_at
                    FROM audit_logs
                    WHERE id > %s
                    ORDER BY id ASC
                    LIMIT %s
                    """,
                    (safe_after_id, safe_limit),
                )
                return [
                    {
                        "id": r[0],
                        "tenant_id": str(r[1]),
                        "actor_sub": r[2],
                        "actor_role": r[3],
                        "action": r[4],
                        "resource_type": r[5],
                        "resource_id": r[6],
                        "request_id": r[7],
                        "metadata": r[8] if isinstance(r[8], dict) else {},
                        "prev_hash": r[9],
                        "entry_hash": r[10],
                        "created_at": r[11].isoformat(),
                    }
                    for r in cur.fetchall()
                ]

    def get_pilot_g6_evidence(self, tenant_id: str) -> dict[str, int]:
        """Query tenant-scoped Gate G6 baseline tables under PostgreSQL FORCE RLS."""
        counts = {
            "verified_assets": 0,
            "total_assets": 0,
            "deployed_rules": 0,
            "total_rules": 0,
            "ai_analyses_recorded": 0,
            "ai_analyses_reviewed": 0,
            "prompt_injections_neutralized": 0,
            "verified_sector_profiles": 0,
        }
        with self._connect() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                cur.execute("SELECT set_config('app.current_tenant_key', %s, true)", (tenant_id,))

                # 1. National Digital Asset Registry (Migration 006)
                try:
                    cur.execute(
                        """
                        SELECT
                            COUNT(*) FILTER (WHERE d.verification_status = 'VERIFIED') AS verified_assets,
                            COUNT(*) AS total_assets
                        FROM asset_registry_domains d
                        JOIN asset_registry_organizations o ON o.id = d.organization_id
                        WHERE o.tenant_id = %s::uuid OR o.id = %s::uuid
                        """,
                        (tenant_id, tenant_id),
                    )
                    row = cur.fetchone()
                    if row:
                        counts["verified_assets"] = int(row[0] or 0)
                        counts["total_assets"] = int(row[1] or 0)
                except Exception:
                    conn.rollback()
                    cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                    cur.execute("SELECT set_config('app.current_tenant_key', %s, true)", (tenant_id,))

                # 2. Signed & Tested Detection Rules (Migration 008 / 001)
                try:
                    cur.execute(
                        """
                        SELECT
                            COUNT(*) FILTER (WHERE safety_stage = 'SIGNED_TEMPLATE' AND syntax_status = 'VALID' AND replay_status = 'PASSED') AS deployed_rules,
                            COUNT(*) AS total_rules
                        FROM detection_rules_registry
                        WHERE tenant_id = %s::uuid
                        """,
                        (tenant_id,),
                    )
                    row = cur.fetchone()
                    if row:
                        counts["deployed_rules"] = int(row[0] or 0)
                        counts["total_rules"] = int(row[1] or 0)
                except Exception:
                    conn.rollback()
                    cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                    cur.execute("SELECT set_config('app.current_tenant_key', %s, true)", (tenant_id,))

                # 3. Tenant-scoped AI Governance Audit Ledger (Migration 011)
                try:
                    cur.execute(
                        """
                        SELECT
                            COUNT(*) AS total_ai,
                            COUNT(*) FILTER (WHERE human_approved = TRUE) AS reviewed_ai,
                            COUNT(*) FILTER (WHERE prompt_injection_detected = TRUE) AS injections_blocked
                        FROM ai_governance_audit_ledger
                        WHERE tenant_id = %s::uuid OR tenant_key = %s
                        """,
                        (tenant_id, tenant_id),
                    )
                    row = cur.fetchone()
                    if row:
                        counts["ai_analyses_recorded"] = int(row[0] or 0)
                        counts["ai_analyses_reviewed"] = int(row[1] or 0)
                        counts["prompt_injections_neutralized"] = int(row[2] or 0)
                except Exception:
                    conn.rollback()
                    cur.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
                    cur.execute("SELECT set_config('app.current_tenant_key', %s, true)", (tenant_id,))

                # 4. Verified Sector Compliance Profiles (Migration 010)
                try:
                    cur.execute(
                        """
                        SELECT COUNT(*)
                        FROM governance_compliance_attestations
                        WHERE (tenant_key = %s OR controls_summary->>'tenant_id' = %s)
                          AND readiness_score >= 80
                        """,
                        (tenant_id, tenant_id),
                    )
                    row = cur.fetchone()
                    if row:
                        counts["verified_sector_profiles"] = int(row[0] or 0)
                except Exception:
                    conn.rollback()
        return counts
