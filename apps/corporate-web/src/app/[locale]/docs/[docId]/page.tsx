import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, Clock, FileCode2, ShieldCheck } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { SafeMarkdownView } from '@/components/sections/SafeMarkdownView';
import {
  PUBLIC_DOCS_CATALOG,
  PUBLIC_DOC_CATEGORY_LABELS,
  getPublicDocEntry,
  loadPublicDocById,
} from '@/lib/docsReader';
import { isValidLocale } from '@/lib/i18n';

interface PageProps {
  params: Promise<{ locale: string; docId: string }>;
}

export function generateStaticParams() {
  const params: Array<{ locale: string; docId: string }> = [];
  for (const locale of ['bn', 'en']) {
    for (const doc of PUBLIC_DOCS_CATALOG) {
      params.push({ locale, docId: doc.id });
    }
  }
  return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, docId } = await params;
  if (!isValidLocale(locale)) return {};
  const entry = getPublicDocEntry(docId);
  if (!entry) return {};
  const bn = locale === 'bn';
  return {
    title: `${bn ? entry.titleBn : entry.titleEn} — GovShield AI Docs`,
    description: bn ? entry.summaryBn : entry.summaryEn,
  };
}

export default async function CorporateDocDetailPage({ params }: PageProps) {
  const { locale, docId } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const doc = loadPublicDocById(docId);
  if (!doc) {
    notFound();
  }

  const bn = locale === 'bn';
  const catLabel = PUBLIC_DOC_CATEGORY_LABELS[doc.category];
  const currentIndex = PUBLIC_DOCS_CATALOG.findIndex((item) => item.id === doc.id);
  const prevDoc = currentIndex > 0 ? PUBLIC_DOCS_CATALOG[currentIndex - 1] : null;
  const nextDoc =
    currentIndex >= 0 && currentIndex < PUBLIC_DOCS_CATALOG.length - 1
      ? PUBLIC_DOCS_CATALOG[currentIndex + 1]
      : null;

  const relatedDocs = PUBLIC_DOCS_CATALOG.filter(
    (item) => item.category === doc.category && item.id !== doc.id
  ).slice(0, 4);

  const tocHeadings = doc.headings.filter((h) => h.level === 2 || h.level === 3).slice(0, 18);

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="py-10 sm:py-12 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <Link
              href={`/${locale}/docs`}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bn ? 'সব ডকুমেন্টেশন' : 'All Documentation'}</span>
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--accent-primary)] font-semibold">
              {bn ? catLabel.bn : catLabel.en}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-semibold text-[var(--text-primary)] tracking-[-0.025em] leading-[1.15] max-w-4xl">
            {bn ? doc.titleBn : doc.titleEn}
          </h1>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-[68ch] leading-relaxed">
            {bn ? doc.summaryBn : doc.summaryEn}
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              {doc.relativePath}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {bn ? `আনুমানিক ${doc.readTimeMin} মিনিট` : `~${doc.readTimeMin} min read`}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {doc.zoneScope}
            </span>
            <span>{doc.audience}</span>
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-14">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 xl:col-span-9 min-w-0">
              <div className="p-6 sm:p-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)]">
                <SafeMarkdownView content={doc.content} locale={locale} />
              </div>

              <nav
                aria-label={bn ? 'ডকুমেন্ট নেভিগেশন' : 'Document pagination'}
                className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                {prevDoc ? (
                  <Link
                    href={`/${locale}/docs/${prevDoc.id}`}
                    className="p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--border-strong)] transition-colors space-y-1"
                  >
                    <div className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] inline-flex items-center gap-1">
                      <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                      {bn ? 'পূর্ববর্তী ডকুমেন্ট' : 'Previous Document'}
                    </div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {bn ? prevDoc.titleBn : prevDoc.titleEn}
                    </div>
                  </Link>
                ) : (
                  <div />
                )}
                {nextDoc && (
                  <Link
                    href={`/${locale}/docs/${nextDoc.id}`}
                    className="p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] hover:border-[var(--border-strong)] transition-colors space-y-1 sm:text-right"
                  >
                    <div className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)] inline-flex items-center gap-1 sm:justify-end">
                      {bn ? 'পরবর্তী ডকুমেন্ট' : 'Next Document'}
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {bn ? nextDoc.titleBn : nextDoc.titleEn}
                    </div>
                  </Link>
                )}
              </nav>
            </div>

            <aside className="lg:col-span-4 xl:col-span-3 space-y-6">
              {tocHeadings.length > 0 && (
                <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] space-y-3 lg:sticky lg:top-24">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {bn ? 'এই পৃষ্ঠায়' : 'On This Page'}
                  </div>
                  <ul className="space-y-2 text-xs">
                    {tocHeadings.map((h, idx) => (
                      <li key={`${h.id}-${idx}`} className={h.level === 3 ? 'pl-3' : ''}>
                        <a
                          href={`#${h.id}`}
                          className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors leading-snug block"
                        >
                          {h.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {relatedDocs.length > 0 && (
                <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    {bn ? 'সম্পর্কিত ডকুমেন্ট' : 'Related Documents'}
                  </div>
                  <ul className="space-y-2.5">
                    {relatedDocs.map((rel) => (
                      <li key={rel.id}>
                        <Link
                          href={`/${locale}/docs/${rel.id}`}
                          className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors block leading-snug"
                        >
                          {bn ? rel.titleBn : rel.titleEn}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </Container>
      </section>
    </div>
  );
}
