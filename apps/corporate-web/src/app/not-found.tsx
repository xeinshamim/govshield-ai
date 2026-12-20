import Link from 'next/link';
import { GovShieldMark } from '@/components/ui/GovShieldMark';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-[var(--surface)] gs-card-elevated border border-[var(--border-subtle)] rounded-xl p-8 text-center space-y-5">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[var(--accent-subtle)] border border-[var(--accent-primary)]/25 mx-auto">
          <GovShieldMark className="w-7 h-7" />
        </div>
        <div className="text-xs font-mono font-semibold text-[var(--accent-primary)] tabular-nums">
          404
        </div>
        <h1 className="text-xl font-bold text-[var(--text-primary)] text-balance">
          পৃষ্ঠাটি খুঁজে পাওয়া যায়নি / Page Not Found
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-[1.6] text-pretty">
          আপনি যে ঠিকানাটি অনুসন্ধান করেছেন তা বিদ্যমান নয়। অনুগ্রহ করে মূল হোমপেজে ফিরে যান।
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/bn"
            className="px-4 py-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-xs font-semibold hover:bg-[var(--accent-primary-hover)] transition-colors"
          >
            বাংলা হোমপেজ
          </Link>
          <Link
            href="/en"
            className="px-4 py-2.5 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-semibold hover:border-[var(--accent-primary)] transition-colors"
          >
            English Home
          </Link>
        </div>
      </div>
    </div>
  );
}
