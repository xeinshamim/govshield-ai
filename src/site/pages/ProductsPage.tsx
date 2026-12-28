import React from 'react';
import { ArrowRight, Check, Clock, Lock } from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';
import { CORPORATE_PRODUCTS, ProductSlug } from '../../localization/corporateCatalog';
import { ProductPreviewFrame } from '../components/ProductPreviewFrame';
import { SiteLink } from '../components/SiteLink';

interface ProductsPageProps {
  locale: SiteLocale;
  selectedSlug?: ProductSlug;
  onNavigate: (path: string) => void;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  locale,
  selectedSlug,
  onNavigate,
}) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  const activeProduct = selectedSlug
    ? CORPORATE_PRODUCTS.find((p) => p.slug === selectedSlug) ?? CORPORATE_PRODUCTS[0]
    : null;

  return (
    <div>
      {/* Executive Page Header */}
      <section className="bg-[var(--surface)] text-[var(--text-primary)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-5">
          <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
            {bn ? 'প্রোডাক্ট স্যুট · যাচাইকৃত ও পরিকল্পিত সক্ষমতা' : 'Product Suite · Verified & Planned Capabilities'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] max-w-3xl tracking-tight text-balance">
            {activeProduct
              ? activeProduct.name[locale]
              : bn
                ? 'চারটি সমন্বিত সাইবারসিকিউরিটি ওয়ার্কস্পেস—একটি অভিন্ন ডেটা ও গভর্নেন্স কোরে'
                : 'Four Integrated Cybersecurity Products on One Unified Governance Core'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-relaxed text-pretty">
            {activeProduct
              ? activeProduct.tagline[locale]
              : bn
                ? 'প্রতিটি প্রোডাক্ট পৃষ্ঠায় বর্তমানে কোডবেসে যাচাইকৃত সক্ষমতা এবং ভবিষ্যতের পরিকল্পিত মাইলস্টোন স্পষ্টভাবে পৃথক করে উপস্থাপন করা হয়েছে।'
                : 'Every product specification below transparently distinguishes verified capabilities implemented in the platform from planned engineering and audit milestones.'}
          </p>

          {/* Product Sub-Navigation Tabs — Neutral active surface + 2px Sovereign Emerald bar */}
          <div className="pt-2 flex flex-wrap items-center gap-2">
            <SiteLink
              href={`${prefix}/products`}
              onNavigate={onNavigate}
              aria-current={!activeProduct ? 'page' : undefined}
              className={`relative px-3.5 py-2 min-h-[40px] inline-flex items-center text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                !activeProduct
                  ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] border border-[var(--border-strong)]'
                  : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              {bn ? 'সব প্রোডাক্ট ওভারভিউ' : 'All Products'}
              {!activeProduct && (
                <span
                  aria-hidden="true"
                  className="absolute left-3 right-3 bottom-0 h-0.5 bg-[var(--accent-primary)] rounded-full"
                />
              )}
            </SiteLink>
            {CORPORATE_PRODUCTS.map((p) => {
              const isCurrent = activeProduct?.slug === p.slug;
              return (
                <SiteLink
                  key={p.slug}
                  href={`${prefix}/products/${p.slug}`}
                  onNavigate={onNavigate}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`relative px-3.5 py-2 min-h-[40px] inline-flex items-center text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    isCurrent
                      ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] border border-[var(--border-strong)]'
                      : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {p.name[locale]}
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="absolute left-3 right-3 bottom-0 h-0.5 bg-[var(--accent-primary)] rounded-full"
                    />
                  )}
                </SiteLink>
              );
            })}
          </div>
        </div>
      </section>

      {/* Detailed Single Product View OR Full 4-Product Deep Dive */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        {(activeProduct ? [activeProduct] : CORPORATE_PRODUCTS).map((product) => (
          <article
            key={product.slug}
            className="bg-[var(--surface)] border border-[var(--border-subtle)] gs-card-elevated rounded-lg p-6 sm:p-8 lg:p-10 space-y-8"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
                  {product.category[locale]}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
                  {product.name[locale]}
                </h2>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-[65ch] text-pretty">
                  {product.summary[locale]}
                </p>
                <div className="pt-2 text-xs text-[var(--text-muted)]">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    {bn ? 'লক্ষ্য ব্যবহারকারী: ' : 'Intended Operators: '}
                  </span>
                  <span>{product.audience[locale]}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <SiteLink
                    href={`${prefix}/demo`}
                    onNavigate={onNavigate}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </SiteLink>
                  <SiteLink
                    href={`${prefix}/sign-in`}
                    onNavigate={onNavigate}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>{bn ? 'অনুমোদিত সাইন ইন' : 'Authorized Sign In'}</span>
                  </SiteLink>
                </div>
              </div>

              <div className="lg:col-span-7">
                <ProductPreviewFrame
                  product={product}
                  locale={locale}
                  onExploreProduct={
                    activeProduct
                      ? undefined
                      : () => onNavigate(`${prefix}/products/${product.slug}`)
                  }
                />
              </div>
            </div>

            {/* Verified vs Planned Capabilities Split */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-[var(--border-subtle)]">
              <div className="space-y-3">
                <div className="text-xs font-mono font-semibold text-[var(--status-success)]">
                  {bn ? 'যাচাইকৃত বিদ্যমান সক্ষমতা (Verified in Platform)' : 'Verified Capabilities (Implemented)'}
                </div>
                <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                  {product.verifiedCapabilities.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-mono font-semibold text-[var(--status-warning)]">
                  {bn ? 'পরিকল্পিত ও আসন্ন মাইলস্টোন (Planned Roadmap)' : 'Planned Capabilities (Roadmap)'}
                </div>
                <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
                  {product.plannedCapabilities.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-[var(--status-warning)] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
