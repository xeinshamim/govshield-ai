import { authFetch } from './firebase';

export type SectorCategory =
  | 'BANKING_FINANCE'
  | 'ENERGY_POWER'
  | 'TELECOM_DIGITAL'
  | 'HEALTHCARE'
  | 'PUBLIC_ADMIN'
  | 'CRITICAL_INFRA';

export type SectorScope = 'ALL_SECTORS' | SectorCategory;

export type MetricKey =
  | 'criticalPatchSlaPct'
  | 'mfaEnforcedPct'
  | 'detectionMitreCoveragePct'
  | 'backupDrillReadinessPct'
  | 'alertTriageVelocityScore'
  | 'assuranceControlReadinessPct';

export type NormalizedRiskMetrics = Record<MetricKey, number>;

export interface FederatedConsentClient {
  id: string;
  tenantId: string;
  sectorCategory: SectorCategory;
  optInStatus: 'OPTED_OUT' | 'OPTED_IN' | 'SUSPENDED';
  consentVersion: string;
  authorizedMetrics: MetricKey[];
  purposeScope: string;
  allowDifferentialPrivacy: boolean;
  approvedByUid: string;
  approvedAtIso: string;
  revokedByUid?: string;
  revokedAtIso?: string;
  updatedAtIso: string;
}

export interface MetricPercentileBandClient {
  metric: MetricKey;
  p25: number;
  p50: number;
  p75: number;
  mean: number;
}

export interface FederatedAggregateClient {
  provenance: 'REAL';
  epochQuarter: string;
  sectorScope: SectorScope;
  minCohortThreshold: number;
  hardFloor: number;
  cohortMet: boolean;
  suppressed: boolean;
  suppressionReason?: 'CONSENT_REQUIRED' | 'COHORT_THRESHOLD_NOT_MET' | 'COHORT_DIFFERENCING_GUARD';
  suppressionDetail?: string;
  participatingPeersDisplay: string;
  dpApplied: boolean;
  dpEpsilonSpentThisQuery: number;
  dpBudget: {
    epsilonCap: number;
    epsilonSpent: number;
    epsilonRemaining: number;
    queryCount: number;
  };
  nonPunitiveNotice: string;
  percentiles: MetricPercentileBandClient[];
  generatedAtIso: string;
}

export interface TenantFederatedOverviewResponse {
  provenance: 'REAL';
  tenantId: string;
  epochQuarter: string;
  consent: FederatedConsentClient | null;
  localPreview: {
    tenantId: string;
    epochQuarter: string;
    metrics: NormalizedRiskMetrics;
    sourceDigestSha256: string;
    computedAtIso: string;
  };
  submittedSnapshot: {
    id: string;
    epochQuarter: string;
    sectorCategory: SectorCategory;
    metrics: NormalizedRiskMetrics;
    sourceDigestSha256: string;
    submittedByUid: string;
    submittedAtIso: string;
  } | null;
  cohortComparison: FederatedAggregateClient;
  auditChain: { valid: boolean; totalEvents: number; brokenEventId?: string };
}

export interface NationalAggregateResponse extends FederatedAggregateClient {
  auditChain: { valid: boolean; totalEvents: number; brokenEventId?: string };
}

async function parseError(res: Response): Promise<string> {
  const body = (await res.json().catch(() => ({}))) as { detail?: string; title?: string };
  return body.detail || body.title || `HTTP ${res.status}`;
}

export async function fetchTenantBenchmarkOverview(params: {
  tenantId: string;
  epochQuarter?: string;
  sectorScope?: SectorScope;
  minCohortThreshold?: number;
}): Promise<TenantFederatedOverviewResponse> {
  const qs = new URLSearchParams({ tenantId: params.tenantId });
  if (params.epochQuarter) qs.set('epochQuarter', params.epochQuarter);
  if (params.sectorScope) qs.set('sectorScope', params.sectorScope);
  if (params.minCohortThreshold) qs.set('minCohortThreshold', String(params.minCohortThreshold));
  const res = await authFetch(`/api/v1/benchmarks/tenant/overview?${qs.toString()}`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as TenantFederatedOverviewResponse;
}

export async function updateFederatedConsentApi(input: {
  tenantId: string;
  sectorCategory: SectorCategory;
  optInStatus: 'OPTED_IN' | 'OPTED_OUT';
  purposeScope: string;
  allowDifferentialPrivacy: boolean;
  mfaAssertion: string;
}): Promise<FederatedConsentClient> {
  const res = await authFetch('/api/v1/benchmarks/tenant/consent', {
    method: 'POST',
    headers: { 'X-GovShield-MFA-Assertion': input.mfaAssertion },
    body: JSON.stringify({
      tenantId: input.tenantId,
      sectorCategory: input.sectorCategory,
      optInStatus: input.optInStatus,
      purposeScope: input.purposeScope,
      allowDifferentialPrivacy: input.allowDifferentialPrivacy,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { consent: FederatedConsentClient }).consent;
}

export async function submitTenantLocalMetricsApi(input: {
  tenantId: string;
  epochQuarter: string;
  metrics: NormalizedRiskMetrics;
}): Promise<{ id: string; sourceDigestSha256: string; submittedAtIso: string }> {
  const res = await authFetch('/api/v1/benchmarks/tenant/submit', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return ((await res.json()) as { snapshot: { id: string; sourceDigestSha256: string; submittedAtIso: string } })
    .snapshot;
}

export async function fetchNationalAggregateBenchmark(params: {
  epochQuarter?: string;
  sectorScope?: SectorScope;
  minCohortThreshold?: number;
  applyDifferentialPrivacy?: boolean;
}): Promise<NationalAggregateResponse> {
  const qs = new URLSearchParams();
  if (params.epochQuarter) qs.set('epochQuarter', params.epochQuarter);
  if (params.sectorScope) qs.set('sectorScope', params.sectorScope);
  if (params.minCohortThreshold) qs.set('minCohortThreshold', String(params.minCohortThreshold));
  if (params.applyDifferentialPrivacy !== undefined) {
    qs.set('applyDifferentialPrivacy', String(params.applyDifferentialPrivacy));
  }
  const res = await authFetch(`/api/v1/benchmarks/national/aggregate?${qs.toString()}`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as NationalAggregateResponse;
}
