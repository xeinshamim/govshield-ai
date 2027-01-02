import React, { useState } from 'react';
import { ArrowRight, FileDown, ShieldCheck } from 'lucide-react';
import { CORE_MODULES, SITE_BRAND, SiteLocale } from '../../localization/siteContent';
import { CORPORATE_PRODUCTS } from '../../localization/corporateCatalog';
import { ArchitectureExplorer } from '../components/ArchitectureExplorer';
import { SiteLink } from '../components/SiteLink';

interface PlatformPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const PlatformPage: React.FC<PlatformPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const [plateError, setPlateError] = useState(false);

  return (
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-5">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                {bn ? 'প্ল্যাটফর্ম আর্কিটেকচার' : 'Platform Architecture'}
              </div>
              <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] tracking-[-0.03em] leading-[1.08] text-balance">
                {bn
                  ? 'এন্ডপয়েন্ট টেলিমেট্রি থেকে ফরেনসিক কাস্টডি—একটি মডুলার সাইবার প্রতিরক্ষা প্ল্যাটফর্ম'
                  : 'From endpoint telemetry to forensic custody — one modular defense platform.'}
              </h1>
              <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
                {bn
                  ? 'GovShield AI আটটি মডুলার আর্কিটেকচার কম্পোনেন্ট এবং চারটি পৃথক অপারেশনাল পোর্টালকে একত্রিত করে—সম্পূর্ণ অন-প্রেমিস ও এয়ার-গ্যাপড ডেটা রেসিডেন্সি বজায় রেখে।'
                  : 'GovShield AI integrates eight modular defensive subsystems with four role-isolated operational portals while preserving complete on-premises and air-gapped data residency.'}
              </p>
            </div>
            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <a
                href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
                download="GovShield-AI-Architecture-Whitepaper.pdf"
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
              >
                <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার (PDF)' : 'Architecture Whitepaper (PDF)'}</span>
              </a>
            </div>
          </div>

          <figure className="mt-12 border border-[var(--border-subtle)] bg-[var(--background)] overflow-hidden">
            <div className="gs-dark-terminal aspect-21/9 w-full overflow-hidden">
              {!plateError ? (
                <img
                  src={SITE_BRAND.forensicLabImage}
                  width={1280}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setPlateError(true)}
                  alt={
                    bn
                      ? 'GovShield AI সার্বভৌম ডিজিটাল ফরেনসিক ও আর্কিটেকচার ব্রিফিং কক্ষ'
                      : 'GovShield AI sovereign digital forensics and architecture briefing room'
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center gap-2 text-stone-400">
                  <ShieldCheck className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-mono">
                    {bn ? 'সার্বভৌম ফরেনসিক ব্রিফিং রুম' : 'Sovereign Forensic Briefing Room'}
                  </span>
                </div>
              )}
            </div>
            <figcaption className="px-5 py-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                {bn
                  ? 'রোল-বিচ্ছিন্ন অন-প্রেমিস অপারেশনাল ব্রিফিং ও প্রমাণ পর্যালোচনা পরিবেশ'
                  : 'Role-isolated on-premises briefing and forensic custody review environment'}
              </span>
              <span className="font-mono">Z1–Z4 · On-Premises</span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Core Architectural Modules — Editorial Ledger */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[var(--accent-primary)]">
            {bn ? '৮টি কোর প্ল্যাটফর্ম মডিউল' : 'Eight Core Platform Modules'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
            {bn ? 'স্তরবিন্যস্ত প্রতিরক্ষা ও গভর্নেন্স স্পেসিফিকেশন' : 'Layered Defense & Governance Specifications'}
          </h2>
        </div>

        <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
          {CORE_MODULES.map((mod, idx) => (
            <article
              key={mod.id}
              className="py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10"
            >
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  <span className="text-[var(--text-primary)] font-semibold">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span>{mod.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{mod.stage[locale]}</span>
                </div>
                <h3 className="text-xl font-semibold text-[var(--text-primary)] tracking-[-0.015em]">
                  {mod.headline[locale]}
                </h3>
                <div className="text-xs font-mono text-[var(--text-muted)] pt-1">{mod.techLine}</div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.65] max-w-[65ch] text-pretty">
                  {mod.summary[locale]}
                </p>
                <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
                  {mod.capabilities.map((cap, capIdx) => (
                    <li key={capIdx} className="flex items-start gap-3">
                      <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">
                        —
                      </span>
                      <span>{cap[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Isolated Operational Workspaces — Hairline Matrix */}
      <section className="bg-[var(--surface)] border-y border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'রোল-ভিত্তিক অপারেশনাল পোর্টাল' : 'Role-Isolated Operational Portals'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
                {bn
                  ? 'পাবলিক ওয়েব থেকে সম্পূর্ণ বিচ্ছিন্ন চারটি অ্যাপ্লিকেশন অভিজ্ঞতা'
                  : 'Four Dedicated Workspaces Strictly Separated from Public Web'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/products`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'প্রোডাক্ট স্পেসিফিকেশন দেখুন' : 'Inspect all products'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
            {CORPORATE_PRODUCTS.map((prod, idx) => (
              <div
                key={prod.slug}
                className="bg-[var(--surface)] p-6 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    <span>{prod.category[locale]}</span>
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {prod.name[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                    {prod.tagline[locale]}
                  </p>
                </div>
                <SiteLink
                  href={`${prefix}/products/${prod.slug}`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  <span>{bn ? 'বিস্তারিত পড়ুন' : 'View specification'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </SiteLink>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Layer Explorer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[var(--accent-primary)]">
            {bn ? 'ইন্টারেক্টিভ লেয়ার এক্সপ্লোরার' : 'Interactive Layer Explorer'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
            {bn ? 'ডেটা প্রবাহ ও সিকিউরিটি বাউন্ডারি' : 'Data Flow & Security Boundaries'}
          </h2>
        </div>

        <ArchitectureExplorer locale={locale} showProfiles={false} />

        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[var(--border-subtle)]">
          <SiteLink
            href={`${prefix}/demo`}
            onNavigate={onNavigate}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
          >
            <span>{bn ? 'ডেমো ও আর্কিটেকচার ব্রিফিং অনুরোধ' : 'Request Architecture Demo'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </SiteLink>
          <SiteLink
            href={`${prefix}/capabilities`}
            onNavigate={onNavigate}
            className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-medium rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {bn ? 'প্ল্যাটফর্ম সক্ষমতাসমূহ দেখুন' : 'Explore Capabilities'}
          </SiteLink>
        </div>
      </section>
    </div>
  );
};
