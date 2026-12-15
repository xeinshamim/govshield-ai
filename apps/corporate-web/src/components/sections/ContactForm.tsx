'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import {
  contactSubmissionSchema,
  type EngagementTrack,
} from '@/lib/contactSchema';
import type { SiteLocale } from '@/lib/i18n';

interface ContactFormProps {
  locale: SiteLocale;
  initialTrack?: EngagementTrack;
}

const TRACK_LABELS: Record<EngagementTrack, { bn: string; en: string }> = {
  general: { bn: 'সাধারণ এন্টারপ্রাইজ অনুসন্ধান', en: 'General Enterprise Inquiry' },
  b2g_license: { bn: 'B2G লাইসেন্সিং ও AMC', en: 'B2G Licensing & AMC' },
  b2b_subscription: { bn: 'B2B পার-নোড সাবস্ক্রিপশন', en: 'B2B Per-Node Subscription' },
  managed_soc: { bn: 'Managed SOC ও অ্যাডভাইজরি', en: 'Managed SOC & Advisory' },
  pilot_poc: { bn: 'অনুমোদিত PoC / আর্কিটেকচার ব্রিফিং', en: 'Authorized PoC / Architecture Briefing' },
  security_disclosure: { bn: 'রেসপন্সিবল সিকিউরিটি ডিসক্লোজার', en: 'Responsible Security Disclosure' },
};

export function ContactForm({ locale, initialTrack = 'general' }: ContactFormProps) {
  const bn = locale === 'bn';

  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [engagementTrack, setEngagementTrack] = useState<EngagementTrack>(initialTrack);
  const [companyWebsite, setCompanyWebsite] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ referenceId: string; deliveryMode: string } | null>(null);

  useEffect(() => {
    setEngagementTrack(initialTrack);
  }, [initialTrack]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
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

    const validated = contactSubmissionSchema.safeParse(payload);
    if (!validated.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validated.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setFormError(
        bn
          ? 'অনুগ্রহ করে চিহ্নিত ক্ষেত্রগুলো সঠিকভাবে পূরণ করুন।'
          : 'Please review the highlighted fields before submitting.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-GovShield-Request': '1',
        },
        body: JSON.stringify(validated.data),
      });

      const body = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        referenceId?: string;
        deliveryMode?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!response.ok || !body.ok) {
        if (body.fieldErrors) {
          setFieldErrors(body.fieldErrors);
        }
        setFormError(
          body.error ||
            (bn
              ? 'বার্তা পাঠানো যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
              : 'Unable to submit your inquiry right now. Please try again shortly.'),
        );
        return;
      }

      setReceipt({
        referenceId: body.referenceId || 'GS-CONFIRMED',
        deliveryMode: body.deliveryMode || 'validated_queue',
      });
      setFullName('');
      setOrganization('');
      setEmail('');
      setSubject('');
      setMessage('');
      setCompanyWebsite('');
    } catch {
      setFormError(
        bn
          ? 'নেটওয়ার্ক ত্রুটি ঘটেছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।'
          : 'A network error occurred while submitting your inquiry. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-[#111827] border border-emerald-500/40 rounded-lg p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-3 text-emerald-400">
          <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
          <h3 className="text-lg font-bold text-slate-100">
            {bn ? 'আপনার অনুসন্ধান গৃহীত হয়েছে' : 'Inquiry Received & Validated'}
          </h3>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          {bn
            ? 'GovShield AI Technologies টিমের সঙ্গে যোগাযোগ করার জন্য ধন্যবাদ। আপনার অনুরোধের রেফারেন্স নম্বর নিচে সংরক্ষিত হয়েছে।'
            : 'Thank you for contacting GovShield AI Technologies. Please retain your reference identifier below for follow-up.'}
        </p>
        <div className="bg-[#0A0F1E] border border-slate-800 rounded-md px-4 py-3 text-xs font-mono text-cyan-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            {bn ? 'রেফারেন্স আইডি:' : 'Reference ID:'} <strong>{receipt.referenceId}</strong>
          </span>
          <span className="text-slate-400">
            {receipt.deliveryMode === 'smtp'
              ? bn
                ? 'SMTP ডেলিভারি সম্পন্ন'
                : 'Dispatched via SMTP'
              : bn
                ? 'ভ্যালিডেটেড এন্টারপ্রাইজ কিউ'
                : 'Validated Intake Queue'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setReceipt(null)}
          className="px-4 py-2 text-xs font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500 hover:text-cyan-300 transition-colors cursor-pointer"
        >
          {bn ? 'আরেকটি অনুসন্ধান পাঠান' : 'Submit Another Inquiry'}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-[#111827] border border-slate-800 rounded-lg p-6 sm:p-8 space-y-5"
    >
      {/* Hidden Honeypot Trap */}
      <div className="hidden" aria-hidden="true">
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

      <div className="space-y-1.5">
        <label htmlFor="engagementTrack" className="block text-xs font-semibold text-slate-300">
          {bn ? 'এনগেজমেন্ট বিভাগ' : 'Engagement Track'}
        </label>
        <select
          id="engagementTrack"
          name="engagementTrack"
          value={engagementTrack}
          onChange={(e) => setEngagementTrack(e.target.value as EngagementTrack)}
          className="w-full min-h-[44px] rounded-md bg-[#0A0F1E] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 focus:border-cyan-400"
        >
          {(Object.keys(TRACK_LABELS) as EngagementTrack[]).map((key) => (
            <option key={key} value={key}>
              {TRACK_LABELS[key][locale]}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="fullName" className="block text-xs font-semibold text-slate-300">
            {bn ? 'পূর্ণ নাম *' : 'Full Name *'}
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.fullName)}
            placeholder={bn ? 'যেমন: ড. তানভীর আহমেদ' : 'e.g. Dr. Tanvir Ahmed'}
            className="w-full min-h-[44px] rounded-md bg-[#0A0F1E] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
          />
          {fieldErrors.fullName ? (
            <p className="text-xs text-rose-400">{fieldErrors.fullName}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="organization" className="block text-xs font-semibold text-slate-300">
            {bn ? 'প্রতিষ্ঠানের নাম *' : 'Organization *'}
          </label>
          <input
            id="organization"
            name="organization"
            type="text"
            required
            autoComplete="organization"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            aria-invalid={Boolean(fieldErrors.organization)}
            placeholder={bn ? 'ব্যাংক, মন্ত্রণালয় বা প্রতিষ্ঠান' : 'Bank, Ministry, or Enterprise'}
            className="w-full min-h-[44px] rounded-md bg-[#0A0F1E] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
          />
          {fieldErrors.organization ? (
            <p className="text-xs text-rose-400">{fieldErrors.organization}</p>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-xs font-semibold text-slate-300">
            {bn ? 'কর্পোরেট বা প্রাতিষ্ঠানিক ইমেইল *' : 'Corporate Email *'}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            placeholder="name@institution.gov.bd"
            className="w-full min-h-[44px] rounded-md bg-[#0A0F1E] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
          />
          {fieldErrors.email ? <p className="text-xs text-rose-400">{fieldErrors.email}</p> : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="subject" className="block text-xs font-semibold text-slate-300">
            {bn ? 'বিষয় *' : 'Subject *'}
          </label>
          <input
            id="subject"
            name="subject"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            aria-invalid={Boolean(fieldErrors.subject)}
            placeholder={
              bn ? 'অন-প্রেমিস পাইলট / আর্কিটেকচার ব্রিফিং' : 'On-Premises Pilot / Architecture Briefing'
            }
            className="w-full min-h-[44px] rounded-md bg-[#0A0F1E] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
          />
          {fieldErrors.subject ? (
            <p className="text-xs text-rose-400">{fieldErrors.subject}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="message" className="block text-xs font-semibold text-slate-300">
          {bn ? 'বিস্তারিত বার্তা *' : 'Message *'}
        </label>
        <textarea
          id="message"
          name="message"
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(fieldErrors.message)}
          placeholder={
            bn
              ? 'আপনার নেটওয়ার্ক প্রোফাইল (কানেক্টেড অন-প্রেমিস বা এয়ার-গ্যাপড), নোড সংখ্যা এবং কাঙ্ক্ষিত সময়সীমা উল্লেখ করুন।'
              : 'Describe your environment profile (connected on-premises or air-gapped), approximate node count, and desired review scope.'
          }
          className="w-full rounded-md bg-[#0A0F1E] border border-slate-700 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 resize-y"
        />
        {fieldErrors.message ? (
          <p className="text-xs text-rose-400">{fieldErrors.message}</p>
        ) : null}
      </div>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md bg-rose-500/10 border border-rose-500/35 px-4 py-3 text-xs text-rose-300"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <p className="text-xs text-slate-400">
          {bn
            ? 'ডেটা মিনিমাইজেশন নীতি প্রযোজ্য · কোনো থার্ড-পার্টি ট্র্যাকার নেই'
            : 'Strict data minimization · Zero third-party tracking'}
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : null}
          {submitting
            ? bn
              ? 'পাঠানো হচ্ছে...'
              : 'Submitting...'
            : bn
              ? 'এন্টারপ্রাইজ অনুসন্ধান পাঠান'
              : 'Submit Enterprise Inquiry'}
        </button>
      </div>
    </form>
  );
}
