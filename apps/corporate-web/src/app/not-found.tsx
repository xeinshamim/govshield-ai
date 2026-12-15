import Link from 'next/link';
import { Shield } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0A0F1E] text-slate-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-[#111827] border border-slate-800 rounded-lg p-8 text-center space-y-5">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-cyan-500/10 border border-cyan-500/25 mx-auto">
          <Shield className="w-5 h-5 text-cyan-400" aria-hidden="true" />
        </div>
        <div className="text-xs font-mono text-cyan-400">404</div>
        <h1 className="text-xl font-bold text-slate-100">
          পৃষ্ঠাটি খুঁজে পাওয়া যায়নি / Page Not Found
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          আপনি যে ঠিকানাটি অনুসন্ধান করেছেন তা বিদ্যমান নয়। অনুগ্রহ করে মূল হোমপেজে ফিরে যান।
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/bn"
            className="px-4 py-2.5 rounded-md bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors"
          >
            বাংলা হোমপেজ
          </Link>
          <Link
            href="/en"
            className="px-4 py-2.5 rounded-md bg-[#162033] border border-slate-700 text-slate-200 text-xs font-semibold hover:border-cyan-500 hover:text-cyan-300 transition-colors"
          >
            English Home
          </Link>
        </div>
      </div>
    </div>
  );
}
