import React from 'react';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import {
  LEADERSHIP_ROLES,
  SITE_BRAND,
  SiteLocale,
  TRUST_PILLARS,
} from '../../localization/siteContent';
import { ContactForm } from '../components/ContactForm';
import { LivePlatformStatusStrip } from '../components/LivePlatformStatusStrip';
import { SiteLink } from '../components/SiteLink';

interface PageLocaleProps {
  locale: SiteLocale;
  onNavigate?: (path: string) => void;
}

export const SecurityPage: React.FC<PageLocaleProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  const securityControls = [
    {
      domain: { bn: 'আইডেন্টিটি ও পরিবহন', en: 'Identity & Transport' },
      title: { bn: 'Mutual TLS (mTLS) ও আইডেন্টিটি লাইফসাইকেল', en: 'Mutual TLS (mTLS) & Identity Lifecycle' },
      detail: {
        bn: 'প্রতিটি এন্ডপয়েন্ট এজেন্টের ক্রিপ্টোগ্রাফিক সার্টিফিকেট, নিয়ন্ত্রিত এনরোলমেন্ট এবং সার্টিফিকেট রোটেশন নকশা।',
        en: 'Per-agent cryptographic certificates, verified enrollment workflows, and structured certificate rotation.',
      },
    },
    {
      domain: { bn: 'অ্যাক্সেস ও আইসোলেশন', en: 'Access & Isolation' },
      title: { bn: 'টেন্যান্ট আইসোলেশন, RBAC/ABAC ও MFA স্টেপ-আপ', en: 'Tenant Isolation, RBAC/ABAC & MFA Step-Up' },
      detail: {
        bn: 'সার্ভার-সাইড টেন্যান্ট অথরাইজেশন, PostgreSQL Row-Level Security (RLS) নীতি, Keycloak OIDC এবং প্রিভিলেজড অপারেশনে MFA স্টেপ-আপ।',
        en: 'Server-side tenant authorization, PostgreSQL Row-Level Security (RLS) design, OIDC/RBAC/ABAC enforcement, and MFA step-up on privileged routes.',
      },
    },
    {
      domain: { bn: 'অডিট ও কাস্টডি', en: 'Audit & Custody' },
      title: { bn: 'ট্যাম্পার-এভিডেন্ট WORM অডিট ও এভিডেন্স কাস্টডি', en: 'Tamper-Evident WORM Audit & Evidence Custody' },
      detail: {
        bn: 'SHA-256 মারকেল হ্যাশ-চেইন ও WORM অবজেক্ট স্টোরেজ (MinIO/S3) ব্যবহার করে ফরেনসিক প্রমাণের অখণ্ডতা ও কাস্টডি সংরক্ষণ।',
        en: 'SHA-256 Merkle hash chaining and WORM object storage (MinIO/S3) preserving audit trails and forensic evidence integrity.',
      },
    },
    {
      domain: { bn: 'AI নিরাপত্তা', en: 'AI Governance' },
      title: { bn: 'AI প্রম্পট-ইনজেকশন সুরক্ষা ও ৪-আইস মানব অনুমোদন', en: 'AI Prompt-Injection Defense & Four-Eyes Approval' },
      detail: {
        bn: 'টেলিমেট্রিকে আনট্রাস্টেড ইনপুট হিসেবে স্যানিটাইজ করা হয়; মানব অনুমোদন ও ডুয়াল-কন্ট্রোল ছাড়া AI কখনোই প্রিভিলেজড কমান্ড চালায় না।',
        en: 'Raw telemetry is sanitized as untrusted input against prompt injection, and AI never executes privileged response actions without human authorization.',
      },
    },
    {
      domain: { bn: 'জোন সেগমেন্টেশন', en: 'Zone Isolation' },
      title: { bn: 'পাবলিক ওয়েব ও প্রিভিলেজড জোন বিচ্ছিন্নতা', en: 'Public Web & Privileged Zone Isolation' },
      detail: {
        bn: 'পাবলিক কর্পোরেট ওয়েবসাইট সম্পূর্ণভাবে অভ্যন্তরীণ SOC কনসোল, প্রিভিলেজড কমান্ড পোর্টাল এবং টেন্যান্ট ডেটা থেকে পৃথক রাখা হয়েছে।',
        en: 'Public corporate web routes are isolated from authenticated SOC workspaces, privileged command operations, and internal credentials.',
      },
    },
    {
      domain: { bn: 'সাপ্লাই চেইন', en: 'Supply Chain' },
      title: { bn: 'সাপ্লাই চেইন ও সাইনড রিলিজ পাইপলাইন', en: 'Supply Chain & Signed Release Pipeline' },
      detail: {
        bn: 'cosign-সাইনড আর্টিফ্যাক্ট, Syft SBOM, Trivy ভলনারেবিলিটি স্ক্যানিং এবং সার্ভার-সাইড সিক্রেট ম্যানেজমেন্ট।',
        en: 'cosign artifact signing workflows, Syft SBOM generation, Trivy vulnerability scanning, and server-side secret isolation.',
      },
    },
    {
      domain: { bn: 'ক্রিপ্টোগ্রাফি রেডিনেস', en: 'PQC Readiness' },
      title: { bn: 'পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC) রেডিনেস ও HNDL ইনভেন্টরি', en: 'Post-Quantum Cryptography (PQC) Readiness Posture' },
      detail: {
        bn: 'NIST FIPS 203/204/205 মানদণ্ডে লাইভ TLS সাইফার/সার্টিফিকেট ইনভেন্টরি এবং Harvest-Now-Decrypt-Later (HNDL) ঝুঁকি মূল্যায়ন ইমপ্লিমেন্টেড; হাইব্রিড ML-KEM/ML-DSA ট্রান্সপোর্ট মাইগ্রেশন রোডম্যাপে রয়েছে।',
        en: 'Live TLS cipher/certificate inventory and Harvest-Now-Decrypt-Later (HNDL) readiness scoring against NIST FIPS 203/204/205 are implemented; automated hybrid ML-KEM/ML-DSA transport migration remains on the roadmap.',
      },
    },
    {
      domain: { bn: 'OT/ICS সুরক্ষা নীতি', en: 'OT/SCADA Safety' },
      title: { bn: 'প্যাসিভ-অনলি OT/SCADA মনিটরিং ও HTTP 403 ইন্টারলক', en: 'Passive-Only OT/SCADA Safety Interlock' },
      detail: {
        bn: 'ইন্ডাস্ট্রিয়াল কন্ট্রোল (Modbus/DNP3/IEC-104) পর্যবেক্ষণ কঠোরভাবে প্যাসিভ SPAN/ডেটা-ডায়োড মোডে সীমাবদ্ধ; সার্ভার-স্তরে যেকোনো সক্রিয় রাইট বা PLC কমান্ড HTTP 403 ইন্টারলক দ্বারা ব্লক করা হয়।',
        en: 'Industrial telemetry (Modbus/DNP3/IEC-104) operates strictly in passive SPAN/data-diode mode; any active write or PLC control command is blocked server-side by an enforced HTTP 403 interlock.',
      },
    },
  ];

  const complianceRoadmap = [
    {
      name: 'ISO/IEC 27001 ISMS',
      status: bn ? 'রেডিনেস প্যাক বাস্তবায়িত · স্বাধীন অডিট বাকি' : 'Readiness Pack Implemented · External Audit Pending',
      note: bn
        ? 'অভ্যন্তরীণ ISMS কন্ট্রোল-ম্যাপিং ও এভিডেন্স প্যাক তৈরি করা হয়েছে; স্বাধীন অনুমোদিত অডিটরের Stage 1 ও Stage 2 অডিট সম্পন্ন না হওয়া পর্যন্ত কোনো সার্টিফিকেশন দাবি করা হয় না।'
        : 'Internal ISO/IEC 27001 control-mapping and evidence packs are implemented; formal certification will only be claimed after accredited Stage 1 and Stage 2 external audits complete.',
    },
    {
      name: bn ? 'স্বাধীন থার্ড-পার্টি VAPT' : 'Independent Third-Party VAPT',
      status: bn ? 'পাইলট-পূর্ব গেট · পরিকল্পিত' : 'Pre-Pilot Gate · Planned',
      note: bn
        ? 'স্বাধীন নিরাপত্তা অডিটরের মাধ্যমে পেনিট্রেশন টেস্টিং, রেমিডিয়েশন এবং রিটেস্ট যাচাইয়ের পর উৎপাদন অনুমোদন।'
        : 'Independent penetration testing, remediation, and retest verification are formal acceptance gates prior to production deployment.',
    },
    {
      name: 'SOC 2 Type II Readiness',
      status: bn ? 'দীর্ঘমেয়াদি রোডম্যাপ · পরিকল্পিত' : 'Future Roadmap · Planned',
      note: bn
        ? 'এন্টারপ্রাইজ ও আঞ্চলিক সম্প্রসারণের অংশ হিসেবে স্বাধীন অডিটরের অধীনে SOC 2 Type II প্রস্তুতি ও পর্যালোচনা।'
        : 'Aligned with future enterprise and regional expansion following independent control observation periods.',
    },
  ];

  return (
    <div>
      {/* Executive Page Header */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-4">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {bn ? 'সিকিউরিটি ও ট্রাস্ট সেন্টার' : 'Security & Trust Center'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] max-w-3xl tracking-[-0.025em] text-balance">
            {bn
              ? 'যাচাইযোগ্য নিরাপত্তা কন্ট্রোল, সৎ কমপ্লায়েন্স রোডম্যাপ এবং জবাবদিহিমূলক গভর্নেন্স'
              : 'Verifiable Security Controls, Honest Compliance Roadmap & Accountable Governance'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'GovShield AI-এ আমরা কেবল বাস্তবে বাস্তবায়িত ও যাচাইযোগ্য নিরাপত্তা কন্ট্রোলগুলোই উপস্থাপন করি এবং যেকোনো বাহ্যিক অডিট বা সার্টিফিকেশনকে স্পষ্টভাবে পরিকল্পিত মাইলস্টোন হিসেবে চিহ্নিত করি।'
              : 'We document implemented engineering controls accurately and clearly distinguish active platform safeguards from external audits and certifications on our roadmap.'}
          </p>
        </div>
      </section>

      {/* Verified Security Controls */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <LivePlatformStatusStrip locale={locale} variant="surface" />
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'বাস্তবায়িত নিরাপত্তা আর্কিটেকচার' : 'Implemented Security Architecture'}
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'প্ল্যাটফর্ম সিকিউরিটি কন্ট্রোলসমূহ' : 'Core Platform Security Controls'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {securityControls.map((ctrl, idx) => (
            <div
              key={idx}
              className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-[var(--accent-primary)] text-xs font-mono font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ctrl.domain[locale]}</span>
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {ctrl.title[locale]}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                {ctrl.detail[locale]}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Transparent Compliance Roadmap */}
      <section className="bg-[var(--surface)] border-y border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-mono font-semibold text-[var(--status-warning)]">
              {bn
                ? 'স্বচ্ছ কমপ্লায়েন্স অবস্থান (অপ্রমাণিত সার্টিফিকেশন দাবি করা হয় না)'
                : 'Transparent Compliance Posture (No Unverified Certification Claims)'}
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {bn ? 'স্বাধীন অডিট ও সার্টিফিকেশন রোডম্যাপ' : 'Independent Audit & Certification Schedule'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {complianceRoadmap.map((c) => (
              <div
                key={c.name}
                className="bg-[var(--surface-secondary)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-2.5"
              >
                <div className="text-xs font-mono font-semibold text-[var(--status-warning)]">
                  {c.status}
                </div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{c.name}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {c.note}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Responsible Disclosure Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'রেসপন্সিবল ডিসক্লোজার' : 'Responsible Disclosure'}
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'সম্ভাব্য নিরাপত্তা দুর্বলতা রিপোর্ট করুন' : 'Report a Potential Security Vulnerability'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
            {bn
              ? `আমাদের ওয়েব প্রোপার্টি বা সফটওয়্যারে সম্ভাব্য নিরাপত্তা ত্রুটি শনাক্ত করলে আমাদের রেসপন্সিবল ডিসক্লোজার নীতিমালা অনুসরণ করে ${SITE_BRAND.securityEmail}-এ যোগাযোগ করুন।`
              : `If you identify a potential security issue in our web properties or software, please follow our Responsible Disclosure Policy and contact ${SITE_BRAND.securityEmail}.`}
          </p>
        </div>
        {onNavigate && (
          <SiteLink
            href={`${prefix}/responsible-disclosure`}
            onNavigate={onNavigate}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{bn ? 'ডিসক্লোজার পলিসি পড়ুন' : 'View Disclosure Policy'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </SiteLink>
        )}
      </section>
    </div>
  );
};

export const CompanyPage: React.FC<PageLocaleProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <div>
      {/* Executive Page Header */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-4">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {bn ? 'আমাদের সম্পর্কে · GovShield AI Technologies' : 'About Us · GovShield AI Technologies'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] max-w-3xl tracking-[-0.025em] text-balance">
            {bn
              ? 'উচ্চ-নির্ভরযোগ্য এন্টারপ্রাইজ ও সার্বভৌম সাইবার প্রতিরক্ষা প্রকৌশল'
              : 'Engineering Sovereign, Auditable Enterprise Cyber Defense'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'GovShield AI Technologies একটি সাইবারসিকিউরিটি টেকনোলজি প্রতিষ্ঠান—যা থ্রেট ইন্টেলিজেন্স, সিকিউরিটি অপারেশনস, ডিজিটাল ফরেনসিক্স, ডিটেকশন ইঞ্জিনিয়ারিং এবং সাইবার রেজিলিয়েন্সের জন্য অন-প্রেমিস ও এয়ার-গ্যাপড সফটওয়্যার নির্মাণ করছে।'
              : 'GovShield AI Technologies is an enterprise cybersecurity technology company building unified on-premises and air-gapped software for security operations, threat intelligence, digital forensics, detection engineering, and cyber resilience.'}
          </p>
        </div>
      </section>

      {/* Leadership & Engineering Organization */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'নেতৃত্ব ও প্রকৌশল কাঠামো' : 'Leadership & Engineering Structure'}
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'শৃঙ্খলাবদ্ধ গভর্নেন্স ও ইঞ্জিনিয়ারিং দায়িত্ব' : 'Disciplined Governance & Engineering Ownership'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {LEADERSHIP_ROLES.map((leader, idx) => (
            <div
              key={idx}
              className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-3"
            >
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {leader.role[locale]}
              </h3>
              <p className="text-xs font-mono text-[var(--accent-primary)]">
                {leader.focus[locale]}
              </p>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                {leader.summary[locale]}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Principles */}
      <section className="bg-[var(--surface)] border-y border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              {bn ? 'প্রকৌশল ও নৈতিক মানদণ্ড' : 'Engineering & Ethical Standards'}
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {bn ? 'আমরা যে মূলনীতি মেনে প্ল্যাটফর্ম নির্মাণ করি' : 'The Principles Guiding Our Platform'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {TRUST_PILLARS.map((pillar) => (
              <div
                key={pillar.index}
                className="bg-[var(--surface-secondary)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-2.5"
              >
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {pillar.title[locale]}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
                  {pillar.description[locale]}
                </p>
              </div>
            ))}
          </div>

          {onNavigate && (
            <div className="pt-2 flex flex-wrap gap-3">
              <SiteLink
                href={`${prefix}/demo`}
                onNavigate={onNavigate}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
              >
                <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </SiteLink>
              <SiteLink
                href={`${prefix}/contact`}
                onNavigate={onNavigate}
                className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
              >
                {bn ? 'যোগাযোগ করুন' : 'Contact Team'}
              </SiteLink>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export const ContactPage: React.FC<PageLocaleProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';

  return (
    <div>
      {/* Executive Page Header */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-4">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {bn ? 'যোগাযোগ ও এন্টারপ্রাইজ অনুসন্ধান' : 'Contact & Enterprise Inquiries'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] max-w-3xl tracking-[-0.025em] text-balance">
            {bn ? 'GovShield AI টিমের সঙ্গে যোগাযোগ করুন' : 'Connect with GovShield AI Technologies'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'কানেক্টেড অন-প্রেমিস বা এয়ার-গ্যাপড আর্কিটেকচার রিভিউ, প্রোডাক্ট মূল্যায়ন, লাইসেন্সিং অথবা রেসপন্সিবল ডিসক্লোজারের জন্য নিচের ফর্মটি ব্যবহার করুন।'
              : 'Use the validated inquiry form below for enterprise architecture reviews, product evaluations, licensing questions, or responsible security disclosure.'}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <ContactForm locale={locale} onNavigate={onNavigate} />
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <div className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {bn ? 'সরাসরি যোগাযোগ চ্যানেল' : 'Direct Communication Channels'}
              </h2>
              <div className="space-y-3 text-sm text-[var(--text-secondary)]">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {bn ? 'এন্টারপ্রাইজ ও সাধারণ:' : 'Enterprise & General:'}
                  </div>
                  <a
                    href={`mailto:${SITE_BRAND.email}`}
                    className="font-mono text-[var(--accent-primary)] hover:underline"
                  >
                    {SITE_BRAND.email}
                  </a>
                </div>
                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <div className="text-xs text-[var(--text-muted)]">
                    {bn ? 'রেসপন্সিবল ডিসক্লোজার:' : 'Responsible Disclosure:'}
                  </div>
                  <a
                    href={`mailto:${SITE_BRAND.securityEmail}`}
                    className="font-mono text-[var(--accent-primary)] hover:underline"
                  >
                    {SITE_BRAND.securityEmail}
                  </a>
                </div>
              </div>
            </div>

            <div className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {bn ? 'এন্টারপ্রাইজ মূল্যায়ন প্রক্রিয়া' : 'Enterprise Evaluation Process'}
              </h2>
              <ul className="space-y-2.5 text-sm text-[var(--text-secondary)] leading-[1.6]">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {bn
                      ? 'পারস্পরিক NDA এবং আর্কিটেকচার চাহিদা পর্যালোচনা'
                      : 'Mutual NDA and sovereign architecture discovery'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {bn
                      ? 'ডিপ্লয়মেন্ট প্রোফাইল নির্ধারণ (কানেক্টেড বা এয়ার-গ্যাপড)'
                      : 'Deployment profile scoping (Connected vs. Air-Gapped)'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {bn
                      ? 'লিখিত অনুমোদন সাপেক্ষে নিয়ন্ত্রিত ল্যাব বা পাইলট পরিকল্পনা'
                      : 'Controlled lab or authorized pilot proposal with clear acceptance criteria'}
                  </span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
};

export const LegalPage: React.FC<{ locale: SiteLocale; type: 'privacy' | 'terms' }> = ({
  locale,
  type,
}) => {
  const bn = locale === 'bn';

  if (type === 'privacy') {
    return (
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <div className="space-y-2 pb-6 border-b border-[var(--border-subtle)]">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)] tabular-nums">
            {bn ? 'আইনি নথি · সর্বশেষ হালনাগাদ: ১৬ ডিসেম্বর ২০২৬' : 'Legal Notice · Last Updated: 16 December 2026'}
          </div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-[-0.02em]">
            {bn ? 'প্রাইভেসি পলিসি (Privacy Policy)' : 'Privacy Policy'}
          </h1>
        </div>

        <div className="space-y-6 text-sm sm:text-base text-[var(--text-secondary)] leading-[1.6] bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 text-pretty">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              {bn ? '১. ডেটা মিনিমাইজেশন ও শূন্য বিজ্ঞাপন ট্র্যাকিং' : '1. Data Minimization & Zero Third-Party Ad Tracking'}
            </h2>
            <p>
              {bn
                ? 'GovShield AI Technologies-এর পাবলিক কর্পোরেট ওয়েবসাইট কোনো থার্ড-পার্টি বিজ্ঞাপন ট্র্যাকার বা বাহ্যিক ফন্ট CDN ব্যবহার করে না। সকল ফন্ট ও কোর অ্যাসেট সেলফ-হোস্টেড।'
                : 'The GovShield AI Technologies public corporate website uses zero third-party advertising trackers and zero external runtime font CDNs. All typography assets are self-hosted.'}
            </p>
          </section>

          <section className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              {bn ? '২. যোগাযোগ ও ডেমো ফর্মের তথ্য প্রক্রিয়াকরণ' : '2. Contact & Demo Form Information Handling'}
            </h2>
            <p>
              {bn
                ? 'যোগাযোগ, ডেমো বা রেসপন্সিবল ডিসক্লোজার ফর্মে প্রদত্ত নাম, প্রতিষ্ঠান, বিজনেস ইমেইল, বিষয় ও বার্তা শুধুমাত্র আপনার অনুরোধের উত্তর দেওয়ার উদ্দেশ্যে ব্যবহৃত হয়। সার্ভার অপারেশনাল লগে কাঁচা বার্তা বা অপ্রয়োজনীয় ব্যক্তিগত তথ্য সংরক্ষণ করা হয় না।'
                : 'Information submitted through the contact, demo, or responsible disclosure forms (name, organization, business email, subject, and message) is used solely to respond to your inquiry. Server operational logs exclude raw message bodies and unnecessary personal data.'}
            </p>
          </section>

          <section className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              {bn ? '৩. তথ্য প্রবেশাধিকার ও মুছে ফেলার অনুরোধ' : '3. Data Access & Deletion Requests'}
            </h2>
            <p>
              {bn
                ? `আপনার প্রদত্ত যোগাযোগ তথ্য পর্যালোচনা, হালনাগাদ বা মুছে ফেলার জন্য ${SITE_BRAND.email}-এ যোগাযোগ করুন।`
                : `To request access to, correction of, or deletion of any inquiry correspondence, email ${SITE_BRAND.email}.`}
            </p>
          </section>
        </div>
      </article>
    );
  }

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
      <div className="space-y-2 pb-6 border-b border-[var(--border-subtle)]">
        <div className="text-xs font-mono font-semibold text-[var(--accent-primary)] tabular-nums">
          {bn ? 'আইনি নথি · সর্বশেষ হালনাগাদ: ১৬ ডিসেম্বর ২০২৬' : 'Legal Notice · Last Updated: 16 December 2026'}
        </div>
        <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-[-0.02em]">
          {bn ? 'ব্যবহারের শর্তাবলি (Terms of Service)' : 'Terms of Service'}
        </h1>
      </div>

      <div className="space-y-6 text-sm sm:text-base text-[var(--text-secondary)] leading-[1.6] bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 text-pretty">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            {bn ? '১. তথ্যমূলক পরিধি ও স্বচ্ছ উপস্থাপন' : '1. Informational Scope & Honest Representation'}
          </h2>
          <p>
            {bn
              ? 'এই ওয়েবসাইটে প্রদর্শিত আর্কিটেকচার, রোডম্যাপ এবং ইঞ্জিনিয়ারিং টার্গেটসমূহ শুধুমাত্র তথ্যমূলক উদ্দেশ্যে প্রকাশিত। আনুষ্ঠানিক বাণিজ্যিক প্রতিশ্রুতি, SLA ও লাইসেন্সিং শর্তাবলি কেবল স্বাক্ষরিত এন্টারপ্রাইজ চুক্তির মাধ্যমেই নির্ধারিত হয়।'
              : 'Architectural descriptions, roadmaps, and engineering targets on this website are provided for informational purposes. Binding commercial commitments, SLAs, and licensing terms are governed exclusively by executed enterprise agreements.'}
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            {bn ? '২. গ্রহণযোগ্য ব্যবহার ও নিরাপত্তা সীমা' : '2. Acceptable Use & Security Boundaries'}
          </h2>
          <p>
            {bn
              ? 'লিখিত অনুমতি ছাড়া এই ওয়েবসাইট বা এর এন্ডপয়েন্টগুলোতে স্বয়ংক্রিয় স্ক্র্যাপিং, স্প্যামিং বা অননুমোদিত নিরাপত্তা পরীক্ষা নিষিদ্ধ। সম্ভাব্য দুর্বলতা আমাদের রেসপন্সিবল ডিসক্লোজার চ্যানেলে রিপোর্ট করা যাবে।'
              : 'Automated abuse, spam submission, or unauthorized security testing against this website or its endpoints is prohibited. Potential vulnerabilities may be reported responsibly under our Responsible Disclosure Policy.'}
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-[var(--border-subtle)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            {bn ? '৩. মেধাস্বত্ব (Intellectual Property)' : '3. Intellectual Property'}
          </h2>
          <p>
            {bn
              ? 'GovShield AI Technologies নাম, ট্রেডমার্ক, কারিগরি ডকুমেন্টেশন এবং ওয়েবসাইট উপাদানের সর্বস্বত্ব সংরক্ষিত।'
              : 'All rights in the GovShield AI Technologies name, branding, technical documentation, and website materials are reserved.'}
          </p>
        </section>
      </div>
    </article>
  );
};
