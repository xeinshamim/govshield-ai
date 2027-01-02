import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/Container';
import { ContactForm } from '@/components/sections/ContactForm';
import { SITE_BRAND } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'responsible-disclosure');
}

export default async function ResponsibleDisclosurePage({ params }: PageProps) {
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
            {bn ? 'রেসপন্সিবল ডিসক্লোজার পলিসি (RFC 9116)' : 'Responsible Disclosure Policy (RFC 9116)'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn
              ? 'সমন্বিত নিরাপত্তা দুর্বলতা রিপোর্টিং ও নিরাপদ গবেষণা নীতিমালা'
              : 'Coordinated vulnerability reporting & security research guidelines.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'আমরা স্বাধীন নিরাপত্তা গবেষকদের দায়িত্বশীল প্রতিবেদনকে স্বাগত জানাই। আমাদের ওয়েব প্রোপার্টি বা সফটওয়্যার উপাদানে সম্ভাব্য নিরাপত্তা ঝুঁকি শনাক্ত করলে নিচের নির্দেশনা অনুসরণ করে রিপোর্ট করুন।'
              : 'We welcome responsible reports from independent security researchers. If you discover a potential vulnerability in our web properties or software components, please report it using the guidelines below.'}
          </p>
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              <div className="py-6 space-y-4">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {bn ? 'অনুমোদিত গবেষণার নিয়ম' : 'Good-Faith Research Boundaries'}
                </h2>
                <ul className="space-y-3 text-sm text-[var(--text-secondary)] leading-[1.6]">
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">01</span>
                    <span>
                      {bn
                        ? 'গ্রাহক বা অন্য ব্যবহারকারীর ডেটা অ্যাক্সেস, পরিবর্তন বা মুছে ফেলা থেকে বিরত থাকুন।'
                        : 'Never access, modify, or exfiltrate customer, agency, or other users’ data.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">02</span>
                    <span>
                      {bn
                        ? 'ডিনায়াল-অফ-সার্ভিস (DoS), ভলিউমেট্রিক স্ট্রেস টেস্ট বা সোশ্যাল ইঞ্জিনিয়ারিং চালাবেন না।'
                        : 'Do not perform denial-of-service testing, automated volume floods, or social engineering.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">03</span>
                    <span>
                      {bn
                        ? 'পুনরুৎপাদনের স্পষ্ট ধাপ, প্রভাবিত URL/কম্পোনেন্ট এবং প্রভাবের বিবরণ যুক্ত করুন।'
                        : 'Include clear reproduction steps, affected component or URL, and impact summary.'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="py-5 text-xs space-y-1">
                <div className="text-[var(--text-muted)]">
                  {bn ? 'ডিসক্লোজার ইমেইল চ্যানেল' : 'Direct Security Contact'}
                </div>
                <a
                  href={`mailto:${SITE_BRAND.securityEmail}`}
                  className="font-mono text-sm text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                >
                  {SITE_BRAND.securityEmail}
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <ContactForm locale={locale} initialTrack="security_disclosure" />
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
