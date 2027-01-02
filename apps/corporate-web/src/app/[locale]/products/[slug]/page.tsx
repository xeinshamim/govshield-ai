import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Lock } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { CORPORATE_PRODUCTS } from '@/content/corporateCatalog';
import { isValidLocale } from '@/lib/i18n';
import { getSiteUrl } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export function generateStaticParams() {
  const locales = ['en', 'bn'];
  return locales.flatMap((locale) =>
    CORPORATE_PRODUCTS.map((product) => ({ locale, slug: product.slug })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isValidLocale(locale)) return {};
  const product = CORPORATE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) return {};
  const siteUrl = getSiteUrl();
  const title = `${product.name[locale]} — GovShield AI Technologies`;
  const description = product.tagline[locale];

  return {
    title,
    description,
    alternates: {
      canonical: `${siteUrl}/${locale}/products/${product.slug}`,
      languages: {
        bn: `${siteUrl}/bn/products/${product.slug}`,
        en: `${siteUrl}/en/products/${product.slug}`,
        'x-default': `${siteUrl}/en/products/${product.slug}`,
      },
    },
  };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }
  const product = CORPORATE_PRODUCTS.find((p) => p.slug === slug);
  if (!product) {
    notFound();
  }

  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="pt-14 sm:pt-18 space-y-6">
          <div className="space-y-4">
            <div className="text-xs font-mono text-[var(--text-muted)]">
              {product.index} · {product.category[locale]}
            </div>
            <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
              {product.name[locale]}
            </h1>
            <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
              {product.summary[locale]}
            </p>
          </div>

          <nav
            aria-label={bn ? 'প্রোডাক্ট নেভিগেশন' : 'Product navigation'}
            className="flex flex-wrap items-center gap-6 pt-4 border-t border-[var(--border-subtle)] -mb-px"
          >
            <Link
              href={`${prefix}/products`}
              className="pb-3.5 text-sm font-medium border-b-2 border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
            >
              {bn ? 'সব প্রোডাক্ট ওভারভিউ' : 'All Products'}
            </Link>
            {CORPORATE_PRODUCTS.map((p) => {
              const current = p.slug === product.slug;
              return (
                <Link
                  key={p.slug}
                  href={`${prefix}/products/${p.slug}`}
                  aria-current={current ? 'page' : undefined}
                  className={`pb-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    current
                      ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p.name[locale]}
                </Link>
              );
            })}
          </nav>
        </Container>
      </section>

      <section className="py-16">
        <Container className="space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
            {product.previewModules.map((mod, idx) => (
              <div key={idx} className="bg-[var(--surface)] p-6 space-y-2.5">
                <div className="text-xs font-mono text-[var(--accent-primary)]">{mod.tag}</div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  {mod.label[locale]}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {mod.detail[locale]}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
            <div className="bg-[var(--surface)] p-7 sm:p-8 space-y-4">
              <div className="text-xs font-mono text-[var(--accent-primary)]">
                {bn ? 'কোডবেসে বাস্তবায়িত ও যাচাইকৃত' : 'Verified Platform Capabilities'}
              </div>
              <ul className="space-y-3 text-sm text-[var(--text-secondary)] leading-[1.6]">
                {product.verifiedCapabilities.map((cap, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                    <span>{cap[locale]}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[var(--surface)] p-7 sm:p-8 space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  {bn ? 'পরিকল্পিত রোডম্যাপ ও স্টেজিং গেট' : 'Planned Engineering Milestones'}
                </div>
                <ul className="space-y-3 text-sm text-[var(--text-secondary)] leading-[1.6]">
                  {product.plannedCapabilities.map((plan, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                      <span>{plan[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
                <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  <strong className="text-[var(--text-primary)]">
                    {bn ? 'লক্ষ্য ব্যবহারকারী: ' : 'Intended Operators: '}
                  </strong>
                  {product.audience[locale]}
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {product.apiSurfaceNote[locale]}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href={`${prefix}/demo`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
                  >
                    <span>{bn ? 'ডেমো অনুরোধ করুন' : 'Request a Demo'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={`${prefix}/sign-in`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--background)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>{bn ? 'অনুমোদিত সাইন ইন' : 'Authorized Sign In'}</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
