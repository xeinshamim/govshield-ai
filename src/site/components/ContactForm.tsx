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
  submitLabel?: { bn: string; en: string };
  onNavigate?: (path: string) => void;
}

const TRACK_LABELS: Record<EngagementTrack, { bn: string; en: string }> = {
  general: { bn: 'সাধারণ এন্টারপ্রাইজ অনুসন্ধান', en: 'General Enterprise Inquiry' },
  pilot_poc: { bn: 'প্রোডাক্ট ডেমো ও পাইলট মূল্যায়ন', en: 'Product Demo & Pilot Evaluation' },
  b2g_license: { bn: 'অন-প্রেমিস ও পাবলিক সেক্টর লাইসেন্স (AMC)', en: 'On-Premises & Public Sector License (AMC)' },
  b2b_subscription: { bn: 'এন্টারপ্রাইজ পার-নোড সাবস্ক্রিপশন', en: 'Enterprise Per-Node Subscription' },
  managed_soc: { bn: 'অ্যাডভাইজরি ও ডিটেকশন ইঞ্জিনিয়ারিং', en: 'Advisory & Detection Engineering' },
  security_disclosure: { bn: 'রেসপন্সিবল সিকিউরিটি ডিসক্লোজার', en: 'Responsible Security Disclosure' },
};

export const ContactForm: React.FC<ContactFormProps> = ({
  locale,
  initialTrack = 'general',
  compact = false,
  submitLabel,
  onNavigate,
}) => {
  const bn = locale === 'bn';

  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [engagementTrack, setEngagementTrack] = useState<EngagementTrack>(initialTrack);
  // Hidden honeypot trap for automated spam bots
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
        aria-live="polite"
        className="bg-[var(--surface)] border border-[var(--status-success-border)] rounded-lg p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {bn ? 'আপনার অনুসন্ধান গৃহীত হয়েছে' : 'Your Inquiry Has Been Received'}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {bn
                ? 'GovShield AI টিম আপনার অনুরোধটি সার্ভার-সাইডে যাচাই করেছে। পরবর্তী যোগাযোগের জন্য নিচের রেফারেন্স নম্বরটি সংরক্ষণ করুন।'
                : 'The GovShield AI team has validated your inquiry server-side. Please retain the reference ID below for follow-up.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-4 rounded-md bg-[var(--surface-secondary)] border border-[var(--border-subtle)] text-xs font-mono">
          <span className="text-[var(--text-muted)]">{bn ? 'রেফারেন্স:' : 'Reference ID:'}</span>
          <span className="text-[var(--status-success)] font-semibold">{receipt.referenceId}</span>
          <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
          <span className="text-[var(--text-secondary)]">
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
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{bn ? 'আরেকটি অনুরোধ পাঠান' : 'Submit Another Inquiry'}</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg ${compact ? 'p-6' : 'p-6 sm:p-8'} space-y-5 shadow-xs`}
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
          <label htmlFor="contact-fullname" className="block text-xs font-semibold text-[var(--text-secondary)]">
            {bn ? 'পূর্ণ নাম *' : 'Name *'}
          </label>
          <input
            id="contact-fullname"
            type="text"
            required
            autoComplete="name"
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={bn ? 'আপনার পূর্ণ নাম লিখুন' : 'Your full name'}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'err-fullname' : undefined}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-subtle)]"
          />
          {fieldErrors.fullName && (
            <p id="err-fullname" className="text-xs text-[var(--status-danger)]">{fieldErrors.fullName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-org" className="block text-xs font-semibold text-[var(--text-secondary)]">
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
            placeholder={bn ? 'প্রতিষ্ঠান, ব্যাংক বা সংস্থা' : 'Company, institution, or agency'}
            aria-invalid={Boolean(fieldErrors.organization)}
            aria-describedby={fieldErrors.organization ? 'err-org' : undefined}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-subtle)]"
          />
          {fieldErrors.organization && (
            <p id="err-org" className="text-xs text-[var(--status-danger)]">{fieldErrors.organization}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="contact-email" className="block text-xs font-semibold text-[var(--text-secondary)]">
            {bn ? 'বিজনেস ইমেইল *' : 'Business Email *'}
          </label>
          <input
            id="contact-email"
            type="email"
            required
            autoComplete="email"
            maxLength={180}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@organization.com"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'err-email' : undefined}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-subtle)]"
          />
          {fieldErrors.email && (
            <p id="err-email" className="text-xs text-[var(--status-danger)]">{fieldErrors.email}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-track" className="block text-xs font-semibold text-[var(--text-secondary)]">
            {bn ? 'অনুসন্ধানের ধরন' : 'Inquiry Type'}
          </label>
          <select
            id="contact-track"
            value={engagementTrack}
            onChange={(e) => setEngagementTrack(e.target.value as EngagementTrack)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-subtle)]"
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
        <label htmlFor="contact-subject" className="block text-xs font-semibold text-[var(--text-secondary)]">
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
              ? 'যেমন: অন-প্রেমিস প্ল্যাটফর্ম ডেমো ও আর্কিটেকচার রিভিউ'
              : 'e.g., Request for Platform Demo & Architecture Review'
          }
          aria-invalid={Boolean(fieldErrors.subject)}
          aria-describedby={fieldErrors.subject ? 'err-subject' : undefined}
          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-subtle)]"
        />
        {fieldErrors.subject && (
          <p id="err-subject" className="text-xs text-[var(--status-danger)]">{fieldErrors.subject}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="contact-message" className="block text-xs font-semibold text-[var(--text-secondary)]">
            {bn ? 'বার্তা *' : 'Message *'}
          </label>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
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
              ? 'আপনার ডিপ্লয়মেন্ট পরিবেশ (কানেক্টেড বা এয়ার-গ্যাপড), প্রোডাক্ট আগ্রহ বা মূল্যায়নের লক্ষ্য উল্লেখ করুন...'
              : 'Describe your environment (connected or air-gapped), products of interest, or evaluation goals...'
          }
          aria-invalid={Boolean(fieldErrors.message)}
          aria-describedby={fieldErrors.message ? 'err-message' : undefined}
          className="w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border-strong)] rounded-md text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-subtle)] leading-relaxed"
        />
        {fieldErrors.message && (
          <p id="err-message" className="text-xs text-[var(--status-danger)]">{fieldErrors.message}</p>
        )}
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-md bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-xs text-[var(--status-danger)]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
        <p className="text-xs text-[var(--text-muted)] max-w-md leading-relaxed">
          {bn
            ? 'সার্ভার-সাইড ভ্যালিডেশন, স্প্যাম সুরক্ষা ও রেট লিমিট সক্রিয়। প্রদত্ত তথ্য শুধুমাত্র আপনার অনুরোধের উত্তরের জন্য ব্যবহৃত হয়।'
            : 'Protected by server-side validation, spam filtering, and rate limiting. Information submitted is used strictly to respond to your inquiry.'}{' '}
          {onNavigate && (
            <a
              href={`/${locale}/privacy`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onNavigate(`/${locale}/privacy`);
              }}
              className="underline text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {bn ? 'প্রাইভেসি পলিসি' : 'Privacy Policy'}
            </a>
          )}
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>
            {submitting
              ? bn
                ? 'পাঠানো হচ্ছে...'
                : 'Submitting...'
              : submitLabel
                ? submitLabel[locale]
                : bn
                  ? 'অনুরোধ পাঠান'
                  : 'Send Inquiry'}
          </span>
        </button>
      </div>
    </form>
  );
};
