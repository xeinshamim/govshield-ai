import Redis from 'ioredis';

export interface CachedIdempotentResponse {
  statusCode: number;
  body: unknown;
  payloadSha256: string;
  expiresAtMs: number;
}

export class ExpressIdempotencyStore {
  private readonly memory = new Map<string, CachedIdempotentResponse>();
  private readonly maxMemoryEntries = 5000;
  private readonly defaultTtlMs = 15 * 60 * 1000;
  private redisClient: Redis | null = null;
  private redisUrlMemo = '';

  private getRedis(): Redis | null {
    const url = process.env.REDIS_URL?.trim() || '';
    if (!url) {
      return null;
    }
    if (!this.redisClient || this.redisUrlMemo !== url) {
      if (this.redisClient) {
        void this.redisClient.quit().catch(() => undefined);
      }
      this.redisClient = new Redis(url, {
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        connectTimeout: 2500,
        lazyConnect: true,
      });
      this.redisUrlMemo = url;
    }
    return this.redisClient;
  }

  public isDistributedConfigured(): boolean {
    return Boolean(process.env.REDIS_URL?.trim());
  }

  public getSync(key: string): CachedIdempotentResponse | null {
    const now = Date.now();
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs <= now) {
      this.memory.delete(key);
      return null;
    }
    return entry;
  }

  public async get(key: string): Promise<{ entry: CachedIdempotentResponse | null; backend: 'redis' | 'memory' }> {
    const redis = this.getRedis();
    if (redis) {
      try {
        if (redis.status === 'wait') {
          await redis.connect();
        }
        const raw = await redis.get(`gs:idemp:${key}`);
        if (raw) {
          const parsed = JSON.parse(raw) as CachedIdempotentResponse;
          if (parsed && typeof parsed.statusCode === 'number' && typeof parsed.payloadSha256 === 'string') {
            return { entry: parsed, backend: 'redis' };
          }
        }
        return { entry: null, backend: 'redis' };
      } catch {
        // Fall through to local cache only if Redis briefly drops in non-strict mode
      }
    }
    return { entry: this.getSync(key), backend: 'memory' };
  }

  public setSync(key: string, entry: Omit<CachedIdempotentResponse, 'expiresAtMs'>, ttlMs = this.defaultTtlMs): void {
    const now = Date.now();
    for (const [k, existing] of this.memory.entries()) {
      if (existing.expiresAtMs <= now) {
        this.memory.delete(k);
      }
    }
    if (this.memory.size >= this.maxMemoryEntries) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey) {
        this.memory.delete(oldestKey);
      }
    }
    this.memory.set(key, {
      ...entry,
      expiresAtMs: now + ttlMs,
    });
  }

  public async set(key: string, entry: Omit<CachedIdempotentResponse, 'expiresAtMs'>, ttlMs = this.defaultTtlMs): Promise<void> {
    this.setSync(key, entry, ttlMs);
    const redis = this.getRedis();
    if (!redis) {
      return;
    }
    try {
      if (redis.status === 'wait') {
        await redis.connect();
      }
      const record: CachedIdempotentResponse = {
        ...entry,
        expiresAtMs: Date.now() + ttlMs,
      };
      await redis.set(`gs:idemp:${key}`, JSON.stringify(record), 'PX', ttlMs, 'NX');
    } catch {
      // Best-effort replica sync; caller response already succeeded
    }
  }

  public async close(): Promise<void> {
    if (this.redisClient && this.redisClient.status !== 'end') {
      await this.redisClient.quit().catch(() => {
        this.redisClient?.disconnect();
      });
    }
    this.redisClient = null;
    this.memory.clear();
  }
}

export const expressIdempotencyStore = new ExpressIdempotencyStore();
