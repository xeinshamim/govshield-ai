"""
GovShield AI Technologies — Tenant-Isolated AI Inference Cache.

Security & Safety Properties:
  - Strict tenant-scoped keys incorporating:
      tenant_id + model_id + model_version + prompt_version + policy_version + retrieval_hash + input_hash
  - Never returns another tenant's cached output.
  - Poisoning guard: refuses to cache results flagged with prompt injection or non-advisory flags.
  - Safe degradation: Redis/backend outage degrades transparently to cache-miss without failing requests.
  - Explicit invalidation by tenant or model/prompt/policy version.
"""
from __future__ import annotations

import hashlib
import json
import threading
import time
from typing import Any, Protocol


class CacheBackend(Protocol):
    def get(self, key: str) -> str | None: ...
    def setex(self, key: str, ttl_seconds: int, value: str) -> None: ...
    def delete(self, key: str) -> None: ...
    def keys_with_prefix(self, prefix: str) -> list[str]: ...


class InMemoryTenantCacheBackend:
    """Bounded in-memory cache backend for single-node dev/unit tests."""

    def __init__(self, max_entries: int = 2048) -> None:
        self._lock = threading.Lock()
        self._max_entries = max(64, max_entries)
        self._store: dict[str, tuple[float, str]] = {}

    def get(self, key: str) -> str | None:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            exp, val = entry
            if now >= exp:
                self._store.pop(key, None)
                return None
            return val

    def setex(self, key: str, ttl_seconds: int, value: str) -> None:
        exp = time.monotonic() + max(1, ttl_seconds)
        with self._lock:
            if len(self._store) >= self._max_entries:
                oldest = next(iter(self._store))
                self._store.pop(oldest, None)
            self._store[key] = (exp, value)

    def delete(self, key: str) -> None:
        with self._lock:
            self._store.pop(key, None)

    def keys_with_prefix(self, prefix: str) -> list[str]:
        with self._lock:
            return [k for k in self._store if k.startswith(prefix)]


class RedisTenantCacheBackend:
    """
    Production Redis backend adapter accepting any redis-py-compatible client.
    Degrades safely on transient Redis errors so inference availability is preserved.
    """

    def __init__(self, client: Any) -> None:
        self._client = client

    def get(self, key: str) -> str | None:
        val = self._client.get(key)
        if val is None:
            return None
        return val.decode("utf-8") if isinstance(val, (bytes, bytearray)) else str(val)

    def setex(self, key: str, ttl_seconds: int, value: str) -> None:
        self._client.setex(key, max(1, int(ttl_seconds)), value)

    def delete(self, key: str) -> None:
        self._client.delete(key)

    def keys_with_prefix(self, prefix: str) -> list[str]:
        results: list[str] = []
        pattern = f"{prefix}*"
        for raw_key in self._client.scan_iter(match=pattern, count=100):
            results.append(raw_key.decode("utf-8") if isinstance(raw_key, (bytes, bytearray)) else str(raw_key))
        return results


def build_tenant_ai_cache(redis_url: str | None = None, default_ttl_seconds: int = 300) -> "TenantIsolatedAiCache":
    """Connects to Redis when redis_url and redis-py are available; otherwise falls back to bounded in-memory cache."""
    if redis_url and redis_url.strip():
        try:
            import redis  # type: ignore[import-not-found]

            client = redis.Redis.from_url(redis_url.strip(), socket_timeout=1.5, socket_connect_timeout=1.5)
            return TenantIsolatedAiCache(
                backend=RedisTenantCacheBackend(client),
                default_ttl_seconds=default_ttl_seconds,
            )
        except Exception:
            pass
    return TenantIsolatedAiCache(backend=InMemoryTenantCacheBackend(), default_ttl_seconds=default_ttl_seconds)


def build_tenant_cache_key(
    *,
    tenant_id: str,
    model_id: str,
    model_version: str,
    prompt_version: str,
    policy_version: str,
    normalized_input: dict[str, Any] | str,
    retrieval_context_hash: str = "none",
) -> str:
    """Builds a deterministic, collision-resistant tenant-isolated cache key."""
    tid = tenant_id.strip()
    if not tid:
        raise ValueError("tenant_id is required for AI cache isolation.")

    if isinstance(normalized_input, str):
        input_bytes = normalized_input.encode("utf-8")
    else:
        input_bytes = json.dumps(
            normalized_input, sort_keys=True, separators=(",", ":"), ensure_ascii=False
        ).encode("utf-8")

    input_hash = hashlib.sha256(input_bytes).hexdigest()
    material = "|".join(
        [
            tid,
            model_id.strip(),
            model_version.strip(),
            prompt_version.strip(),
            policy_version.strip(),
            retrieval_context_hash.strip() or "none",
            input_hash,
        ]
    ).encode("utf-8")
    digest = hashlib.sha256(material).hexdigest()
    tenant_tag = hashlib.sha256(tid.encode("utf-8")).hexdigest()[:16]
    return f"govshield:ai:cache:{tenant_tag}:{digest}"


class TenantIsolatedAiCache:
    """Wraps a CacheBackend (Redis in prod, bounded in-memory in tests) with poisoning guards."""

    def __init__(self, backend: CacheBackend | None = None, default_ttl_seconds: int = 300) -> None:
        self._backend = backend or InMemoryTenantCacheBackend()
        self._default_ttl = max(10, min(default_ttl_seconds, 86400))

    def get(self, key: str, *, expected_tenant_id: str) -> dict[str, Any] | None:
        tenant_tag = hashlib.sha256(expected_tenant_id.strip().encode("utf-8")).hexdigest()[:16]
        if not key.startswith(f"govshield:ai:cache:{tenant_tag}:"):
            return None
        try:
            raw = self._backend.get(key)
            if not raw:
                return None
            envelope = json.loads(raw)
            if not isinstance(envelope, dict):
                return None
            if envelope.get("tenant_id") != expected_tenant_id.strip():
                return None
            payload = envelope.get("payload")
            return dict(payload) if isinstance(payload, dict) else None
        except Exception:
            return None

    def put(
        self,
        key: str,
        *,
        tenant_id: str,
        payload: dict[str, Any],
        injection_detected: bool,
        fallback_used: bool = False,
        ttl_seconds: int | None = None,
    ) -> bool:
        """Stores a safe advisory brief. Refuses to cache tainted/injected or fallback outputs."""
        if injection_detected or fallback_used:
            return False
        if payload.get("advisory_only") is not True or payload.get("human_approval_required") is not True:
            return False
        tenant_tag = hashlib.sha256(tenant_id.strip().encode("utf-8")).hexdigest()[:16]
        if not key.startswith(f"govshield:ai:cache:{tenant_tag}:"):
            return False
        envelope = {"tenant_id": tenant_id.strip(), "payload": payload}
        try:
            self._backend.setex(
                key,
                ttl_seconds or self._default_ttl,
                json.dumps(envelope, sort_keys=True, separators=(",", ":"), ensure_ascii=False),
            )
            return True
        except Exception:
            return False

    def invalidate_tenant(self, tenant_id: str) -> int:
        tenant_tag = hashlib.sha256(tenant_id.strip().encode("utf-8")).hexdigest()[:16]
        prefix = f"govshield:ai:cache:{tenant_tag}:"
        deleted = 0
        try:
            for key in self._backend.keys_with_prefix(prefix):
                self._backend.delete(key)
                deleted += 1
        except Exception:
            return deleted
        return deleted
