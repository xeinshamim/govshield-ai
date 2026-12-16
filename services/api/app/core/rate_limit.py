from __future__ import annotations

import math
import threading
import time
import uuid
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Any

_REDIS_SLIDING_WINDOW_LUA = """
local key = KEYS[1]
local now_ms = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local max_req = tonumber(ARGV[3])
local member = ARGV[4]

redis.call('ZREMRANGEBYSCORE', key, '-inf', now_ms - window_ms)
local count = redis.call('ZCARD', key)
if count >= max_req then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local oldest_ms = now_ms
  if oldest and #oldest >= 2 then
    oldest_ms = tonumber(oldest[2])
  end
  local retry_ms = math.max(1000, (oldest_ms + window_ms) - now_ms)
  return {0, 0, math.ceil(retry_ms / 1000)}
end
redis.call('ZADD', key, now_ms, member)
redis.call('PEXPIRE', key, window_ms + 1000)
local remaining = math.max(0, max_req - (count + 1))
return {1, remaining, 0}
"""


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    limit: int
    remaining: int
    retry_after_seconds: int


def extract_client_rate_limit_key(
    peer_host: str | None,
    x_forwarded_for: str | None = None,
    trusted_proxies: frozenset[str] = frozenset(),
) -> str:
    """
    Resolve pre-authentication rate-limit bucket key strictly by client IP (HIGH-04):
    - Never keys by unverified Authorization Bearer strings (prevents trivial bypass).
    - Honors X-Forwarded-For ONLY when the direct TCP peer is in trusted_proxies,
      selecting the rightmost non-trusted hop.
    """
    peer = (peer_host or "").strip() or "unknown"
    if peer in trusted_proxies and x_forwarded_for:
        hops = [h.strip() for h in x_forwarded_for.split(",") if h.strip()]
        for hop in reversed(hops):
            if hop not in trusted_proxies:
                return f"ip:{hop}"
    return f"ip:{peer}"


class SlidingWindowRateLimiter:
    """
    Thread-safe per-key sliding window rate limiter supporting:
      1. Distributed Redis atomic Lua sliding window when REDIS_URL is configured
         and `redis` client is available.
      2. Bounded in-memory fallback with periodic stale-bucket eviction to prevent
         unbounded memory growth under rotating client IPs or keys.
    """

    def __init__(
        self,
        max_requests: int = 120,
        window_seconds: int = 60,
        redis_url: str | None = None,
        max_memory_keys: int = 4096,
        key_prefix: str = "govshield:rl:",
    ) -> None:
        if max_requests <= 0:
            raise ValueError("max_requests must be positive.")
        if window_seconds <= 0:
            raise ValueError("window_seconds must be positive.")
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._max_memory_keys = max(64, max_memory_keys)
        self._key_prefix = key_prefix
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()
        self._redis_url = (redis_url or "").strip() or None
        self._redis_client: Any = None
        self._redis_script: Any = None
        if self._redis_url:
            self._init_redis(self._redis_url)

    def _init_redis(self, redis_url: str) -> None:
        try:
            import redis  # type: ignore

            client = redis.Redis.from_url(
                redis_url,
                socket_connect_timeout=2,
                socket_timeout=2,
                decode_responses=True,
            )
            self._redis_client = client
            self._redis_script = client.register_script(_REDIS_SLIDING_WINDOW_LUA)
        except Exception:
            self._redis_client = None
            self._redis_script = None

    def _evict_stale_locked(self, cutoff: float) -> None:
        stale_keys = [
            k for k, bucket in self._buckets.items() if not bucket or bucket[-1] <= cutoff
        ]
        for k in stale_keys:
            self._buckets.pop(k, None)
        while len(self._buckets) > self._max_memory_keys:
            oldest_key = next(iter(self._buckets))
            self._buckets.pop(oldest_key, None)

    def check(self, key: str, now_monotonic: float | None = None) -> RateLimitDecision:
        if self._redis_script is not None and now_monotonic is None:
            try:
                now_ms = int(time.time() * 1000)
                window_ms = self.window_seconds * 1000
                member = f"{now_ms}:{uuid.uuid4().hex[:8]}"
                res = self._redis_script(
                    keys=[f"{self._key_prefix}{key}"],
                    args=[now_ms, window_ms, self.max_requests, member],
                )
                return RateLimitDecision(
                    allowed=bool(int(res[0]) == 1),
                    limit=self.max_requests,
                    remaining=int(res[1]),
                    retry_after_seconds=int(res[2]),
                )
            except Exception:
                # Fall back to in-memory limiter if Redis is transiently unreachable
                pass

        now = now_monotonic if now_monotonic is not None else time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            if len(self._buckets) >= self._max_memory_keys:
                self._evict_stale_locked(cutoff)

            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                oldest = bucket[0]
                retry_after = max(1, int(math.ceil((oldest + self.window_seconds) - now)))
                return RateLimitDecision(
                    allowed=False,
                    limit=self.max_requests,
                    remaining=0,
                    retry_after_seconds=retry_after,
                )

            bucket.append(now)
            remaining = max(0, self.max_requests - len(bucket))
            return RateLimitDecision(
                allowed=True,
                limit=self.max_requests,
                remaining=remaining,
                retry_after_seconds=0,
            )

    def ping_redis(self) -> bool | None:
        """Return True/False if Redis is configured, or None if in-memory only."""
        if not self._redis_url:
            return None
        if self._redis_client is None:
            return False
        try:
            return bool(self._redis_client.ping())
        except Exception:
            return False

    def close(self) -> None:
        if self._redis_client is not None:
            try:
                self._redis_client.close()
            except Exception:
                pass
            self._redis_client = None
            self._redis_script = None
