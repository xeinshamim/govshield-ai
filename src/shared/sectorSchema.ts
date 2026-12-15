import { z } from 'zod';

export const SECTOR_TRACKS = [
  'CII_NATIONAL',
  'BANKING_FINANCE',
  'OT_SCADA_PASSIVE',
  'PQC_CRYPTO',
] as const;
export type SectorTrack = (typeof SECTOR_TRACKS)[number];

export const COMPLIANCE_FRAMEWORKS = [
  'DSA_CII_DIRECTIVE',
  'BB_ICT_GUIDELINE_2023',
  'SWIFT_CSP_2025',
  'PCI_DSS_V4',
  'ISO_27001_2022',
  'NIST_SP800_82',
] as const;
export type ComplianceFramework = (typeof COMPLIANCE_FRAMEWORKS)[number];

export const CONTROL_ATTESTATION_STATUS = [
  'COMPLIANT',
  'PARTIAL',
  'NON_COMPLIANT',
  'NOT_APPLICABLE',
] as const;
export type ControlAttestationStatus = (typeof CONTROL_ATTESTATION_STATUS)[number];

export const COMPLIANCE_GRADES = [
  'SOVEREIGN_COMPLIANT',
  'CONDITIONAL_REVIEW',
  'REMEDIATION_REQUIRED',
] as const;
export type ComplianceGrade = (typeof COMPLIANCE_GRADES)[number];

export const SECTOR_PROFILE_STATUSES = [
  'DRAFT',
  'PENDING_SIGNOFF',
  'VERIFIED',
  'REMEDIATION_OPEN',
] as const;
export type SectorProfileStatus = (typeof SECTOR_PROFILE_STATUSES)[number];

export const OT_PROTOCOLS = [
  'IEC_60870_5_104',
  'MODBUS_TCP',
  'DNP3',
  'OPC_UA',
  'PROFINET_PASSIVE',
] as const;
export type OtProtocol = (typeof OT_PROTOCOLS)[number];

export const OT_TAP_MODES = [
  'PASSIVE_SPAN_MIRROR',
  'UNIDIRECTIONAL_DIODE',
] as const;
export type OtTapMode = (typeof OT_TAP_MODES)[number];

export const OT_FRAME_ACTIONS = [
  'READ_HOLDING_REGISTER',
  'TELEMETRY_HEARTBEAT',
  'ANALOG_MEASUREMENT_REPORT',
  'STATUS_POLL_PASSIVE_MIRROR',
  'UNAUTHORIZED_WRITE_OBSERVED',
  'FORCE_SINGLE_COIL_OBSERVED',
] as const;
export type OtFrameAction = (typeof OT_FRAME_ACTIONS)[number];

export const OT_NIST_STAGES = [
  'OBSERVE',
  'DETECT',
  'RECOMMEND_HUMAN_REVIEW',
] as const;
export type OtNistStage = (typeof OT_NIST_STAGES)[number];

export const PQC_CURRENT_ALGORITHMS = [
  'RSA_2048',
  'RSA_4096',
  'ECDSA_P256',
  'ECDSA_P384',
  'X25519_KYBER768_HYBRID',
  'ML_KEM_768',
  'ML_DSA_65',
  'SLH_DSA_SHA2_128S',
] as const;
export type PqcCurrentAlgorithm = (typeof PQC_CURRENT_ALGORITHMS)[number];

export const PQC_TARGET_STANDARDS = [
  'FIPS_203_ML_KEM_768',
  'FIPS_203_ML_KEM_1024',
  'FIPS_204_ML_DSA_65',
  'FIPS_204_ML_DSA_87',
  'FIPS_205_SLH_DSA',
] as const;
export type PqcTargetStandard = (typeof PQC_TARGET_STANDARDS)[number];

export const TLS_POSTURES = [
  'TLS_1_0',
  'TLS_1_1',
  'TLS_1_2',
  'TLS_1_3_CLASSIC',
  'TLS_1_3_HYBRID_PQC',
  'TLS_1_3_PURE_PQC',
] as const;
export type TlsPosture = (typeof TLS_POSTURES)[number];

export const QUANTUM_VULNERABILITY_LEVELS = [
  'CRITICAL_LEGACY',
  'ELEVATED_CLASSICAL',
  'HYBRID_TRANSITION',
  'PQC_READY',
] as const;
export type QuantumVulnerabilityLevel = (typeof QUANTUM_VULNERABILITY_LEVELS)[number];

export const ASSET_CRITICALITIES = ['CRITICAL_CII', 'HIGH', 'MEDIUM', 'LOW'] as const;
export type SectorAssetCriticality = (typeof ASSET_CRITICALITIES)[number];

export const complianceControlItemSchema = z.object({
  controlCode: z.string().trim().min(2).max(40).regex(/^[a-zA-Z0-9_.\-]+$/),
  title: z.string().trim().min(3).max(160),
  status: z.enum(CONTROL_ATTESTATION_STATUS),
  evidenceRef: z.string().trim().max(180).default(''),
});

export type ComplianceControlItem = z.infer<typeof complianceControlItemSchema>;

export const evaluateSectorComplianceRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  sectorTrack: z.enum(['CII_NATIONAL', 'BANKING_FINANCE']),
  framework: z.enum(COMPLIANCE_FRAMEWORKS),
  organizationName: z.string().trim().min(2).max(160),
  targetAssetId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  targetAssetIdentifier: z.string().trim().min(2).max(255),
  assetCriticality: z.enum(ASSET_CRITICALITIES),
  cirtNotificationReady: z.boolean(),
  dataResidencyVerified: z.boolean(),
  controls: z.array(complianceControlItemSchema).min(1).max(10),
});

export type EvaluateSectorComplianceRequest = z.infer<typeof evaluateSectorComplianceRequestSchema>;

export const ingestOtPassiveTelemetryRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  targetAssetId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  targetAssetIdentifier: z.string().trim().min(2).max(255),
  facilityName: z.string().trim().min(2).max(160),
  protocol: z.enum(OT_PROTOCOLS),
  tapMode: z.enum(OT_TAP_MODES),
  observedFrameAction: z.enum(OT_FRAME_ACTIONS),
  sourceIp: z.string().trim().min(3).max(64),
  destinationPlc: z.string().trim().min(2).max(120),
  metricLabel: z.string().trim().min(2).max(80),
  metricValue: z.string().trim().min(1).max(80),
  activePollingRequested: z.boolean().default(false),
  allowActiveWriteCommand: z.boolean().default(false),
  passiveOnlyEnforced: z.boolean().default(true),
});

export type IngestOtPassiveTelemetryRequest = z.infer<typeof ingestOtPassiveTelemetryRequestSchema>;

export const assessPqcReadinessRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  targetAssetId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  targetAssetIdentifier: z.string().trim().min(2).max(255),
  assetCriticality: z.enum(ASSET_CRITICALITIES),
  sectorTrack: z.enum(SECTOR_TRACKS),
  currentAlgorithm: z.enum(PQC_CURRENT_ALGORITHMS),
  targetPqcStandard: z.enum(PQC_TARGET_STANDARDS),
  tlsPosture: z.enum(TLS_POSTURES),
  dataRetentionYears: z.number().int().min(1).max(50),
  hsmBackedKeys: z.boolean().default(false),
  existingRecordId: z.string().trim().max(128).optional(),
});

export type AssessPqcReadinessRequest = z.infer<typeof assessPqcReadinessRequestSchema>;

export const signOffSectorProfileRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  signOffNotes: z.string().trim().min(6).max(400),
});
export type SignOffSectorProfileRequest = z.infer<typeof signOffSectorProfileRequestSchema>;

export const createGovernanceAttestationRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
  framework: z.enum(COMPLIANCE_FRAMEWORKS).default('ISO_27001_2022'),
  title: z.string().trim().min(4).max(180),
  notes: z.string().trim().max(500).default(''),
});
export type CreateGovernanceAttestationRequest = z.infer<typeof createGovernanceAttestationRequestSchema>;

export const SAMPLE_SECTOR_TEMPLATES = {
  bankingCompliance: {
    sectorTrack: 'BANKING_FINANCE' as const,
    framework: 'BB_ICT_GUIDELINE_2023' as ComplianceFramework,
    organizationName: 'Sonali Bank Core Banking & Payment Switch',
    cirtNotificationReady: true,
    dataResidencyVerified: true,
    controls: [
      {
        controlCode: 'BB-ICT-04.2',
        title: 'CBS & SWIFT CSP hardware MFA + dual-control wire governance',
        status: 'COMPLIANT' as ControlAttestationStatus,
        evidenceRef: 'SOC-M4-SWIFT-AUTH-2026',
      },
      {
        controlCode: 'BB-ICT-07.1',
        title: 'Real-time OCSF-1.1 telemetry streaming to National SOC tier',
        status: 'COMPLIANT' as ControlAttestationStatus,
        evidenceRef: 'PHASE3-CONNECTOR-VERIFIED',
      },
      {
        controlCode: 'BB-ICT-09.4',
        title: 'Immutable SHA-256 WORM audit retention (>= 7 years sovereign)',
        status: 'PARTIAL' as ControlAttestationStatus,
        evidenceRef: 'DR-ARCHIVE-VAULT-SYNC-PENDING',
      },
    ],
  },
  ciiCompliance: {
    sectorTrack: 'CII_NATIONAL' as const,
    framework: 'DSA_CII_DIRECTIVE' as ComplianceFramework,
    organizationName: 'Bangladesh Election & NID Sovereign Identity Infrastructure',
    cirtNotificationReady: true,
    dataResidencyVerified: true,
    controls: [
      {
        controlCode: 'CII-SEC-01',
        title: '24/7 BGD e-GOV CIRT incident escalation SLA (< 30 min critical)',
        status: 'COMPLIANT' as ControlAttestationStatus,
        evidenceRef: 'CIRT-SLA-SIGNED-2026',
      },
      {
        controlCode: 'CII-SEC-03',
        title: 'Verified National Asset Registry entry & signed authorization gate',
        status: 'COMPLIANT' as ControlAttestationStatus,
        evidenceRef: 'PHASE2-CII-VERIFIED',
      },
      {
        controlCode: 'CII-SEC-06',
        title: 'Zero-Trust mTLS & sovereign Bangladesh data boundary isolation',
        status: 'COMPLIANT' as ControlAttestationStatus,
        evidenceRef: 'TLS-BOUNDARY-CHECK-PASS',
      },
    ],
  },
  otPassiveGrid: {
    facilityName: 'BPDB Ashuganj / Payra 400kV Substation SCADA Tap',
    protocol: 'MODBUS_TCP' as OtProtocol,
    tapMode: 'PASSIVE_SPAN_MIRROR' as OtTapMode,
    observedFrameAction: 'UNAUTHORIZED_WRITE_OBSERVED' as OtFrameAction,
    sourceIp: '172.29.14.88',
    destinationPlc: 'PLC-TURBINE-COIL-4012',
    metricLabel: 'Grid Frequency / Coil Check',
    metricValue: '49.98 Hz (Anomalous 0x05 Frame Observed)',
  },
  pqcBankingCbs: {
    currentAlgorithm: 'RSA_4096' as PqcCurrentAlgorithm,
    targetPqcStandard: 'FIPS_203_ML_KEM_768' as PqcTargetStandard,
    tlsPosture: 'TLS_1_3_CLASSIC' as TlsPosture,
    dataRetentionYears: 15,
    hsmBackedKeys: true,
  },
};
