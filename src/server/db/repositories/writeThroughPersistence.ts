import crypto from 'crypto';
import fs from 'fs';
import { pgClientManager } from '../pgClient.ts';
import {
  DomainStateRepository,
  domainStateRepository,
  type TrackBDomainName,
} from './domainStateRepository.ts';

export interface WriteThroughPersistenceOptions {
  domainName: TrackBDomainName;
  tenantKey: string;
  localFilePath: string;
  repository?: DomainStateRepository;
  isLocalFallbackAllowed?: () => boolean;
}

/**
 * Dual-mode sovereign persistence adapter closing GAP-01:
 *  - When PostgreSQL is configured (or an injected DomainStateRepository is active),
 *    all mutations write through to `soc.domain_state_snapshots` inside an RLS-bound
 *    parameterized transaction with SHA-256 payload integrity hashing.
 *  - When `GOVSHIELD_STORAGE_BACKEND=postgres` (or production without explicit local waiver)
 *    and PostgreSQL is NOT configured, fails closed instead of silently writing local JSON.
 *  - In local development/test sandbox mode, maintains atomic `0o600` JSON persistence.
 */
export class WriteThroughPersistenceAdapter<TState> {
  private readonly domainName: TrackBDomainName;
  private readonly tenantKey: string;
  private readonly localFilePath: string;
  private readonly repository: DomainStateRepository;
  private readonly checkLocalFallbackAllowed: () => boolean;
  private pendingWrites: Set<Promise<void>> = new Set();
  private lastWriteError: Error | null = null;
  private postgresWriteCount = 0;

  constructor(opts: WriteThroughPersistenceOptions) {
    this.domainName = opts.domainName;
    this.tenantKey = opts.tenantKey;
    this.localFilePath = opts.localFilePath;
    this.repository = opts.repository ?? domainStateRepository;
    this.checkLocalFallbackAllowed =
      opts.isLocalFallbackAllowed ?? (() => pgClientManager.isLocalFallbackAllowed());
  }

  public isPostgresActive(): boolean {
    return this.repository.isPostgresActive();
  }

  public getStats(): {
    domainName: TrackBDomainName;
    tenantKey: string;
    postgresActive: boolean;
    postgresWriteCount: number;
    lastWriteError: string | null;
  } {
    return {
      domainName: this.domainName,
      tenantKey: this.tenantKey,
      postgresActive: this.isPostgresActive(),
      postgresWriteCount: this.postgresWriteCount,
      lastWriteError: this.lastWriteError ? this.lastWriteError.message : null,
    };
  }

  public assertStorageAllowed(): void {
    if (!this.isPostgresActive() && !this.checkLocalFallbackAllowed()) {
      throw new Error(
        `Fail-closed storage enforcement (${this.domainName}): PostgreSQL DATABASE_URL is required when GOVSHIELD_STORAGE_BACKEND=postgres or in production without explicit local persistence waiver.`,
      );
    }
  }

  /**
   * Cold-start initialization helper: enforces fail-closed storage policy on startup
   * and seeds local JSON only when local fallback is allowed. NEVER overwrites
   * authoritative shared PostgreSQL snapshots with empty default state on pod boot.
   */
  public seedLocalIfAllowed(initialState: TState): void {
    this.assertStorageAllowed();
    if (this.checkLocalFallbackAllowed()) {
      const tmpPath = `${this.localFilePath}.tmp-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
      fs.writeFileSync(tmpPath, JSON.stringify(initialState, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpPath, this.localFilePath);
    }
  }

  public persist(nextState: TState, updatedByUid = 'system-service'): void {
    this.assertStorageAllowed();

    // Local atomic JSON mirror when local fallback is allowed (dev/sandbox/cache)
    if (this.checkLocalFallbackAllowed()) {
      const tmpPath = `${this.localFilePath}.tmp-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
      fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpPath, this.localFilePath);
    }

    // Authoritative PostgreSQL write-through when DATABASE_URL / repository is active
    if (this.isPostgresActive()) {
      const writePromise = this.repository
        .saveSnapshot<TState>({
          domainName: this.domainName,
          tenantKey: this.tenantKey,
          payload: nextState,
          updatedByUid,
          roleContext: 'platform_superadmin',
        })
        .then(() => {
          this.postgresWriteCount += 1;
          this.lastWriteError = null;
        })
        .catch((err: unknown) => {
          const normalized = err instanceof Error ? err : new Error(String(err));
          this.lastWriteError = normalized;
          console.error(
            JSON.stringify({
              event: 'postgres_write_through_failed',
              domain: this.domainName,
              tenantKey: this.tenantKey,
              message: normalized.message,
            }),
          );
        });

      const tracked = writePromise.finally(() => {
        this.pendingWrites.delete(tracked);
      });
      this.pendingWrites.add(tracked);
    }
  }

  public async hydrateFromPostgres(): Promise<TState | null> {
    if (!this.isPostgresActive()) {
      return null;
    }
    const snapshot = await this.repository.loadSnapshot<TState>(
      this.domainName,
      this.tenantKey,
      'platform_superadmin',
    );
    return snapshot ? snapshot.payload : null;
  }

  public async flushPendingWrites(): Promise<void> {
    if (this.pendingWrites.size === 0) return;
    await Promise.all(Array.from(this.pendingWrites));
  }
}
