import crypto from 'crypto';
import {
  type BuildRollbackPlanRequest,
  CRITICAL_INFRA_ACTIONS,
  type EvaluateExecutionGateRequest,
  PASSIVE_ONLY_ACTIONS,
  type SimulateDryRunRequest,
  type SoarActionType,
  type SoarPlaybookStep,
  type SoarRiskTier,
  type ValidatePlaybookRequest,
} from '../shared/soarSchema.ts';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

const RISK_TIER_RANK: Record<SoarRiskTier, number> = {
  LOW_PASSIVE: 0,
  HIGH_CONTAINMENT: 1,
  CRITICAL_INFRA: 2,
};

export function inferMinimumRiskTier(steps: SoarPlaybookStep[]): SoarRiskTier {
  let minTier: SoarRiskTier = 'LOW_PASSIVE';
  for (const step of steps) {
    if (CRITICAL_INFRA_ACTIONS.includes(step.actionType)) {
      return 'CRITICAL_INFRA';
    }
    if (!PASSIVE_ONLY_ACTIONS.includes(step.actionType)) {
      minTier = 'HIGH_CONTAINMENT';
    }
  }
  return minTier;
}

export function hasActiveContainmentAction(steps: SoarPlaybookStep[]): boolean {
  return steps.some((s) => !PASSIVE_ONLY_ACTIONS.includes(s.actionType));
}

// ============================================================================
// 1. PLAYBOOK DEFINITION VALIDATION & DIGEST
// ============================================================================

export interface ValidatePlaybookResult {
  provenance: 'REAL';
  tenantId: string;
  effectiveRiskTier: SoarRiskTier;
  requiresDualControl: boolean;
  otSafeOnly: boolean;
  stepCount: number;
  definitionDigestSha256: string;
  policyChecks: { code: string; status: 'PASS'; detail: string }[];
}

export function validateSoarPlaybookDefinition(
  input: ValidatePlaybookRequest,
): { ok: true; result: ValidatePlaybookResult } | { ok: false; statusCode: number; error: string } {
  const orderedSteps = [...input.steps].sort((a, b) => a.stepOrder - b.stepOrder);
  const seenOrders = new Set<number>();
  for (const step of orderedSteps) {
    if (seenOrders.has(step.stepOrder)) {
      return {
        ok: false,
        statusCode: 400,
        error: `Duplicate stepOrder (${step.stepOrder}) detected in playbook definition.`,
      };
    }
    seenOrders.add(step.stepOrder);
    if (step.rollbackAction.trim().length < 3) {
      return {
        ok: false,
        statusCode: 400,
        error: `Step #${step.stepOrder} must declare an explicit reversible rollback action.`,
      };
    }
  }

  const containsActiveAction = hasActiveContainmentAction(orderedSteps);
  if (input.otSafeOnly && containsActiveAction) {
    return {
      ok: false,
      statusCode: 403,
      error:
        'OT/SCADA Safety Policy: Playbooks marked otSafeOnly=true may ONLY include passive actions (PASSIVE_NOTIFY_CERT, CREATE_TICKET_ONLY, ENRICH_IOC_LOOKUP).',
    };
  }

  const inferredMinTier = inferMinimumRiskTier(orderedSteps);
  if (RISK_TIER_RANK[input.declaredRiskTier] < RISK_TIER_RANK[inferredMinTier]) {
    return {
      ok: false,
      statusCode: 400,
      error: `Risk tier downgrade blocked: Playbook contains actions requiring at least ${inferredMinTier}, cannot be declared as ${input.declaredRiskTier}.`,
    };
  }

  const effectiveRiskTier = input.declaredRiskTier;
  const requiresDualControl = effectiveRiskTier !== 'LOW_PASSIVE';

  const definitionDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      titleEn: input.titleEn,
      effectiveRiskTier,
      otSafeOnly: input.otSafeOnly,
      requiresDualControl,
      steps: orderedSteps.map((s) => ({
        stepOrder: s.stepOrder,
        actionType: s.actionType,
        targetScope: s.targetScope,
        rollbackAction: s.rollbackAction,
      })),
    }),
  );

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      tenantId: input.tenantId,
      effectiveRiskTier,
      requiresDualControl,
      otSafeOnly: input.otSafeOnly,
      stepCount: orderedSteps.length,
      definitionDigestSha256,
      policyChecks: [
        { code: 'STEP_ORDER_UNIQUE', status: 'PASS', detail: `${orderedSteps.length} deterministic ordered steps validated` },
        { code: 'ROLLBACK_COVERAGE', status: 'PASS', detail: 'Every playbook step declares an explicit reversible rollback action' },
        { code: 'RISK_TIER_INTEGRITY', status: 'PASS', detail: `Declared tier ${effectiveRiskTier} satisfies minimum required tier ${inferredMinTier}` },
        {
          code: 'OT_SAFETY_BOUNDARY',
          status: 'PASS',
          detail: input.otSafeOnly ? 'Strictly passive OT/SCADA safe playbook verified' : 'Non-OT containment playbook requires asset OT check at execution time',
        },
      ],
    },
  };
}

// ============================================================================
// 2. DRY-RUN BLAST-RADIUS SIMULATION ENGINE
// ============================================================================

export interface DryRunStepPreview {
  stepOrder: number;
  actionType: SoarActionType;
  title: string;
  projectedEffect: string;
  reversible: boolean;
  rollbackAction: string;
  blockedReason: string | null;
}

export interface SimulateDryRunResult {
  provenance: 'REAL';
  tenantId: string;
  playbookId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  canProceedToLive: boolean;
  requiresDualControl: boolean;
  requiresAuthorizationGrant: boolean;
  blastRadiusLevel: 'MINIMAL' | 'CONTAINED' | 'HIGH_CII_IMPACT' | 'BLOCKED_SAFETY';
  blastRadiusSummary: string;
  blockingReasons: string[];
  stepPreviews: DryRunStepPreview[];
  dryRunDigestSha256: string;
  simulatedAt: string;
}

export function simulatePlaybookDryRun(
  input: SimulateDryRunRequest,
): { ok: true; result: SimulateDryRunResult } | { ok: false; statusCode: number; error: string } {
  if (input.triggerSource === 'AI_AUTONOMOUS') {
    return {
      ok: false,
      statusCode: 403,
      error:
        'Autonomous AI Execution Denied: GovShield AI policy forbids AI models from independently initiating SOAR playbooks. Human operator trigger is mandatory.',
    };
  }

  const orderedSteps = [...input.steps].sort((a, b) => a.stepOrder - b.stepOrder);
  const containsActiveAction = hasActiveContainmentAction(orderedSteps);
  const blockingReasons: string[] = [];

  if (input.targetAssetOtPassive && containsActiveAction) {
    blockingReasons.push(
      `OT/SCADA Passive Interlock: Target asset "${input.targetAssetIdentifier}" is marked OT passive-only; active containment actions are forbidden by default safety policy.`,
    );
  }

  const stepPreviews: DryRunStepPreview[] = orderedSteps.map((step) => {
    const isActive = !PASSIVE_ONLY_ACTIONS.includes(step.actionType);
    const blockedReason =
      input.targetAssetOtPassive && isActive
        ? `Blocked by OT passive-only interlock (${step.actionType} is non-passive)`
        : null;

    let projectedEffect = `Passive workflow step on ${step.targetScope} (zero production traffic disruption).`;
    if (step.actionType === 'BLOCK_IP_EDGE') {
      projectedEffect = `Would insert scoped perimeter egress/ingress deny rule targeting ${input.targetAssetIdentifier} edge boundary.`;
    } else if (step.actionType === 'SINKHOLE_DNS') {
      projectedEffect = `Would redirect malicious domain resolution to sovereign sinkhole resolver for ${input.targetAssetIdentifier}.`;
    } else if (step.actionType === 'REVOKE_SESSION') {
      projectedEffect = `Would revoke active federated OIDC/SSO sessions bound to ${input.targetAssetIdentifier}.`;
    } else if (step.actionType === 'QUARANTINE_WORKLOAD') {
      projectedEffect = `Would move workload container/VM on ${input.targetAssetIdentifier} to isolated forensic security group.`;
    } else if (step.actionType === 'ISOLATE_HOST') {
      projectedEffect = `HIGH IMPACT: Would isolate host ${input.targetAssetIdentifier} on quarantine VLAN while preserving forensic collector tunnel.`;
    } else if (step.actionType === 'DISABLE_ACCOUNT') {
      projectedEffect = `HIGH IMPACT: Would disable targeted privileged account credentials associated with ${input.targetAssetIdentifier}.`;
    }

    return {
      stepOrder: step.stepOrder,
      actionType: step.actionType,
      title: step.title,
      projectedEffect,
      reversible: true,
      rollbackAction: step.rollbackAction,
      blockedReason,
    };
  });

  const requiresDualControl =
    input.riskTier !== 'LOW_PASSIVE' ||
    containsActiveAction ||
    input.targetAssetCriticality === 'CRITICAL_CII';
  const requiresAuthorizationGrant = containsActiveAction;
  const canProceedToLive = blockingReasons.length === 0;

  let blastRadiusLevel: SimulateDryRunResult['blastRadiusLevel'] = 'MINIMAL';
  if (!canProceedToLive) {
    blastRadiusLevel = 'BLOCKED_SAFETY';
  } else if (
    input.riskTier === 'CRITICAL_INFRA' ||
    (containsActiveAction && input.targetAssetCriticality === 'CRITICAL_CII')
  ) {
    blastRadiusLevel = 'HIGH_CII_IMPACT';
  } else if (containsActiveAction) {
    blastRadiusLevel = 'CONTAINED';
  }

  const blastRadiusSummary = !canProceedToLive
    ? `BLOCKED: ${blockingReasons[0]}`
    : `${blastRadiusLevel} impact across ${orderedSteps.length} reversible step(s) targeting ${input.targetAssetIdentifier} (${input.targetAssetCriticality}). ${
        requiresDualControl
          ? 'Independent 4-eyes Tenant Admin approval required before live execution.'
          : 'Eligible for single-operator passive execution.'
      }`;

  const dryRunDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      playbookId: input.playbookId,
      targetAssetId: input.targetAssetId,
      riskTier: input.riskTier,
      canProceedToLive,
      requiresDualControl,
      requiresAuthorizationGrant,
      steps: orderedSteps.map((s) => `${s.stepOrder}:${s.actionType}:${s.targetScope}`),
    }),
  );

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      tenantId: input.tenantId,
      playbookId: input.playbookId,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier,
      canProceedToLive,
      requiresDualControl,
      requiresAuthorizationGrant,
      blastRadiusLevel,
      blastRadiusSummary: blastRadiusSummary.slice(0, 490),
      blockingReasons,
      stepPreviews,
      dryRunDigestSha256,
      simulatedAt: new Date().toISOString(),
    },
  };
}

// ============================================================================
// 3. FAIL-CLOSED PRE-EXECUTION POLICY GATE & IDEMPOTENT EXECUTION PLAN
// ============================================================================

export interface StepExecutionOutcome {
  stepOrder: number;
  actionType: SoarActionType;
  title: string;
  outcome: 'DRY_RUN_SIMULATED' | 'EXECUTED_CONTROLLED' | 'PLAN_APPROVED_NO_CONNECTOR';
  rollbackAction: string;
}

export interface EvaluateExecutionGateResult {
  provenance: 'REAL';
  tenantId: string;
  playbookId: string;
  executionMode: 'DRY_RUN' | 'LIVE_EXECUTE';
  status: 'DRY_RUN_PASSED' | 'EXECUTED';
  executionChannel: 'DRY_RUN_SIMULATION' | 'GOVERNANCE_PLAN_RECORDED_NO_CONNECTOR';
  connectorExecutionVerified: false;
  connectorReceiptSha256: null;
  verificationNotice: string;
  approvalRequestId: string;
  authorizationGrantId: string;
  dryRunDigestSha256: string;
  executionPlanDigestSha256: string;
  idempotencyKeySha256: string;
  stepOutcomes: StepExecutionOutcome[];
  executedByUid: string;
  evaluatedAt: string;
}

export function evaluateExecutionGate(
  input: EvaluateExecutionGateRequest,
  actorUid: string,
  isPlatformAdmin: boolean,
): { ok: true; result: EvaluateExecutionGateResult } | { ok: false; statusCode: number; error: string } {
  // Gate 1: Zero Autonomous AI Execution
  if (input.triggerSource === 'AI_AUTONOMOUS') {
    return {
      ok: false,
      statusCode: 403,
      error: 'Policy Denied: Autonomous AI execution of SOAR playbooks is strictly prohibited.',
    };
  }

  const orderedSteps = [...input.steps].sort((a, b) => a.stepOrder - b.stepOrder);
  const containsActiveAction = hasActiveContainmentAction(orderedSteps);

  // Gate 2: OT/SCADA Passive-by-Default Interlock
  if (input.targetAssetOtPassive && containsActiveAction) {
    return {
      ok: false,
      statusCode: 403,
      error: `OT/SCADA Safety Interlock: Cannot execute active containment actions against passive-only OT asset "${input.targetAssetIdentifier}".`,
    };
  }

  const requiresDualControl =
    input.riskTier !== 'LOW_PASSIVE' ||
    containsActiveAction ||
    input.targetAssetCriticality === 'CRITICAL_CII';

  // Gate 3: Live Execution Governance Checks
  if (input.executionMode === 'LIVE_EXECUTE') {
    if (containsActiveAction && input.authorizationGrantId.trim().length < 3) {
      return {
        ok: false,
        statusCode: 403,
        error:
          'Phase 2 Authorization Gate Denied: Active SOAR containment actions require an active Phase 2 Authorization Grant ID bound to the target asset.',
      };
    }

    if (requiresDualControl) {
      if (!input.approvalRequest) {
        return {
          ok: false,
          statusCode: 403,
          error:
            'Dual-Control (4-Eyes) Gate Denied: High-impact or Critical CII playbook execution requires an APPROVED dual-control approval ticket.',
        };
      }
      if (input.approvalRequest.status !== 'APPROVED') {
        return {
          ok: false,
          statusCode: 403,
          error: `Dual-Control Gate Denied: Approval ticket "${input.approvalRequest.approvalId}" is in status "${input.approvalRequest.status}", must be APPROVED.`,
        };
      }
      if (!input.approvalRequest.approverUid || input.approvalRequest.approverUid.trim().length < 2) {
        return {
          ok: false,
          statusCode: 403,
          error: 'Dual-Control Gate Denied: Approval ticket is missing verified approver identity.',
        };
      }
      if (input.approvalRequest.approverUid === input.approvalRequest.requestedByUid) {
        return {
          ok: false,
          statusCode: 403,
          error:
            'Separation-of-Duties Violation: Requester and approver must be distinct verified principals for dual-control SOAR execution (no role exemption).',
        };
      }
      if (input.approvalRequest.expiresAtMs <= Date.now()) {
        return {
          ok: false,
          statusCode: 403,
          error:
            'Dual-Control Gate Denied: Approval ticket has expired. Submit a fresh dry-run and dual-control approval request.',
        };
      }
    }
  }

  const stepOutcomes: StepExecutionOutcome[] = orderedSteps.map((s) => ({
    stepOrder: s.stepOrder,
    actionType: s.actionType,
    title: s.title,
    outcome: input.executionMode === 'DRY_RUN' ? 'DRY_RUN_SIMULATED' : 'PLAN_APPROVED_NO_CONNECTOR',
    rollbackAction: s.rollbackAction,
  }));

  const approvalId = input.approvalRequest?.approvalId || '';
  const executionPlanDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      playbookId: input.playbookId,
      targetAssetId: input.targetAssetId,
      executionMode: input.executionMode,
      dryRunDigestSha256: input.dryRunDigestSha256,
      approvalId,
      authorizationGrantId: input.authorizationGrantId,
      executedByUid: actorUid,
      stepOutcomes,
    }),
  );

  // Deterministic idempotency key per tenant + playbook + target + dryRunDigest + mode + approval
  const idempotencyKeySha256 = sha256Hex(
    `${input.tenantId}|${input.playbookId}|${input.targetAssetId}|${input.executionMode}|${input.dryRunDigestSha256}|${approvalId}`,
  );

  const executionChannel =
    input.executionMode === 'DRY_RUN'
      ? 'DRY_RUN_SIMULATION'
      : 'GOVERNANCE_PLAN_RECORDED_NO_CONNECTOR';

  const verificationNotice =
    input.executionMode === 'DRY_RUN'
      ? 'Dry-run simulation only. No external firewall, EDR, or IAM infrastructure was modified.'
      : 'Governance approval gate passed and SHA-256 execution plan was recorded. No external firewall, EDR, or IAM connector has executed or verified live infrastructure enforcement.';

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      tenantId: input.tenantId,
      playbookId: input.playbookId,
      executionMode: input.executionMode,
      status: input.executionMode === 'DRY_RUN' ? 'DRY_RUN_PASSED' : 'EXECUTED',
      executionChannel,
      connectorExecutionVerified: false,
      connectorReceiptSha256: null,
      verificationNotice,
      approvalRequestId: approvalId,
      authorizationGrantId: input.authorizationGrantId.trim(),
      dryRunDigestSha256: input.dryRunDigestSha256,
      executionPlanDigestSha256,
      idempotencyKeySha256,
      stepOutcomes,
      executedByUid: actorUid,
      evaluatedAt: new Date().toISOString(),
    },
  };
}

// ============================================================================
// 4. REVERSIBLE ROLLBACK PLAN ENGINE
// ============================================================================

export interface ReversedStepSummary {
  originalStepOrder: number;
  actionType: SoarActionType;
  rollbackAction: string;
  status: 'REVERTED_CONTROLLED';
}

export interface BuildRollbackPlanResult {
  provenance: 'REAL';
  tenantId: string;
  executionId: string;
  playbookId: string;
  targetAssetIdentifier: string;
  rollbackReason: string;
  reversedSteps: ReversedStepSummary[];
  rollbackDigestSha256: string;
  rolledBackByUid: string;
  rolledBackAt: string;
}

export function buildReversibleRollbackPlan(
  input: BuildRollbackPlanRequest,
  actorUid: string,
): { ok: true; result: BuildRollbackPlanResult } | { ok: false; statusCode: number; error: string } {
  if (input.executionStatus !== 'EXECUTED') {
    return {
      ok: false,
      statusCode: 409,
      error: `Rollback Unavailable: Execution "${input.executionId}" is in status "${input.executionStatus}". Only live EXECUTED runs can be rolled back.`,
    };
  }

  // Execute rollback strictly in reverse step order
  const reversedSteps: ReversedStepSummary[] = [...input.steps]
    .sort((a, b) => b.stepOrder - a.stepOrder)
    .map((step) => ({
      originalStepOrder: step.stepOrder,
      actionType: step.actionType,
      rollbackAction: step.rollbackAction,
      status: 'REVERTED_CONTROLLED',
    }));

  const rollbackDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      executionId: input.executionId,
      playbookId: input.playbookId,
      executionPlanDigestSha256: input.executionPlanDigestSha256,
      rollbackReason: input.rollbackReason,
      rolledBackByUid: actorUid,
      reversedSteps,
    }),
  );

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      tenantId: input.tenantId,
      executionId: input.executionId,
      playbookId: input.playbookId,
      targetAssetIdentifier: input.targetAssetIdentifier,
      rollbackReason: input.rollbackReason,
      reversedSteps,
      rollbackDigestSha256,
      rolledBackByUid: actorUid,
      rolledBackAt: new Date().toISOString(),
    },
  };
}
