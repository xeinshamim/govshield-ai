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
    <div className="divide-y divide-slate-800/80">
      <section className="pt-12 pb-14">
        <Container className="space-y-4">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'কোম্পানি ও মিশন' : 'Company & Mission'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl leading-tight">
            {bn
              ? 'ডিজিটাল সার্বভৌমত্বের জন্য বিশ্বমানের স্থানীয় সাইবার প্রতিরক্ষা প্রতিষ্ঠান'
              : 'Building a World-Class Sovereign Cybersecurity Organization'}
          </h1>
          <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
            {bn
              ? 'GovShield AI Technologies বাংলাদেশ থেকে গড়ে ওঠা একটি এন্টারপ্রাইজ সাইবারসিকিউরিটি টেকনোলজি কোম্পানি—যার লক্ষ্য ব্যাংক, সরকারি সংস্থা ও ক্রিটিক্যাল ইনফ্রাস্ট্রাকচারের জন্য নির্ভরযোগ্য, অন-প্রেমিস ও এয়ার-গ্যাপড স্বয়ংক্রিয় প্রতিরক্ষা নির্মাণ।'
              : 'GovShield AI Technologies is an enterprise cybersecurity technology company founded in Bangladesh to build sovereign, on-premises and air-gapped cyber defense for banks, government institutions, and critical infrastructure.'}
          </p>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'ফাউন্ডিং নেতৃত্ব ও গভর্নেন্স কাঠামো' : 'Founding Leadership & Governance Structure'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800 border border-slate-800 rounded-lg bg-[#111827]/70 overflow-hidden">
            {LEADERSHIP_ROLES.map((leader, idx) => (
              <div key={idx} className="p-6 sm:p-7 space-y-3">
                <div className="text-xs font-mono text-cyan-400">0{idx + 1}</div>
                <h3 className="text-base font-bold text-slate-100">{leader.role[locale]}</h3>
                <p className="text-xs font-mono text-emerald-400">{leader.focus[locale]}</p>
                <p className="text-sm text-slate-300 leading-relaxed">{leader.summary[locale]}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-14">
        <Container className="space-y-8">
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'ইঞ্জিনিয়ারিং নীতি ও নৈতিক মানদণ্ড' : 'Engineering Principles & Ethical Standards'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {TRUST_PILLARS.map((pillar) => (
              <div key={pillar.index} className="border-t border-slate-800 pt-5 space-y-2">
                <div className="text-xs font-mono text-emerald-400">{pillar.index}</div>
                <h3 className="text-base font-bold text-slate-100">{pillar.title[locale]}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{pillar.description[locale]}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </div>
  );
}
