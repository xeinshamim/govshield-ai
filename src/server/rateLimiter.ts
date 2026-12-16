import Redis from 'ioredis';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
  limit: number;
  backend: 'REDIS_DISTRIBUTED' | 'MEMORY_DEV_SINGLE_NODE' | 'FAIL_CLOSED_DENIED' | 'FAIL_OPEN_DEGRADED';
  degraded: boolean;
}

export interface RateLimitPolicyConfig {
  routeClass: string;
  windowMs: number;
  maxRequests: number;
  failMode?: 'fail-closed' | 'fail-open';
}

export interface DistributedCounterBackend {
  readonly kind: 'redis' | 'memory';
  incrementWindow(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }>;
  ping(): Promise<boolean>;
  close?(): Promise<void>;
}

export class InMemoryRateBackend implements DistributedCounterBackend {
  public readonly kind = 'memory' as const;
  private readonly store = new Map<string, number[]>();

  public async incrementWindow(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }> {
    const now = Date.now();
    const active = (this.store.get(key) ?? []).filter((ts) => now - ts < windowMs);
    active.push(now);
    this.store.set(key, active);

    if (this.store.size > 4000) {
      for (const [k, timestamps] of this.store.entries()) {
        if (timestamps.every((ts) => now - ts >= windowMs)) {
          this.store.delete(k);
        }
      }
    }

    const oldest = active[0] ?? now;
    const ttlMs = Math.max(1000, windowMs - (now - oldest));
    return { count: active.length, ttlMs };
  }

  public async ping(): Promise<boolean> {
    return true;
  }

  public async close(): Promise<void> {
    this.store.clear();
  }
}

export class RedisRateBackend implements DistributedCounterBackend {
  public readonly kind = 'redis' as const;
  private readonly client: Redis;

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 2500,
      lazyConnect: true,
    });
  }

  public async incrementWindow(key: string, windowMs: number): Promise<{ count: number; ttlMs: number }> {
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
    // Atomic INCR + PEXPIRE-on-first-hit Lua script prevents race conditions between replicas
    const luaScript = `
      local current = redis.call("INCR", KEYS[1])
      if current == 1 then
        redis.call("PEXPIRE", KEYS[1], ARGV[1])
      end
      local pttl = redis.call("PTTL", KEYS[1])
      if pttl < 0 then
        redis.call("PEXPIRE", KEYS[1], ARGV[1])
        pttl = tonumber(ARGV[1])
      end
      return {current, pttl}
    `;
    const res = (await this.client.eval(luaScript, 1, key, String(windowMs))) as [number, number];
    return {
      count: Number(res[0] ?? 1),
      ttlMs: Math.max(1000, Number(res[1] ?? windowMs)),
    };
  }

  public async ping(): Promise<boolean> {
    try {
      if (this.client.status === 'wait') {
        await this.client.connect();
      }
      const pong = await this.client.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  public async close(): Promise<void> {
    if (this.client.status !== 'end') {
      await this.client.quit().catch(() => {
        this.client.disconnect();
      });
    }
  }
}

export class RateLimiterService {
  private readonly backend: DistributedCounterBackend;
  private readonly requireDistributedInProd: boolean;
  private lastHealthOk = true;
  private lastHealthError: string | null = null;

  constructor(backend?: DistributedCounterBackend, requireDistributedInProd?: boolean) {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (backend) {
      this.backend = backend;
    } else if (redisUrl) {
      this.backend = new RedisRateBackend(redisUrl);
    } else {
      this.backend = new InMemoryRateBackend();
    }

    this.requireDistributedInProd =
      requireDistributedInProd ??
      (process.env.NODE_ENV === 'production' && process.env.GOVSHIELD_ALLOW_LOCAL_RATE_LIMITER !== 'true');
  }

  public buildCompositeKey(params: {
    routeClass: string;
    tenantId?: string;
    uid?: string;
    credentialHash?: string;
    ip?: string;
  }): string {
    const tenant = (params.tenantId || 'global').replace(/[^a-zA-Z0-9_\-]/g, '_');
    const actor = (params.uid || params.credentialHash || params.ip || 'anon').replace(/[^a-zA-Z0-9_\-:.]/g, '_');
    return `gs:rl:${params.routeClass}:${tenant}:${actor}`;
  }

  public async consume(
    policy: RateLimitPolicyConfig,
    identity: {
      tenantId?: string;
      uid?: string;
      credentialHash?: string;
      ip?: string;
    },
  ): Promise<RateLimitResult> {
    const failMode =
      policy.failMode ??
      (process.env.GOVSHIELD_RATE_LIMIT_FAIL_POLICY === 'fail-open' ? 'fail-open' : 'fail-closed');

    // Enforce distributed store requirement in production unless explicitly waived
    if (this.requireDistributedInProd && this.backend.kind === 'memory') {
      this.lastHealthOk = false;
      this.lastHealthError = 'Distributed REDIS_URL is required in production mode.';
      if (failMode === 'fail-closed') {
        return {
          allowed: false,
          retryAfterSec: 30,
          remaining: 0,
          limit: policy.maxRequests,
          backend: 'FAIL_CLOSED_DENIED',
          degraded: true,
        };
      }
    }

    const key = this.buildCompositeKey({
      routeClass: policy.routeClass,
      ...identity,
    });

    try {
      const { count, ttlMs } = await this.backend.incrementWindow(key, policy.windowMs);
      this.lastHealthOk = true;
      this.lastHealthError = null;
      const allowed = count <= policy.maxRequests;
      return {
        allowed,
        retryAfterSec: allowed ? 0 : Math.max(1, Math.ceil(ttlMs / 1000)),
        remaining: Math.max(0, policy.maxRequests - count),
        limit: policy.maxRequests,
        backend: this.backend.kind === 'redis' ? 'REDIS_DISTRIBUTED' : 'MEMORY_DEV_SINGLE_NODE',
        degraded: this.backend.kind === 'memory' && process.env.NODE_ENV === 'production',
      };
    } catch (err) {
      this.lastHealthOk = false;
      this.lastHealthError = err instanceof Error ? err.message : 'Distributed limiter error';
      if (failMode === 'fail-open') {
        return {
          allowed: true,
          retryAfterSec: 0,
          remaining: 1,
          limit: policy.maxRequests,
          backend: 'FAIL_OPEN_DEGRADED',
          degraded: true,
        };
      }
      return {
        allowed: false,
        retryAfterSec: 15,
        remaining: 0,
        limit: policy.maxRequests,
        backend: 'FAIL_CLOSED_DENIED',
        degraded: true,
      };
    }
  }

  public async getHealthStatus(): Promise<{
    mode: 'redis' | 'memory';
    distributedReady: boolean;
    healthy: boolean;
    lastError: string | null;
  }> {
    const pingOk = await this.backend.ping();
    return {
      mode: this.backend.kind,
      distributedReady: this.backend.kind === 'redis' && pingOk,
      healthy: pingOk && this.lastHealthOk,
      lastError: this.lastHealthError,
    };
  }

  public async close(): Promise<void> {
    if (this.backend.close) {
      await this.backend.close();
    }
  }
}

export const distributedRateLimiter = new RateLimiterService();
