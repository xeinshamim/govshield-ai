import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FileDown } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { ResourcesFilterGrid } from '@/components/sections/ResourcesFilterGrid';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'resources');
}

export default async function ResourcesPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'রিসোর্স ও ইঞ্জিনিয়ারিং নথি' : 'Resources & Engineering Documentation'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'আর্কিটেকচার ব্রিফ, ডিপ্লয়মেন্ট গাইড এবং সিকিউরিটি ডকুমেন্টেশন'
              : 'Architecture briefs, deployment guides & security documentation.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'সিকিউরিটি আর্কিটেক্ট, SOC লিড এবং অডিটরদের জন্য GovShield AI-এর যাচাইযোগ্য কারিগরি ডকুমেন্টেশন, ডিপ্লয়মেন্ট প্রোফাইল এবং অপারেটর ম্যানুয়াল।'
              : 'Technical documentation, deployment comparisons, Sigma governance notes, and operator guides for security architects, SOC leads, and compliance reviewers.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার (PDF)' : 'Architecture Whitepaper (PDF)'}</span>
            </a>
            <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {bn ? 'v2.0 · ৬ পৃষ্ঠা · পাবলিক রেফারেন্স' : 'v2.0 · 6 Pages · Public Reference'}
            </span>
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <ResourcesFilterGrid locale={locale} />
        </Container>
      </section>
    </div>
  );
}
