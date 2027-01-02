import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { PLATFORM_CAPABILITIES } from '@/content/corporateCatalog';
import { THREAT_LANDSCAPE_ITEMS } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'capabilities');
}

export default async function CapabilitiesPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'প্ল্যাটফর্ম সক্ষমতা ম্যাট্রিক্স' : 'Platform Capabilities Matrix'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'সনাক্তকরণ থেকে ফরেনসিক প্রমাণ ও সাইবার রেজিলিয়েন্স পর্যন্ত আটটি কোর সক্ষমতা'
              : 'Eight core capabilities spanning detection, forensics, governance & resilience.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'প্রতিটি সক্ষমতা যাচাইযোগ্য ডেটা স্কিমা, সার্ভার-সাইড অথরাইজেশন এবং মানব-অনুমোদিত ওয়ার্কফ্লোর ওপর ভিত্তি করে নির্মিত।'
              : 'Each capability is engineered on normalized schemas, server-side access controls, and human-authorized workflows across on-premises and air-gapped estates.'}
          </p>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
            {PLATFORM_CAPABILITIES.map((cap, idx) => (
              <article
                key={cap.id}
                className="bg-[var(--surface)] p-7 sm:p-8 flex flex-col justify-between space-y-6"
              >
                <div className="space-y-3">
                  <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                  <h2 className="text-xl font-semibold text-[var(--text-primary)] tracking-[-0.015em]">
                    {cap.title[locale]}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.65] max-w-[62ch] text-pretty">
                    {cap.summary[locale]}
                  </p>
                </div>
                <div className="space-y-5 pt-5 border-t border-[var(--border-subtle)]">
                  <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                    {cap.highlights.map((h, hIdx) => (
                      <li key={hIdx} className="flex items-start gap-3">
                        <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                        <span>{h[locale]}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`${prefix}/products/${cap.relatedProduct}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    <span>{bn ? 'সংশ্লিষ্ট প্রোডাক্ট স্পেসিফিকেশন দেখুন' : 'Inspect related product'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-[var(--surface)] border-t border-[var(--border-subtle)] py-16 sm:py-20">
        <Container className="space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-medium text-[var(--accent-primary)]">
              {bn ? 'প্রতিরক্ষা আর্কিটেকচার বনাম হুমকি' : 'Defensive Architecture Against Key Threat Vectors'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] tracking-[-0.025em]">
              {bn ? 'চারটি উচ্চ-অগ্রাধিকার হুমকি পরিস্থিতি' : 'Four High-Priority Threat Scenarios'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
            {THREAT_LANDSCAPE_ITEMS.map((item) => (
              <article
                key={item.index}
                className="p-7 sm:p-8 space-y-4 bg-[var(--background)] flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    {item.index}
                  </div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {item.title[locale]}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                    {item.description[locale]}
                  </p>
                </div>
                <div className="pt-4 border-t border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)]">
                  {item.defense[locale]}
                </div>
              </article>
            ))}
          </div>

          <div className="pt-2">
            <Link
              href={`${prefix}/demo`}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <span>{bn ? 'টেকনিক্যাল ডেমো অনুরোধ করুন' : 'Request a Technical Demo'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}
