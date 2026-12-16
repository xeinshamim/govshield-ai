import crypto from 'crypto';
import {
  type CorrelateIocsRequest,
  type ExportStixBundleRequest,
  type IocType,
  type ParseStixBundleRequest,
  type ScoreVulnerabilityRequest,
  type TlpLevel,
  type VulnPriorityTier,
} from '../shared/threatVulnSchema.ts';
import { type SiemSeverity } from '../shared/siemSchema.ts';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

const TLP_RANK: Record<TlpLevel, number> = {
  TLP_CLEAR: 0,
  TLP_GREEN: 1,
  TLP_AMBER: 2,
  TLP_AMBER_STRICT: 3,
  TLP_RED: 4,
};

const TLP_STIX_MARKING: Record<TlpLevel, string> = {
  TLP_CLEAR: 'marking-definition--94868c89-83c2-464b-929b-a1a8aa3c8487',
  TLP_GREEN: 'marking-definition--bab4a63c-aed9-4cf5-a766-dfca5abac2bb',
  TLP_AMBER: 'marking-definition--55d920b0-5e8b-4f79-9ee9-91f868d9b421',
  TLP_AMBER_STRICT: 'marking-definition--939a9414-2ddd-4d32-a0cd-375ea402b003',
  TLP_RED: 'marking-definition--e828b379-4e03-4974-9ac4-e53a884c97c8',
};

const IPV4_REGEX = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const CIDR_REGEX = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\/(?:[0-9]|[12][0-9]|3[0-2])$/;
const DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
const SHA256_REGEX = /^[0-9a-f]{64}$/i;
const CVE_REGEX = /^CVE-\d{4}-\d{4,7}$/i;
const MITRE_REGEX = /^T\d{4}(?:\.\d{3})?$/i;

export function computeIocDedupKey(tenantId: string, iocType: IocType, canonicalValue: string): string {
  return sha256Hex(`${tenantId.trim()}|${iocType}|${canonicalValue.trim().toLowerCase()}`);
}

export function buildStixPattern(iocType: IocType, canonicalValue: string): string {
  const escaped = canonicalValue.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  switch (iocType) {
    case 'IPV4':
    case 'CIDR':
      return `[ipv4-addr:value = '${escaped}']`;
    case 'DOMAIN':
      return `[domain-name:value = '${escaped}']`;
    case 'URL':
      return `[url:value = '${escaped}']`;
    case 'SHA256':
      return `[file:hashes.'SHA-256' = '${escaped}']`;
    case 'EMAIL':
      return `[email-addr:value = '${escaped}']`;
    case 'CVE_REF':
      return `[vulnerability:name = '${escaped}']`;
  }
}

function extractFromStixPattern(pattern: string): { iocType: IocType; canonicalValue: string } | null {
  const trimmed = pattern.trim();

  const ipv4Match = trimmed.match(/ipv4-addr:value\s*=\s*['"]([^'"]+)['"]/i);
  if (ipv4Match) {
    const val = ipv4Match[1].trim();
    if (CIDR_REGEX.test(val)) return { iocType: 'CIDR', canonicalValue: val };
    if (IPV4_REGEX.test(val)) return { iocType: 'IPV4', canonicalValue: val };
    return null;
  }

  const domainMatch = trimmed.match(/domain-name:value\s*=\s*['"]([^'"]+)['"]/i);
  if (domainMatch) {
    const val = domainMatch[1].trim().toLowerCase();
    if (DOMAIN_REGEX.test(val)) return { iocType: 'DOMAIN', canonicalValue: val };
    return null;
  }

  const urlMatch = trimmed.match(/url:value\s*=\s*['"]([^'"]+)['"]/i);
  if (urlMatch) {
    const val = urlMatch[1].trim();
    if (/^https?:\/\/[^\s]{3,240}$/i.test(val)) {
      return { iocType: 'URL', canonicalValue: val.slice(0, 255) };
    }
    return null;
  }

  const hashMatch = trimmed.match(/file:hashes\.(?:'SHA-256'|"SHA-256"|SHA-256)\s*=\s*['"]([0-9a-f]{64})['"]/i);
  if (hashMatch) {
    const val = hashMatch[1].toLowerCase();
    if (SHA256_REGEX.test(val)) return { iocType: 'SHA256', canonicalValue: val };
    return null;
  }

  const emailMatch = trimmed.match(/email-addr:value\s*=\s*['"]([^'"\s@]+@[^'"\s@]+\.[^'"\s@]+)['"]/i);
  if (emailMatch) {
    return { iocType: 'EMAIL', canonicalValue: emailMatch[1].trim().toLowerCase().slice(0, 255) };
  }

  const cveMatch = trimmed.match(/vulnerability:name\s*=\s*['"](CVE-\d{4}-\d{4,7})['"]/i);
  if (cveMatch && CVE_REGEX.test(cveMatch[1])) {
    return { iocType: 'CVE_REF', canonicalValue: cveMatch[1].toUpperCase() };
  }

  return null;
}

function inferSeverityFromLabels(labels: string[]): SiemSeverity {
  const lower = labels.map((l) => l.toLowerCase());
  if (lower.some((l) => l.includes('critical') || l === 'c2' || l === 'ransomware' || l === 'webshell')) {
    return 'CRITICAL';
  }
  if (lower.some((l) => l.includes('high') || l === 'phishing' || l === 'exploit')) {
    return 'HIGH';
  }
  if (lower.some((l) => l.includes('medium'))) return 'MEDIUM';
  if (lower.some((l) => l.includes('low'))) return 'LOW';
  return 'MEDIUM';
}

export interface ParsedStixIocItem {
  stixId: string;
  iocType: IocType;
  canonicalValue: string;
  dedupKeySha256: string;
  stixPattern: string;
  severity: SiemSeverity;
  confidence: number;
  tlpLevel: TlpLevel;
  threatActor: string;
  mitreTechniques: string[];
  description: string;
  expiresAtMs: number;
}

export interface ParseStixBundleResult {
  provenance: 'REAL';
  bundleId: string;
  bundleDigestSha256: string;
  totalObjects: number;
  acceptedCount: number;
  duplicateCount: number;
  rejectedCount: number;
  acceptedIocs: ParsedStixIocItem[];
  rejectedReasons: { index: number; reason: string }[];
}

export function parseAndNormalizeStixBundle(
  input: ParseStixBundleRequest,
): { ok: true; result: ParseStixBundleResult } | { ok: false; statusCode: number; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(input.stixBundleJson);
  } catch {
    return {
      ok: false,
      statusCode: 400,
      error: 'Invalid JSON syntax in STIX 2.1 bundle payload.',
    };
  }

  if (!raw || typeof raw !== 'object') {
    return { ok: false, statusCode: 400, error: 'STIX payload must be a JSON object.' };
  }

  const bundle = raw as { type?: unknown; id?: unknown; objects?: unknown };
  if (bundle.type !== 'bundle' || !Array.isArray(bundle.objects)) {
    return {
      ok: false,
      statusCode: 400,
      error: 'Payload must be a valid STIX 2.1 bundle object (type="bundle" with objects array).',
    };
  }

  if (bundle.objects.length === 0) {
    return { ok: false, statusCode: 400, error: 'STIX bundle contains zero objects.' };
  }

  if (bundle.objects.length > 100) {
    return {
      ok: false,
      statusCode: 400,
      error: 'STIX bundle exceeds maximum single-batch limit of 100 objects.',
    };
  }

  const bundleId =
    typeof bundle.id === 'string' && bundle.id.trim().length > 0
      ? bundle.id.trim().slice(0, 128)
      : `bundle--${crypto.randomUUID()}`;
  const bundleDigestSha256 = sha256Hex(input.stixBundleJson);

  const seenKeys = new Set<string>();
  const acceptedIocs: ParsedStixIocItem[] = [];
  const rejectedReasons: { index: number; reason: string }[] = [];
  let duplicateCount = 0;

  const defaultExpiryMs = Date.now() + input.defaultTtlDays * 24 * 60 * 60 * 1000;

  bundle.objects.forEach((obj, idx) => {
    if (!obj || typeof obj !== 'object') {
      rejectedReasons.push({ index: idx, reason: 'Malformed object entry in bundle.' });
      return;
    }
    const item = obj as Record<string, unknown>;
    if (item.type !== 'indicator') {
      rejectedReasons.push({
        index: idx,
        reason: `Skipped non-indicator STIX object type "${String(item.type || 'unknown')}".`,
      });
      return;
    }

    const pattern = typeof item.pattern === 'string' ? item.pattern : '';
    const extracted = extractFromStixPattern(pattern);
    if (!extracted) {
      rejectedReasons.push({
        index: idx,
        reason: 'Unsupported or invalid STIX 2.1 indicator pattern syntax.',
      });
      return;
    }

    const dedupKeySha256 = computeIocDedupKey(
      input.tenantId,
      extracted.iocType,
      extracted.canonicalValue,
    );
    if (seenKeys.has(dedupKeySha256)) {
      duplicateCount += 1;
      return;
    }
    seenKeys.add(dedupKeySha256);

    const rawLabels = Array.isArray(item.labels)
      ? item.labels.map((l) => String(l).trim()).filter(Boolean)
      : [];

    const mitreTechniques = rawLabels
      .filter((l) => MITRE_REGEX.test(l))
      .map((l) => l.toUpperCase())
      .slice(0, 8);

    const actorLabel =
      rawLabels.find((l) => l.toLowerCase().startsWith('apt-') || l.toLowerCase().startsWith('ta-')) ||
      'Unattributed';

    const rawConfidence = typeof item.confidence === 'number' ? Math.round(item.confidence) : 70;
    const confidence = Math.min(100, Math.max(0, rawConfidence));

    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const desc = typeof item.description === 'string' ? item.description.trim() : '';
    const combinedDesc = (name && desc ? `${name}: ${desc}` : name || desc || `STIX indicator from ${input.feedName}`).slice(0, 400);

    let expiresAtMs = defaultExpiryMs;
    if (typeof item.valid_until === 'string') {
      const parsedMs = Date.parse(item.valid_until);
      if (Number.isFinite(parsedMs) && parsedMs > Date.now()) {
        expiresAtMs = parsedMs;
      }
    }

    acceptedIocs.push({
      stixId:
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id.trim().slice(0, 128)
          : `indicator--${crypto.randomUUID()}`,
      iocType: extracted.iocType,
      canonicalValue: extracted.canonicalValue,
      dedupKeySha256,
      stixPattern: buildStixPattern(extracted.iocType, extracted.canonicalValue),
      severity: inferSeverityFromLabels(rawLabels),
      confidence,
      tlpLevel: input.defaultTlp,
      threatActor: actorLabel.slice(0, 120),
      mitreTechniques,
      description: combinedDesc,
      expiresAtMs,
    });
  });

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      bundleId,
      bundleDigestSha256,
      totalObjects: bundle.objects.length,
      acceptedCount: acceptedIocs.length,
      duplicateCount,
      rejectedCount: rejectedReasons.length,
      acceptedIocs,
      rejectedReasons,
    },
  };
}

// ============================================================================
// 2. DETERMINISTIC IOC CORRELATION ENGINE (ASSETS + OCSF EVENTS)
// ============================================================================

export interface IocCorrelationMatch {
  matchId: string;
  iocId: string;
  iocType: IocType;
  canonicalValue: string;
  severity: SiemSeverity;
  confidence: number;
  threatActor: string;
  mitreTechniques: string[];
  targetScope: 'DIGITAL_ASSET' | 'SECURITY_EVENT';
  targetId: string;
  targetLabel: string;
  matchReason: string;
}

export interface CorrelateIocsResult {
  provenance: 'REAL';
  tenantId: string;
  checkedIocs: number;
  checkedAssets: number;
  checkedEvents: number;
  matchCount: number;
  matches: IocCorrelationMatch[];
  correlatedAt: string;
}

export function correlateIocsDeterministic(input: CorrelateIocsRequest): CorrelateIocsResult {
  const matches: IocCorrelationMatch[] = [];

  for (const ioc of input.iocs) {
    const needle = ioc.canonicalValue.trim().toLowerCase();
    if (!needle) continue;

    // 1. Match against registered National Digital Assets
    for (const asset of input.assets) {
      const target = asset.canonicalIdentifier.trim().toLowerCase();
      let matchedReason = '';

      if (target === needle) {
        matchedReason = `Exact indicator match against registered asset (${asset.criticality})`;
      } else if (
        ioc.iocType === 'DOMAIN' &&
        (target.endsWith(`.${needle}`) || target.includes(needle))
      ) {
        matchedReason = `Domain/subdomain overlap with registered asset (${asset.criticality})`;
      } else if (ioc.iocType === 'URL' && needle.includes(target) && target.length >= 4) {
        matchedReason = `Malicious URL targets registered digital asset (${asset.criticality})`;
      }

      if (matchedReason) {
        matches.push({
          matchId: sha256Hex(`${ioc.iocId}|asset|${asset.assetId}`).slice(0, 16),
          iocId: ioc.iocId,
          iocType: ioc.iocType,
          canonicalValue: ioc.canonicalValue,
          severity: ioc.severity,
          confidence: ioc.confidence,
          threatActor: ioc.threatActor,
          mitreTechniques: ioc.mitreTechniques,
          targetScope: 'DIGITAL_ASSET',
          targetId: asset.assetId,
          targetLabel: `${asset.canonicalIdentifier} (${asset.organizationName})`,
          matchReason: matchedReason,
        });
      }
    }

    // 2. Match against ingested OCSF-1.1 Security Events
    for (const ev of input.events) {
      const hayIp = ev.sourceIp.trim().toLowerCase();
      const hayHost = ev.sourceHost.trim().toLowerCase();
      const hayTarget = ev.targetAsset.trim().toLowerCase();
      const haySummary = ev.summary.toLowerCase();

      let matchedReason = '';
      if (ioc.iocType === 'IPV4' && (hayIp === needle || haySummary.includes(needle))) {
        matchedReason = `Observed malicious IPv4 ${ioc.canonicalValue} in OCSF telemetry event`;
      } else if (
        ioc.iocType === 'DOMAIN' &&
        (hayHost.includes(needle) || hayTarget.includes(needle) || haySummary.includes(needle))
      ) {
        matchedReason = `Observed malicious domain ${ioc.canonicalValue} in OCSF telemetry event`;
      } else if (ioc.iocType === 'SHA256' && haySummary.includes(needle)) {
        matchedReason = `Observed malicious SHA-256 digest in OCSF telemetry event`;
      } else if (
        (ioc.iocType === 'URL' || ioc.iocType === 'EMAIL' || ioc.iocType === 'CVE_REF') &&
        haySummary.includes(needle)
      ) {
        matchedReason = `Observed ${ioc.iocType} indicator in OCSF event summary`;
      }

      if (matchedReason) {
        matches.push({
          matchId: sha256Hex(`${ioc.iocId}|event|${ev.eventId}`).slice(0, 16),
          iocId: ioc.iocId,
          iocType: ioc.iocType,
          canonicalValue: ioc.canonicalValue,
          severity: ioc.severity,
          confidence: ioc.confidence,
          threatActor: ioc.threatActor,
          mitreTechniques: ioc.mitreTechniques,
          targetScope: 'SECURITY_EVENT',
          targetId: ev.eventId,
          targetLabel: `${ev.sourceHost || ev.sourceIp} -> ${ev.targetAsset}`,
          matchReason: matchedReason,
        });
      }
    }
  }

  return {
    provenance: 'REAL',
    tenantId: input.tenantId,
    checkedIocs: input.iocs.length,
    checkedAssets: input.assets.length,
    checkedEvents: input.events.length,
    matchCount: matches.length,
    matches: matches.slice(0, 150),
    correlatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 3. NATIONAL CII VULNERABILITY RISK PRIORITIZATION & SLA ENGINE
// ============================================================================

export interface VulnerabilityRiskAssessmentResult {
  provenance: 'REAL';
  tenantId: string;
  cveId: string;
  riskScore: number;
  priorityTier: VulnPriorityTier;
  slaDays: number;
  slaDueAtMs: number;
  rationale: string[];
  assessmentDigestSha256: string;
}

export function assessVulnerabilityRisk(
  input: ScoreVulnerabilityRequest,
):
  | { ok: true; result: VulnerabilityRiskAssessmentResult }
  | { ok: false; statusCode: number; error: string } {
  // Fail-closed authorization boundary: active scans MUST reference an approved Phase 2 Authorization Grant
  if (input.discoverySource === 'AUTHORIZED_SCAN' && input.authorizationGrantId.trim().length < 3) {
    return {
      ok: false,
      statusCode: 403,
      error:
        'Authorization Gate Policy: Vulnerability findings from AUTHORIZED_SCAN must reference a valid Phase 2 Authorization Grant ID. Use PASSIVE_ADVISORY or SBOM_CORRELATION for non-intrusive findings.',
    };
  }

  const cvssNormalized = (input.cvssTenths / 100) * 45; // up to 45 pts
  const epssBonus = (input.epssPercentile / 100) * 15; // up to 15 pts
  const kevBonus = input.kevListed ? 20 : 0; // +20 pts if Known Exploited
  const criticalityBonus =
    input.assetCriticality === 'CRITICAL_CII'
      ? 15
      : input.assetCriticality === 'HIGH'
        ? 10
        : input.assetCriticality === 'MEDIUM'
          ? 5
          : 1;
  const exposureBonus = input.internetExposed ? 8 : 0;

  const riskScore = Math.min(
    100,
    Math.max(1, Math.round(cvssNormalized + epssBonus + kevBonus + criticalityBonus + exposureBonus)),
  );

  let priorityTier: VulnPriorityTier = 'P4_MONITOR';
  let slaDays = 90;
  if (riskScore >= 80 || (input.kevListed && input.assetCriticality === 'CRITICAL_CII')) {
    priorityTier = 'P1_EMERGENCY';
    slaDays = 2; // 48 hours emergency CII remediation SLA
  } else if (riskScore >= 60) {
    priorityTier = 'P2_URGENT';
    slaDays = 7;
  } else if (riskScore >= 35) {
    priorityTier = 'P3_SCHEDULED';
    slaDays = 30;
  }

  const slaDueAtMs = Date.now() + slaDays * 24 * 60 * 60 * 1000;
  const rationale: string[] = [
    `CVSS ${(input.cvssTenths / 10).toFixed(1)}/10 (${Math.round(cvssNormalized)} pts)`,
    `EPSS ${input.epssPercentile}% (${Math.round(epssBonus)} pts)`,
    `Asset Criticality ${input.assetCriticality} (+${criticalityBonus} pts)`,
  ];
  if (input.kevListed) rationale.push('Listed in Known Exploited Vulnerabilities (KEV) (+20 pts)');
  if (input.internetExposed) rationale.push('Internet-exposed attack surface (+8 pts)');

  const assessmentDigestSha256 = sha256Hex(
    JSON.stringify({
      tenantId: input.tenantId,
      cveId: input.cveId,
      assetId: input.assetId,
      cvssTenths: input.cvssTenths,
      epssPercentile: input.epssPercentile,
      kevListed: input.kevListed,
      assetCriticality: input.assetCriticality,
      internetExposed: input.internetExposed,
      riskScore,
      priorityTier,
      slaDays,
    }),
  );

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      tenantId: input.tenantId,
      cveId: input.cveId,
      riskScore,
      priorityTier,
      slaDays,
      slaDueAtMs,
      rationale,
      assessmentDigestSha256,
    },
  };
}

// ============================================================================
// 4. TLP-GOVERNED STIX 2.1 BUNDLE EXPORT
// ============================================================================

export interface ExportStixBundleResult {
  provenance: 'REAL';
  exportedAt: string;
  exportedByUid: string;
  correlationId: string;
  maxTlpAllowed: TlpLevel;
  exportedCount: number;
  withheldByTlpCount: number;
  exportDigestSha256: string;
  stixBundle: {
    type: 'bundle';
    id: string;
    spec_version: '2.1';
    objects: Record<string, unknown>[];
  };
}

export function buildTlpGovernedStixExport(
  input: ExportStixBundleRequest,
  actorUid: string,
  correlationId: string,
): { ok: true; result: ExportStixBundleResult } | { ok: false; statusCode: number; error: string } {
  const maxRank = TLP_RANK[input.maxTlpAllowed];
  if (input.maxTlpAllowed === 'TLP_RED' && !input.allowTlpRedExport) {
    return {
      ok: false,
      statusCode: 403,
      error: 'TLP:RED export denied by default sovereign sharing policy unless explicitly authorized.',
    };
  }

  let withheldByTlpCount = 0;
  const nowIso = new Date().toISOString();
  const objects: Record<string, unknown>[] = [];

  for (const ioc of input.iocs) {
    const rank = TLP_RANK[ioc.tlpLevel];
    if (rank > maxRank || (ioc.tlpLevel === 'TLP_RED' && !input.allowTlpRedExport)) {
      withheldByTlpCount += 1;
      continue;
    }

    objects.push({
      type: 'indicator',
      spec_version: '2.1',
      id: `indicator--${sha256Hex(ioc.iocId).slice(0, 8)}-${sha256Hex(ioc.iocId).slice(8, 12)}-4${sha256Hex(ioc.iocId).slice(13, 16)}-8${sha256Hex(ioc.iocId).slice(17, 20)}-${sha256Hex(ioc.iocId).slice(20, 32)}`,
      created: nowIso,
      modified: nowIso,
      name: `${ioc.iocType} Indicator (${ioc.severity})`,
      description: ioc.description,
      pattern_type: 'stix',
      pattern: ioc.stixPattern,
      confidence: ioc.confidence,
      labels: [ioc.severity.toLowerCase(), ioc.threatActor, ...ioc.mitreTechniques].filter(Boolean),
      object_marking_refs: [TLP_STIX_MARKING[ioc.tlpLevel]],
    });
  }

  if (objects.length === 0) {
    return {
      ok: false,
      statusCode: 403,
      error: `Zero indicators eligible under TLP boundary ${input.maxTlpAllowed} (${withheldByTlpCount} withheld by TLP classification policy).`,
    };
  }

  const stixBundle = {
    type: 'bundle' as const,
    id: `bundle--govshield-${sha256Hex(`${input.tenantId}|${correlationId}`).slice(0, 16)}`,
    spec_version: '2.1' as const,
    objects,
  };

  const exportDigestSha256 = sha256Hex(JSON.stringify(stixBundle));

  return {
    ok: true,
    result: {
      provenance: 'REAL',
      exportedAt: nowIso,
      exportedByUid: actorUid,
      correlationId,
      maxTlpAllowed: input.maxTlpAllowed,
      exportedCount: objects.length,
      withheldByTlpCount,
      exportDigestSha256,
      stixBundle,
    },
  };
}
