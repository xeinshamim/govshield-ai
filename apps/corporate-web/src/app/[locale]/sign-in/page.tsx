import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { isValidLocale } from '@/lib/i18n';
import { buildPageMetadata } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};
  return buildPageMetadata(locale, 'sign-in');
}

export default async function SignInPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const bn = locale === 'bn';
  const prefix = `/${locale}`;
  const consoleBaseUrl = (process.env.NEXT_PUBLIC_CONSOLE_URL || '/console').replace(/\/+$/, '');
  const commandBaseUrl = (process.env.NEXT_PUBLIC_COMMAND_URL || '/command').replace(/\/+$/, '');

  return (
    <div className="bg-[var(--background)]">
      <section className="bg-[var(--surface)] border-b border-[var(--border-subtle)]">
        <Container className="py-16 sm:py-20 space-y-5">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {bn ? 'সিকিউর অ্যাপ্লিকেশন গেটওয়ে · বিচ্ছিন্ন পরিবেশ' : 'Secure Application Gateway · Isolated Boundary'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--text-primary)] max-w-4xl tracking-[-0.03em] leading-[1.08] text-balance">
            {bn ? 'GovShield AI সিকিউর পোর্টালে সাইন ইন করুন' : 'Sign in to the GovShield AI secure platform.'}
          </h1>
          <p className="text-base text-[var(--text-secondary)] max-w-[64ch] leading-[1.65] text-pretty">
            {bn
              ? 'কর্পোরেট ওয়েবসাইট এবং অনুমোদিত অপারেশনাল অ্যাপ্লিকেশন সম্পূর্ণ পৃথক নিরাপত্তা বাউন্ডারিতে পরিচালিত হয়। আপনার নির্ধারিত রোল অনুযায়ী নিচের পোর্টালটি নির্বাচন করুন।'
              : 'The public corporate website is strictly isolated from authenticated security operations. Select your authorized workspace below to proceed to identity verification.'}
          </p>
        </Container>
      </section>

      <section className="py-16">
        <Container className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-[var(--border-subtle)] border border-[var(--border-subtle)]">
            <article className="bg-[var(--surface)] p-8 sm:p-10 flex flex-col justify-between space-y-8">
              <div className="space-y-4">
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  Z2 · Operational Workspace
                </div>
                <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
                  {bn ? 'এন্টারপ্রাইজ অপারেশনস কনসোল' : 'Enterprise Operations Console'}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                  {bn
                    ? 'SOC Analyst Console, AI Forensic Studio, AI Rule Builder এবং Executive CISO & Governance পোর্টালের জন্য অনুমোদিত লগইন গেটওয়ে।'
                    : 'Authenticated sign-in gateway for SOC Analyst Console, AI Forensic Studio, AI Rule Builder, and Executive CISO & Governance portals.'}
                </p>
                <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  <li className="flex items-start gap-2.5">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                    <span>
                      {bn
                        ? 'সার্ভার-যাচাইকৃত সেশন ও রোল-ভিত্তিক প্রবেশাধিকার (RBAC)'
                        : 'Server-verified session authentication and RBAC portal access'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                    <span>
                      {bn
                        ? 'টেন্যান্ট-বিচ্ছিন্ন অ্যালার্ট, ফরেনসিক ও গভর্নেন্স ডেটা'
                        : 'Tenant-isolated alerts, forensic evidence, and governance data'}
                    </span>
                  </li>
                </ul>
              </div>

              <a
                href={consoleBaseUrl}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors"
              >
                <span>{bn ? 'Enterprise Console-এ সাইন ইন করুন' : 'Continue to Enterprise Console'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </article>

            <article className="bg-[var(--surface)] p-8 sm:p-10 flex flex-col justify-between space-y-8">
              <div className="space-y-4">
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  Z4 · Privileged Governance
                </div>
                <h2 className="text-2xl font-semibold text-[var(--text-primary)] tracking-[-0.02em]">
                  {bn ? 'প্রিভিলেজড কমান্ড পোর্টাল' : 'Privileged Command Portal'}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-[1.65] text-pretty">
                  {bn
                    ? 'এক্সিকিউটিভ গভর্নেন্স, ৪-আইস অ্যাপ্রুভাল সেন্টার, রিস্ক রেজিস্টার এবং প্রিভিলেজড অপারেশনাল অ্যাডমিনিস্ট্রেটরদের জন্য পৃথক কমান্ড পোর্টাল।'
                    : 'Dedicated command and governance environment for privileged administrators, four-eyes approvals, risk oversight, and resilience operations.'}
                </p>
                <ul className="space-y-2 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  <li className="flex items-start gap-2.5">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                    <span>
                      {bn
                        ? 'প্রিভিলেজড অ্যাকশনের জন্য MFA স্টেপ-আপ ও প্ল্যাটফর্ম অ্যাডমিন যাচাই'
                        : 'Platform admin authorization and MFA step-up for privileged actions'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-[var(--text-muted)] font-mono shrink-0" aria-hidden="true">—</span>
                    <span>
                      {bn
                        ? 'প্রতিটি প্রিভিলেজড অপারেশন WORM অডিট লেজারে সংরক্ষিত'
                        : 'Every privileged action recorded to immutable WORM audit logs'}
                    </span>
                  </li>
                </ul>
              </div>

              <a
                href={commandBaseUrl}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-medium rounded-md border border-[var(--border-strong)] bg-[var(--background)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors"
              >
                <span>{bn ? 'Command Portal-এ সাইন ইন করুন' : 'Continue to Command Portal'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </article>
          </div>

          <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {bn ? 'অ্যাক্সেস বা অনবোর্ডিং সহায়তা প্রয়োজন?' : 'Need Access Provisioning or Technical Documentation?'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {bn
                  ? 'অ্যাকাউন্ট প্রভিশনিংয়ের জন্য আপনার প্রতিষ্ঠানের IAM অ্যাডমিনিস্ট্রেটরের সঙ্গে যোগাযোগ করুন। স্বতন্ত্র ডোমেইন ডিপ্লয়মেন্টে NEXT_PUBLIC_CONSOLE_URL এবং NEXT_PUBLIC_COMMAND_URL এনভায়রনমেন্ট ভ্যারিয়েবল নির্ধারণ করা থাকে।'
                  : 'Contact your organization IAM administrator for role assignment. Cross-domain deployments route via NEXT_PUBLIC_CONSOLE_URL and NEXT_PUBLIC_COMMAND_URL.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href={`${prefix}/docs`}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md border border-[var(--accent-primary)] bg-[var(--surface)] text-[var(--accent-primary)] hover:bg-[var(--surface-elevated)] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>{bn ? 'ডকুমেন্টেশন পোর্টাল' : 'Documentation Portal'}</span>
              </Link>
              <Link
                href={`${prefix}/resources`}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                <span>{bn ? 'রিসোর্স ও হোয়াইটপেপার' : 'Explore Resources'}</span>
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
