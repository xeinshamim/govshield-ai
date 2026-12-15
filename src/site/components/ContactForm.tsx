import React, { useState, useEffect } from 'react';
import { Send, CheckCircle2, AlertCircle, RotateCcw } from 'lucide-react';
import {
  contactSubmissionSchema,
  ENGAGEMENT_TRACKS,
} from '../../shared/contactSchema';
import { SiteLocale } from '../../localization/siteContent';

export type EngagementTrack = (typeof ENGAGEMENT_TRACKS)[number];

interface ContactFormProps {
  locale: SiteLocale;
  initialTrack?: EngagementTrack;
  compact?: boolean;
}

const TRACK_LABELS: Record<EngagementTrack, { bn: string; en: string }> = {
  general: { bn: 'সাধারণ এন্টারপ্রাইজ অনুসন্ধান', en: 'General Enterprise Inquiry' },
  b2g_license: { bn: 'B2G বার্ষিক লাইসেন্স ও AMC', en: 'B2G Annual License & AMC' },
  b2b_subscription: { bn: 'B2B পার-নোড সাবস্ক্রিপশন', en: 'B2B Per-Node Subscription' },
  managed_soc: { bn: 'Managed SOC রিটেইনার', en: 'Managed SOC Retainer' },
  pilot_poc: { bn: 'অনুমোদিত PoC / পাইলট মূল্যায়ন', en: 'Authorized PoC / Pilot Evaluation' },
  security_disclosure: { bn: 'রেসপন্সিবল সিকিউরিটি ডিসক্লোজার', en: 'Responsible Security Disclosure' },
};

export const ContactForm: React.FC<ContactFormProps> = ({
  locale,
  initialTrack = 'general',
  compact = false,
}) => {
  const bn = locale === 'bn';

  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [engagementTrack, setEngagementTrack] = useState<EngagementTrack>(initialTrack);
  // Hidden honeypot trap for bots
  const [companyWebsite, setCompanyWebsite] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ referenceId: string; deliveryMode: string } | null>(null);

  useEffect(() => {
    setEngagementTrack(initialTrack);
  }, [initialTrack]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setFieldErrors({});

    const payload = {
      fullName,
      organization,
      email,
      subject,
      message,
      engagementTrack,
      locale,
      companyWebsite,
    };

    const clientCheck = contactSubmissionSchema.safeParse(payload);
    if (!clientCheck.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of clientCheck.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-GovShield-Request': '1',
        },
        body: JSON.stringify(clientCheck.data),
      });

      const body = await res.json();
      if (!res.ok) {
        if (body?.fieldErrors && typeof body.fieldErrors === 'object') {
          setFieldErrors(body.fieldErrors);
        }
        setServerError(
          body?.error ||
            (bn
              ? 'অনুরোধটি পাঠানো যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
              : 'Unable to submit your inquiry right now. Please try again shortly.'),
        );
        return;
      }

      setReceipt({
        referenceId: String(body.referenceId ?? 'GS-RECEIVED'),
        deliveryMode: String(body.deliveryMode ?? 'validated_queue'),
      });
      setFullName('');
      setOrganization('');
      setEmail('');
      setSubject('');
      setMessage('');
      setCompanyWebsite('');
    } catch {
      setServerError(
        bn
          ? 'নেটওয়ার্ক ত্রুটি ঘটেছে। আপনার সংযোগ যাচাই করে পুনরায় চেষ্টা করুন।'
          : 'A network error occurred. Please check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div
        role="status"
        className="bg-[#111827] border border-emerald-500/40 rounded-lg p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold text-slate-100">
              {bn ? 'আপনার অনুসন্ধান গৃহীত হয়েছে' : 'Your Inquiry Has Been Received'}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {bn
                ? 'GovShield AI এন্টারপ্রাইজ টিম আপনার অনুরোধটি যাচাই করেছে। নিচের রেফারেন্স নম্বরটি সংরক্ষণ করুন।'
                : 'The GovShield AI enterprise team has validated your inquiry. Please retain the reference ID below for follow-up.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-4 rounded-md bg-[#0B1120] border border-slate-800 text-xs font-mono">
          <span className="text-slate-400">{bn ? 'রেফারেন্স:' : 'Reference ID:'}</span>
          <span className="text-emerald-400 font-semibold">{receipt.referenceId}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">
            {receipt.deliveryMode === 'smtp'
              ? bn
                ? 'SMTP রিলে সম্পন্ন'
                : 'Dispatched via SMTP'
              : bn
                ? 'সার্ভার ভ্যালিডেটেড'
                : 'Validated by server API'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setReceipt(null)}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {bn ? 'আরেকটি বার্তা পাঠান' : 'Submit Another Inquiry'}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`bg-[#111827] border border-slate-800 rounded-lg ${compact ? 'p-6' : 'p-6 sm:p-8'} space-y-5`}
    >
      {/* Hidden Honeypot Input — Invisible to human users */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="companyWebsite">Company Website</label>
        <input
          id="companyWebsite"
          name="companyWebsite"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={companyWebsite}
          onChange={(e) => setCompanyWebsite(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="contact-fullname" className="block text-xs font-semibold text-slate-300">
            {bn ? 'পূর্ণ নাম *' : 'Full Name *'}
          </label>
          <input
            id="contact-fullname"
            type="text"
            required
            autoComplete="name"
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={bn ? 'যেমন: ড. তানভীর আহমেদ' : 'e.g., Tanvir Ahmed'}
            aria-invalid={Boolean(fieldErrors.fullName)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
          {fieldErrors.fullName && (
            <p className="text-xs text-red-400">{fieldErrors.fullName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-org" className="block text-xs font-semibold text-slate-300">
            {bn ? 'প্রতিষ্ঠান *' : 'Organization *'}
          </label>
          <input
            id="contact-org"
            type="text"
            required
            autoComplete="organization"
            maxLength={160}
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder={bn ? 'ব্যাংক, মন্ত্রণালয় বা এন্টারপ্রাইজ' : 'Bank, Ministry, or Enterprise'}
            aria-invalid={Boolean(fieldErrors.organization)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
          {fieldErrors.organization && (
            <p className="text-xs text-red-400">{fieldErrors.organization}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-300">
            {bn ? 'কর্পোরেট ইমেইল *' : 'Corporate Email *'}
          </label>
          <input
            id="contact-email"
            type="email"
            required
            autoComplete="email"
            maxLength={180}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@organization.com.bd"
            aria-invalid={Boolean(fieldErrors.email)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
          {fieldErrors.email && (
            <p className="text-xs text-red-400">{fieldErrors.email}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-track" className="block text-xs font-semibold text-slate-300">
            {bn ? 'এনগেজমেন্ট ট্র্যাক' : 'Engagement Track'}
          </label>
          <select
            id="contact-track"
            value={engagementTrack}
            onChange={(e) => setEngagementTrack(e.target.value as EngagementTrack)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-cyan-500"
          >
            {ENGAGEMENT_TRACKS.map((track) => (
              <option key={track} value={track}>
                {TRACK_LABELS[track][locale]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="contact-subject" className="block text-xs font-semibold text-slate-300">
          {bn ? 'বিষয় *' : 'Subject *'}
        </label>
        <input
          id="contact-subject"
          type="text"
          required
          maxLength={180}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={
            bn
              ? 'যেমন: অন-প্রেমিস PoC আর্কিটেকচার ব্রিফিং অনুরোধ'
              : 'e.g., Request for On-Premises PoC Architecture Briefing'
          }
          aria-invalid={Boolean(fieldErrors.subject)}
          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
        />
        {fieldErrors.subject && (
          <p className="text-xs text-red-400">{fieldErrors.subject}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-300">
            {bn ? 'বার্তা ও প্রয়োজনীয়তার বিবরণ *' : 'Message & Deployment Context *'}
          </label>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {message.length}/3000
          </span>
        </div>
        <textarea
          id="contact-message"
          required
          rows={4}
          maxLength={3000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            bn
              ? 'ডিপ্লয়মেন্ট ধরন (কানেক্টেড / এয়ার-গ্যাপড), সার্ভার সংখ্যা বা নির্দিষ্ট কমপ্লায়েন্স চাহিদা উল্লেখ করুন...'
              : 'Share your deployment profile (Connected or Air-Gapped), environment scale, or briefing goals...'
          }
          aria-invalid={Boolean(fieldErrors.message)}
          className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 leading-relaxed"
        />
        {fieldErrors.message && (
          <p className="text-xs text-red-400">{fieldErrors.message}</p>
        )}
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-md bg-red-500/10 border border-red-500/40 text-xs text-red-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <p className="text-xs text-slate-400 max-w-md">
          {bn
            ? 'সার্ভার-সাইড Zod ভ্যালিডেশন, স্প্যাম সুরক্ষা ও রেট লিমিট সক্রিয়। কোনো অপ্রয়োজনীয় ব্যক্তিগত ডেটা সংরক্ষণ করা হয় না।'
            : 'Protected by server-side Zod validation, honeypot filtering, and rate limiting. Zero unnecessary personal data retention.'}
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" />
          {submitting
            ? bn
              ? 'পাঠানো হচ্ছে...'
              : 'Submitting...'
            : bn
              ? 'বার্তা পাঠান'
              : 'Send Inquiry'}
        </button>
      </div>
    </form>
  );
};
