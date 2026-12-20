import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { LEADERSHIP_ROLES, TRUST_PILLARS } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'company');
}

export default async function CompanyPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  return (
    <div className="divide-y divide-[var(--border-subtle)]">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'কোম্পানি ও মিশন' : 'Company & Mission'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text-primary)] max-w-3xl leading-[1.15] text-balance">
            {bn
              ? 'ডিজিটাল সার্বভৌমত্বের জন্য বিশ্বমানের স্থানীয় সাইবার প্রতিরক্ষা প্রতিষ্ঠান'
              : 'Building a World-Class Sovereign Cybersecurity Organization'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[65ch] leading-[1.6] text-pretty">
            {bn
              ? 'GovShield AI Technologies বাংলাদেশ থেকে গড়ে ওঠা একটি এন্টারপ্রাইজ সাইবারসিকিউরিটি টেকনোলজি কোম্পানি—যার লক্ষ্য ব্যাংক, সরকারি সংস্থা ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য নির্ভরযোগ্য, সার্বভৌম, মানব-অনুমোদিত অন-প্রেমিস ও এয়ার-গ্যাপড সাইবার প্রতিরক্ষা নির্মাণ।'
              : 'GovShield AI Technologies is an enterprise cybersecurity technology company founded in Bangladesh to build sovereign, human-authorized on-premises and air-gapped cyber defense for banks, government institutions, and critical infrastructure.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'ফাউন্ডিং নেতৃত্ব ও গভর্নেন্স কাঠামো' : 'Founding Leadership & Governance Structure'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl bg-[var(--surface)] gs-card-elevated overflow-hidden">
            {LEADERSHIP_ROLES.map((leader, idx) => (
              <div key={idx} className="p-6 sm:p-7 space-y-3">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {leader.role[locale]}
                </h3>
                <p className="text-xs font-mono text-[var(--accent-primary)]">
                  {leader.focus[locale]}
                </p>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
                  {leader.summary[locale]}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">
            {bn ? 'ইঞ্জিনিয়ারিং নীতি ও নৈতিক মানদণ্ড' : 'Engineering Principles & Ethical Standards'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {TRUST_PILLARS.map((pillar) => (
              <div
                key={pillar.index}
                className="border-t border-[var(--border-subtle)] pt-5 space-y-2"
              >
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {pillar.title[locale]}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
                  {pillar.description[locale]}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </div>
  );
}
