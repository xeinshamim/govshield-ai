import React, { useState } from 'react';
import { ArrowRight, Server } from 'lucide-react';
import {
  INDUSTRIES_LIST,
  SITE_BRAND,
  SiteLocale,
  TRUST_PILLARS,
} from '../../localization/siteContent';
import {
  CORPORATE_PRODUCTS,
  PLATFORM_CAPABILITIES,
  ProductSlug,
} from '../../localization/corporateCatalog';
import { ArchitectureExplorer } from '../components/ArchitectureExplorer';
import { LivePlatformStatusStrip } from '../components/LivePlatformStatusStrip';
import { ProductPreviewFrame } from '../components/ProductPreviewFrame';
import { SiteLink } from '../components/SiteLink';

interface HomePageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  const [heroImgError, setHeroImgError] = useState(false);
  const [selectedProductSlug, setSelectedProductSlug] = useState<ProductSlug>('soc-analyst-console');

  const activeProduct =
    CORPORATE_PRODUCTS.find((p) => p.slug === selectedProductSlug) ?? CORPORATE_PRODUCTS[0];

  const featuredCapabilities = PLATFORM_CAPABILITIES.slice(0, 2);
  const secondaryCapabilities = PLATFORM_CAPABILITIES.slice(2);

  return (
    <div className="min-w-0">
      {/* 1. Editorial Institutional Hero — Unobstructed Documentary Plate */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 lg:pt-24 pb-14 sm:pb-20 space-y-10 sm:space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-8 space-y-5">
              <p className="text-xs sm:text-sm font-medium text-[var(--accent-primary)]">
                {bn
                  ? 'অন-প্রেমিস ও এয়ার-গ্যাপড সার্বভৌম সাইবারসিকিউরিটি অবকাঠামো'
                  : 'On-Premises & Air-Gapped Sovereign Cybersecurity Infrastructure'}
              </p>

              <h1 className="text-[clamp(2.15rem,4.8vw,4.15rem)] font-semibold leading-[1.04] tracking-[-0.032em] text-[var(--text-primary)] text-balance">
                {SITE_BRAND.tagline[locale]}
              </h1>
            </div>

            <div className="lg:col-span-4 space-y-6 lg:pb-1">
              <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-[1.68] text-pretty">
                {SITE_BRAND.supportingStatement[locale]}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <SiteLink
                  href={`${prefix}/demo`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-[var(--radius-sm)] bg-[var(--text-primary)] text-[var(--background)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </SiteLink>
                <SiteLink
                  href={`${prefix}/platform`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 py-2.5 min-h-[44px] text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{bn ? 'প্ল্যাটফর্ম দেখুন' : 'Explore Platform'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </SiteLink>
              </div>
            </div>
          </div>

          {/* Unobstructed Documentary Photograph + Gallery Plate Caption Beneath */}
          <figure className="space-y-3">
            <div className="gs-dark-terminal relative w-full aspect-16/10 sm:aspect-16/9 lg:aspect-[21/9] rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-subtle)]">
              {!heroImgError ? (
                <img
                  src={SITE_BRAND.heroImage}
                  alt={
                    bn
                      ? 'GovShield AI জাতীয় সাইবার প্রতিরক্ষা প্রকৌশল অপারেশনস হল'
                      : 'GovShield AI sovereign cyber defense engineering operations facility'
                  }
                  width={1280}
                  height={720}
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[var(--code-header-bg)] text-stone-300">
                  <Server className="w-10 h-10 text-stone-400" aria-hidden="true" />
                  <span className="text-xs font-mono">GovShield AI Sovereign Operations</span>
                </div>
              )}
            </div>
            <figcaption className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                {bn
                  ? 'কানেক্টেড অন-প্রেমিস ও সম্পূর্ণ এয়ার-গ্যাপড সার্বভৌম ডিপ্লয়মেন্ট পরিবেশ'
                  : 'Connected On-Premises & Air-Gapped Sovereign Deployment Environment'}
              </span>
              <span className="font-mono text-[var(--text-secondary)]">
                {bn ? 'মানব-অনুমোদিত AI · ৪-আইস গভর্নেন্স' : 'Human-Authorized AI · Four-Eyes Governance'}
              </span>
            </figcaption>
          </figure>

          {/* Minimalist Horizontal Architecture Standards Strip */}
          <div className="pt-2 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-y-3 gap-x-6 text-xs text-[var(--text-secondary)] tabular-nums">
            <div className="space-y-0.5">
              <div className="font-mono text-[var(--text-muted)]">Telemetry</div>
              <div className="font-medium text-[var(--text-primary)]">
                {bn ? 'OCSF 1.1 নরমালাইজড' : 'OCSF 1.1 Normalized'}
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-mono text-[var(--text-muted)]">Detection</div>
              <div className="font-medium text-[var(--text-primary)]">
                {bn ? 'Sigma YAML ইঞ্জিন' : 'Sigma YAML Engine'}
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-mono text-[var(--text-muted)]">Audit Ledger</div>
              <div className="font-medium text-[var(--text-primary)]">
                {bn ? 'SHA-256 মারকেল WORM' : 'SHA-256 Merkle WORM'}
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-mono text-[var(--text-muted)]">Response</div>
              <div className="font-medium text-[var(--text-primary)]">
                {bn ? '৪-আইস ডুয়াল-কন্ট্রোল' : 'Four-Eyes Dual-Control'}
              </div>
            </div>
            <div className="space-y-0.5 col-span-2 sm:col-span-1">
              <div className="font-mono text-[var(--text-muted)]">Inference</div>
              <div className="font-medium text-[var(--text-primary)]">
                {bn ? 'লোকাল AI (vLLM / Ollama)' : 'Local AI (vLLM / Ollama)'}
              </div>
            </div>
          </div>

          <LivePlatformStatusStrip locale={locale} variant="surface" />
        </div>
      </section>

      {/* 2. Interactive Product Specimen Showcase */}
      <section className="bg-[var(--background)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28 space-y-10 sm:space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'সমন্বিত প্রোডাক্ট স্যুট' : 'Product Suite'}
              </div>
              <h2 className="text-2xl sm:text-[2.15rem] font-semibold text-[var(--text-primary)] leading-[1.14] tracking-[-0.025em] text-balance">
                {bn
                  ? 'অপারেশনস থেকে নির্বাহী গভর্নেন্স—চারটি বিশেষায়িত ওয়ার্কস্পেস'
                  : 'Four specialized workspaces across operations, forensics, detection, and governance'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/products`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সব প্রোডাক্ট দেখুন' : 'View all products'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          {/* Flush Underline Tab Bar */}
          <div
            role="tablist"
            aria-label={bn ? 'GovShield প্রোডাক্টসমূহ' : 'GovShield products'}
            className="border-b border-[var(--border-subtle)] flex overflow-x-auto gap-6 sm:gap-9 -mb-px"
          >
            {CORPORATE_PRODUCTS.map((prod, idx) => {
              const active = prod.slug === activeProduct.slug;
              return (
                <button
                  key={prod.slug}
                  id={`product-tab-${prod.slug}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`product-panel-${prod.slug}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setSelectedProductSlug(prod.slug)}
                  onKeyDown={(e) => {
                    let nextIdx: number | null = null;
                    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                      nextIdx = (idx + 1) % CORPORATE_PRODUCTS.length;
                    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                      nextIdx = (idx - 1 + CORPORATE_PRODUCTS.length) % CORPORATE_PRODUCTS.length;
                    } else if (e.key === 'Home') {
                      nextIdx = 0;
                    } else if (e.key === 'End') {
                      nextIdx = CORPORATE_PRODUCTS.length - 1;
                    }
                    if (nextIdx !== null) {
                      e.preventDefault();
                      const nextProd = CORPORATE_PRODUCTS[nextIdx];
                      setSelectedProductSlug(nextProd.slug);
                      document.getElementById(`product-tab-${nextProd.slug}`)?.focus();
                    }
                  }}
                  className={`relative pb-4 text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[44px] ${
                    active
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="block text-xs font-mono text-[var(--text-muted)]">
                    {prod.category[locale]}
                  </span>
                  <span className={`block text-sm mt-0.5 ${active ? 'font-semibold' : 'font-medium'}`}>
                    {prod.name[locale]}
                  </span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--accent-primary)]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Editorial Split + Interactive Live Software Specimen */}
          <div
            role="tabpanel"
            id={`product-panel-${activeProduct.slug}`}
            aria-labelledby={`product-tab-${activeProduct.slug}`}
            tabIndex={0}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start pt-2"
          >
            <div className="lg:col-span-5 space-y-6 min-w-0">
              <div className="space-y-3">
                <h3 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
                  {activeProduct.name[locale]}
                </h3>
                <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-[1.68] max-w-[60ch] text-pretty">
                  {activeProduct.summary[locale]}
                </p>
              </div>

              <div className="space-y-3 pt-5 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  {bn ? 'যাচাইকৃত মূল সক্ষমতা' : 'Verified capabilities'}
                </div>
                <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                  {activeProduct.verifiedCapabilities.map((cap, idx) => (
                    <li key={idx} className="flex items-baseline gap-2.5">
                      <span className="text-[var(--accent-primary)] shrink-0" aria-hidden="true">—</span>
                      <span>{cap[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <SiteLink
                  href={`${prefix}/products/${activeProduct.slug}`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-[var(--radius-sm)] bg-[var(--text-primary)] text-[var(--background)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>{bn ? 'সম্পূর্ণ স্পেসিফিকেশন' : 'Read Specification'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </SiteLink>
                <SiteLink
                  href={`${prefix}/demo`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center py-2 min-h-[44px] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {bn ? 'ডেমো নির্ধারণ করুন' : 'Schedule walkthrough'}
                </SiteLink>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <ProductPreviewFrame
                product={activeProduct}
                locale={locale}
                onExploreProduct={() => onNavigate(`${prefix}/products/${activeProduct.slug}`)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. High-Contrast Inverted Obsidian Showcase — Asymmetric Core Capabilities */}
      <section className="gs-dark-terminal border-b border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 space-y-14">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'প্রকৌশল সক্ষমতা' : 'Core Engineering Capabilities'}
              </div>
              <h2 className="text-2xl sm:text-[2.25rem] font-semibold text-stone-100 leading-[1.14] tracking-[-0.025em] text-balance">
                {bn
                  ? 'ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য নির্মিত আটটি প্রতিরক্ষা স্তম্ভ'
                  : 'Eight foundational capabilities engineered for sovereign resilience'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/capabilities`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-200 hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সক্ষমতা ম্যাট্রিক্স দেখুন' : 'Capabilities matrix'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          {/* Tier 1: Two Featured Lead Capabilities */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 border-t border-stone-800 pt-10">
            {featuredCapabilities.map((cap, idx) => (
              <article key={cap.id} className="space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="text-xs font-mono text-[var(--accent-primary)] tabular-nums">
                    {String(idx + 1).padStart(2, '0')} · {bn ? 'প্রধান স্তম্ভ' : 'Primary Pillar'}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-semibold text-stone-100 leading-snug tracking-[-0.015em]">
                    {cap.title[locale]}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-stone-300 leading-[1.7] max-w-[58ch] text-pretty">
                    {cap.summary[locale]}
                  </p>
                </div>
                <div className="pt-2">
                  <SiteLink
                    href={`${prefix}/products/${cap.relatedProduct}`}
                    onNavigate={onNavigate}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-200 hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    <span>{bn ? 'সংশ্লিষ্ট ওয়ার্কস্পেস দেখুন' : 'Inspect workspace'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </SiteLink>
                </div>
              </article>
            ))}
          </div>

          {/* Tier 2: Six Supporting Capabilities in Clean Hairline Ledger */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8 border-t border-stone-800 pt-10">
            {secondaryCapabilities.map((cap, idx) => (
              <article
                key={cap.id}
                className="flex flex-col justify-between space-y-4 pb-6 border-b border-stone-800/80"
              >
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-stone-400 tabular-nums">
                    {String(idx + 3).padStart(2, '0')}
                  </div>
                  <h3 className="text-base font-semibold text-stone-100 leading-snug">
                    {cap.title[locale]}
                  </h3>
                  <p className="text-sm text-stone-400 leading-[1.65] text-pretty">
                    {cap.summary[locale]}
                  </p>
                </div>
                <SiteLink
                  href={`${prefix}/products/${cap.relatedProduct}`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-300 hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  <span>{bn ? 'সংশ্লিষ্ট প্রোডাক্ট' : 'Related workspace'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </SiteLink>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Verified Architecture & Dual-Profile Deployment */}
      <section className="bg-[var(--background)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'ভেরিফায়েড আর্কিটেকচার' : 'Verified Architecture'}
              </div>
              <h2 className="text-2xl sm:text-[2.15rem] font-semibold text-[var(--text-primary)] leading-[1.14] tracking-[-0.025em] text-balance">
                {bn
                  ? 'এন্ডপয়েন্ট টেলিমেট্রি থেকে WORM অডিট ভল্ট পর্যন্ত স্তরবিন্যস্ত প্রতিরক্ষা'
                  : 'Layered defense from endpoint telemetry to immutable WORM storage'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/technology`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'টেকনোলজি ও ADR দেখুন' : 'Inspect stack & ADRs'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <ArchitectureExplorer locale={locale} showProfiles />
        </div>
      </section>

      {/* 5. Regulated Sectors — Asymmetric Sticky Editorial Index */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'ইন্ডাস্ট্রি ও খাতসমূহ' : 'Sectors & Mandate'}
              </div>
              <h2 className="text-2xl sm:text-[2rem] font-semibold text-[var(--text-primary)] leading-[1.16] tracking-[-0.025em] text-balance">
                {bn
                  ? 'নিয়ন্ত্রিত প্রতিষ্ঠান ও ক্রিটিক্যাল অবকাঠামোর জন্য নির্মিত'
                  : 'Built for regulated institutions and critical national infrastructure'}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-[1.68] text-pretty">
                {bn
                  ? 'মন্ত্রণালয়, কেন্দ্রীয় ব্যাংকিং ক্লিয়ারিং, টেলিকম ব্যাকবোন এবং প্যাসিভ OT/SCADA পরিবেশে ডেটা সার্বভৌমত্ব ও অডিটযোগ্যতা নিশ্চিত করতে নকশাকৃত।'
                  : 'Engineered for ministries, financial clearing networks, telecom backbones, and passive OT/SCADA facilities requiring verifiable data residency.'}
              </p>
              <div className="pt-2">
                <SiteLink
                  href={`${prefix}/industries`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{bn ? 'সব খাত দেখুন' : 'Explore all sectors'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </SiteLink>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-10">
              {INDUSTRIES_LIST.map((sector) => (
                <article
                  key={sector.id}
                  className="border-t border-[var(--border-default)] pt-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] leading-snug tracking-[-0.01em]">
                      {sector.title[locale]}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                      {sector.summary[locale]}
                    </p>
                  </div>
                  <ul className="space-y-1.5 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                    {sector.highlights.map((h, i) => (
                      <li key={i} className="flex items-baseline gap-2">
                        <span className="text-[var(--accent-primary)]" aria-hidden="true">—</span>
                        <span className="text-[var(--text-secondary)]">{h[locale]}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Security & Trust — Horizontal Engineering Ledger */}
      <section className="bg-[var(--background)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-medium text-[var(--accent-primary)]">
                {bn ? 'সিকিউরিটি ও ট্রাস্ট' : 'Security & Trust'}
              </div>
              <h2 className="text-2xl sm:text-[2.15rem] font-semibold text-[var(--text-primary)] leading-[1.14] tracking-[-0.025em] text-balance">
                {bn
                  ? 'অতিরঞ্জিত দাবি নয়—যাচাইযোগ্য নিরাপত্তা প্রকৌশল'
                  : 'Verifiable security controls without overstated claims'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/security`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সিকিউরিটি ও কমপ্লায়েন্স রোডম্যাপ' : 'Read Security & Trust'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <div className="border-y border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {TRUST_PILLARS.map((pillar, idx) => (
              <div
                key={pillar.index}
                className="py-7 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 items-baseline"
              >
                <div className="md:col-span-5 flex items-baseline gap-4">
                  <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
                    {pillar.title[locale]}
                  </h3>
                </div>
                <p className="md:col-span-7 text-sm text-[var(--text-secondary)] leading-[1.68] max-w-[65ch] text-pretty">
                  {pillar.description[locale]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Closing Institutional Evaluation Band */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-medium text-[var(--accent-primary)]">
              {bn ? 'এন্টারপ্রাইজ মূল্যায়ন ও আর্কিটেকচার ব্রিফিং' : 'Technical Evaluation & Briefing'}
            </p>
            <h2 className="text-2xl sm:text-[2.25rem] font-semibold text-[var(--text-primary)] leading-[1.14] tracking-[-0.025em] text-balance">
              {bn
                ? 'আপনার প্রতিষ্ঠানের নিরাপত্তা প্রয়োজনীয়তার সঙ্গে GovShield AI যাচাই করুন'
                : 'Evaluate GovShield AI against your operational security requirements'}
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.68] max-w-[60ch] text-pretty">
              {bn
                ? 'কানেক্টেড অন-প্রেমিস বা এয়ার-গ্যাপড আর্কিটেকচার রিভিউ, পাইলট স্কোপিং এবং প্রোডাক্ট ওয়াকথ্রুর জন্য আমাদের ইঞ্জিনিয়ারিং টিমের সঙ্গে কথা বলুন।'
                : 'Schedule a structured architecture walkthrough covering SOC operations, digital forensics, Sigma detection engineering, and on-premises deployment profiles.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <SiteLink
              href={`${prefix}/demo`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-[var(--radius-sm)] bg-[var(--text-primary)] text-[var(--background)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
            <SiteLink
              href={`${prefix}/contact`}
              onNavigate={onNavigate}
              className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-medium rounded-[var(--radius-sm)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {bn ? 'টিমের সঙ্গে যোগাযোগ' : 'Contact Engineering'}
            </SiteLink>
          </div>
        </div>
      </section>
    </div>
  );
};
