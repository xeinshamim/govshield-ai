import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Check } from 'lucide-react';
import { ContactForm } from '@/components/sections/ContactForm';
import { Container } from '@/components/ui/Container';
import { SITE_BRAND } from '@/content/siteContent';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'contact');
}

export default async function ContactPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';

  return (
    <section className="py-12 sm:py-16">
      <Container className="space-y-10">
        <div className="space-y-3 max-w-3xl">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'এন্টারপ্রাইজ যোগাযোগ ও কোটেশন' : 'Enterprise Contact & Custom Quote'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 leading-tight">
            {bn ? 'GovShield AI টিমের সঙ্গে যোগাযোগ করুন' : 'Connect with GovShield AI Technologies'}
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            {bn
              ? 'কানেক্টেড অন-প্রেমিস বা এয়ার-গ্যাপড আর্কিটেকচার ব্রিফিং, অনুমোদিত PoC পাইলট, B2G/B2B লাইসেন্সিং বা রেসপন্সিবল ডিসক্লোজারের জন্য নিচের ফর্মটি ব্যবহার করুন।'
              : 'Use the secure inquiry form below to request an architecture briefing, authorized PoC pilot discussion, custom enterprise quote, or responsible disclosure channel.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <ContactForm locale={locale} />
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-100">
                {bn ? 'সরাসরি যোগাযোগ চ্যানেল' : 'Direct Communication Channels'}
              </h2>
              <div className="space-y-2 text-sm text-slate-300">
                <div>
                  <div className="text-xs text-slate-400">
                    {bn ? 'এন্টারপ্রাইজ ও সাধারণ:' : 'Enterprise & General:'}
                  </div>
                  <div className="font-mono text-cyan-300">{SITE_BRAND.email}</div>
                </div>
                <div className="pt-2 border-t border-slate-800">
                  <div className="text-xs text-slate-400">
                    {bn ? 'রেসপন্সিবল ডিসক্লোজার:' : 'Responsible Disclosure:'}
                  </div>
                  <div className="font-mono text-emerald-400">{SITE_BRAND.securityEmail}</div>
                </div>
              </div>
            </div>

            <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-100">
                {bn ? 'এন্টারপ্রাইজ অনবোর্ডিং প্রক্রিয়া' : 'Enterprise Evaluation Process'}
              </h2>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {bn
                      ? '১. প্রাথমিক গোপনীয়তা (NDA) ও আর্কিটেকচার রিভিউ'
                      : '1. Mutual NDA & sovereign architecture discovery'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {bn
                      ? '২. ডিপ্লয়মেন্ট প্রোফাইল নির্বাচন (কানেক্টেড বা এয়ার-গ্যাপড)'
                      : '2. Deployment profile scoping (Connected vs. Air-Gapped)'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {bn
                      ? '৩. লিখিত অনুমোদন সাপেক্ষে নিয়ন্ত্রিত ল্যাব/পাইলট প্রস্তাবনা'
                      : '3. Controlled lab or authorized pilot proposal with measurable KPIs'}
                  </span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </Container>
    </section>
  );
}
