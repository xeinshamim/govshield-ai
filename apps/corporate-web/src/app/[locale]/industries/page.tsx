import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { INDUSTRIES_LIST } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'industries');
}

export default async function IndustriesPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'ইন্ডাস্ট্রি ও খাতভিত্তিক প্রতিরক্ষা' : 'Industries & Sector Briefs'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text-primary)] max-w-3xl leading-[1.15] text-balance">
            {bn
              ? 'বাংলাদেশের ব্যাংক, সরকারি সংস্থা ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য নির্মিত'
              : 'Purpose-Built for Banks, Government Agencies & Critical Infrastructure'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'প্রাথমিক বাজার বাংলাদেশ থেকে শুরু করে দক্ষিণ এশিয়া ও উপসাগরীয় অঞ্চলের নিয়ন্ত্রিত খাতগুলোতে সার্বভৌম সাইবার প্রতিরক্ষা পৌঁছে দিতে আমাদের প্রতিটি খাতভিত্তিক আর্কিটেকচার সাজানো হয়েছে।'
              : 'Starting with our primary market in Bangladesh and scaling deliberately to South Asia and the Gulf region after customer validation, GovShield AI addresses strict sector-specific defense mandates.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-6">
          {INDUSTRIES_LIST.map((sector) => (
            <article
              key={sector.id}
              className="bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-5 space-y-2.5">
                <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  {sector.id === 'banking'
                    ? bn
                      ? 'আর্থিক খাত'
                      : 'Financial Sector'
                    : sector.id === 'government'
                      ? bn
                        ? 'জাতীয় প্রশাসন'
                        : 'Public Sector'
                      : bn
                        ? 'ক্রিটিক্যাল অবকাঠামো'
                        : 'Critical Infrastructure'}
                </div>
                <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
                  {sector.title[locale]}
                </h2>
              </div>
              <div className="lg:col-span-7 space-y-4">
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
                  {sector.summary[locale]}
                </p>
                <ul className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-sm text-[var(--text-primary)]/90">
                  {sector.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{h[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-5">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'আঞ্চলিক বিস্তার নীতি' : 'Regional Expansion Discipline'}
          </div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)] text-balance">
            {bn
              ? 'বাংলাদেশে প্রমাণিত নির্ভরযোগ্যতা → দক্ষিণ এশিয়া ও উপসাগরীয় অঞ্চল'
              : 'Proven Reliability in Bangladesh → South Asia & Gulf Region'}
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'আমরা পণ্যের নির্ভরযোগ্যতা ও গ্রাহক ভ্যালিডেশনের আগে সম্প্রসারণকে অগ্রাধিকার দিই না। বাংলাদেশে অনুমোদিত পাইলট ও কমপ্লায়েন্স অর্জনের পর চ্যানেল পার্টনারদের মাধ্যমে নেপাল, শ্রীলঙ্কা ও উপসাগরীয় অঞ্চলে সম্প্রসারণ পরিকল্পিত।'
              : 'We never prioritize geographic expansion over product reliability and customer validation. Regional channel expansion to Nepal, Sri Lanka, and the Gulf follows verified pilots and compliance milestones.'}
          </p>
          <div className="pt-2">
            <Link
              href={`${prefix}/contact`}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              {bn ? 'খাতভিত্তিক পাইলট নিয়ে আলোচনা করুন' : 'Discuss a Sector Pilot'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}
