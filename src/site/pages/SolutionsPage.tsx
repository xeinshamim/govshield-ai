import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import {
  DEPLOYMENT_PROFILES,
  ENGAGEMENT_MODELS,
  SiteLocale,
} from '../../localization/siteContent';

interface SolutionsPageProps {
  locale: SiteLocale;
  onNavigate: (path: string) => void;
}

export const SolutionsPage: React.FC<SolutionsPageProps> = ({ locale, onNavigate }) => {
  const bn = locale === 'bn';
  const prefix = `/${locale}`;

  const comparisonRows = [
    {
      feature: { bn: 'অবকাঠামো ও ডেটাবেস', en: 'Infrastructure & Databases' },
      connected: { bn: '১০০% গ্রাহক-নিয়ন্ত্রিত অন-প্রেমিস', en: '100% customer-controlled on-premises' },
      airgapped: { bn: '১০০% বিচ্ছিন্ন অন-প্রেমিস ভল্ট', en: '100% physically isolated on-premises vault' },
    },
    {
      feature: { bn: 'AI ইনফারেন্স (vLLM / Ollama)', en: 'AI Inference (vLLM / Ollama)' },
      connected: { bn: 'লোকাল ইনফারেন্স + ডিটারমিনিস্টিক ফলব্যাক', en: 'Local inference + deterministic fallback' },
      airgapped: { bn: 'সম্পূর্ণ অফলাইন লোকাল ইনফারেন্স', en: '100% offline local inference' },
    },
    {
      feature: { bn: '৪-আইস ডুয়াল-কন্ট্রোল SOAR', en: '4-Eyes Dual-Control SOAR' },
      connected: { bn: 'রিমোট ও লোকাল ক্রিপ্টোগ্রাফিক কো-অথরাইজেশন', en: 'Remote & local cryptographic co-authorization' },
      airgapped: { bn: 'লোকাল হার্ডওয়্যার টোকেন / এয়ার-গ্যাপড টার্মিনাল সাইন-অফ', en: 'Physical hardware token / air-gapped terminal sign-off' },
    },
    {
      feature: { bn: 'মারকেল WORM অডিট ও প্রমাণ কাস্টডি', en: 'Merkle WORM Audit & Evidence Vault' },
      connected: { bn: 'লাইভ লোকাল ও রেপ্লিকেটেড SHA-256 মারকেল চেইন', en: 'Live local & replicated SHA-256 Merkle chain' },
      airgapped: { bn: 'আইসোলেটেড কোল্ড স্টোরেজ লেজার উইথ অফলাইন চেইন প্রুফ', en: 'Isolated cold-storage ledger with offline proof export' },
    },
    {
      feature: { bn: 'ব্যাকআপ ও ডিজাস্টার রিকভারি (DR)', en: 'Backup & Disaster Recovery (DR)' },
      connected: { bn: 'RPO < ১৫ মি., সাইনড লোকাল ও সেকেন্ডারি ডিস্ক স্ন্যাপশট', en: 'RPO < 15m, signed local & secondary snapshot' },
      airgapped: { bn: 'RPO < ১৫ মি., RTO < ৩০ মি., এয়ার-গ্যাপড ভল্ট সাইকেল', en: 'RPO < 15m, RTO < 30m, air-gapped vault rotation' },
    },
    {
      feature: { bn: 'পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC)', en: 'Post-Quantum Cryptography (PQC)' },
      connected: { bn: 'NIST FIPS 203 (ML-KEM-768) হাইব্রিড কি এক্সচেঞ্জ', en: 'NIST FIPS 203 (ML-KEM-768) hybrid key readiness' },
      airgapped: { bn: 'কোয়ান্টাম-রেসিস্ট্যান্ট অফলাইন কী ও সাইনড বান্ডল', en: 'Quantum-resistant offline key & signed bundles' },
    },
    {
      feature: { bn: 'সফটওয়্যার আপডেট ও বান্ডল', en: 'Updates & Release Packaging' },
      connected: { bn: 'অনুমোদিত আউটবাউন্ড প্রক্সি পথে নিয়ন্ত্রিত আপডেট', en: 'Controlled updates via approved outbound egress' },
      airgapped: { bn: 'cosign সাইনড অফলাইন বান্ডল ও Syft SBOM', en: 'cosign-signed offline bundles + Syft SBOM' },
    },
    {
      feature: { bn: 'লাইসেন্স ভেরিফিকেশন', en: 'License Verification' },
      connected: { bn: 'কনফিগারেবল অন-প্রেমিস যাচাই', en: 'Configurable on-premises verification' },
      airgapped: { bn: 'ক্রিপ্টোগ্রাফিক অফলাইন লাইসেন্স যাচাই', en: 'Cryptographic offline license verification' },
    },
    {
      feature: { bn: 'ইগ্রেস ও টেলিমেট্রি নীতি', en: 'Outbound Egress & Telemetry' },
      connected: { bn: 'অপশনাল থ্রেট ফিড · অপ্ট-ইন টেলিমেট্রি', en: 'Optional threat feeds · strictly opt-in telemetry' },
      airgapped: { bn: 'শূন্য আউটবাউন্ড সংযোগ (স্বয়ংক্রিয় টেস্টে যাচাই)', en: 'Zero outbound connections (automated egress test)' },
    },
  ];

  return (
    <div className="divide-y divide-slate-800/80">
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-14 space-y-4">
        <div className="text-xs font-mono text-cyan-400">
          {bn ? 'সলিউশন ও ডুয়াল ডিপ্লয়মেন্ট' : 'Solutions & Dual Deployment Architecture'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-100 max-w-3xl">
          {bn
            ? 'একই প্রোডাক্ট কোডবেসে কানেক্টেড অন-প্রেমিস ও এয়ার-গ্যাপড প্রোফাইল'
            : 'Connected On-Premises & Air-Gapped Profiles from a Single Codebase'}
        </h1>
        <p className="text-base text-slate-300 max-w-3xl leading-relaxed">
          {bn
            ? 'কঠোরভাবে নিয়ন্ত্রিত ব্যাংকিং ও জাতীয় নিরাপত্তা নেটওয়ার্কের জন্য আমরা দুটি আনুষ্ঠানিক ডিপ্লয়মেন্ট প্রোফাইল, অনুমোদিত পাইলট কাঠামো এবং স্বচ্ছ বাণিজ্যিক এনগেজমেন্ট মডেল ডিজাইন করেছি।'
            : 'Built for highly regulated financial and sovereign environments, GovShield AI delivers two formal deployment profiles, structured authorized pilots, and transparent enterprise engagement.'}
        </p>
      </section>

      {/* Side-by-side Deployment Profiles */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[DEPLOYMENT_PROFILES.connected, DEPLOYMENT_PROFILES.airgapped].map((profile, idx) => (
            <article
              key={idx}
              className={`bg-[#111827] border rounded-lg p-6 sm:p-8 space-y-5 ${
                idx === 1 ? 'border-emerald-500/40' : 'border-slate-800'
              }`}
            >
              <div className="text-xs font-mono text-cyan-400">{profile.tag[locale]}</div>
              <h2 className="text-2xl font-bold text-slate-100">{profile.title[locale]}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{profile.subtitle[locale]}</p>
              <ul className="space-y-2.5 pt-4 border-t border-slate-800 text-sm text-slate-200">
                {profile.points.map((pt, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{pt[locale]}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        {/* Comparison Table */}
        <div className="bg-[#111827] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800">
            <h2 className="text-lg font-semibold text-slate-100">
              {bn ? 'প্রোফাইল A বনাম প্রোফাইল B তুলনা' : 'Profile A vs. Profile B Comparison'}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0F172A]/60">
                  <th className="py-3 px-6 font-semibold">{bn ? 'বৈশিষ্ট্য' : 'Capability'}</th>
                  <th className="py-3 px-6 font-semibold">{bn ? 'কানেক্টেড অন-প্রেমিস' : 'Connected On-Premises'}</th>
                  <th className="py-3 px-6 font-semibold">{bn ? 'এয়ার-গ্যাপড অন-প্রেমিস' : 'Air-Gapped On-Premises'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-sm">
                {comparisonRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#162033]/50">
                    <td className="py-3.5 px-6 font-semibold text-slate-200">{row.feature[locale]}</td>
                    <td className="py-3.5 px-6 text-slate-300">{row.connected[locale]}</td>
                    <td className="py-3.5 px-6 text-emerald-300">{row.airgapped[locale]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Authorized Pilot Methodology */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono text-cyan-400">
            {bn ? 'অনুমোদিত পাইলট কাঠামো' : 'Authorized Pilot Methodology'}
          </div>
          <h2 className="text-2xl font-bold text-slate-100">
            {bn ? 'ঝুঁকিমুক্ত ল্যাব-টু-প্রোডাকশন ভ্যালিডেশন' : 'Controlled Lab-to-Production Validation'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
            <div className="text-xs font-mono text-cyan-400">
              {bn ? 'ট্র্যাক ০১ · ব্যাংক পাইলট (৩০–৬০ দিন)' : 'Track 01 · Bank Pilot (30–60 Days)'}
            </div>
            <h3 className="text-lg font-bold text-slate-100">
              {bn ? 'ল্যাব → নন-ক্রিটিক্যাল প্রোডাকশন সাবসেট PoC' : 'Lab → Non-Critical Production Subset PoC'}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {bn
                ? 'NDA ও ডেটা প্রসেসিং চুক্তির আওতায় প্রথমে আইসোলেটেড ল্যাব এবং পরে নন-ক্রিটিক্যাল সাবসেটে MTTD, MTTR, ফলস-পজিটিভ রেট ও এজেন্ট ওভারহেড পরিমাপ করা হয়।'
                : 'Executed under NDA and DPA starting in an isolated lab before advancing to a non-critical production subset, measuring MTTD, MTTR, false-positive rates, and agent overhead.'}
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-3">
            <div className="text-xs font-mono text-emerald-400">
              {bn ? 'ট্র্যাক ০২ · সরকারি পাইলট' : 'Track 02 · Government Pilot'}
            </div>
            <h3 className="text-lg font-bold text-slate-100">
              {bn ? 'লিখিত অনুমোদন ও নিয়ন্ত্রিত অন-সাইট ইনস্টলেশন' : 'Written Authorization & Controlled On-Site Installation'}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {bn
                ? 'অনুমোদিত পরিধি ও সিকিউরিটি ক্লিয়ারেন্সের ভিত্তিতে অন-সাইট ইনস্টলেশন, সিন্থেটিক ডিফেনসিভ টেলিমেট্রি পরীক্ষা এবং যৌথ ইনসিডেন্ট-রেসপন্স ভ্যালিডেশন সম্পন্ন হয়।'
                : 'Conducted strictly under written authorization and approved deployment scope with on-site installation, synthetic defensive telemetry tests, and joint IR validation.'}
            </p>
          </div>
        </div>
      </section>

      {/* Commercial Engagement Models */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <h2 className="text-2xl font-bold text-slate-100">
          {bn ? 'বাণিজ্যিক এনগেজমেন্ট ও সাপোর্ট টিয়ার' : 'Commercial Engagement & Support Tiers'}
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {ENGAGEMENT_MODELS.map((m) => (
            <div key={m.id} className="bg-[#111827] border border-slate-800 rounded-lg p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <div className="text-xs font-mono text-slate-400">{m.audience[locale]}</div>
                <h3 className="text-lg font-bold text-slate-100">{m.title[locale]}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{m.description[locale]}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(`${prefix}/contact`)}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
              >
                {bn ? 'কোটেশন আলোচনা শুরু করুন' : 'Discuss Custom Quote'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
