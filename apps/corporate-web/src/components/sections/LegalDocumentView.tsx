import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { SITE_BRAND } from '@/content/siteContent';
import type { SiteLocale } from '@/lib/i18n';

interface LegalDocumentViewProps {
  locale: SiteLocale;
  kind: 'privacy' | 'terms';
}

export function LegalDocumentView({ locale, kind }: LegalDocumentViewProps) {
  const bn = locale === 'bn';
  const homeHref = `/${locale}`;

  if (kind === 'privacy') {
    return (
      <div className="py-16">
        <Container className="max-w-3xl space-y-8">
          <div className="space-y-3 border-b border-[var(--border-subtle)] pb-6">
            <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              {bn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy'}
            </div>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
              {bn
                ? 'GovShield AI Technologies — প্রাইভেসি ও ডেটা মিনিমাইজেশন নীতিমালা'
                : 'GovShield AI Technologies — Privacy & Data Minimization Policy'}
            </h1>
            <p className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
              {bn ? 'কার্যকর তারিখ: ১২ ডিসেম্বর ২০২৬' : 'Effective Date: 12 December 2026'}
            </p>
          </div>

          <div className="space-y-6 text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {bn ? '১. কোনো তৃতীয় পক্ষের ট্র্যাকিং নেই' : '1. Zero Third-Party Tracking'}
              </h2>
              <p>
                {bn
                  ? 'GovShield AI Technologies এই কর্পোরেট ওয়েবসাইটটি সম্পূর্ণ সেলফ-হোস্টেড ফন্ট ও অ্যাসেট দিয়ে পরিচালনা করে। আমরা কোনো বাহ্যিক বিজ্ঞাপনী ট্র্যাকার, থার্ড-পার্টি ফন্ট CDN অথবা বিহেভিয়ারাল অ্যানালিটিক্স বিকন লোড করি না।'
                  : 'GovShield AI Technologies operates this corporate website with self-hosted fonts and assets. We do not load external advertising trackers, third-party font CDNs, or behavioral analytics beacons.'}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {bn ? '২. যোগাযোগ ফর্মের তথ্য' : '2. Contact Form Data'}
              </h2>
              <p>
                {bn
                  ? 'যোগাযোগ ফর্মে স্বেচ্ছায় প্রদত্ত তথ্য (নাম, প্রতিষ্ঠান, প্রাতিষ্ঠানিক ইমেইল, বিষয় ও বার্তা) শুধুমাত্র আপনার এন্টারপ্রাইজ অনুসন্ধান বা সিকিউরিটি ডিসক্লোজারের উত্তর প্রদানে ব্যবহৃত হয়। সার্ভার লগে কেবল ব্যক্তিগত তথ্যবিহীন ডেলিভারি রেফারেন্স ও টাইমস্ট্যাম্প সংরক্ষিত থাকে।'
                  : 'Information voluntarily submitted through our contact form (name, organization, corporate email, subject, and message) is used exclusively to respond to your enterprise inquiry or security disclosure. Server logs retain only non-PII delivery references and timestamps.'}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {bn ? '৩. ডেটা সংক্রান্ত যোগাযোগ' : '3. Data Inquiries'}
              </h2>
              <p>
                {bn
                  ? 'প্রাইভেসি বা ডেটা মুছে ফেলার অনুরোধের জন্য যোগাযোগ করুন: '
                  : 'For privacy or data deletion inquiries, contact '}
                <a
                  href={`mailto:${SITE_BRAND.email}`}
                  className="font-mono text-[var(--accent-primary)] hover:underline"
                >
                  {SITE_BRAND.email}
                </a>
                .
              </p>
            </section>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)]">
            <Link
              href={homeHref}
              className="text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)]"
            >
              {bn ? '← মূল হোমপেজে ফিরুন' : '← Back to Home'}
            </Link>
          </div>
        </Container>
      </div>
    );
  }

  return (
    <div className="py-16">
      <Container className="max-w-3xl space-y-8">
        <div className="space-y-3 border-b border-[var(--border-subtle)] pb-6">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {bn ? 'ব্যবহারের শর্তাবলি' : 'Terms of Service'}
          </div>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-[-0.02em] text-balance">
            {bn
              ? 'GovShield AI Technologies — ব্যবহারের শর্তাবলি'
              : 'GovShield AI Technologies — Terms of Service'}
          </h1>
          <p className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
            {bn ? 'কার্যকর তারিখ: ১২ ডিসেম্বর ২০২৬' : 'Effective Date: 12 December 2026'}
          </p>
        </div>

        <div className="space-y-6 text-sm text-[var(--text-secondary)] leading-[1.6] max-w-[65ch] text-pretty">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {bn
                ? '১. তথ্যমূলক পরিধি ও স্বচ্ছ রোডম্যাপ বিজ্ঞপ্তি'
                : '1. Informational Scope & Honest Roadmap Notice'}
            </h2>
            <p>
              {bn
                ? 'এই ওয়েবসাইটে GovShield AI Technologies-এর কর্পোরেট পরিচিতি, অনুমোদিত টেকনিক্যাল আর্কিটেকচার এবং উন্নয়ন রোডম্যাপ উপস্থাপিত হয়েছে। পরিকল্পিত বা নির্মাণাধীন হিসেবে চিহ্নিত মডিউলসমূহ আমাদের অভ্যন্তরীণ অ্যাক্সেপ্টেন্স গেট দ্বারা পরিচালিত প্রকৌশল স্পেসিফিকেশন নির্দেশ করে, এবং ডিজাইন টার্গেট হিসেবে উল্লিখিত পারফরম্যান্স মানসমূহ প্রোডাকশন ডিপ্লয়মেন্টের পূর্বে স্বাধীন পরীক্ষার মাধ্যমে যাচাই করা হবে।'
                : 'This website presents the corporate overview, approved technical architecture, and development roadmap of GovShield AI Technologies. Modules labeled as planned or in architecture/build phases represent engineering specifications governed by our internal acceptance gates, and performance figures labeled as design targets will be verified through independent testing prior to production deployment.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {bn ? '২. অনুমোদিত এন্টারপ্রাইজ চুক্তি' : '2. Authorized Enterprise Engagements'}
            </h2>
            <p>
              {bn
                ? 'সকল Proof-of-Concept পাইলট, সফটওয়্যার লাইসেন্স এবং Managed SOC সেবা শুধুমাত্র পৃথকভাবে স্বাক্ষরিত লিখিত চুক্তির (NDA, DPA এবং Statement of Work) অধীনে পরিচালিত হয়।'
                : 'All Proof-of-Concept pilots, software licenses, and Managed SOC services are governed strictly by separately executed written agreements including NDA, DPA, and Statement of Work documents.'}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {bn ? '৩. সিকিউরিটি ডিসক্লোজার ও যোগাযোগ' : '3. Security Disclosure & Contact'}
            </h2>
            <p>
              {bn
                ? 'রেসপন্সিবল সিকিউরিটি ডিসক্লোজারের জন্য যোগাযোগ করুন: '
                : 'Responsible security disclosures may be directed to '}
              <a
                href={`mailto:${SITE_BRAND.securityEmail}`}
                className="font-mono text-[var(--accent-primary)] hover:underline"
              >
                {SITE_BRAND.securityEmail}
              </a>
              {bn ? '। সাধারণ যোগাযোগের জন্য: ' : '. General notices may be sent to '}
              <a
                href={`mailto:${SITE_BRAND.email}`}
                className="font-mono text-[var(--accent-primary)] hover:underline"
              >
                {SITE_BRAND.email}
              </a>
              .
            </p>
          </section>
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)]">
          <Link
            href={homeHref}
            className="text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)]"
          >
            {bn ? '← মূল হোমপেজে ফিরুন' : '← Back to Home'}
          </Link>
        </div>
      </Container>
    </div>
  );
}
