import React, { useState } from 'react';
import { ArrowRight, Check, Server, ShieldCheck } from 'lucide-react';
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

  return (
    <div>
      {/* 1. Sovereign Institutional Hero Band — Native Dark & Light Parity */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-5 gs-reveal">
              <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                {bn
                  ? 'এন্টারপ্রাইজ সাইবারসিকিউরিটি প্ল্যাটফর্ম · অন-প্রেমিস ও এয়ার-গ্যাপড'
                  : 'Enterprise Cybersecurity Platform · On-Premises & Air-Gapped'}
              </div>

              <h1 className="text-[clamp(2rem,3.6vw,3.25rem)] font-bold leading-[1.12] tracking-[-0.025em] text-[var(--text-primary)] text-balance">
                {SITE_BRAND.tagline[locale]}
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-[1.6] max-w-[62ch] text-pretty">
                {SITE_BRAND.supportingStatement[locale]}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <SiteLink
                  href={`${prefix}/demo`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </SiteLink>
                <SiteLink
                  href={`${prefix}/platform`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{bn ? 'প্ল্যাটফর্ম এক্সপ্লোর করুন' : 'Explore Platform'}</span>
                </SiteLink>
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <div className="gs-dark-terminal relative w-full aspect-16/9 lg:aspect-auto lg:h-full min-h-[300px] rounded-xl overflow-hidden border">
                {!heroImgError ? (
                  <img
                    src={SITE_BRAND.heroImage}
                    alt={
                      bn
                        ? 'GovShield AI সার্বভৌম সাইবার প্রতিরক্ষা আর্কিটেকচার ভিজ্যুয়াল'
                        : 'GovShield AI enterprise cybersecurity defense architecture visualization'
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
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-[var(--code-header-bg)] text-slate-300">
                    <Server className="w-10 h-10 text-emerald-400" aria-hidden="true" />
                    <span className="text-xs font-mono">GovShield AI Defense Architecture</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-200">
                  <span>{bn ? 'কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড' : 'Connected On-Premises & Air-Gapped'}</span>
                  <span className="text-emerald-400">
                    {bn ? 'মানব-অনুমোদিত AI ও ৪-আইস গভর্নেন্স' : 'Human-Authorized AI & Four-Eyes Governance'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Clean Unboxed Technical Baseline Strip */}
          <div className="mt-10 pt-7 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-y-3 gap-x-6 text-xs sm:text-sm text-[var(--text-secondary)] tabular-nums">
            <span>{bn ? 'OCSF 1.1 নরমালাইজড টেলিমেট্রি' : 'OCSF 1.1 Normalized Telemetry'}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)] hidden sm:inline">·</span>
            <span>{bn ? 'Sigma YAML ডিটেকশন ইঞ্জিন' : 'Sigma YAML Detection Engine'}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)] hidden sm:inline">·</span>
            <span>{bn ? 'SHA-256 মারকেল WORM অডিট' : 'SHA-256 Merkle WORM Audit'}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)] hidden sm:inline">·</span>
            <span>{bn ? '৪-আইস ডুয়াল-কন্ট্রোল SOAR' : 'Four-Eyes Dual-Control SOAR'}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)] hidden sm:inline">·</span>
            <span>{bn ? 'লোকাল AI (vLLM / Ollama)' : 'Local AI (vLLM / Ollama)'}</span>
          </div>

          <div className="mt-7">
            <LivePlatformStatusStrip locale={locale} variant="surface" />
          </div>
        </div>
      </section>

      {/* 2. Product Showcase (4 Integrated Portals) */}
      <section className="bg-[var(--background)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'সমন্বিত প্রোডাক্ট স্যুট' : 'Unified Product Suite'}
              </div>
              <h2 className="text-2xl sm:text-[1.75rem] font-semibold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
                {bn
                  ? 'নিরাপত্তা অপারেশন থেকে নির্বাহী গভর্নেন্স—চারটি বিশেষায়িত ওয়ার্কস্পেস'
                  : 'Four Specialized Workspaces Across Operations, Forensics, Detection & Governance'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/products`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সব প্রোডাক্ট দেখুন' : 'Explore All Products'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          {/* Interactive Product Selector — Neutral Active + 2px Emerald Indicator */}
          <div
            role="tablist"
            aria-label={bn ? 'GovShield প্রোডাক্টসমূহ' : 'GovShield products'}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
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
                  className={`relative text-left p-4 rounded-xl border transition-colors cursor-pointer min-h-[44px] ${
                    active
                      ? 'bg-[var(--nav-active-bg)] border-[var(--accent-primary)]/60 text-[var(--nav-active-text)]'
                      : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-secondary)]'
                  }`}
                >
                  <div className="text-xs font-mono text-[var(--accent-primary)] font-medium">
                    {prod.category[locale]}
                  </div>
                  <div className="text-sm font-semibold mt-1 text-[var(--text-primary)]">
                    {prod.name[locale]}
                  </div>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-4 right-4 h-0.5 rounded-full bg-[var(--accent-primary)]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Product Detail + Verified Module Schematic */}
          <div
            role="tabpanel"
            id={`product-panel-${activeProduct.slug}`}
            aria-labelledby={`product-tab-${activeProduct.slug}`}
            tabIndex={0}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8"
          >
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-2">
                <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                  {activeProduct.category[locale]}
                </div>
                <h3 className="text-2xl font-semibold text-[var(--text-primary)]">
                  {activeProduct.name[locale]}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
                  {activeProduct.summary[locale]}
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {bn ? 'যাচাইকৃত মূল সক্ষমতা' : 'Verified Capabilities'}
                </div>
                <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                  {activeProduct.verifiedCapabilities.map((cap, idx) => (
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

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <SiteLink
                  href={`${prefix}/products/${activeProduct.slug}`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{bn ? 'প্রোডাক্ট বিস্তারিত দেখুন' : 'Read Full Specification'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </SiteLink>
                <SiteLink
                  href={`${prefix}/demo`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {bn ? 'ডেমো নির্ধারণ করুন' : 'Schedule Demo'}
                </SiteLink>
              </div>
            </div>

            <div className="lg:col-span-7">
              <ProductPreviewFrame
                product={activeProduct}
                locale={locale}
                onExploreProduct={() => onNavigate(`${prefix}/products/${activeProduct.slug}`)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Eight Platform Capabilities */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'প্ল্যাটফর্ম সক্ষমতাসমূহ' : 'Platform Capabilities'}
              </div>
              <h2 className="text-2xl sm:text-[1.75rem] font-semibold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
                {bn
                  ? 'আধুনিক এন্টারপ্রাইজ ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য আটটি কোর প্রতিরক্ষা স্তম্ভ'
                  : 'Eight Core Capabilities Engineered for Resilient Cyber Operations'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/capabilities`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সক্ষমতা ম্যাট্রিক্স দেখুন' : 'View Capabilities Matrix'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-[var(--border-subtle)] rounded-xl overflow-hidden">
            {PLATFORM_CAPABILITIES.map((cap) => (
              <article
                key={cap.id}
                className="p-6 border-r border-b border-[var(--border-subtle)] bg-[var(--surface)] flex flex-col justify-between space-y-4 hover:bg-[var(--surface-secondary)] transition-colors"
              >
                <div className="space-y-2.5">
                  <h3 className="text-base font-semibold text-[var(--text-primary)] leading-snug">
                    {cap.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                    {cap.summary[locale]}
                  </p>
                </div>
                <SiteLink
                  href={`${prefix}/products/${cap.relatedProduct}`}
                  onNavigate={onNavigate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] cursor-pointer pt-2"
                >
                  <span>{bn ? 'সংশ্লিষ্ট প্রোডাক্ট' : 'Related product'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </SiteLink>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Verified High-Level Architecture */}
      <section className="bg-[var(--background)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'ভেরিফায়েড আর্কিটেকচার' : 'Verified High-Level Architecture'}
              </div>
              <h2 className="text-2xl sm:text-[1.75rem] font-semibold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
                {bn
                  ? 'এন্ডপয়েন্ট থেকে WORM অডিট ভল্ট পর্যন্ত স্তরবিন্যস্ত প্রতিরক্ষা ও ডুয়াল ডিপ্লয়মেন্ট'
                  : 'Layered Architecture from Endpoint Telemetry to WORM Audit Storage'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/technology`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'টেকনোলজি ও ADR দেখুন' : 'Inspect Stack & ADRs'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <ArchitectureExplorer locale={locale} showProfiles />
        </div>
      </section>

      {/* 5. Six Industries Served */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'ইন্ডাস্ট্রি ও খাতসমূহ' : 'Industries'}
              </div>
              <h2 className="text-2xl sm:text-[1.75rem] font-semibold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
                {bn
                  ? 'নিয়ন্ত্রিত এবং উচ্চ-নির্ভরযোগ্য খাতের জন্য নির্মিত সাইবার প্রতিরক্ষা'
                  : 'Designed for Regulated Institutions and Critical Infrastructure'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/industries`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সব খাত দেখুন' : 'Explore All Sectors'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {INDUSTRIES_LIST.map((sector) => (
              <article
                key={sector.id}
                className="bg-[var(--surface-secondary)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2.5">
                  <h3 className="text-lg font-semibold text-[var(--text-primary)] leading-snug">
                    {sector.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                    {sector.summary[locale]}
                  </p>
                </div>
                <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  {sector.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check
                        className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{h[locale]}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Security & Trust (Honest Verified Controls Only) */}
      <section className="bg-[var(--background)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                {bn ? 'সিকিউরিটি ও ট্রাস্ট' : 'Security & Trust'}
              </div>
              <h2 className="text-2xl sm:text-[1.75rem] font-semibold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
                {bn
                  ? 'অতিরঞ্জিত দাবি নয়—যাচাইযোগ্য নিরাপত্তা প্রকৌশল ও স্বচ্ছতা'
                  : 'Grounded in Verifiable Security Controls and Transparent Engineering'}
              </h2>
            </div>
            <SiteLink
              href={`${prefix}/security`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'সিকিউরিটি ও কমপ্লায়েন্স রোডম্যাপ' : 'Read Security & Trust'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {TRUST_PILLARS.map((pillar) => (
              <div
                key={pillar.index}
                className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-primary)] font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{bn ? 'যাচাইযোগ্য নীতি' : 'Verified Principle'}</span>
                </div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {pillar.title[locale]}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
                  {pillar.description[locale]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Final Institutional Evaluation CTA Section */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-t border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
              {bn ? 'এন্টারপ্রাইজ মূল্যায়ন ও ব্রিফিং' : 'Enterprise Evaluation & Architecture Briefing'}
            </div>
            <h2 className="text-2xl sm:text-[1.75rem] font-semibold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
              {bn
                ? 'আপনার প্রতিষ্ঠানের জন্য কাস্টমাইজড টেকনিক্যাল ডেমো নির্ধারণ করুন'
                : 'Evaluate GovShield AI Against Your Security Operations Requirements'}
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
              {bn
                ? 'কানেক্টেড অন-প্রেমিস বা এয়ার-গ্যাপড আর্কিটেকচার রিভিউ, পাইলট স্কোপিং এবং প্রোডাক্ট ওয়াকথ্রুর জন্য আমাদের ইঞ্জিনিয়ারিং টিমের সঙ্গে কথা বলুন।'
                : 'Connect with our engineering team for a structured walkthrough of SOC operations, digital forensics, Sigma detection engineering, and on-premises deployment profiles.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <SiteLink
              href={`${prefix}/demo`}
              onNavigate={onNavigate}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </SiteLink>
            <SiteLink
              href={`${prefix}/contact`}
              onNavigate={onNavigate}
              className="inline-flex items-center px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {bn ? 'টিমের সঙ্গে যোগাযোগ' : 'Contact Us'}
            </SiteLink>
          </div>
        </div>
      </section>
    </div>
  );
};
