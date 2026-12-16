import crypto from 'crypto';
import {
  type AssessPqcReadinessRequest,
  type ComplianceGrade,
  type EvaluateSectorComplianceRequest,
  type IngestOtPassiveTelemetryRequest,
  type OtNistStage,
  type QuantumVulnerabilityLevel,
  type SectorProfileStatus,
} from '../shared/sectorSchema.ts';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

// ============================================================================
// 1. CII & BANKING COMPLIANCE ASSESSMENT ENGINE
// ============================================================================

export interface ComplianceFindingWithSla {
  controlCode: string;
  title: string;
  status: string;
  evidenceRef: string;
  slaDays: number;
  remediationDeadlineIso: string;
}

export interface EvaluateSectorComplianceResult {
  provenance: 'REAL';
  tenantId: string;
  sectorTrack: 'CII_NATIONAL' | 'BANKING_FINANCE';
  framework: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  readinessScore: number;
  complianceGrade: ComplianceGrade;
  recommendedStatus: SectorProfileStatus;
  compliantCount: number;
  partialCount: number;
  nonCompliantCount: number;
  mandatoryFindings: string[];
  findingsWithSla: ComplianceFindingWithSla[];
  assessmentDigestSha256: string;
  evaluatedAt: string;
}

const INVALID_EVIDENCE_PLACEHOLDERS = new Set([
  'na',
  'n/a',
  'none',
  'test',
  'todo',
  'nil',
  '0',
  'abc',
  'placeholder',
  'sample',
]);

export function evaluateSectorCompliance(
  input: EvaluateSectorComplianceRequest,
  actorUid: string,
): { ok: true; result: EvaluateSectorComplianceResult } | { ok: false; statusCode: number; error: string } {
  const mandatoryFindings: string[] = [];
  const findingsWithSla: ComplianceFindingWithSla[] = [];
  const nowMs = Date.now();

  if (!input.dataResidencyVerified) {
    mandatoryFindings.push(
      'Data Sovereignty Violation: Sovereign Bangladesh data residency attestation is unverified.',
    );
  }
  if (input.assetCriticality === 'CRITICAL_CII' && !input.cirtNotificationReady) {
    mandatoryFindings.push(
      'CII Directive Breach: CRITICAL_CII assets must verify active BGD e-GOV CIRT / BB escalation channel.',
    );
  }

  let compliantCount = 0;
  let partialCount = 0;
  let nonCompliantCount = 0;
  let applicableCount = 0;
  let earnedPoints = 0;

  // Determine SLA days based on asset criticality and sector
  const baseSlaDays =
    input.assetCriticality === 'CRITICAL_CII' ? 7 : input.assetCriticality === 'HIGH' ? 14 : 30;

  for (const ctrl of input.controls) {
    const trimmedEvidence = ctrl.evidenceRef.trim();
    if (ctrl.status === 'COMPLIANT') {
      if (
        trimmedEvidence.length < 4 ||
        INVALID_EVIDENCE_PLACEHOLDERS.has(trimmedEvidence.toLowerCase())
      ) {
        return {
          ok: false,
          statusCode: 400,
          error: `Evidence Validation Failed: Control "${ctrl.controlCode}" marked COMPLIANT requires a valid non-placeholder evidence reference (>= 4 chars, e.g. WORM artifact or audit reference).`,
        };
      }
    }

    if (ctrl.status === 'NOT_APPLICABLE') continue;
    applicableCount += 1;

    if (ctrl.status === 'COMPLIANT') {
      compliantCount += 1;
      earnedPoints += 100;
    } else if (ctrl.status === 'PARTIAL') {
      partialCount += 1;
      earnedPoints += 50;
      const slaDays = Math.max(3, Math.round(baseSlaDays / 2));
      const remediationDeadlineIso = new Date(nowMs + slaDays * 86400000).toISOString();
      mandatoryFindings.push(
        `Partial compliance on control ${ctrl.controlCode} (${ctrl.title}). Remediation SLA: ${slaDays} days.`,
      );
      findingsWithSla.push({
        controlCode: ctrl.controlCode,
        title: ctrl.title,
        status: ctrl.status,
        evidenceRef: trimmedEvidence,
        slaDays,
        remediationDeadlineIso,
      });
    } else {
      nonCompliantCount += 1;
      const slaDays = baseSlaDays;
      const remediationDeadlineIso = new Date(nowMs + slaDays * 86400000).toISOString();
      mandatoryFindings.push(
        `Non-compliant control ${ctrl.controlCode} (${ctrl.title}). Remediation SLA: ${slaDays} days.`,
      );
      findingsWithSla.push({
        controlCode: ctrl.controlCode,
        title: ctrl.title,
        status: ctrl.status,
        evidenceRef: trimmedEvidence,
        slaDays,
        remediationDeadlineIso,
      });
    }
  }

  let readinessScore =
    applicableCount > 0 ? Math.round(earnedPoints / applicableCount) : 100;

  if (!input.dataResidencyVerified) {
    readinessScore = Math.max(0, readinessScore - 20);
  }
  if (input.assetCriticality === 'CRITICAL_CII' && !input.cirtNotificationReady) {
    readinessScore = Math.max(0, readinessScore - 20);
  }

  // Strict non-misleading compliance grading logic:
  // SOVEREIGN_COMPLIANT requires ZERO non-compliant, ZERO partial controls, readiness >= 90, and verified data residency/CIRT.
  let complianceGrade: ComplianceGrade = 'SOVEREIGN_COMPLIANT';
  let recommendedStatus: SectorProfileStatus = 'PENDING_SIGNOFF';

  if (
    nonCompliantCount > 0 ||
    !input.dataResidencyVerified ||
    (input.assetCriticality === 'CRITICAL_CII' && !input.cirtNotificationReady) ||
    readinessScore < 65
  ) {
    complianceGrade = 'REMEDIATION_REQUIRED';
    recommendedStatus = 'REMEDIATION_OPEN';
  } else if (partialCount > 0 || readinessScore < 90) {
    complianceGrade = 'CONDITIONAL_REVIEW';
    recommendedStatus = 'PENDING_SIGNOFF';
  }

  const assessmentDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      sectorTrack: input.sectorTrack,
      framework: input.framework,
      targetAssetId: input.targetAssetId,
      readinessScore,
      complianceGrade,
      controls: input.controls.map((c) => `${c.controlCode}:${c.status}:${c.evidenceRef}`),
      evaluatedByUid: actorUid,
    }),
  );

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      tenantId: input.tenantId,
      sectorTrack: input.sectorTrack,
      framework: input.framework,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier,
      readinessScore,
      complianceGrade,
      recommendedStatus,
      compliantCount,
      partialCount,
      nonCompliantCount,
      mandatoryFindings,
      findingsWithSla,
      assessmentDigestSha256,
      evaluatedAt: new Date().toISOString(),
    },
  };
}

// ============================================================================
// 2. OT / SCADA STRICTLY PASSIVE TELEMETRY GUARD ENGINE
// ============================================================================

export interface EvaluateOtPassiveResult {
  provenance: 'REAL';
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  facilityName: string;
  protocol: string;
  tapMode: string;
  passiveOnlyEnforced: true;
  activeCommandAttempted: false;
  nistStage: OtNistStage;
  anomalyDetected: boolean;
  severity: 'CRITICAL' | 'HIGH' | 'INFO';
  recommendedHumanAction: string;
  observationDigestSha256: string;
  observedAt: string;
}

export function evaluateOtPassiveObservation(
  input: IngestOtPassiveTelemetryRequest,
  actorUid: string,
): { ok: true; result: EvaluateOtPassiveResult } | { ok: false; statusCode: number; error: string } {
  // Hard fail-closed OT/SCADA passive safety interlock
  if (
    input.activePollingRequested ||
    input.allowActiveWriteCommand ||
    !input.passiveOnlyEnforced
  ) {
    return {
      ok: false,
      statusCode: 403,
      error:
        'OT/SCADA Safety Policy Denied: Monitoring defaults strictly to passive SPAN/diode observation. Active ICS polling or PLC write commands are blocked and require dedicated physical safety-engineering authority.',
    };
  }

  const isAnomalousFrame =
    input.observedFrameAction === 'UNAUTHORIZED_WRITE_OBSERVED' ||
    input.observedFrameAction === 'FORCE_SINGLE_COIL_OBSERVED';

  const nistStage: OtNistStage = isAnomalousFrame
    ? 'RECOMMEND_HUMAN_REVIEW'
    : 'OBSERVE';
  const severity: EvaluateOtPassiveResult['severity'] =
    input.observedFrameAction === 'FORCE_SINGLE_COIL_OBSERVED'
      ? 'CRITICAL'
      : input.observedFrameAction === 'UNAUTHORIZED_WRITE_OBSERVED'
        ? 'HIGH'
        : 'INFO';

  const recommendedHumanAction = isAnomalousFrame
    ? `OUT-OF-BAND SAFETY ESCALATION: Verify engineering workstation session from ${input.sourceIp} targeting ${input.destinationPlc} via physical control-room desk. Zero remote PLC writes permitted.`
    : `Passive baseline healthy via ${input.tapMode} (${input.protocol}). Continue unidirectional telemetry capture.`;

  const observationDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      targetAssetId: input.targetAssetId,
      protocol: input.protocol,
      tapMode: input.tapMode,
      observedFrameAction: input.observedFrameAction,
      sourceIp: input.sourceIp,
      destinationPlc: input.destinationPlc,
      metricValue: input.metricValue,
      recordedByUid: actorUid,
    }),
  );

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      tenantId: input.tenantId,
      targetAssetId: input.targetAssetId,
      targetAssetIdentifier: input.targetAssetIdentifier,
      facilityName: input.facilityName,
      protocol: input.protocol,
      tapMode: input.tapMode,
      passiveOnlyEnforced: true,
      activeCommandAttempted: false,
      nistStage,
      anomalyDetected: isAnomalousFrame,
      severity,
      recommendedHumanAction,
      observationDigestSha256,
      observedAt: new Date().toISOString(),
    },
  };
}

// ============================================================================
// 3. POST-QUANTUM CRYPTOGRAPHY (PQC) READINESS & HNDL RISK ENGINE
// ============================================================================

export interface AssessPqcReadinessResult {
  provenance: 'REAL';
  tenantId: string;
  targetAssetId: string;
  targetAssetIdentifier: string;
  quantumVulnerability: QuantumVulnerabilityLevel;
  harvestRiskScore: number;
  recommendedTargetStandard: string;
  migrationPriority: 'IMMEDIATE_P1' | 'PLANNED_2027_P2' | 'MAINTAIN_HYBRID' | 'VERIFIED_PQC';
  migrationGuidance: string;
  pqcDigestSha256: string;
  assessedAt: string;
}

const PURE_OR_HYBRID_PQC_ALGOS = new Set([
  'X25519_KYBER768_HYBRID',
  'ML_KEM_768',
  'ML_DSA_65',
  'SLH_DSA_SHA2_128S',
]);

export function assessPqcCryptoPosture(
  input: AssessPqcReadinessRequest,
  actorUid: string,
): AssessPqcReadinessResult {
  let score = 15;

  // Algorithm susceptibility to Shor's algorithm (Harvest-Now-Decrypt-Later)
  if (input.currentAlgorithm === 'RSA_2048' || input.currentAlgorithm === 'ECDSA_P256') {
    score += 45;
  } else if (input.currentAlgorithm === 'RSA_4096' || input.currentAlgorithm === 'ECDSA_P384') {
    score += 36;
  } else if (input.currentAlgorithm === 'X25519_KYBER768_HYBRID') {
    score = 22;
  } else {
    score = 6;
  }

  // TLS protocol modifier
  if (input.tlsPosture === 'TLS_1_0' || input.tlsPosture === 'TLS_1_1') {
    score += 25;
  } else if (input.tlsPosture === 'TLS_1_2') {
    score += 15;
  } else if (input.tlsPosture === 'TLS_1_3_CLASSIC' && !PURE_OR_HYBRID_PQC_ALGOS.has(input.currentAlgorithm)) {
    score += 8;
  }

  // Retention horizon (HNDL sensitivity) + CII criticality
  if (!PURE_OR_HYBRID_PQC_ALGOS.has(input.currentAlgorithm)) {
    if (input.dataRetentionYears >= 10) score += 12;
    else if (input.dataRetentionYears >= 5) score += 6;

    if (input.assetCriticality === 'CRITICAL_CII') score += 10;
    else if (input.assetCriticality === 'HIGH') score += 5;
  }

  if (input.hsmBackedKeys && score > 10) {
    score = Math.max(8, score - 5);
  }

  const harvestRiskScore = Math.max(0, Math.min(100, score));

  let quantumVulnerability: QuantumVulnerabilityLevel = 'CRITICAL_LEGACY';
  let migrationPriority: AssessPqcReadinessResult['migrationPriority'] = 'IMMEDIATE_P1';
  let migrationGuidance = '';

  if (
    (input.currentAlgorithm === 'ML_KEM_768' ||
      input.currentAlgorithm === 'ML_DSA_65' ||
      input.currentAlgorithm === 'SLH_DSA_SHA2_128S') &&
    (input.tlsPosture === 'TLS_1_3_PURE_PQC' || input.tlsPosture === 'TLS_1_3_HYBRID_PQC')
  ) {
    quantumVulnerability = 'PQC_READY';
    migrationPriority = 'VERIFIED_PQC';
    migrationGuidance = `Asset uses NIST standardized post-quantum primitives (${input.currentAlgorithm}) with ${input.tlsPosture}. Maintain crypto-agility monitoring.`;
  } else if (
    input.currentAlgorithm === 'X25519_KYBER768_HYBRID' ||
    input.tlsPosture === 'TLS_1_3_HYBRID_PQC'
  ) {
    quantumVulnerability = 'HYBRID_TRANSITION';
    migrationPriority = 'MAINTAIN_HYBRID';
    migrationGuidance = `Hybrid classical+PQC key exchange active. Schedule transition from draft parameters to standardized ${input.targetPqcStandard}.`;
  } else if (harvestRiskScore >= 70) {
    quantumVulnerability = 'CRITICAL_LEGACY';
    migrationPriority = 'IMMEDIATE_P1';
    migrationGuidance = `High Harvest-Now-Decrypt-Later exposure (${input.dataRetentionYears}y data retention on ${input.assetCriticality}). Deploy TLS 1.3 Hybrid + ${input.targetPqcStandard} on gateway boundary immediately.`;
  } else {
    quantumVulnerability = 'ELEVATED_CLASSICAL';
    migrationPriority = 'PLANNED_2027_P2';
    migrationGuidance = `Classical asymmetric cryptography (${input.currentAlgorithm}) requires crypto-agility upgrade toward ${input.targetPqcStandard}.`;
  }

  const pqcDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      targetAssetId: input.targetAssetId,
      currentAlgorithm: input.currentAlgorithm,
      targetPqcStandard: input.targetPqcStandard,
      tlsPosture: input.tlsPosture,
      harvestRiskScore,
      quantumVulnerability,
      assessedByUid: actorUid,
    }),
  );

  return {
    provenance: 'REAL',
    tenantId: input.tenantId,
    targetAssetId: input.targetAssetId,
    targetAssetIdentifier: input.targetAssetIdentifier,
    quantumVulnerability,
    harvestRiskScore,
    recommendedTargetStandard: input.targetPqcStandard,
    migrationPriority,
    migrationGuidance,
    pqcDigestSha256,
    assessedAt: new Date().toISOString(),
  };
}
