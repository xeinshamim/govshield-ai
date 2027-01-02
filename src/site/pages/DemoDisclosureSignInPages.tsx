import React from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { SITE_BRAND, SiteLocale } from '../../localization/siteContent';
import { ContactForm } from '../components/ContactForm';

interface SupportingPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const DemoPage: React.FC<SupportingPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';

  const agendaItems = [
    {
      id: 'walkthrough',
      index: '01',
      label: { bn: 'পোর্টাল ওয়াকথ্রু', en: 'Portal Walkthrough' },
      title: { bn: 'চারটি সমন্বিত পোর্টাল ওয়াকথ্রু', en: 'Four-Portal Operational Walkthrough' },
      detail: {
        bn: 'SOC Analyst Console, AI Forensic Studio, AI Rule Builder এবং Executive CISO & Governance-এর বাস্তব ওয়ার্কফ্লো পর্যালোচনা।',
        en: 'Guided walkthrough across SOC Analyst Console, AI Forensic Studio, AI Rule Builder, and Executive CISO & Governance.',
      },
    },
    {
      id: 'architecture',
      index: '02',
      label: { bn: 'আর্কিটেকচার রিভিউ', en: 'Architecture Review' },
      title: { bn: 'অন-প্রেমিস ও এয়ার-গ্যাপড আর্কিটেকচার রিভিউ', en: 'On-Premises & Air-Gapped Architecture Review' },
      detail: {
        bn: 'আপনার ডেটা রেসিডেন্সি, আইডেন্টিটি (OIDC/MFA), WORM অডিট এবং নেটওয়ার্ক সেগমেন্টেশন চাহিদা যাচাই।',
        en: 'Review of data residency, OIDC/MFA identity integration, WORM audit storage, and network segmentation requirements.',
      },
    },
    {
      id: 'scoping',
      index: '03',
      label: { bn: 'পাইলট স্কোপিং', en: 'Pilot Scoping' },
      title: { bn: 'নিয়ন্ত্রিত ল্যাব / পাইলট স্কোপিং', en: 'Controlled Lab & Pilot Scoping' },
      detail: {
        bn: 'স্বচ্ছ সাফল্যের মানদণ্ড, নিরাপত্তা বাউন্ডারি এবং ৩০–৬০ দিনের পাইলট মূল্যায়ন পরিকল্পনা নির্ধারণ।',
        en: 'Define measurable evaluation criteria, authorization boundaries, and a controlled 30–60 day pilot plan.',
      },
    },
  ];

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'টেকনিক্যাল ডেমো ও মূল্যায়ন' : 'Technical Demo & Evaluation'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'আপনার সিকিউরিটি টিমের জন্য GovShield AI ডেমো নির্ধারণ করুন'
              : 'Request a tailored GovShield AI platform demonstration.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'কোনো বিক্রয় চমক নয়—আমাদের প্রকৌশলীদের সঙ্গে সরাসরি প্ল্যাটফর্মের যাচাইকৃত সক্ষমতা, আর্কিটেকচার ও ডিপ্লয়মেন্ট প্রোফাইল পর্যালোচনা করুন।'
              : 'Walk through verified platform capabilities, architecture boundaries, and on-premises or air-gapped deployment options directly with our engineering team.'}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-8">
            <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
              <div className="py-5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  {bn ? 'ডেমো সেশনে যা অন্তর্ভুক্ত থাকবে' : 'What the Technical Walkthrough Covers'}
                </h2>
              </div>
              {agendaItems.map((item) => (
                <div key={item.id} className="py-5 space-y-1.5">
                  <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    {item.index} · {item.label[locale]}
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                    {item.detail[locale]}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-2">
              <div className="text-xs font-mono text-[var(--text-muted)]">
                {bn ? 'ডেটা ও প্রাইভেসি অঙ্গীকার' : 'Evaluation Privacy Assurance'}
              </div>
              <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-[1.6]">
                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>
                    {bn
                      ? 'প্রাথমিক ডেমো সেশনে কোনো গ্রাহক টেলিমেট্রি বা প্রোডাকশন ডেটা প্রয়োজন হয় না।'
                      : 'No customer telemetry or production credentials are required for an initial demonstration.'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>
                    {bn
                      ? 'প্রতিটি পাইলট মূল্যায়ন লিখিত NDA ও অনুমোদিত স্কোপের অধীনে পরিচালিত হয়।'
                      : 'Pilot evaluations proceed strictly under mutual NDA and written scope authorization.'}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactForm
              locale={locale}
              initialTrack="pilot_poc"
              submitLabel={{ bn: 'ডেমো অনুরোধ পাঠান', en: 'Request a Demo' }}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      </section>
    </div>
  );
};

export const ResponsibleDisclosurePage: React.FC<SupportingPageProps> = ({
  locale,
  onNavigate,
}) => {
  const bn = locale === 'bn';

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'রেসপন্সিবল ডিসক্লোজার পলিসি' : 'Responsible Disclosure Policy'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'সমন্বিত নিরাপত্তা দুর্বলতা রিপোর্টিং ও নিরাপদ গবেষণা নীতিমালা'
              : 'Coordinated vulnerability reporting & security research guidelines.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'আমরা স্বাধীন নিরাপত্তা গবেষকদের দায়িত্বশীল প্রতিবেদনকে স্বাগত জানাই। আমাদের ওয়েব প্রোপার্টি বা সফটওয়্যার উপাদানে সম্ভাব্য নিরাপত্তা ঝুঁকি শনাক্ত করলে নিচের নির্দেশনা অনুসরণ করে রিপোর্ট করুন।'
              : 'We welcome responsible reports from independent security researchers. If you discover a potential vulnerability in our web properties or software components, please report it using the guidelines below.'}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            <div className="py-6 space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'অনুমোদিত গবেষণার নিয়ম' : 'Good-Faith Research Boundaries'}
              </h2>
              <ul className="space-y-3 text-sm text-[var(--text-secondary)] leading-[1.6]">
                <li className="flex items-start gap-3">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">01</span>
                  <span>
                    {bn
                      ? 'গ্রাহক বা অন্য ব্যবহারকারীর ডেটা অ্যাক্সেস, পরিবর্তন বা মুছে ফেলা থেকে বিরত থাকুন।'
                      : 'Never access, modify, or exfiltrate customer, agency, or other users’ data.'}
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">02</span>
                  <span>
                    {bn
                      ? 'ডিনায়াল-অফ-সার্ভিস (DoS), ভলিউমেট্রিক স্ট্রেস টেস্ট বা সোশ্যাল ইঞ্জিনিয়ারিং চালাবেন না।'
                      : 'Do not perform denial-of-service testing, automated volume floods, or social engineering.'}
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">03</span>
                  <span>
                    {bn
                      ? 'পুনরুৎপাদনের স্পষ্ট ধাপ, প্রভাবিত URL/কম্পোনেন্ট এবং প্রভাবের বিবরণ যুক্ত করুন।'
                      : 'Include clear reproduction steps, affected component or URL, and impact summary.'}
                  </span>
                </li>
              </ul>
            </div>

            <div className="py-5 text-xs space-y-1">
              <div className="text-[var(--text-muted)]">
                {bn ? 'ডিসক্লোজার ইমেইল চ্যানেল' : 'Direct Security Contact'}
              </div>
              <a
                href={`mailto:${SITE_BRAND.securityEmail}`}
                className="font-mono text-sm text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
              >
                {SITE_BRAND.securityEmail}
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactForm
              locale={locale}
              initialTrack="security_disclosure"
              submitLabel={{ bn: 'ডিসক্লোজার রিপোর্ট পাঠান', en: 'Submit Disclosure Report' }}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      </section>
    </div>
  );
};

export const SignInPage: React.FC<SupportingPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'সিকিউর অ্যাপ্লিকেশন গেটওয়ে · বিচ্ছিন্ন পরিবেশ' : 'Secure Application Gateway · Isolated Boundary'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn ? 'GovShield AI সিকিউর পোর্টালে সাইন ইন করুন' : 'Sign in to the GovShield AI secure platform.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'কর্পোরেট ওয়েবসাইট এবং অনুমোদিত অপারেশনাল অ্যাপ্লিকেশন সম্পূর্ণ পৃথক নিরাপত্তা বাউন্ডারিতে পরিচালিত হয়। আপনার নির্ধারিত রোল অনুযায়ী নিচের পোর্টালটি নির্বাচন করুন।'
              : 'The public corporate website is strictly isolated from authenticated security operations. Select your authorized workspace below to proceed to identity verification.'}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
          {/* Enterprise Console Gateway */}
          <article className="bg-[var(--surface)] p-8 sm:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <div className="text-xs font-mono text-[var(--text-muted)]">
                Z2 · Operational Workspace
              </div>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
                {bn ? 'এন্টারপ্রাইজ অপারেশনস কনসোল' : 'Enterprise Operations Console'}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                {bn
                  ? 'SOC Analyst Console, AI Forensic Studio, AI Rule Builder এবং Executive CISO & Governance পোর্টালের জন্য অনুমোদিত লগইন গেটওয়ে।'
                  : 'Authenticated sign-in gateway for SOC Analyst Console, AI Forensic Studio, AI Rule Builder, and Executive CISO & Governance portals.'}
              </p>
              <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>
                    {bn
                      ? 'সার্ভার-যাচাইকৃত সেশন ও রোল-ভিত্তিক প্রবেশাধিকার (RBAC)'
                      : 'Server-verified session authentication and RBAC portal access'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>
                    {bn
                      ? 'টেন্যান্ট-বিচ্ছিন্ন অ্যালার্ট, ফরেনসিক ও গভর্নেন্স ডেটা'
                      : 'Tenant-isolated alerts, forensic evidence, and governance data'}
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/console')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
            >
              <span>{bn ? 'Enterprise Console-এ সাইন ইন করুন' : 'Continue to Enterprise Console'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </article>

          {/* Privileged Command Portal Gateway */}
          <article className="bg-[var(--surface)] p-8 sm:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <div className="text-xs font-mono text-[var(--text-muted)]">
                Z4 · Privileged Governance
              </div>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
                {bn ? 'প্রিভিলেজড কমান্ড পোর্টাল' : 'Privileged Command Portal'}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                {bn
                  ? 'এক্সিকিউটিভ গভর্নেন্স, ৪-আইস অ্যাপ্রুভাল সেন্টার, রিস্ক রেজিস্টার এবং প্রিভিলেজড অপারেশনাল অ্যাডমিনিস্ট্রেটরদের জন্য পৃথক কমান্ড পোর্টাল।'
                  : 'Dedicated command and governance environment for privileged administrators, four-eyes approvals, risk oversight, and resilience operations.'}
              </p>
              <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>
                    {bn
                      ? 'প্রিভিলেজড অ্যাকশনের জন্য MFA স্টেপ-আপ ও প্ল্যাটফর্ম অ্যাডমিন যাচাই'
                      : 'Platform admin authorization and MFA step-up for privileged actions'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>
                    {bn
                      ? 'প্রতিটি প্রিভিলেজড অপারেশন WORM অডিট লেজারে সংরক্ষিত'
                      : 'Every privileged action recorded to immutable WORM audit logs'}
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/command')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-medium rounded-md border border-[var(--border-strong)] bg-[var(--background)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <span>{bn ? 'Command Portal-এ সাইন ইন করুন' : 'Continue to Command Portal'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </article>
        </div>

        {/* Documentation & Support Row */}
        <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'অ্যাক্সেস বা অনবোর্ডিং সহায়তা প্রয়োজন?' : 'Need Access Provisioning or Operator Documentation?'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? 'অ্যাকাউন্ট প্রভিশনিংয়ের জন্য আপনার প্রতিষ্ঠানের IAM অ্যাডমিনিস্ট্রেটরের সঙ্গে যোগাযোগ করুন অথবা অপারেটর ডকুমেন্টেশন দেখুন।'
                : 'Contact your organization IAM administrator for role assignment, or review the bilingual operator manual.'}
            </p>
          </div>
          <a
            href={`/${locale}/docs`}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigate(`/${locale}/docs`);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span>{bn ? 'ডকুমেন্টেশন দেখুন' : 'Open Documentation'}</span>
          </a>
        </div>
      </section>
    </div>
  );
};
