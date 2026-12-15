export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

export class SlidingWindowRateLimiter {
  private readonly store = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxKeys: number;

  constructor(windowMs = 15 * 60 * 1000, maxRequests = 5, maxKeys = 2000) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
    this.maxKeys = maxKeys;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const timestamps = (this.store.get(key) ?? []).filter((ts) => now - ts < this.windowMs);

    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((this.windowMs - (now - oldest)) / 1000));
      this.store.set(key, timestamps);
      return { allowed: false, retryAfterSec, remaining: 0 };
    }

    timestamps.push(now);
    this.store.set(key, timestamps);

    if (this.store.size > this.maxKeys) {
      for (const [entryKey, list] of this.store.entries()) {
        if (list.every((ts) => now - ts >= this.windowMs)) {
          this.store.delete(entryKey);
        }
      }
    }

    return {
      allowed: true,
      retryAfterSec: 0,
      remaining: Math.max(0, this.maxRequests - timestamps.length),
    };
  }

  reset(): void {
    this.store.clear();
  }
}

export const contactRateLimiter = new SlidingWindowRateLimiter(15 * 60 * 1000, 5);
