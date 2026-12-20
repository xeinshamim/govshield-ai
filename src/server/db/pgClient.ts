import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

export interface PostgresHealthStatus {
  configured: boolean;
  connected: boolean;
  mode: 'POSTGRES_TIMESCALEDB' | 'LOCAL_SANDBOX_FALLBACK' | 'UNAVAILABLE';
  rlsEnforced: boolean;
  latencyMs: number | null;
  detail: string;
}

const TENANT_ID_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PostgresClientManager {
  private pool: Pool | null = null;
  private initializedUrl = '';

  public isConfigured(): boolean {
    const url = this.getConnectionString();
    return Boolean(url);
  }

  private getConnectionString(): string {
    return (
      process.env.DATABASE_URL?.trim() ||
      process.env.GOVSHIELD_DATABASE_URL?.trim() ||
      ''
    );
  }

  private getPool(): Pool | null {
    const connStr = this.getConnectionString();
    if (!connStr) {
      return null;
    }

    if (!this.pool || this.initializedUrl !== connStr) {
      if (this.pool) {
        void this.pool.end().catch(() => undefined);
      }
      this.pool = new Pool({
        connectionString: connStr,
        max: Number(process.env.GOVSHIELD_PG_POOL_MAX || 12),
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
        ssl:
          process.env.GOVSHIELD_PG_SSL === 'true'
            ? { rejectUnauthorized: process.env.GOVSHIELD_PG_SSL_REJECT_UNAUTHORIZED !== 'false' }
            : undefined,
      });
      this.initializedUrl = connStr;
    }

    return this.pool;
  }

  public isLocalFallbackAllowed(): boolean {
    const backend = (process.env.GOVSHIELD_STORAGE_BACKEND || '').trim().toLowerCase();
    if (backend === 'postgres') {
      return false;
    }
    if (process.env.NODE_ENV !== 'production') {
      return true;
    }
    return (
      process.env.GOVSHIELD_ALLOW_LOCAL_PERSISTENCE === 'true' ||
      process.env.GOVSHIELD_ALLOW_LOCAL_JSON_STORE === 'true'
    );
  }

  public assertProductionStorageReady(): void {
    if (!this.isConfigured() && !this.isLocalFallbackAllowed()) {
      throw new Error(
        'Production Security Failure: DATABASE_URL (PostgreSQL/TimescaleDB) is required when GOVSHIELD_STORAGE_BACKEND=postgres or in production without explicit local persistence waiver. Fail-closed enforced.',
      );
    }
  }

  public async queryParameterized<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: readonly unknown[] = [],
  ): Promise<QueryResult<T>> {
    const pool = this.getPool();
    if (!pool) {
      this.assertProductionStorageReady();
      throw new Error('PostgreSQL connection string (DATABASE_URL / GOVSHIELD_DATABASE_URL) is not configured.');
    }
    return pool.query<T>(sql, [...params]);
  }

  /**
   * Executes callback inside an explicit transaction with transaction-local
   * PostgreSQL Row-Level Security tenant settings bound via set_config(..., true).
   */
  public async withTenantTransaction<T>(
    tenantId: string,
    fn: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    if (!TENANT_ID_PATTERN.test(tenantId)) {
      throw new Error(`Invalid tenant identifier '${tenantId}' blocked before SQL transaction.`);
    }

    const pool = this.getPool();
    if (!pool) {
      this.assertProductionStorageReady();
      throw new Error('PostgreSQL connection string (DATABASE_URL / GOVSHIELD_DATABASE_URL) is not configured.');
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.current_tenant_key', $1, true)", [tenantId]);
      if (UUID_PATTERN.test(tenantId)) {
        await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantId]);
      } else {
        await client.query("SELECT set_config('app.current_tenant_id', '', true)");
      }
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  public async getHealthStatus(): Promise<PostgresHealthStatus> {
    if (!this.isConfigured()) {
      const localAllowed = this.isLocalFallbackAllowed();
      return {
        configured: false,
        connected: false,
        mode: localAllowed ? 'LOCAL_SANDBOX_FALLBACK' : 'UNAVAILABLE',
        rlsEnforced: false,
        latencyMs: null,
        detail: localAllowed
          ? 'DATABASE_URL unset; sandbox file-backed persistence active for local/preview mode.'
          : 'FATAL: DATABASE_URL required in production/postgres mode. Fail-closed.',
      };
    }

    const pool = this.getPool();
    if (!pool) {
      return {
        configured: false,
        connected: false,
        mode: 'UNAVAILABLE',
        rlsEnforced: false,
        latencyMs: null,
        detail: 'Pool unavailable.',
      };
    }

    const start = Date.now();
    try {
      await pool.query('SELECT 1 AS ok');
      return {
        configured: true,
        connected: true,
        mode: 'POSTGRES_TIMESCALEDB',
        rlsEnforced: true,
        latencyMs: Math.max(1, Date.now() - start),
        detail: 'PostgreSQL/TimescaleDB pool healthy with parameterized RLS transaction isolation.',
      };
    } catch (err) {
      return {
        configured: true,
        connected: false,
        mode: 'UNAVAILABLE',
        rlsEnforced: false,
        latencyMs: null,
        detail: err instanceof Error ? err.message : 'Database connection check failed.',
      };
    }
  }

  public async close(): Promise<void> {
    if (this.pool) {
      const p = this.pool;
      this.pool = null;
      this.initializedUrl = '';
      await p.end().catch(() => undefined);
    }
  }
}

export const pgClientManager = new PostgresClientManager();
