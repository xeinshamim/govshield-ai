import React, { useState } from 'react';
import { ArrowRight, Server } from 'lucide-react';
import {
  DEPLOYMENT_PROFILES,
  ENGAGEMENT_MODELS,
  SITE_BRAND,
  SiteLocale,
} from '../../localization/siteContent';
import { SiteLink } from '../components/SiteLink';

interface SolutionsPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const SolutionsPage: React.FC<SolutionsPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const [plateError, setPlateError] = useState(false);

  const comparisonRows = [
    {
      feature: { bn: 'অবকাঠামো ও ডেটাবেস', en: 'Infrastructure & Databases' },
      connected: { bn: 'গ্রাহক-নিয়ন্ত্রিত অন-প্রেমিস', en: 'Customer-controlled on-premises' },
      airgapped: { bn: 'ভৌতভাবে বিচ্ছিন্ন অন-প্রেমিস ভল্ট', en: 'Physically isolated on-premises vault' },
    },
    {
      feature: { bn: 'AI ইনফারেন্স (vLLM / Ollama)', en: 'AI Inference (vLLM / Ollama)' },
      connected: { bn: 'লোকাল ইনফারেন্স + ডিটারমিনিস্টিক ফলব্যাক', en: 'Local inference + deterministic fallback' },
      airgapped: { bn: 'সম্পূর্ণ অফলাইন লোকাল ইনফারেন্স', en: 'Offline local inference (no external API)' },
    },
    {
      feature: { bn: '৪-আইস ডুয়াল-কন্ট্রোল SOAR', en: 'Four-Eyes Dual-Control SOAR' },
      connected: { bn: 'রোল-ভিত্তিক ডুয়াল অপারেটর অনুমোদন', en: 'Role-enforced dual-operator authorization' },
      airgapped: { bn: 'অফলাইন টার্মিনাল ও হার্ডওয়্যার-MFA অনুমোদন', en: 'Offline terminal & hardware-MFA authorization' },
    },
    {
      feature: { bn: 'মারকেল WORM অডিট ও প্রমাণ ভল্ট', en: 'Merkle WORM Audit & Evidence Vault' },
      connected: { bn: 'লোকাল ও রেপ্লিকেটেড SHA-256 মারকেল চেইন', en: 'Local & replicated SHA-256 Merkle chain' },
      airgapped: { bn: 'আইসোলেটেড WORM লেজার ও অফলাইন প্রুফ এক্সপোর্ট', en: 'Isolated WORM ledger with offline proof export' },
    },
    {
      feature: { bn: 'ব্যাকআপ ও ডিজাস্টার রিকভারি (টার্গেট)', en: 'Backup & DR (Design Target)' },
      connected: { bn: 'RPO ≤ ১৫ মি., সাইনড লোকাল স্ন্যাপশট', en: 'RPO ≤ 15m target, signed local snapshots' },
      airgapped: { bn: 'RPO ≤ ১৫ মি., RTO ≤ ১ ঘণ্টা, অফলাইন ভল্ট', en: 'RPO ≤ 15m, RTO ≤ 1h target, offline vault' },
    },
    {
      feature: { bn: 'সফটওয়্যার আপডেট ও বান্ডল', en: 'Updates & Release Packaging' },
      connected: { bn: 'অনুমোদিত আউটবাউন্ড প্রক্সি পথে নিয়ন্ত্রিত আপডেট', en: 'Controlled updates via approved outbound egress' },
      airgapped: { bn: 'cosign সাইনড অফলাইন বান্ডল ও Syft SBOM', en: 'cosign-signed offline bundles + Syft SBOM' },
    },
    {
      feature: { bn: 'লাইসেন্স ভেরিফিকেশন', en: 'License Verification' },
      connected: { bn: 'কনফিগারেবল অন-প্রেমিস যাচাই', en: 'Configurable on-premises verification' },
      airgapped: { bn: 'ক্রিপ্টোগ্রাফিক অফলাইন লাইসেন্স যাচাই', en: 'Cryptographic offline license verification' },
    },
    {
      feature: { bn: 'ইগ্রেস ও টেলিমেট্রি নীতি', en: 'Outbound Egress & Telemetry' },
      connected: { bn: 'অপশনাল থ্রেট ফিড · অপ্ট-ইন নীতি', en: 'Optional threat feeds · strictly opt-in' },
      airgapped: { bn: 'শূন্য বাধ্যতামূলক আউটবাউন্ড সংযোগ', en: 'Zero mandatory outbound connections' },
    },
  ];

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'সলিউশন ও ডুয়াল ডিপ্লয়মেন্ট' : 'Solutions & Dual Deployment Architecture'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'একই প্রোডাক্ট কোডবেসে কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড সলিউশন'
              : 'Connected on-premises & air-gapped solutions from one codebase.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'নিয়ন্ত্রিত আর্থিক ও সরকারি নেটওয়ার্কের জন্য দুটি আনুষ্ঠানিক ডিপ্লয়মেন্ট প্রোফাইল, কাঠামোবদ্ধ পাইলট মূল্যায়ন এবং স্বচ্ছ এন্টারপ্রাইজ এনগেজমেন্ট মডেল।'
              : 'Two formal deployment profiles, structured pilot evaluation pathways, and transparent enterprise engagement models built for regulated networks.'}
          </p>
          <figure className="pt-8">
            <div className="border border-[var(--border-subtle)] bg-[var(--background)] overflow-hidden">
              <div className="gs-dark-terminal aspect-21/9 w-full overflow-hidden">
                {!plateError ? (
                  <img
                    src={SITE_BRAND.gridInfrastructureImage}
                    width={1280}
                    height={720}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setPlateError(true)}
                    alt={
                      bn
                        ? 'জাতীয় বিদ্যুৎ গ্রিড ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার কন্ট্রোল ভবন'
                        : 'National power grid and critical infrastructure control facility'
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center gap-2 text-stone-400">
                    <Server className="w-6 h-6 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-mono">
                      {bn ? 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার প্রোফাইল' : 'Critical Infrastructure Profile'}
                    </span>
                  </div>
                )}
              </div>
              <figcaption className="px-5 py-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>
                  {bn
                    ? 'বিদ্যুৎ, জ্বালানি, টেলিকম ও ব্যাংকিং নেটওয়ার্কে প্যাসিভ ও এয়ার-গ্যাপড ডিপ্লয়মেন্ট'
                    : 'Passive OT/SCADA and air-gapped deployments engineered for grid, telecom, and banking operators'}
                </span>
                <span className="font-mono">Connected · Air-Gapped</span>
              </figcaption>
            </div>
          </figure>
        </div>
      </section>

      {/* Deployment Profiles & Comparison Ledger */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
          <article className="bg-[var(--surface)] p-8 sm:p-10 space-y-5">
            <div className="text-xs font-medium text-[var(--accent-primary)]">
              {DEPLOYMENT_PROFILES.connected.tag[locale]}
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
              {DEPLOYMENT_PROFILES.connected.title[locale]}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
              {DEPLOYMENT_PROFILES.connected.subtitle[locale]}
            </p>
            <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
              {DEPLOYMENT_PROFILES.connected.points.map((pt, pIdx) => (
                <li key={pIdx} className="flex items-start gap-3">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>{pt[locale]}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="bg-[var(--surface)] p-8 sm:p-10 space-y-5">
            <div className="text-xs font-medium text-[var(--accent-primary)]">
              {DEPLOYMENT_PROFILES.airgapped.tag[locale]}
            </div>
            <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
              {DEPLOYMENT_PROFILES.airgapped.title[locale]}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
              {DEPLOYMENT_PROFILES.airgapped.subtitle[locale]}
            </p>
            <ul className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
              {DEPLOYMENT_PROFILES.airgapped.points.map((pt, pIdx) => (
                <li key={pIdx} className="flex items-start gap-3">
                  <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                  <span>{pt[locale]}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

        {/* Comparison Table */}
        <div className="border border-[var(--border-subtle)] bg-[var(--surface)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-subtle)]">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {bn ? 'প্রোফাইল A বনাম প্রোফাইল B তুলনা' : 'Profile A vs. Profile B Specification Comparison'}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                  <th scope="col" className="py-3.5 px-6 font-medium">{bn ? 'বৈশিষ্ট্য' : 'Capability'}</th>
                  <th scope="col" className="py-3.5 px-6 font-medium">{bn ? 'কানেক্টেড অন-প্রেমিস' : 'Connected On-Premises'}</th>
                  <th scope="col" className="py-3.5 px-6 font-medium">{bn ? 'এয়ার-গ্যাপড অন-প্রেমিস' : 'Air-Gapped On-Premises'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {comparisonRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[var(--background)]/60 transition-colors">
                    <td className="py-3.5 px-6 font-medium text-[var(--text-primary)]">{row.feature[locale]}</td>
                    <td className="py-3.5 px-6 text-[var(--text-secondary)]">{row.connected[locale]}</td>
                    <td className="py-3.5 px-6 text-[var(--text-primary)]">{row.airgapped[locale]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Controlled Pilot Evaluation */}
      <section className="bg-[var(--surface)] border-y border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-medium text-[var(--accent-primary)]">
              {bn ? 'নিয়ন্ত্রিত পাইলট কাঠামো' : 'Controlled Pilot Methodology'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
              {bn ? 'ধাপে ধাপে ল্যাব-টু-পাইলট ভ্যালিডেশন' : 'Phased Lab-to-Pilot Validation'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
            <div className="bg-[var(--background)] p-8 space-y-3">
              <div className="text-xs font-mono text-[var(--text-muted)]">
                {bn ? 'এন্টারপ্রাইজ ও ব্যাংকিং পাইলট · ৩০–৬০ দিন' : 'Enterprise & Financial Pilot · 30–60 Days'}
              </div>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {bn ? 'আইসোলেটেড ল্যাব → নন-ক্রিটিক্যাল সাবসেট PoC' : 'Isolated Lab → Non-Critical Subset PoC'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                {bn
                  ? 'পারস্পরিক NDA ও ডেটা গভর্নেন্স চুক্তির আওতায় প্রথমে আইসোলেটেড ল্যাব এবং পরে নন-ক্রিটিক্যাল সাবসেটে ডিটেকশন নির্ভুলতা, ফলস-পজিটিভ রেট ও এজেন্ট ওভারহেড যাচাই করা হয়।'
                  : 'Executed under mutual NDA and data governance agreements starting in an isolated lab before validating detection precision, alert noise, and agent overhead on a non-critical subset.'}
              </p>
            </div>

            <div className="bg-[var(--background)] p-8 space-y-3">
              <div className="text-xs font-mono text-[var(--text-muted)]">
                {bn ? 'পাবলিক সেক্টর ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচার' : 'Public Sector & Critical Infrastructure'}
              </div>
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                {bn ? 'লিখিত অনুমোদন ও নিয়ন্ত্রিত অন-সাইট মূল্যায়ন' : 'Written Authorization & Controlled On-Site Evaluation'}
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                {bn
                  ? 'লিখিত অনুমোদন ও নির্ধারিত স্কোপের ভিত্তিতে অন-সাইট ইনস্টলেশন, এজেন্সি-হোস্টেড স্যান্ডবক্সে বাস্তব এন্ডপয়েন্ট টেলিমেট্রি ভ্যালিডেশন এবং যৌথ ইনসিডেন্ট-রেসপন্স ড্রিল সম্পন্ন হয়।'
                  : 'Conducted strictly under written authorization and approved deployment scope with controlled on-site setup, agency-hosted sandbox validation using real endpoint telemetry, and joint IR validation.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Commercial Engagement Models */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[var(--accent-primary)]">
            {bn ? 'এন্টারপ্রাইজ এনগেজমেন্ট' : 'Enterprise Engagement'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
            {bn ? 'লাইসেন্সিং ও সাপোর্ট কাঠামো' : 'Licensing & Support Models'}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
          {ENGAGEMENT_MODELS.map((m, idx) => (
            <div
              key={m.id}
              className="bg-[var(--surface)] p-7 sm:p-8 flex flex-col justify-between space-y-8"
            >
              <div className="space-y-4">
                <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  {String(idx + 1).padStart(2, '0')} · {m.audience[locale]}
                </div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  {m.title[locale]}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {m.description[locale]}
                </p>
                <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  {m.includes.map((inc, incIdx) => (
                    <li key={incIdx} className="flex items-start gap-2.5">
                      <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                      <span>{inc[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <SiteLink
                href={`${prefix}/demo`}
                onNavigate={onNavigate}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 min-h-[44px] text-xs font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--background)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <span>{bn ? 'ডেমো ও কোটেশন আলোচনা' : 'Request Scoping & Demo'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </SiteLink>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
