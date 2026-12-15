import { z } from 'zod';

// ============================================================================
// GovShield AI — Phase 2: Bangladesh National Digital Asset Registry Taxonomy
// Source: GovShield AI System Architecture Engineering Specification v2.0 §4
// ============================================================================

export const ASSET_PROVENANCE_VALUES = ['REAL', 'DEMO', 'SIMULATED', 'UNVERIFIED'] as const;
export type AssetProvenance = (typeof ASSET_PROVENANCE_VALUES)[number];

export const SOURCE_CATEGORY_VALUES = [
  'OFFICIAL_GOV_PORTAL',
  'REGULATOR_DIRECTORY',
  'INSTITUTIONAL_REGISTRY',
  'DIRECT_SUBMISSION',
  'THIRD_PARTY_DISCOVERY',
] as const;
export type SourceCategory = (typeof SOURCE_CATEGORY_VALUES)[number];

export const SOURCE_TRUST_LEVEL_VALUES = [
  'AUTHORITATIVE',
  'INSTITUTIONAL',
  'DISCOVERY_ONLY',
] as const;
export type SourceTrustLevel = (typeof SOURCE_TRUST_LEVEL_VALUES)[number];

export const ASSET_TYPE_VALUES = [
  'root_domain',
  'subdomain',
  'website',
  'web_application',
  'public_api',
  'ip_range',
  'asn',
  'cloud_asset',
  'dns_record',
  'certificate',
  'network_service',
  'external_integration',
  'org_infrastructure',
] as const;
export type DigitalAssetType = (typeof ASSET_TYPE_VALUES)[number];

export const ASSET_CRITICALITY_VALUES = ['CRITICAL_CII', 'HIGH', 'MEDIUM', 'LOW'] as const;
export type AssetCriticality = (typeof ASSET_CRITICALITY_VALUES)[number];

export const VERIFICATION_STATUS_VALUES = [
  'DISCOVERED',
  'CANDIDATE',
  'PENDING_REVIEW',
  'VERIFIED',
  'UNVERIFIED',
  'REJECTED',
  'DISPUTED',
  'STALE',
  'EXPIRED',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUS_VALUES)[number];

export const EVIDENCE_TYPE_VALUES = [
  'OFFICIAL_INSTITUTIONAL_CONFIRMATION',
  'APPROVED_ORG_DOCUMENTATION',
  'AUTHORIZED_DNS_CHALLENGE',
  'VERIFIED_SOURCE_REGISTRY',
  'APPROVED_ADMIN_CONFIRMATION',
] as const;
export type VerificationEvidenceType = (typeof EVIDENCE_TYPE_VALUES)[number];

export const AUTHORIZATION_GRANT_STATUS_VALUES = [
  'PENDING',
  'APPROVED',
  'SUSPENDED',
  'REVOKED',
  'EXPIRED',
] as const;
export type AuthorizationGrantStatus = (typeof AUTHORIZATION_GRANT_STATUS_VALUES)[number];

export const AUTHORIZATION_ACTIVITY_VALUES = [
  'PASSIVE_DNS_TLS',
  'PASSIVE_CERT_TRANSPARENCY',
  'PASSIVE_OT_TELEMETRY',
  'PASSIVE_VULN_FINGERPRINT',
  'FIM_AGENT_MONITOR',
  'AUTHORIZED_ACTIVE_SCAN',
  'CONTROLLED_PENTEST',
] as const;
export type AuthorizationActivity = (typeof AUTHORIZATION_ACTIVITY_VALUES)[number];

export const ACTIVE_ASSESSMENT_ACTIVITIES: readonly AuthorizationActivity[] = [
  'AUTHORIZED_ACTIVE_SCAN',
  'CONTROLLED_PENTEST',
] as const;

export interface NationalAssetCategory {
  index: number;
  code: string;
  sectorGroup: 'GOVERNMENT' | 'FINANCIAL' | 'TELECOM_TECH' | 'CII_UTILITIES' | 'HEALTH_EDU' | 'TRANSPORT_MEDIA' | 'PRIVATE_NGO';
  labelEn: string;
  labelBn: string;
  defaultCii: boolean;
  defaultOtPassive: boolean;
  authoritativeExamples: string;
}

/**
 * Exact 29 National Digital Asset Categories mandated by Specification v2.0 Section 4.
 */
export const BANGLADESH_ASSET_CATEGORIES: readonly NationalAssetCategory[] = [
  { index: 1, code: 'gov_ministries', sectorGroup: 'GOVERNMENT', labelEn: 'Government ministries', labelBn: 'সরকারি মন্ত্রণালয়', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'bangladesh.gov.bd, Cabinet Division' },
  { index: 2, code: 'gov_departments', sectorGroup: 'GOVERNMENT', labelEn: 'Government departments', labelBn: 'সরকারি অধিদপ্তর ও দপ্তর', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'National Portal Directorate Index' },
  { index: 3, code: 'gov_agencies', sectorGroup: 'GOVERNMENT', labelEn: 'Government agencies', labelBn: 'সরকারি সংস্থা', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'BGD e-GOV CIRT, BCC, ICT Division' },
  { index: 4, code: 'public_authorities', sectorGroup: 'GOVERNMENT', labelEn: 'Public authorities', labelBn: 'সরকারি কর্তৃপক্ষ', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'BIDA, BEZA, RAJUK, BTRC' },
  { index: 5, code: 'local_gov', sectorGroup: 'GOVERNMENT', labelEn: 'Local government institutions', labelBn: 'স্থানীয় সরকার প্রতিষ্ঠান', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'City Corporations, District Portals' },
  { index: 6, code: 'banks', sectorGroup: 'FINANCIAL', labelEn: 'Banks', labelBn: 'ব্যাংকসমূহ', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'Bangladesh Bank Scheduled Banks Registry' },
  { index: 7, code: 'nbfi', sectorGroup: 'FINANCIAL', labelEn: 'Non-bank financial institutions', labelBn: 'ব্যাংক-বহির্ভূত আর্থিক প্রতিষ্ঠান', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'Bangladesh Bank FI Directory' },
  { index: 8, code: 'insurance', sectorGroup: 'FINANCIAL', labelEn: 'Insurance organizations', labelBn: 'বীমা প্রতিষ্ঠান', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'IDRA Licensed Insurers Directory' },
  { index: 9, code: 'psp_mfs', sectorGroup: 'FINANCIAL', labelEn: 'Payment service providers', labelBn: 'পেমেন্ট সার্ভিস প্রোভাইডার (PSP/MFS)', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'Bangladesh Bank PSD Licensed PSP/MFS' },
  { index: 10, code: 'capital_markets', sectorGroup: 'FINANCIAL', labelEn: 'Capital market institutions', labelBn: 'পুঁজিবাজার প্রতিষ্ঠান', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'BSEC, DSE, CSE, CDBL' },
  { index: 11, code: 'telecom', sectorGroup: 'TELECOM_TECH', labelEn: 'Telecommunications', labelBn: 'টেলিযোগাযোগ', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'BTRC MNO, ICX, IGW, NTTN Registry' },
  { index: 12, code: 'isp', sectorGroup: 'TELECOM_TECH', labelEn: 'ISPs', labelBn: 'ইন্টারনেট সার্ভিস প্রোভাইডার (ISP)', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'BTRC Licensed Nationwide/Regional ISPs' },
  { index: 13, code: 'tech_companies', sectorGroup: 'TELECOM_TECH', labelEn: 'Technology companies', labelBn: 'প্রযুক্তি প্রতিষ্ঠান', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'BASIS, Hi-Tech Park Verified Entities' },
  { index: 14, code: 'cybersecurity_orgs', sectorGroup: 'TELECOM_TECH', labelEn: 'Cybersecurity organizations', labelBn: 'সাইবার নিরাপত্তা সংস্থা', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'BGD e-GOV CIRT, Sectoral CERTs' },
  { index: 15, code: 'power_energy', sectorGroup: 'CII_UTILITIES', labelEn: 'Power and energy', labelBn: 'বিদ্যুৎ ও জ্বালানি (OT/SCADA)', defaultCii: true, defaultOtPassive: true, authoritativeExamples: 'PGCB, BPDB, DESCO, Petrobangla' },
  { index: 16, code: 'water_utilities', sectorGroup: 'CII_UTILITIES', labelEn: 'Water and utilities', labelBn: 'পানি ও ইউটিলিটি সেবা', defaultCii: true, defaultOtPassive: true, authoritativeExamples: 'WASA, Titas Gas, Municipal Utilities' },
  { index: 17, code: 'hospitals_healthcare', sectorGroup: 'HEALTH_EDU', labelEn: 'Hospitals and healthcare', labelBn: 'হাসপাতাল ও স্বাস্থ্যসেবা', defaultCii: true, defaultOtPassive: false, authoritativeExamples: 'DGHS Facility Registry' },
  { index: 18, code: 'pharma', sectorGroup: 'HEALTH_EDU', labelEn: 'Pharmaceutical organizations', labelBn: 'ঔষধ শিল্প প্রতিষ্ঠান', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'DGDA Registered Manufacturers' },
  { index: 19, code: 'public_universities', sectorGroup: 'HEALTH_EDU', labelEn: 'Public universities', labelBn: 'সরকারি বিশ্ববিদ্যালয়', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'UGC Official Public University List' },
  { index: 20, code: 'private_universities', sectorGroup: 'HEALTH_EDU', labelEn: 'Private universities', labelBn: 'বেসরকারি বিশ্ববিদ্যালয়', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'UGC Approved Private University List' },
  { index: 21, code: 'schools_colleges', sectorGroup: 'HEALTH_EDU', labelEn: 'Schools and colleges', labelBn: 'স্কুল ও কলেজ', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'BANBEIS, Education Boards' },
  { index: 22, code: 'research_orgs', sectorGroup: 'HEALTH_EDU', labelEn: 'Research organizations', labelBn: 'গবেষণা প্রতিষ্ঠান', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'BCSIR, BAEC, National Research Labs' },
  { index: 23, code: 'transport_aviation', sectorGroup: 'TRANSPORT_MEDIA', labelEn: 'Transport and aviation', labelBn: 'পরিবহন ও এভিয়েশন', defaultCii: true, defaultOtPassive: true, authoritativeExamples: 'CAAB, Bangladesh Railway, BRTA' },
  { index: 24, code: 'ports_logistics', sectorGroup: 'TRANSPORT_MEDIA', labelEn: 'Ports and logistics', labelBn: 'বন্দর ও লজিস্টিকস', defaultCii: true, defaultOtPassive: true, authoritativeExamples: 'CPA, Mongla Port, Payra Port, Land Ports' },
  { index: 25, code: 'media_broadcasting', sectorGroup: 'TRANSPORT_MEDIA', labelEn: 'Media and broadcasting', labelBn: 'গণমাধ্যম ও সম্প্রচার', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'BTV, Bangladesh Betar, Licensed Press' },
  { index: 26, code: 'ecommerce_private', sectorGroup: 'PRIVATE_NGO', labelEn: 'E-commerce and private companies', labelBn: 'ই-কমার্স ও বেসরকারি কোম্পানি', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'RJSC, DBID Verified Commercial Entities' },
  { index: 27, code: 'ngo_development', sectorGroup: 'PRIVATE_NGO', labelEn: 'NGOs and development organizations', labelBn: 'এনজিও ও উন্নয়ন সংস্থা', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'NGO Affairs Bureau Directory' },
  { index: 28, code: 'international_orgs', sectorGroup: 'PRIVATE_NGO', labelEn: 'International organizations', labelBn: 'আন্তর্জাতিক সংস্থা', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'UN Agencies, Multilateral Missions in BD' },
  { index: 29, code: 'other_verified_bd', sectorGroup: 'PRIVATE_NGO', labelEn: 'Other verified Bangladesh-related organizations', labelBn: 'অন্যান্য যাচাইকৃত বাংলাদেশ-সংশ্লিষ্ট সংস্থা', defaultCii: false, defaultOtPassive: false, authoritativeExamples: 'Reviewed National Interest Entities' },
] as const;

export const ASSET_CATEGORY_CODES = BANGLADESH_ASSET_CATEGORIES.map((c) => c.code) as [string, ...string[]];

export const ASSET_CATEGORY_MAP: Record<string, NationalAssetCategory> = Object.fromEntries(
  BANGLADESH_ASSET_CATEGORIES.map((c) => [c.code, c]),
);

export const ASSET_TYPE_LABELS: Record<DigitalAssetType, { en: string; bn: string }> = {
  root_domain: { en: 'Root Domain', bn: 'রুট ডোমেইন' },
  subdomain: { en: 'Subdomain', bn: 'সাবডোমেইন' },
  website: { en: 'Website', bn: 'ওয়েবসাইট' },
  web_application: { en: 'Web Application', bn: 'ওয়েব অ্যাপ্লিকেশন' },
  public_api: { en: 'Public API', bn: 'পাবলিক এপিআই' },
  ip_range: { en: 'IP Address / Approved Range', bn: 'আইপি ঠিকানা / অনুমোদিত রেঞ্জ' },
  asn: { en: 'Autonomous System Number (ASN)', bn: 'অটোনোমাস সিস্টেম নম্বর (ASN)' },
  cloud_asset: { en: 'Cloud Asset', bn: 'ক্লাউড অ্যাসেট' },
  dns_record: { en: 'DNS Record', bn: 'ডিএনএস রেকর্ড' },
  certificate: { en: 'TLS Certificate', bn: 'টিএলএস সার্টিফিকেট' },
  network_service: { en: 'Network Service', bn: 'নেটওয়ার্ক সার্ভিস' },
  external_integration: { en: 'Approved External Integration', bn: 'অনুমোদিত এক্সটার্নাল ইন্টিগ্রেশন' },
  org_infrastructure: { en: 'Org Digital Infrastructure / OT', bn: 'প্রাতিষ্ঠানিক অবকাঠামো / OT' },
};

export const AUTHORIZATION_ACTIVITY_LABELS: Record<
  AuthorizationActivity,
  { en: string; bn: string; activeProbe: boolean }
> = {
  PASSIVE_DNS_TLS: { en: 'Passive DNS & TLS Inspection', bn: 'প্যাসিভ DNS ও TLS পর্যবেক্ষণ', activeProbe: false },
  PASSIVE_CERT_TRANSPARENCY: { en: 'Certificate Transparency Watch', bn: 'সার্টিফিকেট ট্রান্সপারেন্সি পর্যবেক্ষণ', activeProbe: false },
  PASSIVE_OT_TELEMETRY: { en: 'OT/SCADA Passive Telemetry Tap Only', bn: 'OT/SCADA প্যাসিভ টেলিমেট্রি (শুধুমাত্র পর্যবেক্ষণ)', activeProbe: false },
  PASSIVE_VULN_FINGERPRINT: { en: 'Passive Vulnerability Fingerprinting', bn: 'প্যাসিভ ভালনারেবিলিটি বিশ্লেষণ', activeProbe: false },
  FIM_AGENT_MONITOR: { en: 'Authorized FIM Agent Monitoring', bn: 'অনুমোদিত FIM এজেন্ট মনিটরিং', activeProbe: false },
  AUTHORIZED_ACTIVE_SCAN: { en: 'Authorized Active Assessment Scan', bn: 'অনুমোদিত অ্যাক্টিভ অ্যাসেসমেন্ট স্ক্যান', activeProbe: true },
  CONTROLLED_PENTEST: { en: 'Controlled Penetration Test', bn: 'নিয়ন্ত্রিত পেনিট্রেশন টেস্ট', activeProbe: true },
};

export const EVIDENCE_TYPE_LABELS: Record<VerificationEvidenceType, { en: string; bn: string }> = {
  OFFICIAL_INSTITUTIONAL_CONFIRMATION: { en: 'Official Institutional Confirmation', bn: 'দাপ্তরিক প্রাতিষ্ঠানিক নিশ্চয়তা' },
  APPROVED_ORG_DOCUMENTATION: { en: 'Approved Organizational Documentation', bn: 'অনুমোদিত প্রাতিষ্ঠানিক নথিপত্র' },
  AUTHORIZED_DNS_CHALLENGE: { en: 'Authorized DNS Challenge', bn: 'অনুমোদিত DNS চ্যালেঞ্জ' },
  VERIFIED_SOURCE_REGISTRY: { en: 'Verified Authoritative Registry Entry', bn: 'যাচাইকৃত সরকারি/নিয়ন্ত্রক রেজিস্ট্রি' },
  APPROVED_ADMIN_CONFIRMATION: { en: 'Approved Administrative Confirmation', bn: 'অনুমোদিত প্রশাসনিক নিশ্চয়তা' },
};

/**
 * Valid verification workflow transitions (Specification v2.0 §4):
 * DISCOVERED -> CANDIDATE -> PENDING_REVIEW -> VERIFIED
 * Plus governance states: UNVERIFIED, REJECTED, DISPUTED, STALE, EXPIRED.
 */
export const ALLOWED_VERIFICATION_TRANSITIONS: Record<VerificationStatus, readonly VerificationStatus[]> = {
  DISCOVERED: ['CANDIDATE', 'UNVERIFIED', 'REJECTED'],
  UNVERIFIED: ['CANDIDATE', 'REJECTED'],
  CANDIDATE: ['PENDING_REVIEW', 'DISPUTED', 'REJECTED'],
  PENDING_REVIEW: ['VERIFIED', 'DISPUTED', 'REJECTED', 'CANDIDATE'],
  VERIFIED: ['STALE', 'DISPUTED', 'EXPIRED'],
  DISPUTED: ['PENDING_REVIEW', 'REJECTED', 'STALE'],
  STALE: ['PENDING_REVIEW', 'EXPIRED', 'REJECTED'],
  EXPIRED: ['PENDING_REVIEW', 'REJECTED'],
  REJECTED: ['CANDIDATE'],
};

export function canTransitionVerification(
  from: VerificationStatus,
  to: VerificationStatus,
): boolean {
  return (ALLOWED_VERIFICATION_TRANSITIONS[from] ?? []).includes(to);
}

// ============================================================================
// Shared Zod Contracts (Backend & Frontend Parity)
// ============================================================================

export const stagingImportRowSchema = z.object({
  organizationName: z.string().trim().min(2).max(160),
  organizationNameBn: z.string().trim().max(160).optional().default(''),
  categoryCode: z.string().trim().refine((v) => v in ASSET_CATEGORY_MAP, {
    message: 'Category must match one of the 29 official Bangladesh registry categories.',
  }),
  assetType: z.enum(ASSET_TYPE_VALUES),
  identifier: z.string().trim().min(2).max(255),
  criticality: z.enum(ASSET_CRITICALITY_VALUES).optional(),
  otPassiveOnly: z.boolean().optional(),
  sourceName: z.string().trim().min(2).max(160),
  sourceUrl: z.string().trim().max(300).optional().default(''),
  sourceCategory: z.enum(SOURCE_CATEGORY_VALUES),
  sourceTrustLevel: z.enum(SOURCE_TRUST_LEVEL_VALUES),
  provenance: z.enum(ASSET_PROVENANCE_VALUES),
});

export type StagingImportRowInput = z.infer<typeof stagingImportRowSchema>;

export const stageImportRequestSchema = z.object({
  tenantId: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  batchLabel: z.string().trim().min(3).max(120),
  sourceName: z.string().trim().min(2).max(160),
  sourceCategory: z.enum(SOURCE_CATEGORY_VALUES),
  sourceTrustLevel: z.enum(SOURCE_TRUST_LEVEL_VALUES),
  provenance: z.enum(ASSET_PROVENANCE_VALUES),
  format: z.enum(['csv', 'json']),
  rawPayload: z.string().min(5).max(50000),
});

export type StageImportRequest = z.infer<typeof stageImportRequestSchema>;

export const authorizationEvaluateRequestSchema = z.object({
  tenantId: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  requestedActivity: z.enum(AUTHORIZATION_ACTIVITY_VALUES),
  requestedRpm: z.number().int().min(1).max(10000).default(10),
  evaluationTimeMs: z.number().int().optional(),
  asset: z.object({
    id: z.string().trim().min(2).max(64),
    tenantId: z.string().trim().min(3).max(64),
    canonicalIdentifier: z.string().trim().min(2).max(255),
    categoryCode: z.string().trim().refine((v) => v in ASSET_CATEGORY_MAP),
    assetType: z.enum(ASSET_TYPE_VALUES),
    verificationStatus: z.enum(VERIFICATION_STATUS_VALUES),
    otPassiveOnly: z.boolean(),
    provenance: z.enum(ASSET_PROVENANCE_VALUES),
  }),
  grant: z
    .object({
      id: z.string().trim().min(2).max(64),
      tenantId: z.string().trim().min(3).max(64),
      assetId: z.string().trim().min(2).max(64),
      status: z.enum(AUTHORIZATION_GRANT_STATUS_VALUES),
      allowedActivities: z.array(z.enum(AUTHORIZATION_ACTIVITY_VALUES)).min(1).max(7),
      explicitExclusions: z.string().max(400).optional().default(''),
      writtenAuthRef: z.string().trim().min(3).max(120),
      documentSha256: z.string().trim().min(8).max(128),
      validFromMs: z.number().int(),
      validUntilMs: z.number().int(),
      maxRequestsPerMinute: z.number().int().min(1).max(10000),
      applicablePolicy: z.string().trim().min(2).max(120),
    })
    .nullable()
    .optional(),
});

export type AuthorizationEvaluateRequest = z.infer<typeof authorizationEvaluateRequestSchema>;
