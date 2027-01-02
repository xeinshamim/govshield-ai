import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, FileDown, ShieldCheck } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { CorporateDocsExplorer } from '@/components/sections/CorporateDocsExplorer';
import { PUBLIC_DOCS_CATALOG } from '@/lib/docsReader';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'docs');
}

export default async function CorporateDocsPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="py-16 sm:py-20 space-y-5">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5 text-[var(--accent-primary)] font-semibold">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              {bn ? 'পাবলিক টেকনিক্যাল ডকুমেন্টেশন পোর্টাল' : 'Public Technical Documentation Portal'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {bn
                ? `${PUBLIC_DOCS_CATALOG.length}টি যাচাইকৃত নথি (জোন Z1 পাবলিক স্কোপ)`
                : `${PUBLIC_DOCS_CATALOG.length} Verified Technical Documents (Zone Z1 Public Scope)`}
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'GovShield AI আর্কিটেকচার, অপারেটর গাইড, AI গভর্নেন্স ও ADR ডকুমেন্টেশন'
              : 'GovShield AI Architecture, Operator Guides, AI Governance & ADR Documentation.'}
          </h1>

          <p className="text-base text-[var(--text-secondary)] max-w-[66ch] leading-[1.65] text-pretty">
            {bn
              ? 'এই ডকুমেন্টেশন পোর্টালটি সিকিউরিটি আর্কিটেক্ট, SOC অপারেটর, DevSecOps ইঞ্জিনিয়ার এবং কমপ্লায়েন্স অডিটরদের জন্য সরাসরি রিপোজিটরি থেকে পাবলিক-সেফ কারিগরি ডকুমেন্টেশন প্রদর্শন করে। সংবেদনশীল অভ্যন্তরীণ রানবুক ও প্রিভিলেজড কমান্ড প্রক্রিয়া শুধুমাত্র অনুমোদিত কনসোল পোর্টালে সংরক্ষিত থাকে।'
              : 'Browse repository-backed public technical documentation for security architects, SOC operators, DevSecOps engineers, and compliance auditors. Restricted internal SOC runbooks and privileged command credentials remain isolated inside authenticated operational portals.'}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href="/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf"
              download="GovShield-AI-Architecture-Whitepaper.pdf"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bn ? 'আর্কিটেকচার হোয়াইটপেপার (PDF)' : 'Architecture Whitepaper (PDF)'}</span>
            </a>
            <Link
              href={`/${locale}/sign-in`}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors"
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{bn ? 'অপারেটর কনসোলে সাইন ইন' : 'Operator Console Sign In'}</span>
            </Link>
          </div>
        </Container>
      </section>

      <section className="py-14 sm:py-16">
        <Container>
          <CorporateDocsExplorer locale={locale} docs={PUBLIC_DOCS_CATALOG} />
        </Container>
      </section>
    </div>
  );
}
