import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  AiKillSwitchService,
  type DistributedKillSwitchBackend,
  mapAnalysisModeToFeature,
} from '../aiKillSwitchService.ts';
import {
  CriticalActionAuthService,
  CriticalActionError,
  computeCriticalActionBindingHash,
} from '../criticalActionAuthService.ts';
import {
  type AuthenticatedRequest,
  createRequireVerifiedAuth,
} from '../authMiddleware.ts';
import {
  type DistributedSessionRevocationBackend,
  IdentityGovernanceService,
} from '../identityGovernanceService.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

class InMemoryDistributedKillSwitchBackend implements DistributedKillSwitchBackend {
  private payload: string | null = null;
  public async getStateJson(): Promise<string | null> {
    return this.payload;
  }
  public async setStateJson(payload: string): Promise<void> {
    this.payload = payload;
  }
}

class InMemoryRevocationBackend implements DistributedSessionRevocationBackend {
  public readonly kind = 'shared-memory' as const;
  private readonly cutoffs = new Map<string, number>();
  public async setRevokedAfter(uid: string, epochSec: number): Promise<void> {
    this.cutoffs.set(uid, epochSec);
  }
  public async getRevokedAfter(uid: string): Promise<number | null> {
    return this.cutoffs.get(uid) ?? null;
  }
}

function makeMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader() {},
    status(code: number) {
      statusCode = code;
      return this;
    },
    type() {
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  };
  return {
    res: res as unknown as Parameters<ReturnType<typeof createRequireVerifiedAuth>>[1],
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
  };
}

test('Track 1 — AI Kill Switch enforces 5-level hierarchy, env hard override, active job abort, multi-instance sync, and tamper-evident audit chain', async () => {
  const dirA = makeTempDir('gs-ks-a-');
  const dirB = makeTempDir('gs-ks-b-');
  const sharedBackend = new InMemoryDistributedKillSwitchBackend();

  const nodeA = new AiKillSwitchService(dirA, { distributedBackend: sharedBackend });
  const nodeB = new AiKillSwitchService(dirB, { distributedBackend: sharedBackend });

  try {
    assert.equal(mapAnalysisModeToFeature('forensics'), 'forensic_summarization');
    assert.equal(mapAnalysisModeToFeature('sigma'), 'sigma_rule_drafting');
    assert.equal(mapAnalysisModeToFeature('vuln'), 'vuln_exploit_assess');

    // Nominal execution allowed
    const nominal = await nodeA.evaluateExecutionGate({
      tenantId: 'tenant-bb-01',
      model: 'gemini-2.5-flash',
      feature: 'forensic_summarization',
      isExternalProvider: true,
      actorUid: 'analyst-1',
      env: {},
    });
    assert.equal(nominal.allowed, true);
    assert.equal(nominal.deterministicFallback.active, false);

    // Env hard override immediately blocks without mutating runtime state
    const envBlocked = await nodeA.evaluateExecutionGate({
      tenantId: 'tenant-bb-01',
      model: 'local-llama3',
      feature: 'forensic_summarization',
      isExternalProvider: false,
      actorUid: 'analyst-1',
      env: { GOVSHIELD_AI_KILL_SWITCH: 'true' },
    });
    assert.equal(envBlocked.allowed, false);
    assert.equal(envBlocked.blockedByScope, 'GLOBAL');
    assert.equal(envBlocked.deterministicFallback.active, true);
    assert.match(envBlocked.deterministicFallback.disclosure, /does NOT provide equivalent AI reasoning/i);

    // Level 5: Agency-level isolation blocks only that agency
    await nodeA.setAgencyDisabled({
      tenantId: 'tenant-bb-01',
      disabled: true,
      actorUid: 'agency-admin-bb',
      reason: 'Scheduled agency audit window',
      isNationalAdmin: false,
    });
    const agencyBlocked = await nodeB.evaluateExecutionGate({
      tenantId: 'tenant-bb-01',
      model: 'local-llama3',
      feature: 'forensic_summarization',
      isExternalProvider: false,
      env: {},
    });
    assert.equal(agencyBlocked.allowed, false);
    assert.equal(agencyBlocked.blockedByScope, 'AGENCY');

    const otherAgencyAllowed = await nodeB.evaluateExecutionGate({
      tenantId: 'tenant-nid-02',
      model: 'local-llama3',
      feature: 'forensic_summarization',
      isExternalProvider: false,
      env: {},
    });
    assert.equal(otherAgencyAllowed.allowed, true);

    // Level 4: Feature isolation
    await nodeA.setFeatureDisabled({
      feature: 'sigma_rule_drafting',
      disabled: true,
      actorUid: 'soc-mgr-1',
      reason: 'Pause automated sigma drafting during rule release',
    });
    const featureBlocked = await nodeB.evaluateExecutionGate({
      tenantId: 'tenant-nid-02',
      model: 'local-llama3',
      feature: 'sigma_rule_drafting',
      isExternalProvider: false,
      env: {},
    });
    assert.equal(featureBlocked.allowed, false);
    assert.equal(featureBlocked.blockedByScope, 'FEATURE');

    // Level 3: Per-model isolation with approved alternative model
    await nodeA.setModelDisabled({
      model: 'gemini-2.5-flash',
      disabled: true,
      actorUid: 'ai-gov-1',
      reason: 'Model hallucination anomaly under investigation',
      approvedAlternativeModel: 'sovereign-llama3-70b-local',
    });
    const modelBlocked = await nodeB.evaluateExecutionGate({
      tenantId: 'tenant-nid-02',
      model: 'gemini-2.5-flash',
      feature: 'forensic_summarization',
      isExternalProvider: true,
      env: {},
    });
    assert.equal(modelBlocked.allowed, false);
    assert.equal(modelBlocked.blockedByScope, 'MODEL');
    assert.equal(modelBlocked.approvedAlternativeModel, 'sovereign-llama3-70b-local');

    // Level 2: External provider egress block cancels active external jobs only
    const extJob = nodeA.registerActiveJob({
      tenantId: 'tenant-nid-02',
      model: 'gemini-2.5-pro',
      feature: 'forensic_summarization',
      isExternalProvider: true,
    });
    const localJob = nodeA.registerActiveJob({
      tenantId: 'tenant-nid-02',
      model: 'sovereign-llama3-70b-local',
      feature: 'forensic_summarization',
      isExternalProvider: false,
    });
    const egressRes = await nodeA.setExternalEgressBlocked({
      disabled: true,
      actorUid: 'superadmin-1',
      reason: 'National data sovereignty egress halt',
      approvalId: 'cap-egress-01',
    });
    assert.equal(egressRes.cancelledJobs, 1);
    assert.equal(extJob.signal.aborted, true);
    assert.equal(localJob.signal.aborted, false);

    // Level 1: Global Break-Glass Emergency Shutdown cancels remaining local job and blocks ALL AI across nodeB
    const globalRes = await nodeA.setGlobalShutdown({
      disabled: true,
      actorUid: 'superadmin-1',
      reason: 'Emergency AI prompt-exfiltration containment',
      breakGlass: true,
    });
    assert.equal(globalRes.cancelledJobs, 1);
    assert.equal(localJob.signal.aborted, true);
    assert.equal(globalRes.notification?.eventType, 'BREAK_GLASS_AI_SHUTDOWN');
    assert.equal(globalRes.state.global.retrospectiveReviewPending, true);

    // Hierarchy safeguard: lower-level agency admin CANNOT override active national global shutdown
    await assert.rejects(
      () =>
        nodeB.setAgencyDisabled({
          tenantId: 'tenant-bb-01',
          disabled: false,
          actorUid: 'agency-admin-bb',
          reason: 'Attempting local agency re-enable during global stop',
          isNationalAdmin: false,
        }),
      /Hierarchy safeguard/,
    );

    // Break-glass retrospective review enforces separation of duties
    await assert.rejects(
      () =>
        nodeA.recordBreakGlassRetrospectiveReview({
          reviewerUid: 'superadmin-1',
          reviewNotes: 'Self-reviewing my own break-glass invocation',
        }),
      /Separation-of-duties/,
    );
    const reviewed = await nodeA.recordBreakGlassRetrospectiveReview({
      reviewerUid: 'ciso-reviewer-2',
      reviewNotes: 'Independent CISO post-incident audit completed and confirmed valid.',
    });
    assert.equal(reviewed.global.retrospectiveReviewPending, false);
    assert.equal(reviewed.global.retrospectiveReviewedByUid, 'ciso-reviewer-2');

    // Reactivation without dual-control approvalId MUST fail
    await assert.rejects(
      () =>
        nodeA.setGlobalShutdown({
          disabled: false,
          actorUid: 'superadmin-1',
          reason: 'Trying to reactivate without dual-control approval',
        }),
      /dual-control Critical Action approval ID/,
    );

    // Reactivation with approvalId succeeds and syncs to nodeB
    await nodeA.setGlobalShutdown({
      disabled: false,
      actorUid: 'superadmin-1',
      reason: 'Dual-control approved reactivation after remediation',
      approvalId: 'cap-reactivate-01',
    });
    const postReactivation = await nodeB.evaluateExecutionGate({
      tenantId: 'tenant-nid-02',
      model: 'sovereign-llama3-70b-local',
      feature: 'forensic_summarization',
      isExternalProvider: false,
      env: {},
    });
    assert.equal(postReactivation.allowed, true);

    // SHA-256 hash-chained audit trail integrity check
    const chainCheck = nodeA.verifyAuditChain();
    assert.equal(chainCheck.valid, true);
    assert.ok(chainCheck.totalEvents >= 8);
  } finally {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('Track 1 — Critical Action Authorization enforces dual control, step-up auth, separation of duties, cryptographic binding, expiry, and anti-replay', () => {
  const dir = makeTempDir('gs-crit-auth-');
  const service = new CriticalActionAuthService(dir);
  const baseTime = 1_800_000_000_000;

  try {
    // Missing step-up rejected
    assert.throws(
      () =>
        service.createProposal({
          actionType: 'GLOBAL_AI_REACTIVATION',
          tenantId: '*',
          targetResource: 'ai:global',
          scope: 'GLOBAL',
          configVersion: 4,
          payload: { disabled: false },
          justification: 'Planned recovery after verification',
          requesterUid: 'admin-a',
          stepUpVerified: false,
          nowMs: baseTime,
        }),
      (err: unknown) => err instanceof CriticalActionError && err.typeSlug === 'step-up-auth-required',
    );

    // Valid proposal with canonical binding hash
    const proposal = service.createProposal({
      actionType: 'GLOBAL_AI_REACTIVATION',
      tenantId: '*',
      targetResource: 'ai:global',
      scope: 'GLOBAL',
      configVersion: 4,
      payload: { disabled: false, mode: 'controlled' },
      justification: 'Planned recovery after sovereign model verification',
      requesterUid: 'admin-a',
      stepUpVerified: true,
      ttlMinutes: 15,
      nowMs: baseTime,
    });
    assert.equal(proposal.status, 'PENDING_APPROVAL');
    assert.equal(
      proposal.bindingSha256,
      computeCriticalActionBindingHash({
        actionType: 'GLOBAL_AI_REACTIVATION',
        tenantId: '*',
        targetResource: 'ai:global',
        scope: 'GLOBAL',
        configVersion: 4,
        payload: { mode: 'controlled', disabled: false },
      }),
    );

    // Self-approval blocked (strict separation of duties)
    assert.throws(
      () =>
        service.decideProposal({
          approvalId: proposal.id,
          approverUid: 'admin-a',
          decision: 'APPROVE',
          decisionNotes: 'Self approval attempt',
          stepUpVerified: true,
          nowMs: baseTime + 60_000,
        }),
      (err: unknown) => err instanceof CriticalActionError && err.typeSlug === 'separation-of-duties-violation',
    );

    // Independent approver approves with step-up auth
    const approved = service.decideProposal({
      approvalId: proposal.id,
      approverUid: 'ciso-b',
      decision: 'APPROVE',
      decisionNotes: 'Verified incident closure report and approved reactivation',
      stepUpVerified: true,
      nowMs: baseTime + 60_000,
    });
    assert.equal(approved.status, 'APPROVED');

    // Payload/configVersion drift invalidates approval immediately
    const tamperedProposal = service.createProposal({
      actionType: 'PRIVILEGED_POLICY_CHANGE',
      tenantId: 'tenant-1',
      targetResource: 'policy:egress',
      scope: 'EXTERNAL_EGRESS',
      configVersion: 7,
      payload: { allowExternal: false },
      justification: 'Tighten external AI egress policy',
      requesterUid: 'admin-a',
      stepUpVerified: true,
      nowMs: baseTime,
    });
    service.decideProposal({
      approvalId: tamperedProposal.id,
      approverUid: 'ciso-b',
      decision: 'APPROVE',
      decisionNotes: 'Approved strict egress policy',
      stepUpVerified: true,
      nowMs: baseTime + 10_000,
    });
    assert.throws(
      () =>
        service.verifyAndConsumeApproval({
          approvalId: tamperedProposal.id,
          executorUid: 'admin-a',
          expectedActionType: 'PRIVILEGED_POLICY_CHANGE',
          expectedTenantId: 'tenant-1',
          expectedTargetResource: 'policy:egress',
          expectedScope: 'EXTERNAL_EGRESS',
          currentConfigVersion: 8, // drifted version
          expectedPayload: { allowExternal: false },
          stepUpVerified: true,
          nowMs: baseTime + 20_000,
        }),
      (err: unknown) => err instanceof CriticalActionError && err.typeSlug === 'approval-binding-mismatch',
    );

    // Expired approval rejected
    const expiredProposal = service.createProposal({
      actionType: 'DETECTION_RULE_PUBLISH',
      tenantId: 'tenant-1',
      targetResource: 'rule:sigma-99',
      scope: 'RULE',
      configVersion: 1,
      payload: { ruleId: 'sigma-99' },
      justification: 'Publish verified ransomware rule',
      requesterUid: 'admin-a',
      stepUpVerified: true,
      ttlMinutes: 5,
      nowMs: baseTime,
    });
    service.decideProposal({
      approvalId: expiredProposal.id,
      approverUid: 'ciso-b',
      decision: 'APPROVE',
      decisionNotes: 'Rule verified in staging',
      stepUpVerified: true,
      nowMs: baseTime + 10_000,
    });
    assert.throws(
      () =>
        service.verifyAndConsumeApproval({
          approvalId: expiredProposal.id,
          executorUid: 'admin-a',
          expectedActionType: 'DETECTION_RULE_PUBLISH',
          expectedTenantId: 'tenant-1',
          expectedTargetResource: 'rule:sigma-99',
          expectedScope: 'RULE',
          currentConfigVersion: 1,
          expectedPayload: { ruleId: 'sigma-99' },
          stepUpVerified: true,
          nowMs: baseTime + 6 * 60_000,
        }),
      (err: unknown) => err instanceof CriticalActionError && err.typeSlug === 'approval-expired',
    );

    // Valid consumption succeeds once, then replay is rejected
    const executed = service.verifyAndConsumeApproval({
      approvalId: proposal.id,
      executorUid: 'admin-a',
      expectedActionType: 'GLOBAL_AI_REACTIVATION',
      expectedTenantId: '*',
      expectedTargetResource: 'ai:global',
      expectedScope: 'GLOBAL',
      currentConfigVersion: 4,
      expectedPayload: { disabled: false, mode: 'controlled' },
      stepUpVerified: true,
      nowMs: baseTime + 120_000,
    });
    assert.equal(executed.status, 'EXECUTED');

    assert.throws(
      () =>
        service.verifyAndConsumeApproval({
          approvalId: proposal.id,
          executorUid: 'admin-a',
          expectedActionType: 'GLOBAL_AI_REACTIVATION',
          expectedTenantId: '*',
          expectedTargetResource: 'ai:global',
          expectedScope: 'GLOBAL',
          currentConfigVersion: 4,
          expectedPayload: { disabled: false, mode: 'controlled' },
          stepUpVerified: true,
          nowMs: baseTime + 125_000,
        }),
      (err: unknown) => err instanceof CriticalActionError && err.typeSlug === 'approval-already-consumed',
    );

    const chainCheck = service.verifyAuditChain();
    assert.equal(chainCheck.valid, true);
    assert.ok(chainCheck.totalEvents >= 9);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Track 1 — Secure Session Logout revokes tokens immediately across multiple API instances', async () => {
  const dir1 = makeTempDir('gs-logout-1-');
  const dir2 = makeTempDir('gs-logout-2-');
  const sharedRevocation = new InMemoryRevocationBackend();
  const projectId = 'govshield-sovereign-prod';
  const nowSec = 1_800_005_000;

  try {
    const govInstance1 = new IdentityGovernanceService(dir1, {
      distributedRevocation: sharedRevocation,
      requireDistributedRevocation: true,
    });
    const govInstance2 = new IdentityGovernanceService(dir2, {
      distributedRevocation: sharedRevocation,
      requireDistributedRevocation: true,
    });

    const decodedToken = {
      uid: 'uid-ciso-01',
      email: 'ciso@govshield.gov.bd',
      email_verified: true,
      name: 'National CISO',
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      iat: nowSec - 120,
      exp: nowSec + 3600,
    };

    const runAuthOnInstance2 = async () => {
      const mw = createRequireVerifiedAuth({
        verifier: { verifyIdToken: async () => decodedToken },
        governance: govInstance2,
        expectedProjectId: projectId,
        nowEpochSec: () => nowSec,
        env: {},
      });
      const req = {
        originalUrl: '/api/v1/ai/kill-switch/status',
        correlationId: 'GS-logout-test',
        headers: {
          authorization:
            'Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1aWQtY2lzby0wMSJ9.synthetic_sig_0123456789',
        },
      } as unknown as AuthenticatedRequest;
      const mockRes = makeMockRes();
      let nextCalled = false;
      await mw(req, mockRes.res, () => {
        nextCalled = true;
      });
      return { nextCalled, ...mockRes };
    };

    // Before logout, token works on instance 2
    const beforeLogout = await runAuthOnInstance2();
    assert.equal(beforeLogout.nextCalled, true);

    // User logs out on instance 1 -> distributed revocation cutoff recorded
    await govInstance1.revokeUserSessionsAsync({
      targetUid: 'uid-ciso-01',
      revokedByUid: 'uid-ciso-01',
      reason: 'User initiated global logout across devices',
      revokedAfterEpochSec: nowSec,
    });

    // Immediately rejected on instance 2 even though JWT exp is still +3600s
    const afterLogout = await runAuthOnInstance2();
    assert.equal(afterLogout.nextCalled, false);
    assert.equal(afterLogout.getStatus(), 401);
  } finally {
    fs.rmSync(dir1, { recursive: true, force: true });
    fs.rmSync(dir2, { recursive: true, force: true });
  }
});
