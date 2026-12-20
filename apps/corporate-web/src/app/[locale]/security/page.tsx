import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { SITE_BRAND } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'security');
}

export default async function SecurityPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  const securityControls = [
    {
      domain: { bn: 'আইডেন্টিটি ও পরিবহন', en: 'Identity & Transport' },
      title: { bn: 'Mutual TLS (mTLS) ও আইডেন্টিটি লাইফসাইকেল', en: 'Mutual TLS (mTLS) & Identity Lifecycle' },
      detail: {
        bn: 'প্রতিটি এন্ডপয়েন্ট এজেন্টের নিজস্ব ক্রিপ্টোগ্রাফিক সার্টিফিকেট, নিরাপদ রেজিস্ট্রেশন ও সার্টিফিকেট রোটেশন।',
        en: 'Per-agent cryptographic certificates, verified enrollment, and structured certificate rotation.',
      },
    },
    {
      domain: { bn: 'অডিট ও আইসোলেশন', en: 'Audit & Isolation' },
      title: { bn: 'ট্যাম্পার-এভিডেন্ট অডিট ও টেন্যান্ট আইসোলেশন', en: 'Tamper-Evident Audit & Tenant Isolation' },
      detail: {
        bn: 'WORM অডিট লগ, ন্যূনতম অধিকার (Least Privilege), Keycloak RBAC+ABAC ও এনক্রিপশন ইন-ট্রানজিট ও অ্যাট-রেস্ট।',
        en: 'WORM audit logging, least privilege, Keycloak RBAC+ABAC, and encryption in transit and at rest.',
      },
    },
    {
      domain: { bn: 'সাপ্লাই চেইন', en: 'Supply Chain' },
      title: { bn: 'সাইনড রিলিজ ও সাপ্লাই চেইন সিকিউরিটি', en: 'Signed Releases & Supply Chain Security' },
      detail: {
        bn: 'cosign-সাইনড ইমেজ, Syft SBOM, Trivy ভলনারেবিলিটি স্ক্যান, Vault/SOPS সিক্রেটস এবং CIS হার্ডেনিং।',
        en: 'cosign-signed container releases, Syft SBOM generation, Trivy scanning, Vault/SOPS secrets, and CIS hardening.',
      },
    },
    {
      domain: { bn: 'AI নিরাপত্তা', en: 'AI Governance' },
      title: { bn: 'AI প্রম্পট-ইনজেকশন সুরক্ষা ও মানব অনুমোদন', en: 'AI Prompt-Injection Defense & Human Approval' },
      detail: {
        bn: 'লগ ও টেলিমেট্রি আনট্রাস্টেড ইনপুট হিসেবে স্যানিটাইজ করা হয়; AI মানব অনুমোদন ছাড়া কখনোই কমান্ড চালায় না।',
        en: 'Logs and telemetry are treated as untrusted inputs; AI never executes response actions without human authorization.',
      },
    },
    {
      domain: { bn: 'ক্রিপ্টোগ্রাফি রেডিনেস', en: 'PQC Readiness' },
      title: { bn: 'পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC) রেডিনেস ও HNDL ইনভেন্টরি', en: 'Post-Quantum Cryptography (PQC) Readiness Posture' },
      detail: {
        bn: 'NIST FIPS 203/204/205 মানদণ্ডে লাইভ TLS সাইফার ও সার্টিফিকেট ইনভেন্টরি এবং Harvest-Now-Decrypt-Later (HNDL) ঝুঁকি মূল্যায়ন ইমপ্লিমেন্টেড; হাইব্রিড ML-KEM/ML-DSA ট্রান্সপোর্ট মাইগ্রেশন রোডম্যাপে রয়েছে।',
        en: 'Live TLS cipher/certificate inventory and Harvest-Now-Decrypt-Later (HNDL) readiness scoring against NIST FIPS 203/204/205 are implemented; automated hybrid ML-KEM/ML-DSA transport migration remains on the roadmap.',
      },
    },
    {
      domain: { bn: 'OT/ICS সুরক্ষা নীতি', en: 'OT/SCADA Safety' },
      title: { bn: 'প্যাসিভ-অনলি OT/SCADA মনিটরিং ও HTTP 403 ইন্টারলক', en: 'Passive-Only OT/SCADA Safety Interlock' },
      detail: {
        bn: 'ইন্ডাস্ট্রিয়াল কন্ট্রোল (Modbus/DNP3/IEC-104) পর্যবেক্ষণ কঠোরভাবে প্যাসিভ SPAN/ডেটা-ডায়োড মোডে সীমাবদ্ধ; সার্ভার-স্তরে যেকোনো সক্রিয় রাইট বা আইসোলেশন কমান্ড HTTP 403 ইন্টারলক দ্বারা ব্লক করা হয়।',
        en: 'Industrial telemetry (Modbus/DNP3/IEC-104) operates strictly in passive SPAN/data-diode mode; any active write or PLC control command is blocked server-side by an enforced HTTP 403 interlock.',
      },
    },
  ];

  const complianceRoadmap = [
    {
      name: 'ISO/IEC 27001 ISMS',
      status: bn ? 'রেডিনেস প্যাক বাস্তবায়িত · স্বাধীন অডিট বাকি' : 'ISO/IEC 27001 Aligned Readiness Pack Implemented · External Accredited Audit Pending',
      note: bn
        ? 'অভ্যন্তরীণ ISMS কন্ট্রোল-ম্যাপিং ও এভিডেন্স প্যাক তৈরি করা হয়েছে; স্বাধীন অনুমোদিত অডিটরের Stage 1 ও Stage 2 অডিট সম্পন্ন হওয়ার আগে কোনো সার্টিফিকেশন দাবি করা হয় না।'
        : 'Internal ISO/IEC 27001 control-mapping and evidence packs are implemented; formal certification will only be claimed after accredited Stage 1 & Stage 2 external audits complete.',
    },
    {
      name: bn ? 'স্বাধীন থার্ড-পার্টি VAPT' : 'Independent Third-Party VAPT',
      status: bn ? 'প্রি-লঞ্চ গেট ৩ · স্বাধীন পরীক্ষা বাকি' : 'Pre-Launch Gate 3 · External Penetration Test Pending',
      note: bn
        ? 'স্বাধীন সিকিউরিটি ফার্মের মাধ্যমে পেন-টেস্ট, ফিক্স ও রিটেস্ট সম্পন্ন করে পাবলিক ক্লিয়ারেন্স রিপোর্ট প্রকাশ।'
        : 'Independent penetration testing, remediation, and retest verification are required as Gate 3 sign-off prior to production commercial launch.',
    },
    {
      name: 'SOC 2 Type II Readiness',
      status: bn ? 'পোস্ট-লঞ্চ রোডম্যাপ · স্বাধীন অডিট পরিকল্পিত' : 'Post-Launch Roadmap · Independent Audit Planned',
      note: bn
        ? 'দক্ষিণ এশিয়া ও উপসাগরীয় আঞ্চলিক সম্প্রসারণের অংশ হিসেবে SOC 2 Type II প্রস্তুতি ও স্বাধীন অডিট।'
        : 'Prepared alongside regional South Asia & Gulf commercial expansion after core operational maturity and independent Stage 2 ISO audits.',
    },
  ];

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'সিকিউরিটি-বাই-ডিজাইন ও ট্রাস্ট' : 'Security-by-Design & Trust'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text-primary)] max-w-3xl leading-[1.15] text-balance">
            {bn
              ? 'যাচাইযোগ্য নিরাপত্তা আর্কিটেকচার, সৎ কমপ্লায়েন্স রোডম্যাপ ও রেসপন্সিবল ডিসক্লোজার'
              : 'Verifiable Security Architecture, Honest Compliance Roadmap & Responsible Disclosure'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'GovShield AI-এ নিরাপত্তা কোনো পরবর্তীতে যুক্ত বৈশিষ্ট্য নয়—প্রতিটি সার্ভিস, ইভেন্ট চুক্তি ও AI পাইপলাইন STRIDE থ্রেট মডেলিং এবং স্বাধীন যাচাইয়ের মানদণ্ডে তৈরি হচ্ছে।'
              : 'Security is foundational across every GovShield AI service, event contract, and local AI pipeline—governed by STRIDE threat modeling and transparent, independently verified milestones.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'প্ল্যাটফর্ম সিকিউরিটি কন্ট্রোলসমূহ' : 'Platform Security Controls'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-mono font-semibold text-amber-600 dark:text-amber-400">
              {bn
                ? 'স্বচ্ছ কমপ্লায়েন্স রোডম্যাপ (অপ্রমাণিত সার্টিফিকেশন দাবি করা হয় না)'
                : 'Transparent Compliance Roadmap (Zero Unverified Certification Claims)'}
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
              {bn ? 'স্বাধীন অডিট ও সার্টিফিকেশন পরিকল্পনা' : 'Independent Audit & Certification Schedule'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {complianceRoadmap.map((c) => (
              <div
                key={c.name}
                className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-2.5"
              >
                <div className="text-xs font-mono text-amber-600 dark:text-amber-400">{c.status}</div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{c.name}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {c.note}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="responsible-disclosure" className="py-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'রেসপন্সিবল ডিসক্লোজার পলিসি' : 'Responsible Disclosure Policy'}
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'নিরাপত্তা দুর্বলতা রিপোর্ট করুন' : 'Report a Security Vulnerability'}
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? `আমাদের ওয়েবসাইট বা সফটওয়্যার আর্কিটেকচারে কোনো সম্ভাব্য নিরাপত্তা ঝুঁকি শনাক্ত করলে অনুগ্রহ করে ${SITE_BRAND.securityEmail}-এ যোগাযোগ করুন। অননুমোদিত সিস্টেম বা গ্রাহক ডেটায় কোনো পরীক্ষা চালানো কঠোরভাবে নিষিদ্ধ।`
              : `If you identify a potential vulnerability in our web properties or software, please report it responsibly to ${SITE_BRAND.securityEmail}. Testing must never target unauthorized systems or user data.`}
          </p>
        </Container>
      </section>
    </div>
  );
}
