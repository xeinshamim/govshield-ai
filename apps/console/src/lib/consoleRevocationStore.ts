import crypto from "node:crypto";
import net from "node:net";
import tls from "node:tls";

// Shared Redis key prefixes aligned 1:1 with FastAPI services/api/app/core/oidc.py
// so revocations propagate instantly across ALL Console BFF AND FastAPI replicas.
export const REDIS_REVOKED_SID_PREFIX = "govshield:revoked_sid:";
export const REDIS_REVOKED_SUB_PREFIX = "govshield:revoked_sub_before:";
export const REDIS_REVOKED_JTI_PREFIX = "govshield:revoked_jti:";
export const REDIS_CONSUMED_PKCE_PREFIX = "govshield:consumed_pkce_state:";

const MAX_LOCAL_ENTRIES = 50_000;
const PRUNE_TARGET = 40_000;

export class ConsoleRevocationStoreUnavailableError extends Error {
  public readonly code = "console/revocation-store-unavailable";
  constructor(message: string) {
    super(message);
    this.name = "ConsoleRevocationStoreUnavailableError";
  }
}

export interface ConsoleDistributedRevocationBackend {
  readonly kind: "redis" | "custom";
  setEx(key: string, ttlSeconds: number, value: string): Promise<void>;
  setNxEx(key: string, ttlSeconds: number, value: string): Promise<boolean>;
  get(key: string): Promise<string | null>;
  exists(key: string): Promise<boolean>;
}

/**
 * Minimal, zero-dependency native Node.js Redis RESP2 client supporting redis:// and rediss://.
 * Uses strict socket timeouts (1500ms) and one-shot pipelined commands so Console BFF replicas
 * share JTI/SID/SUB revocations and PKCE one-time state with FastAPI without external packages.
 */
class NativeRedisRevocationBackend implements ConsoleDistributedRevocationBackend {
  public readonly kind = "redis" as const;
  private readonly host: string;
  private readonly port: number;
  private readonly useTls: boolean;
  private readonly username?: string;
  private readonly password?: string;
  private readonly dbIndex: number;
  private readonly timeoutMs: number;

  constructor(redisUrl: string, timeoutMs = 1500) {
    const parsed = new URL(redisUrl);
    if (parsed.protocol !== "redis:" && parsed.protocol !== "rediss:") {
      throw new Error("REDIS_URL must use redis:// or rediss:// protocol.");
    }
    this.host = parsed.hostname;
    this.port = parsed.port ? Number(parsed.port) : 6379;
    this.useTls = parsed.protocol === "rediss:";
    this.username = parsed.username ? decodeURIComponent(parsed.username) : undefined;
    this.password = parsed.password ? decodeURIComponent(parsed.password) : undefined;
    const rawDb = parsed.pathname.replace(/^\//, "").trim();
    this.dbIndex = rawDb && /^\d+$/.test(rawDb) ? Number(rawDb) : 0;
    this.timeoutMs = timeoutMs;
  }

  private encodeCommand(args: string[]): Buffer {
    const chunks: string[] = [`*${args.length}\r\n`];
    for (const arg of args) {
      const byteLen = Buffer.byteLength(arg, "utf8");
      chunks.push(`$${byteLen}\r\n${arg}\r\n`);
    }
    return Buffer.from(chunks.join(""), "utf8");
  }

  private parseRespReply(buf: Buffer, offset = 0): { value: string | number | null; nextOffset: number } | null {
    if (offset >= buf.length) return null;
    const prefix = buf[offset];
    const crlf = buf.indexOf("\r\n", offset);
    if (crlf === -1) return null;

    const line = buf.subarray(offset + 1, crlf).toString("utf8");
    if (prefix === 43 /* + */) {
      return { value: line, nextOffset: crlf + 2 };
    }
    if (prefix === 45 /* - */) {
      throw new ConsoleRevocationStoreUnavailableError(`Redis command error: ${line}`);
    }
    if (prefix === 58 /* : */) {
      return { value: Number(line), nextOffset: crlf + 2 };
    }
    if (prefix === 36 /* $ */) {
      const len = Number(line);
      if (len === -1) {
        return { value: null, nextOffset: crlf + 2 };
      }
      const end = crlf + 2 + len + 2;
      if (buf.length < end) return null;
      return {
        value: buf.subarray(crlf + 2, crlf + 2 + len).toString("utf8"),
        nextOffset: end,
      };
    }
    throw new ConsoleRevocationStoreUnavailableError("Unexpected Redis RESP reply type.");
  }

  private exec(command: string[]): Promise<string | number | null> {
    return new Promise((resolve, reject) => {
      const commands: string[][] = [];
      if (this.password) {
        if (this.username) {
          commands.push(["AUTH", this.username, this.password]);
        } else {
          commands.push(["AUTH", this.password]);
        }
      }
      if (this.dbIndex > 0) {
        commands.push(["SELECT", String(this.dbIndex)]);
      }
      commands.push(command);

      const expectedReplies = commands.length;
      const payload = Buffer.concat(commands.map((c) => this.encodeCommand(c)));

      const socket: net.Socket = this.useTls
        ? tls.connect({
            host: this.host,
            port: this.port,
            servername: this.host,
            rejectUnauthorized: process.env.GOVSHIELD_REDIS_TLS_INSECURE !== "true",
          })
        : net.createConnection({ host: this.host, port: this.port });

      let settled = false;
      let recv = Buffer.alloc(0);

      const finish = (err: Error | null, val?: string | number | null) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (err) {
          reject(err);
        } else {
          resolve(val ?? null);
        }
      };

      socket.setTimeout(this.timeoutMs, () => {
        finish(new ConsoleRevocationStoreUnavailableError("Redis revocation store timed out."));
      });

      socket.on("error", (err) => {
        finish(
          new ConsoleRevocationStoreUnavailableError(
            `Redis revocation store connection error: ${err.message}`
          )
        );
      });

      socket.on(this.useTls ? "secureConnect" : "connect", () => {
        socket.write(payload);
      });

      socket.on("data", (chunk: Buffer) => {
        recv = Buffer.concat([recv, chunk]);
        try {
          let offset = 0;
          let parsedCount = 0;
          let lastValue: string | number | null = null;
          while (parsedCount < expectedReplies) {
            const parsed = this.parseRespReply(recv, offset);
            if (!parsed) return;
            lastValue = parsed.value;
            offset = parsed.nextOffset;
            parsedCount += 1;
          }
          finish(null, lastValue);
        } catch (err) {
          finish(err instanceof Error ? err : new ConsoleRevocationStoreUnavailableError(String(err)));
        }
      });
    });
  }

  public async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    await this.exec(["SETEX", key, String(Math.max(60, Math.floor(ttlSeconds))), value]);
  }

  public async setNxEx(key: string, ttlSeconds: number, value: string): Promise<boolean> {
    const reply = await this.exec(["SET", key, value, "EX", String(Math.max(30, Math.floor(ttlSeconds))), "NX"]);
    return reply === "OK";
  }

  public async get(key: string): Promise<string | null> {
    const reply = await this.exec(["GET", key]);
    return typeof reply === "string" ? reply : null;
  }

  public async exists(key: string): Promise<boolean> {
    const reply = await this.exec(["EXISTS", key]);
    return Number(reply) > 0;
  }
}

// Local TTL-bounded caches (always updated for fast local lookups and dev/test single-node mode)
const localRevokedSids = new Map<string, number>(); // sid -> expiresAtSec
const localRevokedJtis = new Map<string, number>(); // jti -> expiresAtSec
const localRevokedSubs = new Map<string, { cutoffSec: number; expiresAtSec: number }>();
const localConsumedPkce = new Map<string, number>(); // sha256(state) -> expiresAtSec

let overrideBackend: ConsoleDistributedRevocationBackend | null | undefined = undefined;
let cachedEnvRedisUrl: string | null = null;
let cachedEnvBackend: NativeRedisRevocationBackend | null = null;

function pruneExpiryMap(map: Map<string, number>, nowSec: number): void {
  for (const [k, exp] of map.entries()) {
    if (exp <= nowSec) map.delete(k);
  }
  if (map.size > MAX_LOCAL_ENTRIES) {
    const sorted = Array.from(map.entries()).sort((a, b) => a[1] - b[1]);
    for (let i = 0; i < map.size - PRUNE_TARGET; i += 1) {
      map.delete(sorted[i][0]);
    }
  }
}

function pruneSubMap(nowSec: number): void {
  for (const [k, entry] of localRevokedSubs.entries()) {
    if (entry.expiresAtSec <= nowSec) localRevokedSubs.delete(k);
  }
  if (localRevokedSubs.size > MAX_LOCAL_ENTRIES) {
    const sorted = Array.from(localRevokedSubs.entries()).sort(
      (a, b) => a[1].expiresAtSec - b[1].expiresAtSec
    );
    for (let i = 0; i < localRevokedSubs.size - PRUNE_TARGET; i += 1) {
      localRevokedSubs.delete(sorted[i][0]);
    }
  }
}

function resolveDistributedBackend(): ConsoleDistributedRevocationBackend | null {
  if (overrideBackend !== undefined) {
    return overrideBackend;
  }
  const redisUrl = (process.env.REDIS_URL || "").trim();
  if (!redisUrl) {
    cachedEnvRedisUrl = null;
    cachedEnvBackend = null;
    return null;
  }
  if (cachedEnvRedisUrl !== redisUrl || !cachedEnvBackend) {
    cachedEnvBackend = new NativeRedisRevocationBackend(redisUrl);
    cachedEnvRedisUrl = redisUrl;
  }
  return cachedEnvBackend;
}

export function isDistributedRevocationRequired(): boolean {
  if (process.env.GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION?.trim().toLowerCase() === "true") {
    return true;
  }
  return process.env.NODE_ENV === "production" && Boolean((process.env.REDIS_URL || "").trim());
}

function shouldFailClosedOnStoreError(backend: ConsoleDistributedRevocationBackend | null): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION?.trim().toLowerCase() === "true" ||
    Boolean(backend)
  );
}

export function setConsoleRevocationBackendForTests(
  backend: ConsoleDistributedRevocationBackend | null | undefined
): void {
  overrideBackend = backend;
}

export function clearConsoleLocalRevocationsForTests(): void {
  localRevokedSids.clear();
  localRevokedJtis.clear();
  localRevokedSubs.clear();
  localConsumedPkce.clear();
}

export function revokeSidLocal(sid: string, ttlSeconds = 86400): void {
  const clean = sid.trim();
  if (!clean) return;
  const nowSec = Math.floor(Date.now() / 1000);
  pruneExpiryMap(localRevokedSids, nowSec);
  const bounded = Math.max(60, Math.min(Math.floor(ttlSeconds), 86400 * 7));
  localRevokedSids.set(clean, nowSec + bounded);
}

export function revokeJtiLocal(jti: string, ttlSeconds = 86400): void {
  const clean = jti.trim();
  if (!clean) return;
  const nowSec = Math.floor(Date.now() / 1000);
  pruneExpiryMap(localRevokedJtis, nowSec);
  const bounded = Math.max(60, Math.min(Math.floor(ttlSeconds), 86400 * 7));
  localRevokedJtis.set(clean, nowSec + bounded);
}

export function revokeSubLocal(sub: string, revokedBeforeEpochSec?: number, ttlSeconds = 86400): void {
  const clean = sub.trim();
  if (!clean) return;
  const nowSec = Math.floor(Date.now() / 1000);
  pruneSubMap(nowSec);
  const cutoff =
    typeof revokedBeforeEpochSec === "number" && Number.isFinite(revokedBeforeEpochSec)
      ? Math.floor(revokedBeforeEpochSec)
      : nowSec;
  const bounded = Math.max(60, Math.min(Math.floor(ttlSeconds), 86400 * 7));
  const prev = localRevokedSubs.get(clean);
  localRevokedSubs.set(clean, {
    cutoffSec: prev ? Math.max(prev.cutoffSec, cutoff) : cutoff,
    expiresAtSec: nowSec + bounded,
  });
}

export function isRevokedLocal(params: {
  sid?: string;
  jti?: string;
  sub?: string;
  issuedAtEpochSec?: number;
}): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  pruneExpiryMap(localRevokedSids, nowSec);
  pruneExpiryMap(localRevokedJtis, nowSec);
  pruneSubMap(nowSec);

  if (params.sid && localRevokedSids.has(params.sid.trim())) {
    return true;
  }
  if (params.jti && localRevokedJtis.has(params.jti.trim())) {
    return true;
  }
  if (params.sub) {
    const entry = localRevokedSubs.get(params.sub.trim());
    if (entry && entry.expiresAtSec > nowSec) {
      const iat =
        typeof params.issuedAtEpochSec === "number" && Number.isFinite(params.issuedAtEpochSec)
          ? params.issuedAtEpochSec
          : 0;
      if (iat <= entry.cutoffSec) {
        return true;
      }
    }
  }
  return false;
}

export async function revokeSidDistributed(sid: string, ttlSeconds = 86400): Promise<void> {
  const clean = sid.trim();
  if (!clean) return;
  const bounded = Math.max(60, Math.min(Math.floor(ttlSeconds), 86400 * 7));
  revokeSidLocal(clean, bounded);

  const backend = resolveDistributedBackend();
  if (!backend) {
    if (isDistributedRevocationRequired()) {
      throw new ConsoleRevocationStoreUnavailableError(
        "Distributed revocation backend (REDIS_URL) is required in this environment."
      );
    }
    return;
  }
  try {
    await backend.setEx(`${REDIS_REVOKED_SID_PREFIX}${clean}`, bounded, "1");
  } catch (err) {
    if (shouldFailClosedOnStoreError(backend)) {
      throw err instanceof ConsoleRevocationStoreUnavailableError
        ? err
        : new ConsoleRevocationStoreUnavailableError("Distributed SID revocation write failed.");
    }
  }
}

export async function revokeJtiDistributed(jti: string, ttlSeconds = 86400): Promise<void> {
  const clean = jti.trim();
  if (!clean) return;
  const bounded = Math.max(60, Math.min(Math.floor(ttlSeconds), 86400 * 7));
  revokeJtiLocal(clean, bounded);

  const backend = resolveDistributedBackend();
  if (!backend) {
    if (isDistributedRevocationRequired()) {
      throw new ConsoleRevocationStoreUnavailableError(
        "Distributed revocation backend (REDIS_URL) is required in this environment."
      );
    }
    return;
  }
  try {
    await backend.setEx(`${REDIS_REVOKED_JTI_PREFIX}${clean}`, bounded, "1");
  } catch (err) {
    if (shouldFailClosedOnStoreError(backend)) {
      throw err instanceof ConsoleRevocationStoreUnavailableError
        ? err
        : new ConsoleRevocationStoreUnavailableError("Distributed JTI revocation write failed.");
    }
  }
}

export async function revokeSubDistributed(
  sub: string,
  revokedBeforeEpochSec?: number,
  ttlSeconds = 86400
): Promise<void> {
  const clean = sub.trim();
  if (!clean) return;
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoff =
    typeof revokedBeforeEpochSec === "number" && Number.isFinite(revokedBeforeEpochSec)
      ? Math.floor(revokedBeforeEpochSec)
      : nowSec;
  const bounded = Math.max(60, Math.min(Math.floor(ttlSeconds), 86400 * 7));
  revokeSubLocal(clean, cutoff, bounded);

  const backend = resolveDistributedBackend();
  if (!backend) {
    if (isDistributedRevocationRequired()) {
      throw new ConsoleRevocationStoreUnavailableError(
        "Distributed revocation backend (REDIS_URL) is required in this environment."
      );
    }
    return;
  }
  try {
    await backend.setEx(`${REDIS_REVOKED_SUB_PREFIX}${clean}`, bounded, String(cutoff));
  } catch (err) {
    if (shouldFailClosedOnStoreError(backend)) {
      throw err instanceof ConsoleRevocationStoreUnavailableError
        ? err
        : new ConsoleRevocationStoreUnavailableError("Distributed subject revocation write failed.");
    }
  }
}

export async function isRevokedDistributed(params: {
  sid?: string;
  jti?: string;
  sub?: string;
  issuedAtEpochSec?: number;
}): Promise<boolean> {
  if (isRevokedLocal(params)) {
    return true;
  }

  const backend = resolveDistributedBackend();
  if (!backend) {
    if (isDistributedRevocationRequired()) {
      throw new ConsoleRevocationStoreUnavailableError(
        "Distributed revocation backend (REDIS_URL) is required in this environment."
      );
    }
    return false;
  }

  try {
    if (params.sid && params.sid.trim()) {
      if (await backend.exists(`${REDIS_REVOKED_SID_PREFIX}${params.sid.trim()}`)) {
        revokeSidLocal(params.sid.trim(), 300);
        return true;
      }
    }
    if (params.jti && params.jti.trim()) {
      if (await backend.exists(`${REDIS_REVOKED_JTI_PREFIX}${params.jti.trim()}`)) {
        revokeJtiLocal(params.jti.trim(), 300);
        return true;
      }
    }
    if (params.sub && params.sub.trim()) {
      const rawCutoff = await backend.get(`${REDIS_REVOKED_SUB_PREFIX}${params.sub.trim()}`);
      if (rawCutoff !== null) {
        const cutoff = Number(rawCutoff);
        if (Number.isFinite(cutoff)) {
          const iat =
            typeof params.issuedAtEpochSec === "number" && Number.isFinite(params.issuedAtEpochSec)
              ? params.issuedAtEpochSec
              : 0;
          if (iat <= cutoff) {
            return true;
          }
        }
      }
    }
    return false;
  } catch (err) {
    if (shouldFailClosedOnStoreError(backend)) {
      // Fail closed when distributed revocation store cannot be reached
      throw err instanceof ConsoleRevocationStoreUnavailableError
        ? err
        : new ConsoleRevocationStoreUnavailableError("Distributed revocation lookup failed.");
    }
    return false;
  }
}

/**
 * Atomically marks a PKCE `state` value as consumed across all Console replicas (AUTH-P1-01).
 * Returns `true` on first redemption and `false` if already consumed (replay rejected).
 */
export async function consumePkceStateOnce(state: string, ttlSeconds = 300): Promise<boolean> {
  const clean = state.trim();
  if (!clean) return false;
  const hash = crypto.createHash("sha256").update(clean, "utf8").digest("hex");
  const nowSec = Math.floor(Date.now() / 1000);
  pruneExpiryMap(localConsumedPkce, nowSec);

  if (localConsumedPkce.has(hash)) {
    return false;
  }

  const bounded = Math.max(60, Math.min(Math.floor(ttlSeconds), 900));
  const backend = resolveDistributedBackend();
  if (backend) {
    try {
      const acquired = await backend.setNxEx(`${REDIS_CONSUMED_PKCE_PREFIX}${hash}`, bounded, "1");
      if (!acquired) {
        localConsumedPkce.set(hash, nowSec + bounded);
        return false;
      }
    } catch (err) {
      if (shouldFailClosedOnStoreError(backend)) {
        throw err instanceof ConsoleRevocationStoreUnavailableError
          ? err
          : new ConsoleRevocationStoreUnavailableError("Distributed PKCE anti-replay check failed.");
      }
    }
  } else if (isDistributedRevocationRequired()) {
    throw new ConsoleRevocationStoreUnavailableError(
      "Distributed PKCE anti-replay backend (REDIS_URL) is required in this environment."
    );
  }

  localConsumedPkce.set(hash, nowSec + bounded);
  return true;
}
