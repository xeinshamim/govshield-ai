import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';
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
    <div className="bg-[var(--background)]">
      {/* Editorial Page Header */}
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20 space-y-6">
          <div className="space-y-5">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {bn ? 'প্রোডাক্ট স্যুট · যাচাইকৃত ও পরিকল্পিত সক্ষমতা' : 'Product Suite · Verified & Planned Capabilities'}
            </div>
            <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
              {activeProduct
                ? activeProduct.name[locale]
                : bn
                  ? 'চারটি সমন্বিত সাইবারসিকিউরিটি ওয়ার্কস্পেস—একটি অভিন্ন ডেটা ও গভর্নেন্স কোরে'
                  : 'Four integrated cybersecurity workspaces on one governance core.'}
            </h1>
            <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
              {activeProduct
                ? activeProduct.tagline[locale]
                : bn
                  ? 'প্রতিটি প্রোডাক্ট পৃষ্ঠায় বর্তমানে কোডবেসে যাচাইকৃত সক্ষমতা এবং ভবিষ্যতের পরিকল্পিত মাইলস্টোন স্পষ্টভাবে পৃথক করে উপস্থাপন করা হয়েছে।'
                  : 'Every product specification below transparently distinguishes verified capabilities implemented in the platform from planned engineering and audit milestones.'}
            </p>
          </div>

          {/* Product Sub-Navigation — Clean Underline Tabs */}
          <nav
            aria-label={bn ? 'প্রোডাক্ট নেভিগেশন' : 'Product navigation'}
            className="flex flex-wrap items-center gap-6 pt-4 border-t border-[var(--border-subtle)] -mb-px"
          >
            <SiteLink
              href={`${prefix}/products`}
              onNavigate={onNavigate}
              aria-current={!activeProduct ? 'page' : undefined}
              className={`pb-3.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                !activeProduct
                  ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {bn ? 'সব প্রোডাক্ট ওভারভিউ' : 'All Products'}
            </SiteLink>
            {CORPORATE_PRODUCTS.map((p) => {
              const isCurrent = activeProduct?.slug === p.slug;
              return (
                <SiteLink
                  key={p.slug}
                  href={`${prefix}/products/${p.slug}`}
                  onNavigate={onNavigate}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`pb-3.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    isCurrent
                      ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p.name[locale]}
                </SiteLink>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Detailed Single Product View OR Full 4-Product Deep Dive */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="divide-y divide-[var(--border-subtle)]">
          {(activeProduct ? [activeProduct] : CORPORATE_PRODUCTS).map((product, idx) => (
            <article key={product.slug} className="py-12 first:pt-0 last:pb-0 space-y-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    {String(idx + 1).padStart(2, '0')} · {product.category[locale]}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
                    {product.name[locale]}
                  </h2>
                  <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.65] max-w-[64ch] text-pretty">
                    {product.summary[locale]}
                  </p>
                  <div className="pt-2 text-xs text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-primary)]">
                      {bn ? 'লক্ষ্য ব্যবহারকারী: ' : 'Intended Operators: '}
                    </span>
                    <span>{product.audience[locale]}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-3">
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
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-[var(--border-subtle)]">
                <div className="space-y-3">
                  <div className="text-xs font-mono text-[var(--status-success)]">
                    {bn ? 'যাচাইকৃত বিদ্যমান সক্ষমতা (Verified in Platform)' : 'Verified Capabilities (Implemented)'}
                  </div>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    {product.verifiedCapabilities.map((item, cIdx) => (
                      <li key={cIdx} className="flex items-start gap-3">
                        <span className="text-[var(--status-success)] font-mono shrink-0" aria-hidden="true">—</span>
                        <span>{item[locale]}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-mono text-[var(--status-warning)]">
                    {bn ? 'পরিকল্পিত ও আসন্ন মাইলস্টোন (Planned Roadmap)' : 'Planned Capabilities (Roadmap)'}
                  </div>
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    {product.plannedCapabilities.map((item, pIdx) => (
                      <li key={pIdx} className="flex items-start gap-3">
                        <span className="text-[var(--status-warning)] font-mono shrink-0" aria-hidden="true">·</span>
                        <span>{item[locale]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
