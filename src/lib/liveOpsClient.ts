import { authFetch } from './firebase';
import { parseApiError, VerifiedSessionResponse } from './foundationStore';
import type { PqcCurrentAlgorithm, TlsPosture } from '../shared/sectorSchema';

export interface LiveConsoleModuleProps {
  tenantId: string;
  tenantName: string;
  actorRole: string;
  bn: boolean;
  verifiedSession: VerifiedSessionResponse | null;
  onNavigateTab: (tabId: string) => void;
}

export interface SurfaceInspectionResult {
  provenance: 'REAL';
  correlationId: string;
  hostname: string;
  httpsUrl: string;
  checkType: 'WEB_INTEGRITY' | 'TLS_CERT' | 'DNS_BGP';
  checkedAt: string;
  inspectionDigestSha256: string;
  dns: {
    ipv4: string[];
    ipv6: string[];
    nameservers: string[];
    mxRecords: string[];
    spfRecord: string | null;
    dmarcRecord: string | null;
    emailAuthPosture: 'SPF+DMARC_PRESENT' | 'PARTIAL' | 'MISSING';
  };
  tls: {
    reachable: boolean;
    authorized: boolean;
    authorizationError: string | null;
    protocol: string;
    cipherName: string;
    subjectCn: string;
    issuerCn: string;
    validFrom: string;
    validTo: string;
    daysRemaining: number | null;
    fingerprint256: string;
    pubkeyType: string;
    pubkeyBits: number;
    sanCount: number;
    recommendedAlgorithm: PqcCurrentAlgorithm;
    recommendedTlsPosture: TlsPosture;
    error: string | null;
  };
  http: {
    reachable: boolean;
    statusCode: number | null;
    latencyMs: number;
    redirectedTo: string | null;
    contentType: string;
    bodyBytes: number;
    bodySha256: string | null;
    baselineMatched: boolean | null;
    securityHeaders: {
      hsts: boolean;
      csp: boolean;
      xFrameOptions: boolean;
      xContentTypeOptions: boolean;
      referrerPolicy: boolean;
    };
    titleSnippet: string;
    error: string | null;
  } | null;
}

export interface AsnInspectionResult {
  provenance: 'REAL';
  correlationId: string;
  source: string;
  asn: string;
  holder: string;
  announced: boolean;
  rirBlock: string;
  ipv4PrefixCount: number;
  ipv6PrefixCount: number;
  samplePrefixes: string[];
  checkedAt: string;
  inspectionDigestSha256: string;
}

export interface SbomScanFinding {
  osvId: string;
  cveId: string;
  packageName: string;
  installedVersion: string;
  ecosystem: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  cvssTenths: number;
  cvssSource?: 'ADVISORY_SEVERITY_BAND' | 'UNSCORED_FALLBACK';
  summary: string;
  fixedVersion: string;
}

export interface SbomScanResult {
  provenance: 'REAL';
  correlationId: string;
  projectName: string;
  formatDetected: 'package.json' | 'CycloneDX' | 'SPDX';
  scannedAt: string;
  osvStatus: 'CONNECTED' | 'UNAVAILABLE';
  osvError: string | null;
  componentCount: number;
  vulnerabilityCount: number;
  sbomDigestSha256: string;
  components: { name: string; version: string; ecosystem: string }[];
  findings: SbomScanFinding[];
  cyclonedxBom: Record<string, unknown>;
}

export interface HibpCheckResult {
  provenance: 'REAL';
  correlationId: string;
  source: string;
  kAnonymityVerified: boolean;
  sha1PrefixQueried: string;
  compromised: boolean;
  breachExposureCount: number;
  checkedAt: string;
  label: string;
}

export interface MediaForensicResult {
  provenance: 'REAL';
  correlationId: string;
  visualManipulationScore: number;
  acousticSyntheticScore: number;
  temporalConsistencyScore: number;
  verdict: 'AUTHENTIC_LIKELY' | 'INCONCLUSIVE_REVIEW' | 'SUSPECTED_SYNTHETIC' | 'DISINFORMATION_CLAIM';
  detectedSignals: string[];
  verifiedObservations: string[];
  aiHypotheses: string[];
  uncertainties: string[];
  rebuttalStatementEn: string;
  rebuttalStatementBn: string;
  aiGovernance: {
    classificationTier: string;
    redactedEntitiesCount: number;
    inputSha256: string;
    outputSha256: string;
    modelId: string;
    promptVersion: string;
    requiresHumanSignOff: true;
  };
}

export interface LiveAttestationMetrics {
  verifiedAssets: number;
  totalAssets: number;
  triagedAlerts: number;
  totalAlerts: number;
  untriagedCriticalAlerts: number;
  deployedRules: number;
  totalRules: number;
  reviewedAiCount: number;
  totalAiCount: number;
  wormChainValid: boolean;
  wormEventCount: number;
  verifiedComplianceProfiles: number;
  totalComplianceProfiles?: number;
  pqcReadyAssets: number;
  otPassiveObservations: number;
  executedPlaybooks: number;
}

export type GateReadinessStatus = 'PASSED' | 'NOT_CONFIGURED' | 'UNVERIFIED' | 'FAILED';

export interface LiveAttestationResult {
  provenance: 'REAL';
  metricsSource?: string;
  clientMetricsIgnored?: boolean;
  correlationId: string;
  tenantId: string;
  issuedAt: string;
  signedByUid: string;
  overallReadinessPct: number;
  g6Ready: boolean;
  passedGates: number;
  totalGates: number;
  notConfiguredGates?: number;
  unverifiedGates?: number;
  failedGates?: number;
  metrics?: LiveAttestationMetrics;
  gates: {
    id: string;
    title: string;
    passed: boolean;
    status?: GateReadinessStatus;
    actual: string;
  }[];
  isoDomains: {
    clause: string;
    score: number;
    evidenceCount: number;
  }[];
  attestationPayloadSha256: string;
  hmacSha256Signature: string;
}

export async function inspectTargetSurfaceLive(input: {
  target: string;
  checkType: 'WEB_INTEGRITY' | 'TLS_CERT' | 'DNS_BGP';
  expectedSha256?: string;
}): Promise<SurfaceInspectionResult> {
  const res = await authFetch('/api/v1/live/inspect-surface', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as SurfaceInspectionResult;
}

export async function inspectAsnLive(asn: string): Promise<AsnInspectionResult> {
  const res = await authFetch('/api/v1/live/inspect-asn', {
    method: 'POST',
    body: JSON.stringify({ asn }),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as AsnInspectionResult;
}

export async function scanSbomLive(input: {
  mode: 'SELF_PLATFORM' | 'CUSTOM_MANIFEST';
  manifestJson?: string;
  projectName?: string;
}): Promise<SbomScanResult> {
  const res = await authFetch('/api/v1/live/scan-sbom', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as SbomScanResult;
}

export async function checkHibpPwnedLive(input: {
  candidateSecret: string;
  label?: string;
}): Promise<HibpCheckResult> {
  const res = await authFetch('/api/v1/live/check-hibp-pwned', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as HibpCheckResult;
}

export async function analyzeMediaAuthenticityLive(input: {
  contextText: string;
  mediaUrl?: string;
  mediaMimeType?: 'image/jpeg' | 'image/png' | 'image/webp' | 'audio/mpeg' | 'audio/wav' | 'audio/ogg' | 'video/mp4';
  mediaBase64?: string;
  declaredClassification: 'PUBLIC' | 'OFFICIAL' | 'CONFIDENTIAL' | 'RESTRICTED' | 'SECRET';
}): Promise<MediaForensicResult> {
  const res = await authFetch('/api/v1/live/analyze-media', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as MediaForensicResult;
}

export async function evaluateLiveComplianceAttestation(input: {
  tenantId: string;
  metrics: {
    verifiedAssets: number;
    totalAssets: number;
    triagedAlerts: number;
    totalAlerts: number;
    untriagedCriticalAlerts: number;
    deployedRules: number;
    totalRules: number;
    reviewedAiCount: number;
    totalAiCount: number;
    wormChainValid: boolean;
    wormEventCount: number;
    verifiedComplianceProfiles: number;
    pqcReadyAssets: number;
    otPassiveObservations: number;
    executedPlaybooks: number;
  };
}): Promise<LiveAttestationResult> {
  const res = await authFetch('/api/v1/live/compliance-attestation', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as LiveAttestationResult;
}

export interface LiveRuntimeStackResult {
  provenance: 'REAL';
  correlationId: string;
  inspectedAt: string;
  activeRuntime: {
    backendEngine: string;
    frontendEngine: string;
    databaseEngine: string;
    aiProviderMode: string;
    aiModel: string;
    aiKeyConfigured: boolean;
    localAiConfigured: boolean;
  };
  layers: {
    layerId: string;
    titleBn: string;
    titleEn: string;
    liveInSandbox: boolean;
    repoArtifactsReady: boolean;
    status: 'LIVE_ACTIVE' | 'REPO_ARTIFACTS_READY' | 'PARTIAL';
    activeStackSummary: string;
    repoArtifactsSummary: string;
    verifiedPaths: string[];
  }[];
}

export async function fetchLiveRuntimeStack(): Promise<LiveRuntimeStackResult> {
  const res = await authFetch('/api/v1/live/runtime-stack', { method: 'GET' });
  if (!res.ok) throw new Error(await parseApiError(res));
  return (await res.json()) as LiveRuntimeStackResult;
}

