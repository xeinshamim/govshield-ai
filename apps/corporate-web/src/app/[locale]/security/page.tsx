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
      title: { bn: 'Mutual TLS (mTLS) ও আইডেন্টিটি লাইফসাইকেল', en: 'Mutual TLS (mTLS) & Identity Lifecycle' },
      detail: {
        bn: 'প্রতিটি এন্ডপয়েন্ট এজেন্টের নিজস্ব ক্রিপ্টোগ্রাফিক সার্টিফিকেট, নিরাপদ রেজিস্ট্রেশন ও সার্টিফিকেট রোটেশন।',
        en: 'Per-agent cryptographic certificates, verified enrollment, and structured certificate rotation.',
      },
    },
    {
      title: { bn: 'ট্যাম্পার-এভিডেন্ট অডিট ও টেন্যান্ট আইসোলেশন', en: 'Tamper-Evident Audit & Tenant Isolation' },
      detail: {
        bn: 'WORM অডিট লগ, ন্যূনতম অধিকার (Least Privilege), Keycloak RBAC+ABAC ও এনক্রিপশন ইন-ট্রানজিট ও অ্যাট-রেস্ট।',
        en: 'WORM audit logging, least privilege, Keycloak RBAC+ABAC, and encryption in transit and at rest.',
      },
    },
    {
      title: { bn: 'সাইনড রিলিজ ও সাপ্লাই চেইন সিকিউরিটি', en: 'Signed Releases & Supply Chain Security' },
      detail: {
        bn: 'cosign-সাইনড ইমেজ, Syft SBOM, Trivy ভলনারেবিলিটি স্ক্যান, Vault/SOPS সিক্রেটস এবং CIS হার্ডেনিং।',
        en: 'cosign-signed container releases, Syft SBOM generation, Trivy scanning, Vault/SOPS secrets, and CIS hardening.',
      },
    },
    {
      title: { bn: 'AI প্রম্পট-ইনজেকশন সুরক্ষা ও মানব অনুমোদন', en: 'AI Prompt-Injection Defense & Human Approval' },
      detail: {
        bn: 'লগ ও টেলিমেট্রি আনট্রাস্টেড ইনপুট হিসেবে স্যানিটাইজ করা হয়; AI মানব অনুমোদন ছাড়া কখনোই কমান্ড চালায় না।',
        en: 'Logs and telemetry are treated as untrusted inputs; AI never executes response actions without human authorization.',
      },
    },
  ];

  const complianceRoadmap = [
    {
      name: 'ISO/IEC 27001 ISMS',
      status: bn ? 'পরিকল্পিত · ধাপ ৫ (মাস ৭–৯)' : 'Planned Roadmap · Phase 5 (Months 7–9)',
      note: bn
        ? 'ISMS ডকুমেন্টেশন, রিস্ক রেজিস্টার, ইন্টারনাল অডিট এবং স্বাধীন Stage 1 ও Stage 2 অডিটের পর সার্টিফিকেশন দাবি করা হবে।'
        : 'Certification will only be claimed after independent Stage 1 & Stage 2 audits are formally completed.',
    },
    {
      name: bn ? 'থার্ড-পার্টি VAPT ক্লিয়ারেন্স' : 'Independent Third-Party VAPT',
      status: bn ? 'পরিকল্পিত · ধাপ ৫ (মাস ৭–৯)' : 'Planned Roadmap · Phase 5 (Months 7–9)',
      note: bn
        ? 'স্বাধীন সিকিউরিটি ফার্মের মাধ্যমে পেন-টেস্ট, ফিক্স ও রিটেস্ট সম্পন্ন করে পাবলিক ক্লিয়ারেন্স রিপোর্ট প্রকাশ।'
        : 'Independent penetration testing, remediation, and retest verification prior to production commercial launch.',
    },
    {
      name: 'SOC 2 Type II Readiness',
      status: bn ? 'পরিকল্পিত · ধাপ ৮/১১ (মাস ১৫–২৪)' : 'Planned Roadmap · Phase 8/11 (Months 15–24)',
      note: bn
        ? 'দক্ষিণ এশিয়া ও উপসাগরীয় আঞ্চলিক সম্প্রসারণের অংশ হিসেবে SOC 2 Type II প্রস্তুতি ও স্বাধীন অডিট।'
        : 'Prepared alongside regional South Asia & Gulf commercial expansion after core operational maturity.',
    },
  ];

  return (
    <div className="divide-y divide-slate-800/80">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono text-emerald-400">
            {bn ? 'সিকিউরিটি-বাই-ডিজাইন ও ট্রাস্ট' : 'Security-by-Design & Trust'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl leading-tight">
            {bn
              ? 'যাচাইযোগ্য নিরাপত্তা আর্কিটেকচার, সৎ কমপ্লায়েন্স রোডম্যাপ ও রেসপন্সিবল ডিসক্লোজার'
              : 'Verifiable Security Architecture, Honest Compliance Roadmap & Responsible Disclosure'}
          </h1>
          <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
            {bn
              ? 'GovShield AI-এ নিরাপত্তা কোনো পরবর্তীতে যুক্ত বৈশিষ্ট্য নয়—প্রতিটি সার্ভিস, ইভেন্ট চুক্তি ও AI পাইপলাইন STRIDE থ্রেট মডেলিং এবং স্বাধীন যাচাইয়ের মানদণ্ডে তৈরি হচ্ছে।'
              : 'Security is foundational across every GovShield AI service, event contract, and local AI pipeline—governed by STRIDE threat modeling and transparent, independently verified milestones.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'প্ল্যাটফর্ম সিকিউরিটি কন্ট্রোলসমূহ' : 'Platform Security Controls'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {securityControls.map((ctrl, idx) => (
              <div key={idx} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>0{idx + 1}</span>
                </div>
                <h3 className="text-base font-bold text-slate-100">{ctrl.title[locale]}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{ctrl.detail[locale]}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-mono text-amber-400">
              {bn
                ? 'স্বচ্ছ কমপ্লায়েন্স রোডম্যাপ (অপ্রমাণিত সার্টিফিকেশন দাবি করা হয় না)'
                : 'Transparent Compliance Roadmap (Zero Unverified Certification Claims)'}
            </div>
            <h2 className="text-2xl font-bold text-slate-100">
              {bn ? 'স্বাধীন অডিট ও সার্টিফিকেশন পরিকল্পনা' : 'Independent Audit & Certification Schedule'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {complianceRoadmap.map((c) => (
              <div key={c.name} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-2.5">
                <div className="text-xs font-mono text-amber-400">{c.status}</div>
                <h3 className="text-base font-bold text-slate-100">{c.name}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{c.note}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="responsible-disclosure" className="py-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'রেসপন্সিবল ডিসক্লোজার পলিসি' : 'Responsible Disclosure Policy'}
          </div>
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'নিরাপত্তা দুর্বলতা রিপোর্ট করুন' : 'Report a Security Vulnerability'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            {bn
              ? `আমাদের ওয়েবসাইট বা সফটওয়্যার আর্কিটেকচারে কোনো সম্ভাব্য নিরাপত্তা ঝুঁকি শনাক্ত করলে অনুগ্রহ করে ${SITE_BRAND.securityEmail}-এ যোগাযোগ করুন। অননুমোদিত সিস্টেম বা গ্রাহক ডেটায় কোনো পরীক্ষা চালানো কঠোরভাবে নিষিদ্ধ।`
              : `If you identify a potential vulnerability in our web properties or software, please report it responsibly to ${SITE_BRAND.securityEmail}. Testing must never target unauthorized systems or user data.`}
          </p>
        </Container>
      </section>
    </div>
  );
}
