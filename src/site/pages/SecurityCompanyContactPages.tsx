import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import {
  LEADERSHIP_ROLES,
  SITE_BRAND,
  SiteLocale,
  TRUST_PILLARS,
} from '../../localization/siteContent';
import { ContactForm } from '../components/ContactForm';

interface PageLocaleProps {
  locale: SiteLocale;
  onNavigate?: (path: string) => void;
}

export const SecurityPage: React.FC<PageLocaleProps> = ({ locale }) => {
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
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-14 space-y-4">
        <div className="text-xs font-mono text-emerald-400">
          {bn ? 'সিকিউরিটি-বাই-ডিজাইন ও ট্রাস্ট' : 'Security-by-Design & Trust'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl">
          {bn
            ? 'যাচাইযোগ্য নিরাপত্তা আর্কিটেকচার, সৎ কমপ্লায়েন্স রোডম্যাপ ও রেসপন্সিবল ডিসক্লোজার'
            : 'Verifiable Security Architecture, Honest Compliance Roadmap & Responsible Disclosure'}
        </h1>
        <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
          {bn
            ? 'GovShield AI-এ নিরাপত্তা কোনো পরবর্তীতে যুক্ত বৈশিষ্ট্য নয়—প্রতিটি সার্ভিস, ইভেন্ট চুক্তি ও AI পাইপলাইন STRIDE থ্রেট মডেলিং এবং স্বাধীন যাচাইয়ের মানদণ্ডে তৈরি হচ্ছে।'
            : 'Security is foundational across every GovShield AI service, event contract, and local AI pipeline—governed by STRIDE threat modeling and transparent, independently verified milestones.'}
        </p>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-6">
        <h2 className="text-2xl font-bold text-slate-100">
          {bn ? 'প্ল্যাটফর্ম সিকিউরিটি কন্ট্রোলসমূহ' : 'Platform Security Controls'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {securityControls.map((ctrl, idx) => (
            <div key={idx} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>0{idx + 1}</span>
              </div>
              <h3 className="text-base font-bold text-slate-100">{ctrl.title[locale]}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{ctrl.detail[locale]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-6">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-mono text-amber-400">
            {bn ? 'স্বচ্ছ কমপ্লায়েন্স রোডম্যাপ (অপ্রমাণিত সার্টিফিকেশন দাবি করা হয় না)' : 'Transparent Compliance Roadmap (Zero Unverified Certification Claims)'}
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
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-4">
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
      </section>
    </div>
  );
};

export const CompanyPage: React.FC<PageLocaleProps> = ({ locale }) => {
  const bn = locale === 'bn';

  return (
    <div className="divide-y divide-slate-800/80">
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-14 space-y-4">
        <div className="text-xs font-mono text-cyan-400">
          {bn ? 'কোম্পানি ও মিশন' : 'Company & Mission'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl">
          {bn
            ? 'ডিজিটাল সার্বভৌমত্বের জন্য বিশ্বমানের স্থানীয় সাইবার প্রতিরক্ষা প্রতিষ্ঠান'
            : 'Building a World-Class Sovereign Cybersecurity Organization'}
        </h1>
        <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
          {bn
            ? 'GovShield AI Technologies বাংলাদেশ থেকে গড়ে ওঠা একটি এন্টারপ্রাইজ সাইবারসিকিউরিটি টেকনোলজি কোম্পানি—যার লক্ষ্য ব্যাংক, সরকারি সংস্থা ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য নির্ভরযোগ্য, অন-প্রেমিস ও এয়ার-গ্যাপড স্বয়ংক্রিয় প্রতিরক্ষা নির্মাণ।'
            : 'GovShield AI Technologies is an enterprise cybersecurity technology company founded in Bangladesh to build sovereign, on-premises and air-gapped cyber defense for banks, government institutions, and critical infrastructure.'}
        </p>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <h2 className="text-2xl font-bold text-slate-100">
          {bn ? 'ফাউন্ডিং নেতৃত্ব ও গভর্নেন্স কাঠামো' : 'Founding Leadership & Governance Structure'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {LEADERSHIP_ROLES.map((leader, idx) => (
            <div key={idx} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
              <div className="text-xs font-mono text-cyan-400">0{idx + 1}</div>
              <h3 className="text-base font-bold text-slate-100">{leader.role[locale]}</h3>
              <p className="text-xs text-emerald-400">{leader.focus[locale]}</p>
              <p className="text-sm text-slate-300 leading-relaxed">{leader.summary[locale]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <h2 className="text-2xl font-bold text-slate-100">
          {bn ? 'ইঞ্জিনিয়ারিং নীতি ও নৈতিক মানদণ্ড' : 'Engineering Principles & Ethical Standards'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TRUST_PILLARS.map((pillar) => (
            <div key={pillar.index} className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-2">
              <div className="text-xs font-mono text-emerald-400">{pillar.index}</div>
              <h3 className="text-base font-bold text-slate-100">{pillar.title[locale]}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{pillar.description[locale]}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export const ContactPage: React.FC<PageLocaleProps> = ({ locale }) => {
  const bn = locale === 'bn';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <div className="space-y-3 max-w-3xl">
        <div className="text-xs font-mono text-cyan-400">
          {bn ? 'এন্টারপ্রাইজ যোগাযোগ ও কোটেশন' : 'Enterprise Contact & Custom Quote'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-100">
          {bn ? 'GovShield AI টিমের সঙ্গে যোগাযোগ করুন' : 'Connect with GovShield AI Technologies'}
        </h1>
        <p className="text-base text-slate-300 leading-relaxed">
          {bn
            ? 'কানেক্টেড অন-প্রেমিস বা এয়ার-গ্যাপড আর্কিটেকচার ব্রিফিং, অনুমোদিত PoC পাইলট, B2G/B2B লাইসেন্সিং বা রেসপন্সিবল ডিসক্লোজারের জন্য নিচের ফর্মটি ব্যবহার করুন।'
            : 'Use the secure inquiry form below to request an architecture briefing, authorized PoC pilot discussion, custom enterprise quote, or responsible disclosure channel.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <ContactForm locale={locale} />
        </div>

        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'সরাসরি যোগাযোগ চ্যানেল' : 'Direct Communication Channels'}
            </h2>
            <div className="space-y-2 text-sm text-slate-300">
              <div>
                <div className="text-xs text-slate-400">{bn ? 'এন্টারপ্রাইজ ও সাধারণ:' : 'Enterprise & General:'}</div>
                <div className="font-mono text-cyan-300">{SITE_BRAND.email}</div>
              </div>
              <div className="pt-2 border-t border-slate-800">
                <div className="text-xs text-slate-400">{bn ? 'রেসপন্সিবল ডিসক্লোজার:' : 'Responsible Disclosure:'}</div>
                <div className="font-mono text-emerald-400">{SITE_BRAND.securityEmail}</div>
              </div>
            </div>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-100">
              {bn ? 'এন্টারপ্রাইজ অনবোর্ডিং প্রক্রিয়া' : 'Enterprise Evaluation Process'}
            </h2>
            <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  {bn
                    ? '১. প্রাথমিক গোপনীয়তা (NDA) ও আর্কিটেকচার রিভিউ'
                    : '1. Mutual NDA & sovereign architecture discovery'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  {bn
                    ? '২. ডিপ্লয়মেন্ট প্রোফাইল নির্বাচন (কানেক্টেড বা এয়ার-গ্যাপড)'
                    : '2. Deployment profile scoping (Connected vs. Air-Gapped)'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  {bn
                    ? '৩. লিখিত অনুমোদন সাপেক্ষে নিয়ন্ত্রিত ল্যাব/পাইলট প্রস্তাবনা'
                    : '3. Controlled lab or authorized pilot proposal with measurable KPIs'}
                </span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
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
      <article className="max-w-[900px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2 pb-6 border-b border-slate-800">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'আইনি নথি · সর্বশেষ হালনাগাদ: ১২ ডিসেম্বর ২০২৬' : 'Legal Notice · Last Updated: 12 December 2026'}
          </div>
          <h1 className="text-3xl font-bold text-slate-100">
            {bn ? 'প্রাইভেসি পলিসি (Privacy Policy)' : 'Privacy Policy'}
          </h1>
        </div>

        <div className="space-y-6 text-sm sm:text-base text-slate-300 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? '১. ডেটা মিনিমাইজেশন ও শূন্য ট্র্যাকিং' : '1. Data Minimization & Zero Third-Party Tracking'}
            </h2>
            <p>
              {bn
                ? 'GovShield AI Technologies-এর কর্পোরেট ওয়েবসাইট কোনো থার্ড-পার্টি বিজ্ঞাপন ট্র্যাকার বা বাহ্যিক ফন্ট CDN ব্যবহার করে না। সকল ফন্ট ও অ্যাসেট সেলফ-হোস্টেড।'
                : 'The GovShield AI Technologies corporate website uses zero third-party advertising trackers and zero external runtime font CDNs. All typography assets are self-hosted.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? '২. কন্টাক্ট ফর্মের তথ্য ব্যবহার' : '2. Contact Form Information Handling'}
            </h2>
            <p>
              {bn
                ? 'যোগাযোগ ফর্মে প্রদত্ত নাম, প্রতিষ্ঠান, কর্পোরেট ইমেইল, বিষয় ও বার্তা শুধুমাত্র আপনার এন্টারপ্রাইজ অনুরোধের উত্তর দেওয়ার উদ্দেশ্যে ব্যবহৃত হয়। সার্ভার লগে অপ্রয়োজনীয় ব্যক্তিগত ডেটা সংরক্ষণ করা হয় না।'
                : 'Information submitted through the enterprise contact form (name, organization, corporate email, subject, and message) is used solely to respond to your inquiry. Server operational logs exclude raw message bodies and unnecessary personal data.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? '৩. যোগাযোগ ও ডেটা মুছে ফেলার অনুরোধ' : '3. Data Access & Deletion Requests'}
            </h2>
            <p>
              {bn
                ? `আপনার যোগাযোগ সংক্রান্ত তথ্য হালনাগাদ বা মুছে ফেলার জন্য ${SITE_BRAND.email}-এ ইমেইল করুন।`
                : `To request access to or deletion of any inquiry correspondence, contact ${SITE_BRAND.email}.`}
            </p>
          </section>
        </div>
      </article>
    );
  }

  return (
    <article className="max-w-[900px] mx-auto px-4 sm:px-6 py-14 space-y-8">
      <div className="space-y-2 pb-6 border-b border-slate-800">
        <div className="text-xs font-mono text-cyan-400">
          {bn ? 'আইনি নথি · সর্বশেষ হালনাগাদ: ১২ ডিসেম্বর ২০২৬' : 'Legal Notice · Last Updated: 12 December 2026'}
        </div>
        <h1 className="text-3xl font-bold text-slate-100">
          {bn ? 'ব্যবহারের শর্তাবলি (Terms of Service)' : 'Terms of Service'}
        </h1>
      </div>

      <div className="space-y-6 text-sm sm:text-base text-slate-300 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-100">
            {bn ? '১. তথ্যমূলক পরিধি ও স্বচ্ছতা' : '1. Informational Scope & Honest Representation'}
          </h2>
          <p>
            {bn
              ? 'এই ওয়েবসাইটে প্রদর্শিত আর্কিটেকচার, রোডম্যাপ ও পারফরম্যান্স টার্গেটসমূহ GovShield AI Technologies-এর প্রকৌশল স্পেসিফিকেশন উপস্থাপন করে। আনুষ্ঠানিক বাণিজ্যিক প্রতিশ্রুতি, SLA ও লাইসেন্সিং শর্তাবলি কেবল স্বাক্ষরিত এন্টারপ্রাইজ চুক্তির মাধ্যমেই প্রযোজ্য হয়।'
              : 'Architectural descriptions, roadmaps, and engineering targets presented on this website are informational specifications. Binding commercial deliverables, SLAs, and licensing terms are governed exclusively by executed enterprise agreements.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-100">
            {bn ? '২. গ্রহণযোগ্য ব্যবহার ও নিরাপত্তা সীমা' : '2. Acceptable Use & Security Boundaries'}
          </h2>
          <p>
            {bn
              ? 'লিখিত অনুমতি ছাড়া এই ওয়েবসাইট বা এর এন্ডপয়েন্টগুলোতে স্বয়ংক্রিয় স্ক্যানিং, স্প্যামিং বা ডিনায়াল-অফ-সার্ভিস প্রচেষ্টা নিষিদ্ধ। সম্ভাব্য নিরাপত্তা দুর্বলতা রেসপন্সিবল ডিসক্লোজার চ্যানেলে রিপোর্ট করা যাবে।'
              : 'Automated scraping, spam abuse, or unauthorized security testing against this website or its endpoints is prohibited. Suspected vulnerabilities may be reported responsibly via our disclosure policy.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-100">
            {bn ? '৩. মেধাস্বত্ব (Intellectual Property)' : '3. Intellectual Property'}
          </h2>
          <p>
            {bn
              ? 'GovShield AI Technologies নাম, ট্রেডমার্ক, আর্কিটেকচার ডকুমেন্টেশন ও ওয়েবসাইট কন্টেন্টের সর্বস্বত্ব সংরক্ষিত।'
              : 'All rights in the GovShield AI Technologies name, branding, technical documentation, and website materials are reserved.'}
          </p>
        </section>
      </div>
    </article>
  );
};
