from __future__ import annotations

import hashlib
import json
import threading
import time
from dataclasses import dataclass
from typing import Any


class IdempotencyConflictError(ValueError):
    """Raised when an Idempotency-Key is reused with a different request payload."""


@dataclass(frozen=True)
class CachedIdempotentResponse:
    status_code: int
    body: Any
    payload_sha256: str
    expires_at: float


def compute_payload_digest(payload: Any) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


class IdempotencyStore:
    """
    Tenant- and actor-isolated Idempotency-Key cache (Phase 3).
    Prevents duplicate execution of retried triage/approval/ingestion mutations while
    rejecting payload-mismatch reuse with HTTP 409 Conflict.
    """

    def __init__(self, ttl_seconds: int = 900, max_entries: int = 10_000, redis_url: str | None = None):
        self.ttl_seconds = max(30, min(int(ttl_seconds), 86_400))
        self.max_entries = max(100, int(max_entries))
        self._lock = threading.Lock()
        self._store: dict[str, CachedIdempotentResponse] = {}
        self._redis_client: Any = None
        clean_url = (redis_url or "").strip()
        if clean_url:
            try:
                import redis  # type: ignore

                self._redis_client = redis.Redis.from_url(
                    clean_url,
                    socket_connect_timeout=1.5,
                    socket_timeout=1.5,
                    decode_responses=True,
                )
            except Exception:
                self._redis_client = None

    @staticmethod
    def build_scoped_key(
        tenant_id: str,
        actor_sub: str,
        method: str,
        path: str,
        idempotency_key: str,
    ) -> str:
        raw = f"{tenant_id.strip()}|{actor_sub.strip()}|{method.upper()}|{path}|{idempotency_key.strip()}"
        return "govshield:idem:" + hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def _prune_locked(self, now: float) -> None:
        expired = [k for k, v in self._store.items() if v.expires_at <= now]
        for k in expired:
            self._store.pop(k, None)
        if len(self._store) > self.max_entries:
            oldest = sorted(self._store.items(), key=lambda kv: kv[1].expires_at)[
                : len(self._store) - int(self.max_entries * 0.8)
            ]
            for k, _ in oldest:
                self._store.pop(k, None)

    def lookup(
        self,
        *,
        tenant_id: str,
        actor_sub: str,
        method: str,
        path: str,
        idempotency_key: str | None,
        payload: Any,
    ) -> CachedIdempotentResponse | None:
        if not idempotency_key or not idempotency_key.strip():
            return None
        scoped = self.build_scoped_key(tenant_id, actor_sub, method, path, idempotency_key)
        payload_hash = compute_payload_digest(payload)
        now = time.time()

        with self._lock:
            self._prune_locked(now)
            entry = self._store.get(scoped)
            if entry is not None and entry.expires_at > now:
                if entry.payload_sha256 != payload_hash:
                    raise IdempotencyConflictError(
                        "Idempotency-Key was already used with a different request payload."
                    )
                return entry

        if self._redis_client is not None:
            try:
                raw_json = self._redis_client.get(scoped)
                if raw_json:
                    parsed = json.loads(raw_json)
                    if parsed.get("payload_sha256") != payload_hash:
                        raise IdempotencyConflictError(
                            "Idempotency-Key was already used with a different request payload."
                        )
                    return CachedIdempotentResponse(
                        status_code=int(parsed["status_code"]),
                        body=parsed["body"],
                        payload_sha256=str(parsed["payload_sha256"]),
                        expires_at=now + self.ttl_seconds,
                    )
            except IdempotencyConflictError:
                raise
            except Exception:
                pass
        return None

    def record(
        self,
        *,
        tenant_id: str,
        actor_sub: str,
        method: str,
        path: str,
        idempotency_key: str | None,
        payload: Any,
        status_code: int,
        body: Any,
    ) -> None:
        if not idempotency_key or not idempotency_key.strip():
            return
        scoped = self.build_scoped_key(tenant_id, actor_sub, method, path, idempotency_key)
        payload_hash = compute_payload_digest(payload)
        now = time.time()
        entry = CachedIdempotentResponse(
            status_code=int(status_code),
            body=body,
            payload_sha256=payload_hash,
            expires_at=now + self.ttl_seconds,
        )
        with self._lock:
            self._prune_locked(now)
            self._store[scoped] = entry

        if self._redis_client is not None:
            try:
                serialized = json.dumps(
                    {
                        "status_code": entry.status_code,
                        "body": entry.body,
                        "payload_sha256": entry.payload_sha256,
                    },
                    default=str,
                )
                self._redis_client.setex(scoped, self.ttl_seconds, serialized)
            except Exception:
                pass

    def close(self) -> None:
        if self._redis_client is not None:
            try:
                self._redis_client.close()
            except Exception:
                pass
