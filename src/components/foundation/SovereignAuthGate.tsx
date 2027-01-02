import React, { useState } from 'react';
import {
  LogIn,
  ArrowLeft,
  Globe,
  BookOpen,
  Lock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { signInWithGoogle } from '../../lib/firebase';
import { ThemeSwitcher } from '../ui/PlatformPrimitives';
import { GovShieldMark } from '../ui/GovShieldMark';

interface SovereignAuthGateProps {
  portalNameBn: string;
  portalNameEn: string;
  trustZone: 'Z2-SOC-Operations' | 'Z4-Privileged-Management';
  locale: 'bn' | 'en';
  onToggleLocale: () => void;
  onReturnToWebsite: () => void;
  onOpenDocs?: () => void;
  authReady: boolean;
}

export const SovereignAuthGate: React.FC<SovereignAuthGateProps> = ({
  portalNameBn,
  portalNameEn,
  trustZone,
  locale,
  onToggleLocale,
  onReturnToWebsite,
  onOpenDocs,
  authReady,
}) => {
  const bn = locale === 'bn';
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      const credential = await signInWithGoogle();
      if (!credential) {
        setErrorMsg(
          bn
            ? 'সাইন-ইন পপআপ বাতিল করা হয়েছে। অনুমোদিত প্রাতিষ্ঠানিক অ্যাকাউন্ট দিয়ে আবার চেষ্টা করুন।'
            : 'Sign-in popup was dismissed before verification completed. Retry with your authorized institutional account.',
        );
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg(
          bn
            ? 'সাইন-ইন পপআপ বাতিল করা হয়েছে। অনুমোদিত প্রাতিষ্ঠানিক অ্যাকাউন্ট দিয়ে আবার চেষ্টা করুন।'
            : 'Sign-in popup was dismissed before verification completed. Retry with your authorized institutional account.',
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          bn
            ? 'ব্রাউজার সাইন-ইন পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
            : 'Sign-in popup was blocked by browser policy. Allow popups for this workspace and retry.',
        );
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg(
          bn
            ? 'আইডেন্টিটি প্রোভাইডারের সাথে সংযোগ স্থাপন করা যায়নি। নেটওয়ার্ক সংযোগ পরীক্ষা করুন।'
            : 'Unable to reach the identity provider. Verify network connectivity and retry.',
        );
      } else {
        setErrorMsg(
          bn
            ? 'প্রাতিষ্ঠানিক প্রমাণীকরণ সম্পন্ন হয়নি। অনুমোদিত পরিচয় দিয়ে আবার চেষ্টা করুন।'
            : 'Institutional identity verification could not be completed. Retry or contact your platform administrator.',
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] flex flex-col font-sans">
      <a href="#main-content" className="gs-skip-link">
        {bn ? 'মূল কনটেন্টে যান' : 'Skip to main content'}
      </a>
      <header className="sticky top-0 z-[var(--z-header)] border-b border-[var(--border-subtle)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GovShieldMark size={30} className="shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                GovShield AI
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                {bn ? portalNameBn : portalNameEn}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenDocs && (
              <button
                type="button"
                onClick={onOpenDocs}
                className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{bn ? 'ডকুমেন্টেশন' : 'Docs'}</span>
              </button>
            )}
            <ThemeSwitcher bn={bn} compact />
            <button
              type="button"
              onClick={onToggleLocale}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{bn ? 'EN' : 'বাংলা'}</span>
            </button>
            <button
              type="button"
              onClick={onReturnToWebsite}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{bn ? 'কর্পোরেট সাইট' : 'Corporate Site'}</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-8 px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:grid-cols-12 lg:items-start focus:outline-none"
      >
        <section className="lg:col-span-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">
              {trustZone} · IDENTITY VERIFICATION GATE
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {bn ? 'যাচাইকৃত সেশন সাইন ইন' : 'Verified Operator Sign-In'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-[65ch] text-pretty">
              {bn
                ? 'এই ট্রাস্ট জোনটি ক্রিপ্টোগ্রাফিকভাবে যাচাইকৃত প্রাতিষ্ঠানিক পরিচয়ের মাধ্যমে সুরক্ষিত। কোনো স্ট্যাটিক বা ডেমো টোকেন অনুমোদিত নয়।'
                : 'This trust zone enforces server-verified identity tokens with verified email claims. Static demo credentials have been retired.'}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            disabled={!authReady || signingIn}
            onClick={() => void handleSignIn()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] px-4 py-3 text-sm font-semibold hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>
              {!authReady
                ? bn
                  ? 'আইডেন্টিটি সার্ভিস প্রস্তুত হচ্ছে...'
                  : 'Initializing identity provider...'
                : signingIn
                  ? bn
                    ? 'সাইন ইন যাচাই হচ্ছে...'
                    : 'Verifying sign-in...'
                  : bn
                    ? 'গুগল প্রাতিষ্ঠানিক অ্যাকাউন্ট দিয়ে সাইন ইন করুন'
                    : 'Sign in with Verified Google Identity'}
            </span>
          </button>

          <div className="flex items-start gap-2.5 pt-5 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed">
            <Lock className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {bn
                ? 'টোকেন কখনো ব্রাউজারের localStorage বা কুকিতে সংরক্ষিত হয় না। প্রতিটি API অনুরোধে সার্ভার ক্রিপ্টোগ্রাফিক স্বাক্ষর ও ইমেইল যাচাই করে।'
                : 'Bearer ID tokens are never stored in browser storage. Every API request is cryptographically verified on the server against verified email and RBAC policies.'}
            </span>
          </div>
        </section>

        <aside className="lg:col-span-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-6 space-y-4">
          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {bn ? 'সক্রিয় নিরাপত্তা নিয়ন্ত্রণ' : 'Enforced Security Controls'}
          </div>
          <ul className="space-y-3 text-xs text-[var(--text-secondary)]">
            <li className="flex items-start gap-2.5 pb-3 border-b border-[var(--border-subtle)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  {bn ? 'সার্ভার-সাইড টোকেন ভেরিফিকেশন' : 'Server-Side Token Verification'}
                </div>
                <p className="text-[var(--text-muted)] mt-0.5">
                  {bn
                    ? 'JWT স্বাক্ষর ও verified email বাধ্যতামূলক।'
                    : 'Cryptographic JWT verification with verified email requirement.'}
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5 pb-3 border-b border-[var(--border-subtle)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  {bn ? 'টেন্যান্ট আইসোলেশন ও RBAC' : 'Tenant Isolation & RBAC'}
                </div>
                <p className="text-[var(--text-muted)] mt-0.5">
                  {bn
                    ? 'প্রতিটি প্রতিষ্ঠানের ডেটা কঠোরভাবে পৃথক ও মেম্বারশিপ-বাউন্ড।'
                    : 'Strict tenant boundaries enforced directly in database security rules.'}
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5 pb-3 border-b border-[var(--border-subtle)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  {bn ? 'WORM SHA-256 অডিট লেজার' : 'WORM SHA-256 Audit Ledger'}
                </div>
                <p className="text-[var(--text-muted)] mt-0.5">
                  {bn
                    ? 'অপরিবর্তনীয় অ্যাপেন্ড-অনলি লগ এবং সার্ভার-সাইড চেইন ভেরিফায়ার।'
                    : 'Append-only audit chain with zero update/delete permissions and server verification.'}
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-medium text-[var(--text-primary)]">
                  {bn ? 'সভরেন AI গেটওয়ে গার্ডরেইল' : 'Sovereign AI Gateway Guardrails'}
                </div>
                <p className="text-[var(--text-muted)] mt-0.5">
                  {bn
                    ? 'RESTRICTED/SECRET ডেটা ব্লক, PII রিডাকশন ও হিউম্যান সাইন-অফ।'
                    : 'Blocks RESTRICTED/SECRET egress, redacts PII, and mandates human review.'}
                </p>
              </div>
            </li>
          </ul>
        </aside>
      </main>
    </div>
  );
};
