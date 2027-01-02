import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Lock } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { CORPORATE_PRODUCTS } from '@/content/corporateCatalog';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'products');
}

export default async function ProductsPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="pt-14 sm:pt-18 space-y-6">
          <div className="space-y-4">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {bn ? 'প্রোডাক্ট স্যুট · যাচাইকৃত ও পরিকল্পিত সক্ষমতা' : 'Product Suite · Verified & Planned Capabilities'}
            </div>
            <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
              {bn
                ? 'চারটি সমন্বিত সাইবারসিকিউরিটি ওয়ার্কস্পেস—একটি অভিন্ন ডেটা ও গভর্নেন্স কোরে'
                : 'Four integrated cybersecurity workspaces on one governance core.'}
            </h1>
            <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
              {bn
                ? 'প্রতিটি প্রোডাক্ট পৃষ্ঠায় বর্তমানে কোডবেসে যাচাইকৃত সক্ষমতা এবং ভবিষ্যতের পরিকল্পিত মাইলস্টোন স্পষ্টভাবে পৃথক করে উপস্থাপন করা হয়েছে।'
                : 'Every product specification below transparently distinguishes verified capabilities implemented in the platform from planned engineering and audit milestones.'}
            </p>
          </div>

          <nav
            aria-label={bn ? 'প্রোডাক্ট নেভিগেশন' : 'Product navigation'}
            className="flex flex-wrap items-center gap-6 pt-4 border-t border-[var(--border-subtle)] -mb-px"
          >
            <Link
              href={`${prefix}/products`}
              aria-current="page"
              className="pb-3.5 text-sm font-medium border-b-2 border-[var(--text-primary)] text-[var(--text-primary)] whitespace-nowrap"
            >
              {bn ? 'সব প্রোডাক্ট ওভারভিউ' : 'All Products'}
            </Link>
            {CORPORATE_PRODUCTS.map((p) => (
              <Link
                key={p.slug}
                href={`${prefix}/products/${p.slug}`}
                className="pb-3.5 text-sm font-medium border-b-2 border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                {p.name[locale]}
              </Link>
            ))}
          </nav>
        </Container>
      </section>

      <section className="py-16">
        <Container className="divide-y divide-[var(--border-subtle)]">
          {CORPORATE_PRODUCTS.map((product, idx) => (
            <article key={product.slug} className="py-12 first:pt-0 last:pb-0 space-y-8">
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
                    <Link
                      href={`${prefix}/products/${product.slug}`}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors whitespace-nowrap"
                    >
                      <span>{bn ? 'বিস্তারিত স্পেসিফিকেশন' : 'Inspect Specification'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`${prefix}/sign-in`}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                      <span>{bn ? 'অনুমোদিত সাইন ইন' : 'Authorized Sign In'}</span>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
                  <div className="bg-[var(--surface)] p-6 space-y-3">
                    <div className="text-xs font-mono text-[var(--accent-primary)]">
                      {bn ? 'কোডবেসে বাস্তবায়িত ও যাচাইকৃত' : 'Implemented & Verified'}
                    </div>
                    <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-[1.6]">
                      {product.verifiedCapabilities.map((cap, cIdx) => (
                        <li key={cIdx} className="flex items-start gap-2.5">
                          <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                          <span>{cap[locale]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[var(--surface)] p-6 space-y-5 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="text-xs font-mono text-[var(--text-muted)]">
                        {bn ? 'রোডম্যাপ ও স্টেজিং মাইলস্টোন' : 'Planned Milestones'}
                      </div>
                      <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-[1.6]">
                        {product.plannedCapabilities.map((plan, pIdx) => (
                          <li key={pIdx} className="flex items-start gap-2.5">
                            <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                            <span>{plan[locale]}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] leading-relaxed">
                      {product.apiSurfaceNote[locale]}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </Container>
      </section>
    </div>
  );
}
