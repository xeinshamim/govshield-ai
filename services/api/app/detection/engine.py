from __future__ import annotations

import json
import pathlib
import uuid
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

from app.schemas.events import EVENT_SCHEMA_VERSION, VALID_EVENT_TYPES

VALID_ALERT_SEVERITIES = frozenset({"low", "medium", "high", "critical"})


@dataclass(frozen=True)
class CorrelationConfig:
    threshold_count: int = 1
    window_seconds: int = 60
    group_by: tuple[str, ...] = ("host.hostname",)


@dataclass(frozen=True)
class DetectionRule:
    rule_id: str
    version: str
    title_bn: str
    title_en: str
    description: str
    severity: str
    event_type: str
    mitre_techniques: tuple[str, ...]
    selection: dict[str, Any]
    exclude: dict[str, Any] = field(default_factory=dict)
    correlation: CorrelationConfig = field(default_factory=CorrelationConfig)
    enabled: bool = True


def _resolve_field(event: dict[str, Any], path: str) -> Any:
    current: Any = event
    for segment in path.split("."):
        if isinstance(current, dict) and segment in current:
            current = current[segment]
        else:
            return None
    return current


def _matches_predicate(value: Any, modifier: str | None, expected: Any) -> bool:
    if value is None:
        return False
    val_str = str(value)

    if modifier == "startswith":
        prefixes = expected if isinstance(expected, list) else [expected]
        return any(val_str.startswith(str(p)) for p in prefixes)

    if modifier == "endswith":
        suffixes = expected if isinstance(expected, list) else [expected]
        return any(val_str.endswith(str(s)) for s in suffixes)

    if modifier == "contains_any":
        needles = expected if isinstance(expected, list) else [expected]
        lowered = val_str.lower()
        return any(str(n).lower() in lowered for n in needles)

    if isinstance(expected, list):
        return value in expected or val_str in [str(x) for x in expected]

    return value == expected or val_str == str(expected)


def _matches_clause(event: dict[str, Any], clause: dict[str, Any]) -> bool:
    if not clause:
        return False
    for raw_key, expected in clause.items():
        if "__" in raw_key:
            field_path, modifier = raw_key.rsplit("__", 1)
        else:
            field_path, modifier = raw_key, None
        actual = _resolve_field(event, field_path)
        if not _matches_predicate(actual, modifier, expected):
            return False
    return True


def load_rules_from_directory(rules_dir: pathlib.Path) -> list[DetectionRule]:
    rules: list[DetectionRule] = []
    if not rules_dir.exists():
        return rules

    for file_path in sorted(rules_dir.glob("*.json")):
        raw = json.loads(file_path.read_text(encoding="utf-8"))
        rule = parse_rule_dict(raw)
        rules.append(rule)
    return rules


def parse_rule_dict(raw: dict[str, Any]) -> DetectionRule:
    event_type = str(raw.get("event_type", ""))
    severity = str(raw.get("severity", ""))
    if event_type not in VALID_EVENT_TYPES:
        raise ValueError(f"Rule {raw.get('rule_id')} has invalid event_type: {event_type}")
    if severity not in VALID_ALERT_SEVERITIES:
        raise ValueError(f"Rule {raw.get('rule_id')} has invalid severity: {severity}")

    corr_raw = raw.get("correlation") or {}
    corr = CorrelationConfig(
        threshold_count=max(1, int(corr_raw.get("threshold_count", 1))),
        window_seconds=max(1, int(corr_raw.get("window_seconds", 60))),
        group_by=tuple(str(g) for g in corr_raw.get("group_by", ["host.hostname"])),
    )

    return DetectionRule(
        rule_id=str(raw["rule_id"]),
        version=str(raw["version"]),
        title_bn=str(raw["title_bn"]),
        title_en=str(raw["title_en"]),
        description=str(raw.get("description", "")),
        severity=severity,
        event_type=event_type,
        mitre_techniques=tuple(str(t) for t in raw.get("mitre_techniques", [])),
        selection=dict(raw.get("selection") or {}),
        exclude=dict(raw.get("exclude") or {}),
        correlation=corr,
        enabled=bool(raw.get("enabled", True)),
    )


def _parse_iso_epoch(ts: str) -> float:
    return datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp()


class DetectionEngine:
    """
    Stateful per-tenant Sigma-compatible detection engine and time-window correlator.
    Enforces strict tenant isolation on all correlation buckets, bounds in-memory
    state via periodic TTL pruning, and optionally uses Redis sorted sets for
    multi-replica HA correlation.
    """

    def __init__(
        self,
        rules: list[DetectionRule],
        *,
        max_buckets: int = 10000,
        redis_url: str | None = None,
    ) -> None:
        self._rules = list(rules)
        self._max_buckets = max(128, max_buckets)
        self._max_window_seconds = max(
            (r.correlation.window_seconds for r in self._rules),
            default=60,
        )
        # Keyed strictly by (tenant_id, rule_id, group_key_tuple) -> list[(epoch, event_id)]
        self._buckets: dict[tuple[str, str, tuple[str, ...]], list[tuple[float, str]]] = (
            defaultdict(list)
        )
        self._redis_client: Any = None
        if redis_url:
            try:
                import redis  # type: ignore

                self._redis_client = redis.Redis.from_url(
                    redis_url,
                    socket_connect_timeout=2,
                    socket_timeout=2,
                    decode_responses=True,
                )
            except Exception:
                self._redis_client = None

    @property
    def rules(self) -> list[DetectionRule]:
        return list(self._rules)

    def _prune_stale_buckets(self, reference_epoch: float) -> None:
        global_cutoff = reference_epoch - max(self._max_window_seconds, 60)
        stale_keys = [
            key
            for key, entries in self._buckets.items()
            if not entries or entries[-1][0] < global_cutoff
        ]
        for key in stale_keys:
            self._buckets.pop(key, None)

        while len(self._buckets) > self._max_buckets:
            oldest_key = next(iter(self._buckets))
            self._buckets.pop(oldest_key, None)

    def _record_and_check_redis(
        self,
        tenant_id: str,
        rule: DetectionRule,
        group_values: tuple[str, ...],
        occurred_epoch: float,
        event_id: str,
    ) -> list[str] | None:
        if self._redis_client is None:
            return None
        try:
            group_str = "|".join(group_values)
            rkey = f"govshield:corr:{tenant_id}:{rule.rule_id}:{group_str}"
            cutoff = occurred_epoch - rule.correlation.window_seconds
            pipe = self._redis_client.pipeline()
            pipe.zremrangebyscore(rkey, "-inf", cutoff)
            pipe.zadd(rkey, {event_id: occurred_epoch})
            pipe.expire(rkey, rule.correlation.window_seconds + 30)
            pipe.zrange(rkey, -200, -1)
            results = pipe.execute()
            members: list[str] = list(results[3] or [])
            if len(members) >= rule.correlation.threshold_count:
                self._redis_client.delete(rkey)
                return members
            return []
        except Exception:
            return None

    def evaluate(self, event: dict[str, Any]) -> list[dict[str, Any]]:
        alerts: list[dict[str, Any]] = []
        event_type = event.get("event_type")
        tenant_id = str(event.get("tenant_id", ""))
        event_id = str(event.get("event_id", ""))
        occurred_epoch = _parse_iso_epoch(str(event["occurred_at"]))

        if len(self._buckets) >= self._max_buckets:
            self._prune_stale_buckets(occurred_epoch)

        for rule in self._rules:
            if not rule.enabled or rule.event_type != event_type:
                continue

            if not _matches_clause(event, rule.selection):
                continue

            if rule.exclude and _matches_clause(event, rule.exclude):
                continue

            group_values = tuple(
                str(_resolve_field(event, field_path) or "unknown")
                for field_path in rule.correlation.group_by
            )

            source_event_ids: list[str] | None = None
            used_redis = False
            if self._redis_client is not None:
                redis_result = self._record_and_check_redis(
                    tenant_id, rule, group_values, occurred_epoch, event_id
                )
                if redis_result is not None:
                    used_redis = True
                    source_event_ids = redis_result if redis_result else None

            if not used_redis:
                bucket_key = (tenant_id, rule.rule_id, group_values)
                cutoff = occurred_epoch - rule.correlation.window_seconds

                entries = [
                    (ts, eid) for (ts, eid) in self._buckets[bucket_key] if ts >= cutoff
                ]
                entries.append((occurred_epoch, event_id))
                self._buckets[bucket_key] = entries

                if len(entries) >= rule.correlation.threshold_count:
                    source_event_ids = [eid for (_, eid) in entries[-200:]]
                    # Reset correlation bucket after firing to prevent duplicate alert storms
                    self._buckets.pop(bucket_key, None)

            if source_event_ids:
                alerts.append(
                    {
                        "schema_version": EVENT_SCHEMA_VERSION,
                        "alert_id": str(uuid.uuid4()),
                        "tenant_id": tenant_id,
                        "rule_id": rule.rule_id,
                        "rule_version": rule.version,
                        "title_bn": rule.title_bn,
                        "title_en": rule.title_en,
                        "severity": rule.severity,
                        "status": "open",
                        "mitre_techniques": list(rule.mitre_techniques),
                        "source_event_ids": source_event_ids,
                        "detected_at": datetime.now(timezone.utc).isoformat(),
                        "ai_advisory_only": True,
                    }
                )

        return alerts

    def close(self) -> None:
        if self._redis_client is not None:
            try:
                self._redis_client.close()
            except Exception:
                pass
            self._redis_client = None
