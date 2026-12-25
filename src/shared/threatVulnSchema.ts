import { z } from 'zod';
import { SIEM_SEVERITY_VALUES, type SiemSeverity } from './siemSchema.ts';

export const THREAT_FEED_SOURCE_TYPES = [
  'BGD_CIRT_ADVISORY',
  'STIX_TAXII_FEED',
  'ISAC_PARTNER',
  'INTERNAL_HUNT',
  'OSINT_CURATED',
] as const;
export type ThreatFeedSourceType = (typeof THREAT_FEED_SOURCE_TYPES)[number];

export const TLP_LEVEL_VALUES = [
  'TLP_CLEAR',
  'TLP_GREEN',
  'TLP_AMBER',
  'TLP_AMBER_STRICT',
  'TLP_RED',
] as const;
export type TlpLevel = (typeof TLP_LEVEL_VALUES)[number];

export const THREAT_FEED_STATUS_VALUES = ['ACTIVE', 'PAUSED', 'QUARANTINED', 'REVOKED'] as const;
export type ThreatFeedStatus = (typeof THREAT_FEED_STATUS_VALUES)[number];

export const IOC_TYPE_VALUES = [
  'IPV4',
  'DOMAIN',
  'URL',
  'SHA256',
  'EMAIL',
  'CVE_REF',
  'CIDR',
] as const;
export type IocType = (typeof IOC_TYPE_VALUES)[number];

export const IOC_STATUS_VALUES = [
  'ACTIVE',
  'MATCHED',
  'EXPIRED',
  'FALSE_POSITIVE',
  'REVOKED',
] as const;
export type IocStatus = (typeof IOC_STATUS_VALUES)[number];

export const ASSET_CRITICALITY_VALUES = ['CRITICAL_CII', 'HIGH', 'MEDIUM', 'LOW'] as const;
export type VulnAssetCriticality = (typeof ASSET_CRITICALITY_VALUES)[number];

export const VULN_DISCOVERY_SOURCES = [
  'PASSIVE_ADVISORY',
  'SBOM_CORRELATION',
  'AUTHORIZED_SCAN',
  'VENDOR_DISCLOSURE',
] as const;
export type VulnDiscoverySource = (typeof VULN_DISCOVERY_SOURCES)[number];

export const VULN_STATUS_VALUES = [
  'OPEN',
  'TRIAGED',
  'IN_REMEDIATION',
  'PATCH_VERIFIED',
  'RISK_ACCEPTED',
  'FALSE_POSITIVE',
  'CLOSED',
] as const;
export type VulnStatus = (typeof VULN_STATUS_VALUES)[number];

export const VULN_PRIORITY_TIERS = [
  'P1_EMERGENCY',
  'P2_URGENT',
  'P3_SCHEDULED',
  'P4_MONITOR',
] as const;
export type VulnPriorityTier = (typeof VULN_PRIORITY_TIERS)[number];

export const CAMPAIGN_STATUS_VALUES = [
  'PLANNED',
  'IN_PROGRESS',
  'VERIFICATION',
  'COMPLETED',
  'DEFERRED',
] as const;
export type RemediationCampaignStatus = (typeof CAMPAIGN_STATUS_VALUES)[number];

export const ALLOWED_VULN_TRANSITIONS: Record<VulnStatus, readonly VulnStatus[]> = {
  OPEN: ['TRIAGED', 'IN_REMEDIATION', 'RISK_ACCEPTED', 'FALSE_POSITIVE'],
  TRIAGED: ['IN_REMEDIATION', 'PATCH_VERIFIED', 'RISK_ACCEPTED', 'FALSE_POSITIVE'],
  IN_REMEDIATION: ['PATCH_VERIFIED', 'RISK_ACCEPTED', 'TRIAGED'],
  PATCH_VERIFIED: ['CLOSED', 'IN_REMEDIATION'],
  RISK_ACCEPTED: ['IN_REMEDIATION', 'CLOSED'],
  FALSE_POSITIVE: ['OPEN', 'CLOSED'],
  CLOSED: ['OPEN'],
};

export function canTransitionVulnerability(from: VulnStatus, to: VulnStatus): boolean {
  if (from === to) return true;
  return ALLOWED_VULN_TRANSITIONS[from]?.includes(to) ?? false;
}

const safeIdSchema = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/);

export const VULNERABILITY_ADVISORY_ID_REGEX =
  /^(CVE-\d{4}-\d{4,7}|CWE-\d{1,5}|GHSA-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}|OSV-\d{4}-\d{1,7}|PYSEC-\d{4}-\d{1,7}|RUSTSEC-\d{4}-\d{1,6}|GO-\d{4}-\d{1,6})$/;
export const SYNTHETIC_CVE_PLACEHOLDER_REGEX = /^CVE-(0000-\d{4,7}|\d{4}-0000)$/;

const cveIdSchema = z
  .string()
  .trim()
  .min(5)
  .max(32)
  .regex(
    VULNERABILITY_ADVISORY_ID_REGEX,
    'Must match an authentic CVE-YYYY-NNNN, CWE-NNN, GHSA-xxxx-xxxx-xxxx, OSV, PYSEC, RUSTSEC, or GO advisory identifier',
  )
  .refine(
    (value) => !SYNTHETIC_CVE_PLACEHOLDER_REGEX.test(value),
    'Synthetic placeholder CVE identifiers (e.g. CVE-YYYY-0000) are prohibited',
  );

export const parseStixBundleRequestSchema = z.object({
  tenantId: safeIdSchema,
  feedId: safeIdSchema,
  feedName: z.string().min(2).max(120),
  defaultTlp: z.enum(TLP_LEVEL_VALUES).default('TLP_AMBER'),
  defaultTtlDays: z.number().int().min(1).max(365).default(30),
  stixBundleJson: z.string().min(20).max(100_000),
});
export type ParseStixBundleRequest = z.infer<typeof parseStixBundleRequestSchema>;

export const correlateIocsRequestSchema = z.object({
  tenantId: safeIdSchema,
  iocs: z
    .array(
      z.object({
        iocId: safeIdSchema,
        iocType: z.enum(IOC_TYPE_VALUES),
        canonicalValue: z.string().min(2).max(255),
        severity: z.enum(SIEM_SEVERITY_VALUES),
        confidence: z.number().int().min(0).max(100),
        tlpLevel: z.enum(TLP_LEVEL_VALUES),
        threatActor: z.string().max(120),
        mitreTechniques: z.array(z.string().max(32)).max(8),
      }),
    )
    .max(200),
  assets: z
    .array(
      z.object({
        assetId: safeIdSchema,
        canonicalIdentifier: z.string().min(2).max(255),
        organizationName: z.string().max(160),
        criticality: z.enum(ASSET_CRITICALITY_VALUES),
      }),
    )
    .max(200),
  events: z
    .array(
      z.object({
        eventId: safeIdSchema,
        sourceHost: z.string().max(160),
        sourceIp: z.string().max(64),
        targetAsset: z.string().max(255),
        summary: z.string().max(600),
      }),
    )
    .max(200),
});
export type CorrelateIocsRequest = z.infer<typeof correlateIocsRequestSchema>;

export const scoreVulnerabilityRequestSchema = z.object({
  tenantId: safeIdSchema,
  cveId: cveIdSchema,
  titleEn: z.string().min(3).max(200),
  affectedProduct: z.string().min(2).max(160),
  assetId: safeIdSchema,
  assetIdentifier: z.string().min(2).max(255),
  assetCriticality: z.enum(ASSET_CRITICALITY_VALUES),
  cvssTenths: z.number().int().min(0).max(100),
  epssPercentile: z.number().int().min(0).max(100),
  kevListed: z.boolean(),
  internetExposed: z.boolean(),
  discoverySource: z.enum(VULN_DISCOVERY_SOURCES),
  authorizationGrantId: z.string().max(128).optional().default(''),
});
export type ScoreVulnerabilityRequest = z.infer<typeof scoreVulnerabilityRequestSchema>;

export const exportStixBundleRequestSchema = z.object({
  tenantId: safeIdSchema,
  maxTlpAllowed: z.enum(TLP_LEVEL_VALUES).default('TLP_AMBER'),
  allowTlpRedExport: z.boolean().default(false),
  iocs: z
    .array(
      z.object({
        iocId: safeIdSchema,
        iocType: z.enum(IOC_TYPE_VALUES),
        canonicalValue: z.string().min(2).max(255),
        stixPattern: z.string().min(5).max(320),
        severity: z.enum(SIEM_SEVERITY_VALUES),
        confidence: z.number().int().min(0).max(100),
        tlpLevel: z.enum(TLP_LEVEL_VALUES),
        threatActor: z.string().max(120),
        mitreTechniques: z.array(z.string().max(32)).max(8),
        description: z.string().max(400),
      }),
    )
    .min(1)
    .max(200),
});
export type ExportStixBundleRequest = z.infer<typeof exportStixBundleRequestSchema>;

export const SAMPLE_STIX_BUNDLE_JSON = JSON.stringify(
  {
    type: 'bundle',
    id: 'bundle--bgd-cirt-2026-12-13-001',
    spec_version: '2.1',
    objects: [
      {
        type: 'indicator',
        id: 'indicator--91a01b22-1111-4444-8888-100000000001',
        name: 'Core Banking Reverse Shell C2 Relay',
        description: 'Observed outbound interactive bash reverse shell destination from compromised payment gateway.',
        pattern_type: 'stix',
        pattern: "[ipv4-addr:value = '198.51.100.44']",
        confidence: 92,
        labels: ['c2', 'critical', 'apt-fin-southasia', 'T1059.004', 'T1071.001'],
      },
      {
        type: 'indicator',
        id: 'indicator--91a01b22-1111-4444-8888-100000000002',
        name: 'Government Portal Lookalike Credential Phishing Domain',
        description: 'Typosquatted domain harvesting ministerial SSO credentials.',
        pattern_type: 'stix',
        pattern: "[domain-name:value = 'portal-gov-bd-verify.example']",
        confidence: 86,
        labels: ['phishing', 'high', 'T1566.002'],
      },
      {
        type: 'indicator',
        id: 'indicator--91a01b22-1111-4444-8888-100000000003',
        name: 'PHP Webshell Dropper Payload Digest',
        description: 'SHA-256 hash of obfuscated PHP webshell discovered in /var/www/html.',
        pattern_type: 'stix',
        pattern:
          "[file:hashes.'SHA-256' = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855']",
        confidence: 95,
        labels: ['webshell', 'critical', 'T1505.003'],
      },
    ],
  },
  null,
  2,
);

export type { SiemSeverity };
