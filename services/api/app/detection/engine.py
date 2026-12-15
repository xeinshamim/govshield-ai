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
    Enforces strict tenant isolation on all correlation buckets and emits Alert Schema v0 records.
    """

    def __init__(self, rules: list[DetectionRule]) -> None:
        self._rules = list(rules)
        # Keyed strictly by (tenant_id, rule_id, group_key_tuple) -> list[(epoch, event_id)]
        self._buckets: dict[tuple[str, str, tuple[str, ...]], list[tuple[float, str]]] = (
            defaultdict(list)
        )

    @property
    def rules(self) -> list[DetectionRule]:
        return list(self._rules)

    def evaluate(self, event: dict[str, Any]) -> list[dict[str, Any]]:
        alerts: list[dict[str, Any]] = []
        event_type = event.get("event_type")
        tenant_id = str(event.get("tenant_id", ""))
        event_id = str(event.get("event_id", ""))
        occurred_epoch = _parse_iso_epoch(str(event["occurred_at"]))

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
                self._buckets[bucket_key] = []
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
