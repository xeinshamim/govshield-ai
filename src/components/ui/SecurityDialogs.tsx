import React, { useEffect, useId, useState } from 'react';
import { KeyRound, Lock, LogOut, ShieldAlert, WifiOff, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { PermissionDeniedState } from './PlatformPrimitives';

export interface PermissionGateProps {
  roles: string[];
  isPlatformAdmin: boolean;
  allowedRoles: readonly string[];
  bn: boolean;
  onReturn?: () => void;
  children: React.ReactNode;
}

/**
 * UI-level permission boundary mirroring server-side RBAC.
 * Never replaces backend authorization checks; provides clear WCAG AA feedback.
 */
export const PermissionGate: React.FC<PermissionGateProps> = ({
  roles,
  isPlatformAdmin,
  allowedRoles,
  bn,
  onReturn,
  children,
}) => {
  const permitted =
    isPlatformAdmin || roles.some((role) => allowedRoles.includes(role));

  if (!permitted) {
    return (
      <PermissionDeniedState
        bn={bn}
        requiredRoles={[...allowedRoles]}
        currentRole={roles[0] || 'AUTHENTICATED_OPERATOR'}
        onReturn={onReturn}
      />
    );
  }
  return <>{children}</>;
};

export interface ReauthenticationDialogProps {
  open: boolean;
  actionLabel: string;
  actionScope: string;
  operatorEmail: string;
  bn: boolean;
  onClose: () => void;
  onVerified: (assertion: string) => void;
}

/**
 * Step-Up Re-Authentication Dialog.
 * Calls POST /api/v1/auth/step-up/verify to mint a single-use, scope-bound HMAC
 * assertion attached as X-GovShield-MFA-Assertion on critical security mutations.
 */
export const ReauthenticationDialog: React.FC<ReauthenticationDialogProps> = ({
  open,
  actionLabel,
  actionScope,
  operatorEmail,
  bn,
  onClose,
  onVerified,
}) => {
  const [phrase, setPhrase] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const titleId = useId();
  const inputId = useId();
  const dialogRef = useFocusTrap<HTMLDivElement>(open, onClose);

  useEffect(() => {
    if (open) {
      setPhrase('');
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const resp = await authFetch('/api/v1/auth/step-up/verify', {
        method: 'POST',
        body: JSON.stringify({
          actionScope,
          reauthConfirmationPhrase: phrase.trim(),
        }),
      });
      const body = (await resp.json().catch(() => ({}))) as {
        assertion?: string;
        detail?: string;
      };
      if (!resp.ok || !body.assertion) {
        setErrorMsg(
          body.detail ||
            (bn
              ? 'ধাপ-আপ যাচাইকরণ ব্যর্থ হয়েছে। অনুগ্রহ করে আপনার যাচাইকৃত ইমেইল লিখুন।'
              : 'Step-up verification failed. Enter your verified institutional email.'),
        );
        return;
      }
      onVerified(body.assertion);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network verification error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] gs-card-elevated text-[var(--text-primary)] shadow-[var(--shadow-modal)] focus:outline-none gs-safe-bottom"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[var(--status-warning)] shrink-0" aria-hidden="true" />
            <h2 id={titleId} className="text-sm font-semibold">
              {bn ? 'স্টেপ-আপ পরিচয় পুনরায় যাচাইকরণ' : 'Step-Up Identity Re-Authentication'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bn ? 'বন্ধ করুন' : 'Close dialog'}
            className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-2 inline-flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 text-xs">
          <p className="text-[var(--text-secondary)] leading-relaxed">
            {bn
              ? `উচ্চ-প্রভাবশালী কার্য "${actionLabel}" সম্পাদনের জন্য গত ৫ মিনিটের মধ্যে MFA-যাচাইকৃত আইডিপি সেশন এবং অপারেটর নিশ্চিতকরণ প্রয়োজন।`
              : `Executing "${actionLabel}" requires a fresh MFA-verified Identity Provider session (authenticated within 5 minutes) plus operator confirmation.`}
          </p>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-3 py-2.5 space-y-1">
            <div className="text-xs text-[var(--text-muted)]">
              {bn ? 'অ্যাকশন স্কোপ' : 'Action Scope'}
            </div>
            <div className="font-mono text-xs text-[var(--text-primary)]">{actionScope}</div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={inputId} className="block font-medium text-[var(--text-primary)]">
              {bn
                ? `নিশ্চিত করতে আপনার ইমেইল লিখুন (${operatorEmail})`
                : `Confirm by entering your verified email (${operatorEmail})`}
            </label>
            <input
              id={inputId}
              type="text"
              autoComplete="off"
              data-autofocus="true"
              data-lpignore="true"
              data-1p-ignore="true"
              data-gramm="false"
              required
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              placeholder={operatorEmail}
              className="w-full min-h-[44px] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-base sm:text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger)]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-[36px] px-4 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface)] cursor-pointer whitespace-nowrap"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting || phrase.trim().length < 4}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--accent-primary-fg)] cursor-pointer whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? (bn ? 'যাচাই হচ্ছে...' : 'Verifying...') : bn ? 'যাচাই ও অগ্রসর হন' : 'Verify & Continue'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export interface SessionExpiryDialogProps {
  open: boolean;
  reason: 'revoked' | 'expiring';
  bn: boolean;
  onSignOut: () => void;
  onDismiss?: () => void;
}

export const SessionExpiryDialog: React.FC<SessionExpiryDialogProps> = ({
  open,
  reason,
  bn,
  onSignOut,
  onDismiss,
}) => {
  const isRevoked = reason === 'revoked';
  const titleId = useId();
  const dialogRef = useFocusTrap<HTMLDivElement>(open, !isRevoked ? onDismiss : undefined);

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-xl border border-[var(--status-danger-border)] bg-[var(--surface-elevated)] gs-card-elevated text-[var(--text-primary)] shadow-[var(--shadow-modal)] p-5 space-y-4 focus:outline-none"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-[var(--status-danger)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 id={titleId} className="text-sm font-semibold">
              {isRevoked
                ? bn
                  ? 'সেশন বাতিল করা হয়েছে'
                  : 'Operator Session Revoked'
                : bn
                  ? 'সেশনের মেয়াদ শেষ হতে চলেছে'
                  : 'Session Expiring Soon'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isRevoked
                ? bn
                  ? 'নিরাপত্তা গভর্নেন্স বা গ্লোবাল লগআউটের মাধ্যমে আপনার সেশন বাতিল হয়েছে। পুনরায় সাইন ইন করুন।'
                  : 'Your session was invalidated by security governance or global logout. Protected endpoints will reject existing credentials until you sign in again.'
                : bn
                  ? 'আপনার যাচাইকৃত সেশনের মেয়াদ শীঘ্রই শেষ হবে। নিরবচ্ছিন্ন কাজের জন্য পুনরায় সাইন ইন করুন।'
                  : 'Your verified operator session is approaching expiration. Sign in again to maintain uninterrupted access.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {!isRevoked && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[44px] sm:min-h-[36px] px-4 py-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-xs font-medium text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              {bn ? 'পরে' : 'Dismiss'}
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--status-danger)] hover:opacity-90 text-xs font-semibold text-[var(--status-danger-fg)] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{bn ? 'সাইন আউট ও পুনরায় লগইন' : 'Sign Out & Re-Authenticate'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const OfflineIndicator: React.FC<{ bn: boolean; apiOffline?: boolean }> = ({
  bn,
  apiOffline,
}) => {
  const [browserOffline, setBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const onOffline = () => setBrowserOffline(true);
    const onOnline = () => setBrowserOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!browserOffline && !apiOffline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2.5 text-xs text-[var(--status-warning)]"
    >
      <div className="flex items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="text-[var(--text-primary)]">
          {browserOffline
            ? bn
              ? 'নেটওয়ার্ক সংযোগ বিচ্ছিন্ন। সংরক্ষণ ও সার্ভার-যাচাইকৃত কার্যসমূহ অস্থায়ীভাবে স্থগিত।'
              : 'Network connection offline. Server-verified security mutations are paused until connectivity resumes.'
            : bn
              ? 'ব্যাকএন্ড API অস্থায়ীভাবে সাড়া দিচ্ছে না। পুনরায় সংযোগের চেষ্টা চলছে।'
              : 'Backend API temporarily unreachable. Retry or verify service health in the Command Portal.'}
        </span>
      </div>
    </div>
  );
};

export type BannerClassificationLevel = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';

export const ClassificationBanner: React.FC<{
  level: BannerClassificationLevel;
  tenantLabel?: string;
  bn: boolean;
}> = ({ level, tenantLabel, bn }) => {
  const styles: Record<BannerClassificationLevel, { bar: string; en: string; bn: string }> = {
    L1: {
      bar: 'border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]',
      en: 'L1 · Public — Approved institutional release',
      bn: 'L1 · পাবলিক — অনুমোদিত প্রাতিষ্ঠানিক প্রকাশ',
    },
    L2: {
      bar: 'border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]',
      en: 'L2 · Internal — Authorized agency operational use',
      bn: 'L2 · অভ্যন্তরীণ — অনুমোদিত সংস্থার ব্যবহারের জন্য',
    },
    L3: {
      bar: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]',
      en: 'L3 · Confidential — Encrypted & tenant-isolated access',
      bn: 'L3 · গোপনীয় — এনক্রিপ্টেড ও টেন্যান্ট-বিচ্ছিন্ন প্রবেশাধিকার',
    },
    L4: {
      bar: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
      en: 'L4 · Restricted — MFA & Immutable Audit Active',
      bn: 'L4 · সংরক্ষিত — MFA ও অপরিবর্তনীয় অডিট সক্রিয়',
    },
    L5: {
      bar: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
      en: 'L5 · Highly Restricted — Dual-Control Custody & Zero External Egress',
      bn: 'L5 · অতি সংরক্ষিত — দ্বৈত-নিয়ন্ত্রণ ও বহিরাগত ইগ্রেস নিষিদ্ধ',
    },
  };
  const cfg = styles[level];
  return (
    <div
      role="region"
      aria-label={bn ? 'ডাটা শ্রেণিবিন্যাস ব্যানার' : 'Data classification banner'}
      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-mono ${cfg.bar}`}
    >
      <span className="font-semibold">{bn ? cfg.bn : cfg.en}</span>
      {tenantLabel && (
        <span className="text-[var(--text-secondary)]">
          {bn ? 'স্কোপ:' : 'Scope:'} {tenantLabel}
        </span>
      )}
    </div>
  );
};

export const PWAInstallButton: React.FC<{
  bn: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
}> = ({ bn, isInstallable, isInstalled, isIOS, onInstall }) => {
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const iosTitleId = useId();
  const iosDialogRef = useFocusTrap<HTMLDivElement>(showIOSGuide, () => setShowIOSGuide(false));

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void onInstall()}
        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--status-success)] hover:opacity-90 cursor-pointer whitespace-nowrap"
      >
        <span>{bn ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface)] cursor-pointer whitespace-nowrap"
        >
          <span>{bn ? 'iOS ইনস্টল' : 'Install on iOS'}</span>
        </button>
        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={iosTitleId}
            className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-black/70 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div
              ref={iosDialogRef}
              tabIndex={-1}
              className="w-full max-w-sm rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] gs-card-elevated p-5 text-[var(--text-primary)] shadow-[var(--shadow-modal)] space-y-3 focus:outline-none"
            >
              <h3 id={iosTitleId} className="text-sm font-semibold">
                {bn ? 'iPhone / iPad-এ GovShield ইনস্টল করুন' : 'Install GovShield on iPhone / iPad'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {bn
                  ? '১. Safari টুলবারে Share বাটনে ট্যাপ করুন। ২. নিচে স্ক্রল করে "Add to Home Screen" নির্বাচন করুন।'
                  : '1. Tap the Share button in the Safari toolbar. 2. Scroll down and select "Add to Home Screen".'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-md bg-[var(--accent-primary)] py-2 text-xs font-semibold text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] cursor-pointer"
              >
                {bn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

