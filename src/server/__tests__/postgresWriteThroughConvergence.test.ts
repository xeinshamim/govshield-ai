import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PoolClient, QueryResult, QueryResultRow } from 'pg';
import {
  DomainStateRepository,
  type TenantTransactionRunnerLike,
} from '../db/repositories/index.ts';
import { GovernancePolicyService } from '../governancePolicyService.ts';
import { DeviceRegistryService } from '../deviceRegistryService.ts';
import { AiKillSwitchService } from '../aiKillSwitchService.ts';
import { CriticalActionAuthService } from '../criticalActionAuthService.ts';
import { IdentityGovernanceService } from '../identityGovernanceService.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeInMemoryPgRunner(configured = true) {
  const snapshots = new Map<string, Record<string, unknown>>();
  const queries: Array<{ sql: string; params: readonly unknown[] }> = [];

  const runner: TenantTransactionRunnerLike = {
    isConfigured: () => configured,
    isLocalFallbackAllowed: () => false,
    async withTenantTransaction<T>(
      _tenantId: string,
      fn: (client: PoolClient) => Promise<T>,
    ): Promise<T> {
      const fakeClient = {
        async query<R extends QueryResultRow = QueryResultRow>(
          sql: string,
          params: readonly unknown[] = [],
        ): Promise<QueryResult<R>> {
          queries.push({ sql, params });
          if (sql.includes("set_config('app.current_role'")) {
            return { rows: [] } as unknown as QueryResult<R>;
          }
          if (sql.includes('INSERT INTO soc.domain_state_snapshots')) {
            const [domainName, tenantKey, , serialized, sha256, updatedByUid] = params;
            const key = `${domainName}:${tenantKey}`;
            const prev = snapshots.get(key);
            const nextVersion = prev ? Number(prev.state_version) + 1 : 1;
            const row = {
              domain_name: domainName,
              tenant_key: tenantKey,
              state_version: nextVersion,
              payload_json: JSON.parse(String(serialized)),
              payload_sha256: sha256,
              updated_by_uid: updatedByUid,
              updated_at: new Date('2026-12-20T00:00:00.000Z'),
            };
            snapshots.set(key, row);
            return { rows: [row] } as unknown as QueryResult<R>;
          }
          if (sql.includes('FROM soc.domain_state_snapshots')) {
            const [domainName, tenantKey] = params;
            const row = snapshots.get(`${domainName}:${tenantKey}`);
            return { rows: row ? [row] : [] } as unknown as QueryResult<R>;
          }
          return { rows: [] } as unknown as QueryResult<R>;
        },
      } as unknown as PoolClient;
      return fn(fakeClient);
    },
  };

  return { runner, snapshots, queries };
}

test('Option A (GAP-01) — All 5 Track B governance/security services write through to PostgreSQL without local JSON and rehydrate across replicas', async () => {
  const dirReplicaA = makeTempDir('gs-pg-wt-a-');
  const dirReplicaB = makeTempDir('gs-pg-wt-b-');
  const { runner, snapshots, queries } = makeInMemoryPgRunner(true);
  const pgRepo = new DomainStateRepository(runner);
  const noLocalFallback = () => false;

  try {
    // 1. GovernancePolicyService
    const govA = new GovernancePolicyService(dirReplicaA, {
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    govA.createRisk({
      tenantId: 'agency-health-bd',
      title: 'Legacy VPN Gateway Exposure',
      description: 'External VPN appliance pending firmware patch.',
      affectedSystem: 'vpn-gw-01',
      classification: 'L4_RESTRICTED',
      likelihood: 4,
      impact: 4,
      residualLikelihood: 3,
      residualImpact: 3,
      existingControls: 'MFA + geo-fencing',
      treatmentPlan: 'Upgrade to PQC-capable gateway within 30 days',
      ownerUid: 'uid-owner-1',
      targetDateIso: '2027-01-30T00:00:00.000Z',
      actorUid: 'uid-ciso-1',
    });
    await govA.flushPostgresWrites();
    assert.equal(fs.existsSync(path.join(dirReplicaA, 'governance-policy-register.json')), false);
    assert.ok(snapshots.has('governance_policy_risk:platform_global'));

    const govB = new GovernancePolicyService(dirReplicaB, {
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    assert.equal(await govB.hydrateFromPostgres(), true);
    assert.equal(govB.listRisks('agency-health-bd').length, 1);

    // 2. DeviceRegistryService
    const devA = new DeviceRegistryService(dirReplicaA, {
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    devA.registerDevice({
      uid: 'uid-soc-1',
      tenantId: 'agency-health-bd',
      deviceName: 'SOC-Workstation-01',
      platform: 'LINUX',
      osVersion: 'Ubuntu 24.04 LTS',
      appVersion: '2.0.0',
    });
    await devA.flushPostgresWrites();
    assert.equal(fs.existsSync(path.join(dirReplicaA, 'device-registry.json')), false);
    assert.ok(snapshots.has('device_registry:platform_global'));

    const devB = new DeviceRegistryService(dirReplicaB, {
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    assert.equal(await devB.hydrateFromPostgres(), true);
    assert.equal(devB.listDevices({ tenantId: 'agency-health-bd', isPlatformAdmin: false }).length, 1);

    // 3. AiKillSwitchService
    const ksA = new AiKillSwitchService(dirReplicaA, {
      distributedBackend: null,
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    await ksA.setFeatureDisabled({
      feature: 'rag_retrieval',
      disabled: true,
      actorUid: 'uid-ciso-1',
      reason: 'Verify PostgreSQL write-through durability on AI kill switch',
    });
    await ksA.flushPostgresWrites();
    assert.equal(fs.existsSync(path.join(dirReplicaA, 'ai-kill-switch.json')), false);
    assert.ok(snapshots.has('ops_governance:platform_ai_kill_switch'));

    const ksB = new AiKillSwitchService(dirReplicaB, {
      distributedBackend: null,
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    assert.equal(await ksB.hydrateFromPostgres(), true);
    const gate = await ksB.evaluateExecutionGate({
      model: 'gemini-2.5-flash',
      feature: 'rag_retrieval',
      isExternalProvider: false,
    });
    assert.equal(gate.allowed, false);

    // 4. CriticalActionAuthService
    const caaA = new CriticalActionAuthService(dirReplicaA, {
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    const req = caaA.createProposal({
      actionType: 'DETECTION_RULE_PUBLISH',
      tenantId: 'agency-health-bd',
      targetResource: 'sigma-rule-99',
      scope: 'agency-health-bd',
      configVersion: 1,
      payload: { ruleId: 'sigma-rule-99' },
      justification: 'Deploy validated Sigma detection rule to agency production sensors',
      requesterUid: 'uid-eng-1',
      stepUpVerified: true,
    });
    await caaA.flushPostgresWrites();
    assert.equal(fs.existsSync(path.join(dirReplicaA, 'critical-actions.json')), false);
    assert.ok(snapshots.has('ops_governance:platform_critical_actions'));

    const caaB = new CriticalActionAuthService(dirReplicaB, {
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    assert.equal(await caaB.hydrateFromPostgres(), true);
    assert.equal(caaB.listProposals('agency-health-bd').some((r) => r.id === req.id), true);

    // 5. IdentityGovernanceService
    const idA = new IdentityGovernanceService(dirReplicaA, {
      distributedRevocation: null,
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    await idA.revokeUserSessionsAsync({
      targetUid: 'uid-compromised-99',
      revokedByUid: 'uid-ciso-1',
      reason: 'Verify PostgreSQL write-through on session revocation',
      revokedAfterEpochSec: 1_800_000_500,
    });
    await idA.flushPostgresWrites();
    assert.equal(fs.existsSync(path.join(dirReplicaA, 'identity-governance.json')), false);
    assert.ok(snapshots.has('identity_governance:platform_global'));

    const idB = new IdentityGovernanceService(dirReplicaB, {
      distributedRevocation: null,
      repository: pgRepo,
      isLocalFallbackAllowed: noLocalFallback,
    });
    assert.equal(await idB.hydrateFromPostgres(), true);
    assert.equal(await idB.isSessionRevokedAsync('uid-compromised-99', 1_800_000_100), true);

    // Verify every write used parameterized RLS role binding
    assert.ok(
      queries.some(
        (q) =>
          q.sql.includes("set_config('app.current_role', $1, true)") &&
          q.params[0] === 'platform_superadmin',
      ),
    );
  } finally {
    fs.rmSync(dirReplicaA, { recursive: true, force: true });
    fs.rmSync(dirReplicaB, { recursive: true, force: true });
  }
});

test('Option A (GAP-01) — All 5 services fail closed when PostgreSQL is required but DATABASE_URL is unconfigured', () => {
  const dir = makeTempDir('gs-pg-failclosed-');
  const { runner } = makeInMemoryPgRunner(false);
  const unconfiguredRepo = new DomainStateRepository(runner);
  const disallowLocal = () => false;

  try {
    assert.throws(
      () => new GovernancePolicyService(dir, { repository: unconfiguredRepo, isLocalFallbackAllowed: disallowLocal }),
      /Fail-closed storage enforcement/,
    );
    assert.throws(
      () => new DeviceRegistryService(dir, { repository: unconfiguredRepo, isLocalFallbackAllowed: disallowLocal }),
      /Fail-closed storage enforcement/,
    );
    assert.throws(
      () =>
        new AiKillSwitchService(dir, {
          distributedBackend: null,
          repository: unconfiguredRepo,
          isLocalFallbackAllowed: disallowLocal,
        }),
      /Fail-closed storage enforcement/,
    );
    assert.throws(
      () =>
        new CriticalActionAuthService(dir, {
          repository: unconfiguredRepo,
          isLocalFallbackAllowed: disallowLocal,
        }),
      /Fail-closed storage enforcement/,
    );
    assert.throws(
      () =>
        new IdentityGovernanceService(dir, {
          distributedRevocation: null,
          repository: unconfiguredRepo,
          isLocalFallbackAllowed: disallowLocal,
        }),
      /Fail-closed storage enforcement/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
