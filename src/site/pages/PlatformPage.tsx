import React from 'react';
import { ArrowRight, Check, FileDown } from 'lucide-react';
import { CORE_MODULES, SiteLocale } from '../../localization/siteContent';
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

  return (
    <div>
      {/* Executive Page Header */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-4">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {bn ? 'প্ল্যাটফর্ম ওভারভিউ' : 'Platform Overview'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] max-w-3xl tracking-[-0.025em] text-balance">
            {bn
              ? 'এন্ডপয়েন্ট টেলিমেট্রি থেকে ফরেনসিক কাস্টডি—একটি মডুলার সাইবার প্রতিরক্ষা প্ল্যাটফর্ম'
              : 'From Endpoint Telemetry to Forensic Custody — One Modular Defense Platform'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'GovShield AI আটটি মডুলার আর্কিটেকচার কম্পোনেন্ট এবং চারটি পৃথক অপারেশনাল পোর্টালকে একত্রিত করে—সম্পূর্ণ অন-প্রেমিস ও এয়ার-গ্যাপড ডেটা রেসিডেন্সি বজায় রেখে।'
              : 'GovShield AI integrates eight modular defensive subsystems with four role-isolated operational portals while preserving complete on-premises and air-gapped data residency.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার ডাউনলোড (PDF)' : 'Download Architecture Whitepaper (PDF)'}</span>
            </a>
          </div>
        </div>
      </section>

      {/* Core Architectural Modules */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? '৮টি কোর প্ল্যাটফর্ম মডিউল' : 'Eight Core Platform Modules'}
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'স্তরবিন্যস্ত প্রতিরক্ষা ও গভর্নেন্স স্পেসিফিকেশন' : 'Layered Defense & Governance Specifications'}
          </h2>
        </div>

        <div className="space-y-5">
          {CORE_MODULES.map((mod) => (
            <article
              key={mod.id}
              className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="text-[var(--accent-primary)] font-semibold">{mod.name}</span>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--text-muted)] font-medium">{mod.stage[locale]}</span>
                </div>
                <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                  {mod.headline[locale]}
                </h3>
                <div className="text-xs font-mono text-[var(--text-muted)] pt-1">{mod.techLine}</div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
                  {mod.summary[locale]}
                </p>
                <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]">
                  {mod.capabilities.map((cap, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{cap[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Isolated Operational Workspaces */}
      <section className="bg-[var(--surface)] border-y border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'রোল-ভিত্তিক অপারেশনাল পোর্টাল' : 'Role-Isolated Operational Portals'}
              </div>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                {bn
                  ? 'পাবলিক ওয়েব থেকে সম্পূর্ণ বিচ্ছিন্ন চারটি অ্যাপ্লিকেশন অভিজ্ঞতা'
                  : 'Four Dedicated Workspaces Strictly Separated from Public Web'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/products`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'প্রোডাক্ট স্পেসিফিকেশন দেখুন' : 'Inspect All Products'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CORPORATE_PRODUCTS.map((prod) => (
              <div
                key={prod.slug}
                className="bg-[var(--surface-secondary)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="text-xs font-mono text-[var(--accent-primary)] font-medium">
                    {prod.category[locale]}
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
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] cursor-pointer"
                >
                  <span>{bn ? 'বিস্তারিত পড়ুন' : 'View details'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </SiteLink>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Layer Explorer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <div className="space-y-2">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'ইন্টারেক্টিভ লেয়ার এক্সপ্লোরার' : 'Interactive Layer Explorer'}
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'ডেটা প্রবাহ ও সিকিউরিটি বাউন্ডারি' : 'Data Flow & Security Boundaries'}
          </h2>
        </div>

        <ArchitectureExplorer locale={locale} showProfiles={false} />

        <div className="flex flex-wrap items-center gap-3 pt-4">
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
            className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            {bn ? 'প্ল্যাটফর্ম সক্ষমতাসমূহ দেখুন' : 'Explore Capabilities'}
          </SiteLink>
        </div>
      </section>
    </div>
  );
};
