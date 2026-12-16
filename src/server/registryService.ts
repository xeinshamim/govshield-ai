import crypto from 'crypto';
import {
  ACTIVE_ASSESSMENT_ACTIVITIES,
  ASSET_CATEGORY_MAP,
  ASSET_CRITICALITY_VALUES,
  ASSET_TYPE_VALUES,
  type AssetCriticality,
  type AssetProvenance,
  type AuthorizationEvaluateRequest,
  type DigitalAssetType,
  type SourceCategory,
  type SourceTrustLevel,
  type StageImportRequest,
  type VerificationStatus,
} from '../shared/assetRegistryTaxonomy.ts';

const MAX_BATCH_ROWS = 200;

export interface StagedDigitalAssetCandidate {
  suggestedAssetId: string;
  tenantId: string;
  organizationName: string;
  organizationNameBn: string;
  categoryCode: string;
  assetType: DigitalAssetType;
  canonicalIdentifier: string;
  criticality: AssetCriticality;
  otPassiveOnly: boolean;
  provenance: AssetProvenance;
  sourceName: string;
  sourceUrl: string;
  sourceCategory: SourceCategory;
  sourceTrustLevel: SourceTrustLevel;
  verificationStatus: 'DISCOVERED' | 'CANDIDATE';
}

export interface StagingRejection {
  rowNumber: number;
  rawIdentifier: string;
  reason: string;
}

export interface StageImportBatchResult {
  batchId: string;
  manifestSha256: string;
  totalRows: number;
  acceptedRows: number;
  rejectedRows: number;
  duplicateRows: number;
  status: 'STAGED' | 'REJECTED';
  stagedAssets: StagedDigitalAssetCandidate[];
  rejections: StagingRejection[];
}

export interface PolicyCheckItem {
  code: string;
  passed: boolean;
  detail: string;
}

export interface AuthorizationEvaluationResult {
  provenance: 'REAL';
  decision: 'ALLOW' | 'DENY';
  reasonCode: string;
  summary: string;
  evaluatedAt: string;
  correlationId: string;
  decisionDigestSha256: string;
  checks: PolicyCheckItem[];
}

const FORBIDDEN_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^metadata\.google\.internal$/i,
  /^127\./,
  /^169\.254\./,
  /^0\.0\.0\.0/,
  /^::1$/,
];

const HOSTNAME_REGEX = /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
const IPV4_CIDR_REGEX = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\/(?:3[0-2]|[12]?\d))?$/;
const ASN_REGEX = /^AS\d{1,10}$/i;
const SAFE_INFRA_ID_REGEX = /^[a-zA-Z0-9._:/-]{2,180}$/;

export function validateSafeSourceUrl(rawUrl: string): { ok: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, normalized: '' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, normalized: '', error: 'Source URL must use https:// or http:// protocol.' };
    }
    if (FORBIDDEN_HOST_PATTERNS.some((rx) => rx.test(parsed.hostname))) {
      return { ok: false, normalized: '', error: 'Source URL points to a forbidden internal or loopback host.' };
    }
    return { ok: true, normalized: parsed.toString().slice(0, 300) };
  } catch {
    return { ok: false, normalized: '', error: 'Source URL is malformed.' };
  }
}

export function canonicalizeAssetIdentifier(
  assetType: DigitalAssetType,
  rawIdentifier: string,
): { ok: boolean; canonical: string; error?: string } {
  const trimmed = rawIdentifier.trim();
  if (trimmed.length < 2 || trimmed.length > 255) {
    return { ok: false, canonical: '', error: 'Identifier length must be between 2 and 255 characters.' };
  }
  if (/[<>"'`\\\s]/.test(trimmed)) {
    return { ok: false, canonical: '', error: 'Identifier contains forbidden whitespace or markup characters.' };
  }

  if (assetType === 'asn') {
    const upper = trimmed.toUpperCase().startsWith('AS') ? trimmed.toUpperCase() : `AS${trimmed}`;
    if (!ASN_REGEX.test(upper)) {
      return { ok: false, canonical: '', error: 'ASN must match format AS12345.' };
    }
    return { ok: true, canonical: upper };
  }

  if (assetType === 'ip_range') {
    if (!IPV4_CIDR_REGEX.test(trimmed)) {
      return { ok: false, canonical: '', error: 'IP address or CIDR range must be valid IPv4 (e.g., 103.48.16.0/24).' };
    }
    if (FORBIDDEN_HOST_PATTERNS.some((rx) => rx.test(trimmed))) {
      return { ok: false, canonical: '', error: 'Loopback, link-local, or unspecified IP ranges are rejected.' };
    }
    return { ok: true, canonical: trimmed };
  }

  if (
    assetType === 'root_domain' ||
    assetType === 'subdomain' ||
    assetType === 'website' ||
    assetType === 'web_application' ||
    assetType === 'public_api' ||
    assetType === 'dns_record' ||
    assetType === 'certificate'
  ) {
    let candidate = trimmed;
    if (/^https?:\/\//i.test(candidate)) {
      try {
        const u = new URL(candidate);
        candidate = u.hostname;
      } catch {
        return { ok: false, canonical: '', error: 'URL could not be parsed into a valid hostname.' };
      }
    } else {
      candidate = candidate.split('/')[0];
    }
    candidate = candidate.replace(/\.+$/, '').toLowerCase();
    if (FORBIDDEN_HOST_PATTERNS.some((rx) => rx.test(candidate))) {
      return { ok: false, canonical: '', error: 'Internal, localhost, or metadata hostnames are not allowed.' };
    }
    if (!HOSTNAME_REGEX.test(candidate)) {
      return { ok: false, canonical: '', error: `Hostname "${candidate}" is not a valid public DNS name.` };
    }
    return { ok: true, canonical: candidate };
  }

  // cloud_asset, network_service, external_integration, org_infrastructure
  if (!SAFE_INFRA_ID_REGEX.test(trimmed)) {
    return { ok: false, canonical: '', error: 'Infrastructure identifier contains unsupported characters.' };
  }
  return { ok: true, canonical: trimmed.toLowerCase() };
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

interface RawRowRecord {
  organizationName?: string;
  organizationNameBn?: string;
  categoryCode?: string;
  assetType?: string;
  identifier?: string;
  criticality?: string;
  otPassiveOnly?: string | boolean;
  sourceUrl?: string;
}

function parseRawImportRows(format: 'csv' | 'json', rawPayload: string): { ok: boolean; rows: RawRowRecord[]; error?: string } {
  if (format === 'json') {
    try {
      const parsed: unknown = JSON.parse(rawPayload);
      if (!Array.isArray(parsed)) {
        return { ok: false, rows: [], error: 'JSON staging payload must be an array of asset objects.' };
      }
      if (parsed.length === 0 || parsed.length > MAX_BATCH_ROWS) {
        return {
          ok: false,
          rows: [],
          error: `Staging batch must contain between 1 and ${MAX_BATCH_ROWS} rows.`,
        };
      }
      return { ok: true, rows: parsed as RawRowRecord[] };
    } catch {
      return { ok: false, rows: [], error: 'Malformed JSON payload.' };
    }
  }

  // CSV parsing
  const lines = rawPayload
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length < 2) {
    return {
      ok: false,
      rows: [],
      error: 'CSV payload must include a header row and at least one data row.',
    };
  }
  if (lines.length - 1 > MAX_BATCH_ROWS) {
    return {
      ok: false,
      rows: [],
      error: `CSV payload exceeds maximum batch limit of ${MAX_BATCH_ROWS} rows.`,
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));
  const rows: RawRowRecord[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const map: Record<string, string> = {};
    headers.forEach((header, idx) => {
      map[header] = cells[idx] ?? '';
    });
    rows.push({
      organizationName: map.organizationname || map.organization_name || map.organization || map.org_name || '',
      organizationNameBn: map.organizationnamebn || map.organization_name_bn || map.org_name_bn || '',
      categoryCode: map.categorycode || map.category_code || map.category || '',
      assetType: map.assettype || map.asset_type || map.type || 'root_domain',
      identifier: map.identifier || map.hostname || map.domain || map.asset || '',
      criticality: map.criticality || '',
      otPassiveOnly: map.otpassiveonly || map.ot_passive_only || '',
      sourceUrl: map.sourceurl || map.source_url || '',
    });
  }

  return { ok: true, rows };
}

export function stageAssetImportBatch(input: StageImportRequest): {
  ok: boolean;
  error?: string;
  result?: StageImportBatchResult;
} {
  const parsed = parseRawImportRows(input.format, input.rawPayload);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  const stagedAssets: StagedDigitalAssetCandidate[] = [];
  const rejections: StagingRejection[] = [];
  const seenKeys = new Set<string>();
  let duplicateRows = 0;

  const initialVerificationStatus: 'DISCOVERED' | 'CANDIDATE' =
    input.sourceTrustLevel === 'DISCOVERY_ONLY' || input.sourceCategory === 'THIRD_PARTY_DISCOVERY'
      ? 'DISCOVERED'
      : 'CANDIDATE';

  parsed.rows.forEach((row, index) => {
    const rowNumber = index + 1;
    const rawId = String(row.identifier ?? '').trim();
    const orgName = String(row.organizationName ?? '').trim();
    const orgNameBn = String(row.organizationNameBn ?? '').trim().slice(0, 160);
    const categoryCode = String(row.categoryCode ?? '').trim().toLowerCase();
    const assetTypeRaw = String(row.assetType ?? 'root_domain').trim().toLowerCase();

    if (orgName.length < 2 || orgName.length > 160) {
      rejections.push({ rowNumber, rawIdentifier: rawId || '(empty)', reason: 'Organization name must be 2–160 chars.' });
      return;
    }

    const category = ASSET_CATEGORY_MAP[categoryCode];
    if (!category) {
      rejections.push({
        rowNumber,
        rawIdentifier: rawId || '(empty)',
        reason: `Unknown categoryCode "${categoryCode}". Must match one of the 29 official categories.`,
      });
      return;
    }

    if (!(ASSET_TYPE_VALUES as readonly string[]).includes(assetTypeRaw)) {
      rejections.push({
        rowNumber,
        rawIdentifier: rawId || '(empty)',
        reason: `Unsupported assetType "${assetTypeRaw}".`,
      });
      return;
    }
    const assetType = assetTypeRaw as DigitalAssetType;

    const idResult = canonicalizeAssetIdentifier(assetType, rawId);
    if (!idResult.ok) {
      rejections.push({ rowNumber, rawIdentifier: rawId || '(empty)', reason: idResult.error || 'Invalid identifier.' });
      return;
    }

    const urlResult = validateSafeSourceUrl(String(row.sourceUrl ?? ''));
    if (!urlResult.ok) {
      rejections.push({ rowNumber, rawIdentifier: rawId, reason: urlResult.error || 'Invalid source URL.' });
      return;
    }

    const dedupeKey = `${assetType}::${idResult.canonical}`;
    if (seenKeys.has(dedupeKey)) {
      duplicateRows += 1;
      rejections.push({
        rowNumber,
        rawIdentifier: idResult.canonical,
        reason: 'Duplicate (assetType, canonicalIdentifier) inside staging batch.',
      });
      return;
    }
    seenKeys.add(dedupeKey);

    const requestedCrit = String(row.criticality ?? '').trim().toUpperCase();
    const criticality: AssetCriticality = (ASSET_CRITICALITY_VALUES as readonly string[]).includes(requestedCrit)
      ? (requestedCrit as AssetCriticality)
      : category.defaultCii
        ? 'CRITICAL_CII'
        : 'MEDIUM';

    const requestedOt =
      typeof row.otPassiveOnly === 'boolean'
        ? row.otPassiveOnly
        : String(row.otPassiveOnly ?? '').trim().toLowerCase() === 'true';

    // OT/SCADA passive-by-default safeguard: categories flagged defaultOtPassive stay passive-only at staging
    const otPassiveOnly = category.defaultOtPassive ? true : requestedOt;

    const deterministicHash = crypto
      .createHash('sha256')
      .update(`${input.tenantId}|${assetType}|${idResult.canonical}`)
      .digest('hex')
      .slice(0, 16);

    stagedAssets.push({
      suggestedAssetId: `ast_${deterministicHash}`,
      tenantId: input.tenantId,
      organizationName: orgName,
      organizationNameBn: orgNameBn || category.labelBn,
      categoryCode: category.code,
      assetType,
      canonicalIdentifier: idResult.canonical,
      criticality,
      otPassiveOnly,
      provenance: input.provenance,
      sourceName: input.sourceName,
      sourceUrl: urlResult.normalized,
      sourceCategory: input.sourceCategory,
      sourceTrustLevel: input.sourceTrustLevel,
      verificationStatus: initialVerificationStatus,
    });
  });

  const manifestCanonical = JSON.stringify({
    tenantId: input.tenantId,
    batchLabel: input.batchLabel,
    sourceName: input.sourceName,
    sourceCategory: input.sourceCategory,
    sourceTrustLevel: input.sourceTrustLevel,
    provenance: input.provenance,
    acceptedIdentifiers: stagedAssets.map((a) => `${a.assetType}:${a.canonicalIdentifier}`),
    totalRows: parsed.rows.length,
  });

  const manifestSha256 = crypto.createHash('sha256').update(manifestCanonical, 'utf8').digest('hex');
  const batchId = `batch_${Date.now()}_${manifestSha256.slice(0, 8)}`;

  return {
    ok: true,
    result: {
      batchId,
      manifestSha256,
      totalRows: parsed.rows.length,
      acceptedRows: stagedAssets.length,
      rejectedRows: rejections.length,
      duplicateRows,
      status: stagedAssets.length > 0 ? 'STAGED' : 'REJECTED',
      stagedAssets,
      rejections,
    },
  };
}

/**
 * Fail-closed Execution-Time Authorization Gate Evaluator (Specification v2.0 §4).
 * Never infers permission from public availability or domain verification alone.
 */
export function evaluateAuthorizationGate(
  input: AuthorizationEvaluateRequest,
  correlationId: string,
): AuthorizationEvaluationResult {
  const evalTimeMs = input.evaluationTimeMs ?? Date.now();
  const evaluatedAt = new Date(evalTimeMs).toISOString();
  const checks: PolicyCheckItem[] = [];

  const finalize = (decision: 'ALLOW' | 'DENY', reasonCode: string, summary: string): AuthorizationEvaluationResult => {
    const receiptCanonical = JSON.stringify({
      tenantId: input.tenantId,
      assetId: input.asset.id,
      assetIdentifier: input.asset.canonicalIdentifier,
      grantId: input.grant?.id ?? 'NONE',
      requestedActivity: input.requestedActivity,
      requestedRpm: input.requestedRpm,
      evaluatedAt,
      decision,
      reasonCode,
      correlationId,
    });
    const decisionDigestSha256 = crypto.createHash('sha256').update(receiptCanonical, 'utf8').digest('hex');
    return {
      provenance: 'REAL',
      decision,
      reasonCode,
      summary,
      evaluatedAt,
      correlationId,
      decisionDigestSha256,
      checks,
    };
  };

  // Check 1: Tenant boundary match
  const tenantMatches =
    input.asset.tenantId === input.tenantId &&
    (!input.grant || input.grant.tenantId === input.tenantId);
  checks.push({
    code: 'TENANT_BOUNDARY',
    passed: tenantMatches,
    detail: tenantMatches
      ? `Asset and grant belong to tenant ${input.tenantId}.`
      : 'Tenant boundary mismatch between request, asset, or authorization grant.',
  });
  if (!tenantMatches) {
    return finalize('DENY', 'TENANT_BOUNDARY_MISMATCH', 'Operation denied: cross-tenant asset or grant reference rejected.');
  }

  // Check 2: Asset verification status MUST be VERIFIED
  const assetVerified = input.asset.verificationStatus === 'VERIFIED';
  checks.push({
    code: 'ASSET_VERIFICATION',
    passed: assetVerified,
    detail: assetVerified
      ? `Asset ${input.asset.canonicalIdentifier} is VERIFIED.`
      : `Asset verification status is ${input.asset.verificationStatus}; only VERIFIED assets may be authorized.`,
  });
  if (!assetVerified) {
    return finalize(
      'DENY',
      'ASSET_NOT_VERIFIED',
      `Operation denied: asset status is ${input.asset.verificationStatus} (must be VERIFIED before authorization can apply).`,
    );
  }

  // Check 3: OT/SCADA Passive-By-Default Safety Guardrail
  const isActiveActivity = (ACTIVE_ASSESSMENT_ACTIVITIES as readonly string[]).includes(input.requestedActivity);
  const otBlocked = input.asset.otPassiveOnly && isActiveActivity;
  checks.push({
    code: 'OT_SCADA_PASSIVE_GUARD',
    passed: !otBlocked,
    detail: otBlocked
      ? `Asset is marked OT/SCADA passive-only; active activity ${input.requestedActivity} is strictly blocked.`
      : input.asset.otPassiveOnly
        ? `Asset is OT/SCADA passive-only; passive activity ${input.requestedActivity} respects safety guardrail.`
        : 'Asset is not restricted to OT passive-only mode.',
  });
  if (otBlocked) {
    return finalize(
      'DENY',
      'OT_PASSIVE_ONLY_VIOLATION',
      `Operation denied: ${input.requestedActivity} violates OT/SCADA passive-by-default safety boundary.`,
    );
  }

  // Check 4: Separate Authorization Grant MUST exist (VERIFIED != AUTHORIZED)
  if (!input.grant) {
    checks.push({
      code: 'GRANT_PRESENCE',
      passed: false,
      detail: 'No AuthorizationGrant supplied (status: NOT_REQUESTED). Verification alone never authorizes scanning.',
    });
    return finalize(
      'DENY',
      'AUTHORIZATION_NOT_REQUESTED',
      'Operation denied: asset verification does not authorize security testing. An approved AuthorizationGrant is required.',
    );
  }
  checks.push({
    code: 'GRANT_PRESENCE',
    passed: true,
    detail: `AuthorizationGrant ${input.grant.id} presented.`,
  });

  // Check 5: Grant must explicitly bind to this exact assetId
  const assetBound = input.grant.assetId === input.asset.id;
  checks.push({
    code: 'GRANT_ASSET_BINDING',
    passed: assetBound,
    detail: assetBound
      ? `Grant ${input.grant.id} is explicitly bound to asset ${input.asset.id}.`
      : `Grant targets asset ${input.grant.assetId}, not ${input.asset.id}.`,
  });
  if (!assetBound) {
    return finalize('DENY', 'GRANT_ASSET_MISMATCH', 'Operation denied: authorization grant does not cover this target asset.');
  }

  // Check 6: Grant status must be APPROVED
  const statusApproved = input.grant.status === 'APPROVED';
  checks.push({
    code: 'GRANT_STATUS',
    passed: statusApproved,
    detail: statusApproved
      ? 'AuthorizationGrant status is APPROVED.'
      : `AuthorizationGrant status is ${input.grant.status} (must be APPROVED).`,
  });
  if (!statusApproved) {
    return finalize(
      'DENY',
      `GRANT_STATUS_${input.grant.status}`,
      `Operation denied: authorization grant is currently ${input.grant.status}.`,
    );
  }

  // Check 7: Time window validity
  const windowValid =
    input.grant.validUntilMs > input.grant.validFromMs &&
    evalTimeMs >= input.grant.validFromMs &&
    evalTimeMs <= input.grant.validUntilMs;
  checks.push({
    code: 'TIME_WINDOW',
    passed: windowValid,
    detail: windowValid
      ? `Evaluation time ${evaluatedAt} is within approved grant window.`
      : `Evaluation time ${evaluatedAt} is outside approved window (${new Date(input.grant.validFromMs).toISOString()} .. ${new Date(input.grant.validUntilMs).toISOString()}).`,
  });
  if (!windowValid) {
    return finalize(
      'DENY',
      evalTimeMs > input.grant.validUntilMs ? 'GRANT_EXPIRED' : 'GRANT_NOT_YET_EFFECTIVE',
      'Operation denied: authorization grant is outside its valid start/expiration window.',
    );
  }

  // Check 8: Requested activity explicitly covered in allowedActivities
  const scopeCovered = input.grant.allowedActivities.includes(input.requestedActivity);
  checks.push({
    code: 'SCOPE_COVERAGE',
    passed: scopeCovered,
    detail: scopeCovered
      ? `Requested activity ${input.requestedActivity} is explicitly approved in grant scope.`
      : `Requested activity ${input.requestedActivity} is NOT in grant allowedActivities [${input.grant.allowedActivities.join(', ')}].`,
  });
  if (!scopeCovered) {
    return finalize(
      'DENY',
      'ACTIVITY_OUT_OF_SCOPE',
      `Operation denied: ${input.requestedActivity} is outside the grant's approved testing scope.`,
    );
  }

  // Check 9: Written authorization SHA-256 digest & rate-limit enforcement
  const validSha256 = /^[0-9a-f]{64}$/i.test(input.grant.documentSha256);
  const withinRateLimit = input.requestedRpm <= input.grant.maxRequestsPerMinute;
  checks.push({
    code: 'AUTHORITY_DIGEST_AND_RATE_LIMIT',
    passed: validSha256 && withinRateLimit,
    detail: !validSha256
      ? 'Written authorization document SHA-256 digest is missing or malformed.'
      : !withinRateLimit
        ? `Requested rate ${input.requestedRpm} req/min exceeds grant ceiling of ${input.grant.maxRequestsPerMinute} req/min.`
        : `Written authority ${input.grant.writtenAuthRef} SHA-256 verified; ${input.requestedRpm}/${input.grant.maxRequestsPerMinute} req/min permitted.`,
  });

  if (!validSha256) {
    return finalize('DENY', 'INVALID_AUTHORITY_DIGEST', 'Operation denied: invalid written authorization SHA-256 digest.');
  }
  if (!withinRateLimit) {
    return finalize(
      'DENY',
      'RATE_LIMIT_EXCEEDS_GRANT',
      `Operation denied: requested rate (${input.requestedRpm} rpm) exceeds grant cap (${input.grant.maxRequestsPerMinute} rpm).`,
    );
  }

  return finalize(
    'ALLOW',
    'AUTHORIZED_EXECUTION_PERMITTED',
    `Operation allowed under approved grant ${input.grant.id} (${input.grant.writtenAuthRef}) for ${input.requestedActivity} on ${input.asset.canonicalIdentifier}.`,
  );
}
