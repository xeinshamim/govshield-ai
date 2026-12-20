import type { PoolClient, QueryResult, QueryResultRow } from 'pg';
import { pgClientManager } from '../pgClient.ts';

export interface QueryExecutorLike {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<QueryResult<T>>;
}

export interface TenantTransactionRunnerLike {
  isConfigured(): boolean;
  isLocalFallbackAllowed(): boolean;
  withTenantTransaction<T>(
    tenantId: string,
    fn: (client: PoolClient) => Promise<T>,
  ): Promise<T>;
}

const TENANT_KEY_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLE_PATTERN = /^[a-z0-9_]{3,64}$/;

/**
 * Base class for tenant-isolated PostgreSQL repositories.
 * Enforces parameterized SQL, strict tenant key validation, and transaction-local
 * PostgreSQL Row-Level Security (RLS) GUC binding on every operation.
 */
export abstract class BaseTenantRepository {
  protected readonly runner: TenantTransactionRunnerLike;

  constructor(runner: TenantTransactionRunnerLike = pgClientManager) {
    this.runner = runner;
  }

  public isPostgresActive(): boolean {
    return this.runner.isConfigured();
  }

  protected assertValidTenantKey(tenantKey: string): string {
    const normalized = tenantKey.trim();
    if (!TENANT_KEY_PATTERN.test(normalized)) {
      throw new Error(`Invalid tenant key '${tenantKey}' rejected before repository transaction.`);
    }
    return normalized;
  }

  protected parseOptionalTenantUuid(tenantKey: string): string | null {
    return UUID_PATTERN.test(tenantKey) ? tenantKey : null;
  }

  protected async runInTenantScope<T>(
    tenantKey: string,
    fn: (client: QueryExecutorLike) => Promise<T>,
    options?: { roleContext?: string },
  ): Promise<T> {
    const validTenant = this.assertValidTenantKey(tenantKey);
    const roleContext = options?.roleContext?.trim();
    if (roleContext && !ROLE_PATTERN.test(roleContext)) {
      throw new Error(`Invalid PostgreSQL RLS role context '${roleContext}'.`);
    }

    return this.runner.withTenantTransaction(validTenant, async (client) => {
      if (roleContext) {
        await client.query("SELECT set_config('app.current_role', $1, true)", [roleContext]);
      }
      return fn(client);
    });
  }
}
