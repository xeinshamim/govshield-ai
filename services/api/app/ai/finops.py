"""
GovShield AI Technologies — Tenant AI FinOps Metering & Reconciliation.

Features:
  - Strict tenant attribution and cross-tenant isolation
  - Idempotency-key deduplication preventing double counting across retries
  - Explicit separation of `measured_cost_usd` vs `estimated_cost_usd` vs `zero_local_rule`
  - Summary and reconciliation verification helpers
"""
from __future__ import annotations

import threading
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

ALLOWED_COST_BASES = frozenset({"measured", "estimated", "zero_local_rule"})


@dataclass(frozen=True)
class MeteringRecord:
    idempotency_key: str
    tenant_id: str
    model_id: str
    provider: str
    feature: str
    input_tokens: int
    output_tokens: int
    gpu_seconds: float
    latency_ms: float
    cache_hit: bool
    fallback_used: bool
    cost_basis: str
    measured_cost_usd: float | None
    estimated_cost_usd: float | None
    recorded_at: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "idempotency_key": self.idempotency_key,
            "tenant_id": self.tenant_id,
            "model_id": self.model_id,
            "provider": self.provider,
            "feature": self.feature,
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "gpu_seconds": round(self.gpu_seconds, 4),
            "latency_ms": round(self.latency_ms, 2),
            "cache_hit": self.cache_hit,
            "fallback_used": self.fallback_used,
            "cost_basis": self.cost_basis,
            "measured_cost_usd": self.measured_cost_usd,
            "estimated_cost_usd": self.estimated_cost_usd,
            "recorded_at": self.recorded_at,
        }


class AiFinOpsMeteringService:
    """Thread-safe idempotent tenant AI usage metering store & reconciliation helper."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._records_by_tenant: dict[str, dict[str, MeteringRecord]] = {}

    def record(
        self,
        *,
        idempotency_key: str,
        tenant_id: str,
        model_id: str,
        provider: str,
        feature: str,
        input_tokens: int = 0,
        output_tokens: int = 0,
        gpu_seconds: float = 0.0,
        latency_ms: float = 0.0,
        cache_hit: bool = False,
        fallback_used: bool = False,
        cost_basis: str = "zero_local_rule",
        measured_cost_usd: float | None = None,
        estimated_cost_usd: float | None = None,
        recorded_at: datetime | None = None,
    ) -> tuple[MeteringRecord, bool]:
        """
        Records a metering event idempotently per tenant.
        Returns `(record, created)` where `created=False` indicates a deduplicated retry.
        """
        tid = tenant_id.strip()
        idem = idempotency_key.strip()
        if not tid or len(idem) < 8:
            raise ValueError("tenant_id and idempotency_key (>=8 chars) are required.")
        if cost_basis not in ALLOWED_COST_BASES:
            raise ValueError(f"Invalid cost_basis '{cost_basis}'.")
        if input_tokens < 0 or output_tokens < 0 or gpu_seconds < 0 or latency_ms < 0:
            raise ValueError("Usage quantities must be non-negative.")

        ts = (recorded_at or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()
        with self._lock:
            tenant_map = self._records_by_tenant.setdefault(tid, {})
            existing = tenant_map.get(idem)
            if existing is not None:
                return existing, False

            rec = MeteringRecord(
                idempotency_key=idem,
                tenant_id=tid,
                model_id=model_id,
                provider=provider,
                feature=feature,
                input_tokens=int(input_tokens),
                output_tokens=int(output_tokens),
                gpu_seconds=float(gpu_seconds),
                latency_ms=float(latency_ms),
                cache_hit=bool(cache_hit),
                fallback_used=bool(fallback_used),
                cost_basis=cost_basis,
                measured_cost_usd=round(float(measured_cost_usd), 6) if measured_cost_usd is not None else None,
                estimated_cost_usd=round(float(estimated_cost_usd), 6) if estimated_cost_usd is not None else None,
                recorded_at=ts,
            )
            tenant_map[idem] = rec
            return rec, True

    def summarize_tenant(self, tenant_id: str) -> dict[str, Any]:
        """Returns tenant-scoped aggregate usage keeping measured and estimated cost strictly separate."""
        tid = tenant_id.strip()
        with self._lock:
            records = list(self._records_by_tenant.get(tid, {}).values())

        total_in = sum(r.input_tokens for r in records)
        total_out = sum(r.output_tokens for r in records)
        total_gpu_s = round(sum(r.gpu_seconds for r in records), 4)
        total_measured = round(sum(r.measured_cost_usd or 0.0 for r in records), 6)
        total_estimated = round(sum(r.estimated_cost_usd or 0.0 for r in records), 6)
        cache_hits = sum(1 for r in records if r.cache_hit)
        fallbacks = sum(1 for r in records if r.fallback_used)

        return {
            "tenant_id": tid,
            "request_count": len(records),
            "cache_hit_count": cache_hits,
            "fallback_count": fallbacks,
            "total_input_tokens": total_in,
            "total_output_tokens": total_out,
            "total_gpu_seconds": total_gpu_s,
            "measured_cost_usd": total_measured,
            "estimated_cost_usd": total_estimated,
        }

    def reconcile_tenant(self, tenant_id: str, expected_request_count: int) -> dict[str, Any]:
        summary = self.summarize_tenant(tenant_id)
        drift = summary["request_count"] - expected_request_count
        return {
            "tenant_id": tenant_id.strip(),
            "reconciled": drift == 0,
            "actual_requests": summary["request_count"],
            "expected_requests": expected_request_count,
            "drift": drift,
        }
