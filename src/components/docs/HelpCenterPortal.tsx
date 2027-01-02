import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Shield,
  Search,
  BookOpen,
  Terminal,
  Laptop,
  Server,
  Globe,
  KeyRound,
  FileCode,
  CheckCircle2,
  Copy,
  Check,
  ChevronRight,
  AlertTriangle,
  Layers,
  Cpu,
  ArrowLeft,
  Users,
  Lock,
  FileCheck,
  ExternalLink,
  HelpCircle,
  Clock,
  Sparkles,
  Radio,
  Zap,
  Scale,
  Menu,
  X,
  ShieldCheck,
  Printer,
} from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';
import { auth, authFetch, signInWithGoogle } from '../../lib/firebase';
import { MasterDocsReader } from './MasterDocsReader';
import { useTheme } from '../../context/ThemeContext';
import { ThemeModeSegmentedControl } from '../ui/PlatformPrimitives';
import { GovShieldMark } from '../ui/GovShieldMark';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { LivePlatformStatusStrip } from '../../site/components/LivePlatformStatusStrip';
import {
  HELP_CENTER_ARTICLES,
  type DocArticle,
  type GuideCategory,
} from './helpCenterArticles';

const PUBLIC_DOC_CATEGORIES = new Set<GuideCategory>(['windows', 'docker', 'websites_50k', 'system_docs']);
const VALID_DOC_CATEGORIES = new Set<GuideCategory>([
  'windows',
  'docker',
  'websites_50k',
  'soc_manual',
  'radar_sim',
  'approvals_cli',
  'soar_range',
  'ciso_forensics',
  'rbac_matrix',
  'pilot_iso',
  'nextgen_soc',
  'pqc_critical_infra',
  'platform_governance',
  'assurance_resilience',
  'system_docs',
]);
const SAFE_DOC_ID_REGEX = /^[a-z0-9\-]{2,64}$/;

function readInitialDocsParams(): { category: GuideCategory; docId: string | null } {
  if (typeof window === 'undefined') {
    return { category: 'windows', docId: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawDoc = params.get('doc')?.trim() || '';
  const validDoc = SAFE_DOC_ID_REGEX.test(rawDoc) ? rawDoc : null;
  if (validDoc) {
    return { category: 'system_docs', docId: validDoc };
  }
  const rawCat = params.get('cat')?.trim() as GuideCategory | undefined;
  if (rawCat && VALID_DOC_CATEGORIES.has(rawCat)) {
    return { category: rawCat, docId: null };
  }
  return { category: 'windows', docId: null };
}

interface HelpCenterPortalProps {
  initialLocale?: SiteLocale;
  onReturnToWebsite: (locale?: SiteLocale) => void;
  onOpenConsole?: () => void;
  onOpenCommand?: () => void;
  onLocaleChange?: (locale: SiteLocale) => void;
}

interface RestrictedRunbookBrief {
  id: string;
  category: string;
  titleBn: string;
  titleEn: string;
  commandReference: string;
  noteBn: string;
  noteEn: string;
}

interface RestrictedAuthState {
  status: 'IDLE' | 'LOADING' | 'VERIFIED' | 'UNVERIFIED';
  verifiedOperator?: {
    uid: string;
    email: string;
    roles: string[];
    isPlatformAdmin: boolean;
    roleSource: string;
    mfaVerified: boolean;
  };
  runbooks: RestrictedRunbookBrief[];
  error?: string;
}

// GuideCategory, CodeSnippet, DocArticle, and HELP_CENTER_ARTICLES live in ./helpCenterArticles.tsx.

export const HelpCenterPortal: React.FC<HelpCenterPortalProps> = ({
  initialLocale = 'bn',
  onReturnToWebsite,
  onOpenConsole,
  onOpenCommand,
  onLocaleChange,
}) => {
  const [initialParams] = useState(readInitialDocsParams);
  const [locale, setLocale] = useState<SiteLocale>(initialLocale);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<GuideCategory>(initialParams.category);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [signedInUser, setSignedInUser] = useState<User | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [externalSelectedDocId, setExternalSelectedDocId] = useState<string | null>(initialParams.docId);
  const [activeMasterDocId, setActiveMasterDocId] = useState<string | null>(initialParams.docId);
  const [restrictedAuthState, setRestrictedAuthState] = useState<RestrictedAuthState>({
    status: 'IDLE',
    runbooks: [],
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (activeCategory === 'windows' && !activeMasterDocId) {
      url.searchParams.delete('cat');
      url.searchParams.delete('doc');
    } else {
      url.searchParams.set('cat', activeCategory);
      if (activeCategory === 'system_docs' && activeMasterDocId) {
        url.searchParams.set('doc', activeMasterDocId);
      } else {
        url.searchParams.delete('doc');
      }
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, [activeCategory, activeMasterDocId]);

  useEffect(() => {
    setLocale(initialLocale);
  }, [initialLocale]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setSignedInUser(u);
      if (!u) {
        setRestrictedAuthState({ status: 'IDLE', runbooks: [] });
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!signedInUser) return;
    let active = true;
    setRestrictedAuthState((prev) => ({ ...prev, status: 'LOADING', error: undefined }));

    (async () => {
      try {
        const res = await authFetch('/api/v1/docs/restricted');
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setRestrictedAuthState({
            status: 'UNVERIFIED',
            runbooks: [],
            error: data?.detail || `HTTP ${res.status}`,
          });
          return;
        }
        setRestrictedAuthState({
          status: 'VERIFIED',
          verifiedOperator: data.verifiedOperator,
          runbooks: Array.isArray(data.runbooks) ? data.runbooks : [],
        });
      } catch (err) {
        if (!active) return;
        setRestrictedAuthState({
          status: 'UNVERIFIED',
          runbooks: [],
          error: err instanceof Error ? err.message : 'Network error verifying operator access',
        });
      }
    })();

    return () => {
      active = false;
    };
  }, [signedInUser]);

  const bn = locale === 'bn';
  const handleSelectLocale = (next: SiteLocale) => {
    setLocale(next);
    onLocaleChange?.(next);
  };
  const isActiveCategoryRestricted = !PUBLIC_DOC_CATEGORIES.has(activeCategory);
  const isRestrictedVerified = Boolean(signedInUser && restrictedAuthState.status === 'VERIFIED');
  const isRestrictedLocked = isActiveCategoryRestricted && !isRestrictedVerified;

  const [signingIn, setSigningIn] = useState(false);
  const [signInFeedback, setSignInFeedback] = useState<string | null>(null);

  const handleDocsSignIn = async () => {
    setSigningIn(true);
    setSignInFeedback(null);
    try {
      const credential = await signInWithGoogle();
      if (!credential) {
        setSignInFeedback(
          bn
            ? 'সাইন-ইন পপআপ বাতিল করা হয়েছে। অনুমোদিত প্রাতিষ্ঠানিক অ্যাকাউন্ট দিয়ে আবার চেষ্টা করুন।'
            : 'Sign-in popup was closed before completing verification. Click again when ready.',
        );
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
      if (code === 'auth/popup-blocked') {
        setSignInFeedback(
          bn
            ? 'ব্রাউজার সাইন-ইন পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।'
            : 'Sign-in popup was blocked by your browser. Allow popups for this site and retry.',
        );
      } else {
        setSignInFeedback(
          bn
            ? 'প্রাতিষ্ঠানিক সাইন ইন সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Institutional sign-in could not be completed. Please try again.',
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const openMasterDocument = (docId: string) => {
    setActiveCategory('system_docs');
    setSearchQuery('');
    setExternalSelectedDocId(docId);
  };

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedSnippet(id);
      setTimeout(() => {
        setCopiedSnippet(null);
      }, 2000);
    } catch {
      // Clipboard API may be blocked by iframe permissions policy
    }
  };

  const categories: {
    id: GuideCategory;
    labelBn: string;
    labelEn: string;
    icon: React.ElementType;
    badge: string;
  }[] = [
    {
      id: 'windows',
      labelBn: '১. উইন্ডোজ লোকাল রান (Python/Node)',
      labelEn: '1. Windows Native (Python/Node)',
      icon: Laptop,
      badge: 'PowerShell',
    },
    {
      id: 'docker',
      labelBn: '২. ডকার কম্পোজ ডেপ্লয়মেন্ট',
      labelEn: '2. Docker Deployment',
      icon: Server,
      badge: 'Containers',
    },
    {
      id: 'websites_50k',
      labelBn: '৩. বৃহৎ স্কেল পোর্টাল প্রতিরক্ষা (রেফারেন্স)',
      labelEn: '3. Large-Scale Portal Defense (Reference)',
      icon: Globe,
      badge: 'eBPF + Go',
    },
    {
      id: 'soc_manual',
      labelBn: '৪. এসওসি অ্যানালিস্ট ইউজার ম্যানুয়াল',
      labelEn: '4. SOC Analyst User Manual',
      icon: Terminal,
      badge: 'Workflow',
    },
    {
      id: 'radar_sim',
      labelBn: '৫. থ্রেট রাডার ও FIM স্যান্ডবক্স (সিমুলেশন)',
      labelEn: '5. Threat Radar & FIM Sandbox (Lab)',
      icon: Radio,
      badge: 'Lab Sandbox',
    },
    {
      id: 'approvals_cli',
      labelBn: '৬. ফোর-আইজ ডুয়াল-কন্ট্রোল ও সিএলআই',
      labelEn: '6. Four-Eyes Approvals & CLI',
      icon: Users,
      badge: 'Dual Control',
    },
    {
      id: 'soar_range',
      labelBn: '৭. এসওএআর প্লেবুক ও সাইবার রেঞ্জ মহড়া',
      labelEn: '7. SOAR Runbooks & Cyber Range',
      icon: Zap,
      badge: 'Automation',
    },
    {
      id: 'ciso_forensics',
      labelBn: '৮. সিআইএসও ড্যাশবোর্ড ও কোর্ট এভিডেন্স',
      labelEn: '8. CISO Hub & Legal Forensics',
      icon: Scale,
      badge: 'Executive',
    },
    {
      id: 'rbac_matrix',
      labelBn: '৯. আইএএম ও রোল ম্যাট্রিক্স (RBAC)',
      labelEn: '9. IAM & Role Matrix (RBAC)',
      icon: KeyRound,
      badge: 'Zero Trust',
    },
    {
      id: 'pilot_iso',
      labelBn: '১০. পাইলট অনবোর্ডিং ও ISO 27001',
      labelEn: '10. Pilot Onboarding & ISO 27001',
      icon: FileCheck,
      badge: 'Compliance',
    },
    {
      id: 'nextgen_soc',
      labelBn: '১১. এআই হান্টিং, ডার্কওয়েব ও বিজিপি সেন্টিনেল',
      labelEn: '11. AI Threat Hunter, Dark Web & BGP',
      icon: Sparkles,
      badge: 'NextGen 5-in-1',
    },
    {
      id: 'pqc_critical_infra',
      labelBn: '১২. কোয়ান্টাম, স্ক্যাডা, স্যাটেলাইট ও ডিপফেক',
      labelEn: '12. PQC, SCADA, Satellite & Deepfake',
      icon: Cpu,
      badge: 'National Shield',
    },
    {
      id: 'platform_governance',
      labelBn: '১৩. AI কিল সুইচ, ট্রান্সপাইলার ও কমান্ড পোর্টাল',
      labelEn: '13. AI Kill Switch, Transpiler & Command',
      icon: ShieldCheck,
      badge: 'Control Plane',
    },
    {
      id: 'assurance_resilience',
      labelBn: '১৪. অ্যাশিওরেন্স, বেঞ্চমার্ক ও ব্যাকআপ DR',
      labelEn: '14. Assurance, Benchmarks & Backups',
      icon: Layers,
      badge: 'Resilience',
    },
    {
      id: 'system_docs',
      labelBn: '১৫. টেকনিক্যাল স্পেকস, এডিআর ও রানবুক (Docs Hub)',
      labelEn: '15. Technical Specs, ADRs & Runbooks (Docs Hub)',
      icon: FileCode,
      badge: '73 Master Docs',
    },
  ];

  const articles: DocArticle[] = HELP_CENTER_ARTICLES;

  const isSearching = searchQuery.trim().length > 0;

  // Cross-category search when query is active; active category filter otherwise.
  // Prevent search-oracle probing of restricted article summaries/snippets for unverified visitors.
  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((art) => {
      if (!q) {
        return art.category === activeCategory;
      }
      const isRestrictedLockedArt = !PUBLIC_DOC_CATEGORIES.has(art.category) && !isRestrictedVerified;
      const titleMatch =
        art.titleBn.toLowerCase().includes(q) || art.titleEn.toLowerCase().includes(q);
      if (isRestrictedLockedArt) {
        return titleMatch;
      }
      return (
        titleMatch ||
        art.summaryBn.toLowerCase().includes(q) ||
        art.summaryEn.toLowerCase().includes(q) ||
        (art.snippets &&
          art.snippets.some(
            (s) =>
              s.title.toLowerCase().includes(q) ||
              (s.titleEn && s.titleEn.toLowerCase().includes(q)) ||
              s.code.toLowerCase().includes(q) ||
              (s.description && s.description.toLowerCase().includes(q)) ||
              (s.descriptionEn && s.descriptionEn.toLowerCase().includes(q))
          ))
      );
    });
  }, [articles, activeCategory, searchQuery, isRestrictedVerified]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const { preference, setPreference } = useTheme();
  const mobileMenuRef = useFocusTrap<HTMLDivElement>(mobileNavOpen, () => setMobileNavOpen(false));

  return (
    <div className="gs-docs-shell min-h-dvh bg-[var(--background)] text-[var(--text-primary)] flex flex-col font-sans">
      <a href="#main-content" className="gs-skip-link">
        {bn ? 'মূল কনটেন্টে যান' : 'Skip to main content'}
      </a>
      {/* Top Header */}
      <header className="sticky top-0 z-[var(--z-header)] border-b border-[var(--border-subtle)] bg-[var(--surface)]/95 backdrop-blur-md">
        <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <GovShieldMark size={30} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-sm font-bold tracking-tight text-[var(--text-primary)]">GovShield AI</span>
                <span aria-hidden="true" className="text-[var(--text-muted)] hidden sm:inline">·</span>
                <span className="text-xs font-semibold text-[var(--accent-primary)] hidden sm:inline">
                  {bn ? 'হেল্প সেন্টার ও ম্যানুয়াল' : 'Help Center & Manual'}
                </span>
                <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono bg-[var(--surface-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] ml-1">
                  {bn ? 'সভরেন ডক্স' : 'Sovereign Docs'}
                </span>
              </div>
              <div className="text-xs text-[var(--text-secondary)] truncate max-w-[180px] sm:max-w-md">
                {bn
                  ? 'আর্কিটেকচারাল গাইড, সেটআপ ও লাইভ রানবুক'
                  : 'Architectural Guides, Setup & Live Runbooks'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Environment Pill (Track B Guardrail) */}
            <span
              className="hidden 2xl:inline-flex min-h-[36px] items-center px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] font-mono text-xs font-medium tracking-wider text-[var(--text-muted)] whitespace-nowrap shrink-0"
              title={bn ? 'ট্র্যাক বি ডেভেলপমেন্ট ও স্যান্ডবক্স হাব' : 'Track B Development & Sandbox Hub'}
            >
              SANDBOX / DEV HUB
            </span>

            {/* Print Current Guide */}
            <button
              type="button"
              onClick={() => window.print()}
              aria-label={bn ? 'ডকুমেন্ট প্রিন্ট করুন' : 'Print documentation'}
              title={bn ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save as PDF'}
              className="gs-no-print hidden md:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {/* Unified 3-State Theme Switcher (hidden in <sm header, available in mobile menu) */}
            <div className="hidden sm:inline-flex shrink-0">
              <ThemeModeSegmentedControl
                value={preference}
                onChange={setPreference}
                bn={bn}
                compact
              />
            </div>

            {/* Unified Language Selector */}
            <div
              role="group"
              aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
              className="flex items-center p-0.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded-md shrink-0"
            >
              <button
                type="button"
                onClick={() => handleSelectLocale('bn')}
                aria-pressed={locale === 'bn'}
                className={`min-h-[28px] px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'bn'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => handleSelectLocale('en')}
                aria-pressed={locale === 'en'}
                className={`min-h-[28px] px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'en'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Secondary Cross-Portal Links */}
            <button
              type="button"
              onClick={() => onReturnToWebsite(locale)}
              className="hidden lg:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{bn ? 'সাইটে ফিরুন' : 'Website'}</span>
            </button>

            {onOpenCommand ? (
              <button
                type="button"
                onClick={onOpenCommand}
                className="hidden xl:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              >
                <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
              </button>
            ) : (
              <a
                href="/command"
                className="hidden xl:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors shrink-0 whitespace-nowrap"
              >
                <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
              </a>
            )}

            {/* Primary Sovereign Emerald CTA — Enterprise SOC Console */}
            {onOpenConsole ? (
              <button
                type="button"
                onClick={onOpenConsole}
                className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
              </button>
            ) : (
              <a
                href="/console"
                className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 whitespace-nowrap"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
              </a>
            )}

            {/* Mobile & Tablet Quick Navigation Toggle (<lg) */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="docs-mobile-portal-menu"
              aria-label={bn ? 'পোর্টাল মেনু খুলুন' : 'Toggle portal navigation menu'}
              className="lg:hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Quick Portal Switcher Drawer (<lg) */}
        {mobileNavOpen && (
          <div
            ref={mobileMenuRef}
            id="docs-mobile-portal-menu"
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            aria-label={bn ? 'ডকুমেন্টেশন পোর্টাল মেনু' : 'Documentation portal menu'}
            className="lg:hidden border-t border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3 space-y-3 focus:outline-none"
          >
            <div className="flex flex-wrap gap-2">
              {onOpenCommand ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onOpenCommand();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
                </button>
              ) : (
                <a
                  href="/command"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
                </a>
              )}
              {onOpenConsole ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    onOpenConsole();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  <Shield className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
                </button>
              ) : (
                <a
                  href="/console"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <Shield className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onReturnToWebsite(locale);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{bn ? 'কর্পোরেট সাইট' : 'Corporate Website'}</span>
              </button>
            </div>
            <div className="sm:hidden pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {bn ? 'থিম মোড' : 'Theme'}
              </span>
              <ThemeModeSegmentedControl
                value={preference}
                onChange={setPreference}
                bn={bn}
                compact
              />
            </div>
          </div>
        )}
      </header>

      {/* Editorial Docs Header & Inline Search */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-medium text-[var(--text-muted)]">
                {bn
                  ? 'জাতীয় সাইবার প্রতিরক্ষা ডকুমেন্টেশন ও অপারেশনাল ম্যানুয়াল'
                  : 'Sovereign Cyber Defense Documentation & Operator Manual'}
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                {bn
                  ? 'GovShield AI নলেজ বেস ও ইউজার ম্যানুয়াল'
                  : 'GovShield AI Documentation & Manual'}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] max-w-[62ch] leading-[1.6]">
                {bn
                  ? 'উইন্ডোজ ও ডকার সেটআপ, বৃহৎ স্কেল পোর্টাল রেফারেন্স আর্কিটেকচার, এসওসি অপারেশনস, লাইভ মাস্টার ডক্স ও জিরো-ট্রাস্ট আরব্যাক পলিসির পূর্ণাঙ্গ নির্দেশিকা।'
                  : 'Reference manuals for Windows/Docker deployment, portal architecture, SOC workflows, live repository Master Docs, and Zero-Trust RBAC governance.'}
              </p>
            </div>

            {/* Inline Search Input */}
            <div className="lg:col-span-5">
              <div className="relative">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label={bn ? 'ডকুমেন্টেশন অনুসন্ধান করুন' : 'Search documentation'}
                  placeholder={
                    bn
                      ? 'সব ১৫ ক্যাটাগরিতে খুঁজুন (windows, docker, ebpf, soc, pqc, rbac, dr)...'
                      : 'Search all 15 categories (windows, docker, ebpf, soc, pqc, rbac, dr)...'
                  }
                  className="w-full min-h-[44px] rounded-md border border-[var(--border-strong)] bg-[var(--background)] pl-10 pr-16 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-primary)] focus:outline-hidden transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={bn ? 'অনুসন্ধান মুছুন' : 'Clear search query'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {bn ? 'মুছুন' : 'Clear'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <LivePlatformStatusStrip locale={locale} variant="surface" />
        </div>
        {/* Mobile Fast-Switch Category Dropdown */}
        <div className="lg:hidden mb-6 p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated space-y-2">
          <label htmlFor="mobile-category-select" className="flex items-center justify-between text-xs font-mono text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5 text-[var(--accent-primary)] font-semibold">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{bn ? 'গাইড ক্যাটাগরি নির্বাচন করুন:' : 'Select Guide Category:'}</span>
            </span>
            <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
              {categories.length} {bn ? 'টি ক্যাটাগরি' : 'Categories'}
            </span>
          </label>
          <select
            id="mobile-category-select"
            value={activeCategory}
            onChange={(e) => {
              setActiveCategory(e.target.value as GuideCategory);
              setSearchQuery('');
            }}
            aria-label={bn ? 'গাইড ক্যাটাগরি নির্বাচন করুন' : 'Select guide category'}
            className="w-full bg-[var(--surface-secondary)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-semibold rounded-md p-2.5 focus:border-[var(--accent-primary)] focus:outline-hidden cursor-pointer"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {bn ? cat.labelBn : cat.labelEn} [{cat.badge}]
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          {/* Desktop Sticky Navigation Sidebar (Col 1–3) */}
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[var(--text-muted)] px-2.5 pb-2">
                {bn ? 'গাইড ক্যাটাগরি' : 'Guide Categories'}
              </div>

              <div className="space-y-0.5">
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  const isActive = !isSearching && activeCategory === cat.id;
                  const isRestricted = !PUBLIC_DOC_CATEGORIES.has(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        setActiveCategory(cat.id);
                        setSearchQuery('');
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-medium'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`} aria-hidden="true" />
                        <span className="text-xs truncate">{bn ? cat.labelBn : cat.labelEn}</span>
                      </div>
                      <span className="text-xs font-mono text-[var(--text-muted)] shrink-0 ml-2 inline-flex items-center gap-1 tabular-nums">
                        {isRestricted && !isRestrictedVerified && <Lock className="h-3 w-3 text-[var(--status-warning)]" aria-hidden="true" />}
                        <span>{cat.badge}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct Support Reference */}
            <div className="pt-5 border-t border-[var(--border-subtle)] px-2.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                <HelpCircle className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>{bn ? 'জরুরি সহায়তা ও হেল্পডেস্ক' : 'Direct Support Channels'}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {bn
                  ? 'সরকারি দপ্তর বা ব্যাংকিং প্রতিষ্ঠানের অন-প্রিমিস ডেপ্লয়মেন্ট সহায়তার জন্য:'
                  : 'For on-premises government deployment or CERT coordination:'}
              </p>
              <div className="text-xs font-mono text-[var(--text-secondary)] space-y-1 pt-1">
                <div>security@govshield.ai</div>
                <div>info@govshield.ai</div>
              </div>
            </div>
          </aside>

          {/* Center Editorial Reading Column (72ch optimal prose measure) */}
          <main id="main-content" tabIndex={-1} className="lg:col-span-9 xl:col-span-6 space-y-6 focus:outline-none min-w-0">
            {/* Cross-Category Search Banner */}
            {isSearching && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-4 py-2.5 text-xs">
                <span className="font-mono text-[var(--text-primary)]">
                  {bn
                    ? `সকল ক্যাটাগরিতে "${searchQuery.trim()}" অনুসন্ধানে ${filteredArticles.length}টি ফলাফল পাওয়া গেছে`
                    : `Found ${filteredArticles.length} match(es) across all categories for "${searchQuery.trim()}"`}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] cursor-pointer"
                >
                  {bn ? 'ফিল্টার রিসেট করুন' : 'Reset search'}
                </button>
              </div>
            )}

            {/* Server-Verified Operator Provenance Banner for Restricted Categories */}
            {!isSearching && isActiveCategoryRestricted && signedInUser && restrictedAuthState.status === 'VERIFIED' && restrictedAuthState.verifiedOperator && (
              <div className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--status-success)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                    <span>
                      PROVENANCE: REAL · {bn ? 'সার্ভার-যাচাইকৃত অপারেটর সেশন' : 'SERVER-VERIFIED OPERATOR SESSION'}
                    </span>
                  </div>
                  <span className="rounded bg-[var(--surface)] border border-[var(--status-success-border)] px-2 py-0.5 text-xs font-mono text-[var(--text-primary)]">
                    {restrictedAuthState.verifiedOperator.roles.join(' · ')}
                  </span>
                </div>
                <div className="text-xs font-mono text-[var(--text-secondary)]">
                  {restrictedAuthState.verifiedOperator.email} · roleSource={restrictedAuthState.verifiedOperator.roleSource} · mfaVerified={String(restrictedAuthState.verifiedOperator.mfaVerified)}
                </div>
                {restrictedAuthState.runbooks.filter((rb) => rb.category === activeCategory).map((rb) => (
                  <div key={rb.id} className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] p-3 space-y-1">
                    <div className="text-xs font-semibold text-[var(--accent-primary)]">{bn ? rb.titleBn : rb.titleEn}</div>
                    <div className="text-xs text-[var(--text-secondary)] leading-relaxed">{bn ? rb.noteBn : rb.noteEn}</div>
                    <div className="text-xs font-mono text-[var(--status-success)] pt-0.5">{rb.commandReference}</div>
                  </div>
                ))}
              </div>
            )}

            {!isSearching && isActiveCategoryRestricted && signedInUser && restrictedAuthState.status === 'LOADING' ? (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center text-xs font-mono text-[var(--text-secondary)]">
                {bn ? 'সার্ভার থেকে অপারেটর রোল যাচাই করা হচ্ছে...' : 'Verifying server operator identity & roles...'}
              </div>
            ) : !isSearching && isRestrictedLocked ? (
              <div className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-8 text-center space-y-4">
                <Lock className="h-9 w-9 text-[var(--status-warning)] mx-auto" />
                <div className="space-y-1.5">
                  <div className="text-xs font-mono text-[var(--status-warning)]">
                    {restrictedAuthState.status === 'UNVERIFIED'
                      ? `PROVENANCE: UNVERIFIED · ${restrictedAuthState.error || 'SERVER AUTHORIZATION REQUIRED'}`
                      : 'RESTRICTED OPERATIONAL RUNBOOK · SERVER AUTHENTICATION REQUIRED'}
                  </div>
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    {bn
                      ? 'সংরক্ষিত অপারেশনাল ডকুমেন্টেশন দেখতে যাচাইকৃত সাইন ইন করুন'
                      : 'Sign In to View Restricted Operational Runbooks'}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] max-w-lg mx-auto leading-relaxed">
                    {bn
                      ? 'পাবলিক সেটআপ ও আর্কিটেকচার গাইড সবার জন্য উন্মুক্ত। এসওসি এসওপি, ব্রেক-গ্লাস, এবং আরব্যাক রানবুক অ্যাক্সেস করতে সার্ভার-যাচাইকৃত প্রাতিষ্ঠানিক সেশন প্রয়োজন।'
                      : 'Public architecture and setup guides remain open. Internal SOC SOPs, break-glass protocols, and RBAC matrices require a server-verified institutional sign-in.'}
                  </p>
                </div>
                {signInFeedback && (
                  <p role="alert" className="text-xs text-[var(--status-danger)] max-w-lg mx-auto">
                    {signInFeedback}
                  </p>
                )}
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleDocsSignIn()}
                  className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-60 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>
                    {signingIn
                      ? bn
                        ? 'সাইন ইন যাচাই হচ্ছে...'
                        : 'Verifying sign-in...'
                      : bn
                        ? 'গুগল প্রাতিষ্ঠানিক অ্যাকাউন্টে সাইন ইন'
                        : 'Sign in with Verified Identity'}
                  </span>
                </button>
              </div>
            ) : filteredArticles.length === 0 ? (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-8 text-center space-y-3">
                <Search className="h-8 w-8 text-[var(--text-muted)] mx-auto" />
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {bn ? 'কোনো ফলাফল পাওয়া যায়নি' : 'No matching articles found'}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {bn
                    ? 'আপনার সার্চ কুয়েরি পরিবর্তন করে আবার চেষ্টা করুন।'
                    : 'Try adjusting your search terms.'}
                </p>
              </div>
            ) : (
              filteredArticles.map((article) => {
                const isRestrictedMatch = !PUBLIC_DOC_CATEGORIES.has(article.category) && !isRestrictedVerified;
                const catMeta = categoryMap.get(article.category);

                if (isSearching && isRestrictedMatch) {
                  return (
                    <article
                      key={article.id}
                      className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--surface)] gs-card-elevated p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded bg-[var(--status-warning-bg)] px-2 py-0.5 text-xs font-mono text-[var(--status-warning)]">
                          <Lock className="h-3 w-3" />
                          <span>{catMeta ? (bn ? catMeta.labelBn : catMeta.labelEn) : article.category}</span>
                        </span>
                        <span className="text-xs font-mono text-[var(--status-warning)]">RESTRICTED RUNBOOK</span>
                      </div>
                      <h2 className="text-base font-bold text-[var(--text-primary)]">
                        {bn ? article.titleBn : article.titleEn}
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {bn
                          ? 'এই সংরক্ষিত অপারেশনাল আর্টিকেলটি পড়তে ক্যাটাগরিতে গিয়ে যাচাইকৃত অ্যাকাউন্টে সাইন ইন করুন।'
                          : 'Open this restricted category and authenticate with a server-verified operator identity to view details.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCategory(article.category);
                          setSearchQuery('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded border border-[var(--status-warning-border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--status-warning)] hover:opacity-90 cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        <span>{bn ? 'ক্যাটাগরিতে যান ও আনলক করুন' : 'Go to Category & Authenticate'}</span>
                      </button>
                    </article>
                  );
                }

                return (
                  <article
                    key={article.id}
                    id={`doc-article-${article.id}`}
                    className="scroll-mt-24 border border-[var(--border-subtle)] rounded-[var(--radius-md)] bg-[var(--surface)] p-4 sm:p-7 space-y-6 min-w-0 overflow-hidden"
                  >
                    {/* Header info */}
                    <div className="border-b border-[var(--border-subtle)] pb-5 space-y-2.5 max-w-[72ch]">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-[var(--text-muted)]">
                        {isSearching && catMeta && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCategory(article.category);
                                setSearchQuery('');
                              }}
                              className="text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                            >
                              {bn ? catMeta.labelBn : catMeta.labelEn}
                            </button>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="text-[var(--text-primary)] font-medium">
                          {bn ? article.badgeBn : article.badgeEn}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {article.readTime}
                        </span>
                      </div>

                      <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        {bn ? article.titleBn : article.titleEn}
                      </h2>

                      <p className="text-sm text-[var(--text-secondary)] leading-[1.6]">
                        {bn ? article.summaryBn : article.summaryEn}
                      </p>
                    </div>

                    {/* Article Prose Content */}
                    <div>{bn ? article.contentBn : article.contentEn}</div>

                    {/* Live Master Repository Reader embedded in System Docs */}
                    {article.id === 'system-docs-master-catalog' && (
                      <div className="pt-2 border-t border-[var(--border-subtle)]">
                        <MasterDocsReader
                          locale={locale}
                          externalSelectedDocId={externalSelectedDocId}
                          onClearExternalSelection={() => setExternalSelectedDocId(null)}
                          isRestrictedVerified={isRestrictedVerified}
                          onRequestSignIn={() => void handleDocsSignIn()}
                          onActiveDocChange={setActiveMasterDocId}
                        />
                      </div>
                    )}

                    {/* Code Snippets with 1-Click Copy (Print-Ready .gs-dark-terminal) */}
                    {article.snippets && article.snippets.length > 0 && (
                      <div className="space-y-4 pt-2">
                        <div className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                          <Terminal className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                          <span>
                            {bn ? 'কপিযোগ্য কমান্ড ও কনফিগারেশন রেফারেন্স' : 'Command & Configuration Reference'}
                          </span>
                        </div>

                        <div className="space-y-3.5">
                          {article.snippets.map((snip, sIdx) => {
                            const snippetKey = `${article.id}-${sIdx}`;
                            const isCopied = copiedSnippet === snippetKey;
                            const snippetTitle = bn ? snip.title : snip.titleEn || snip.title;
                            const snippetDesc = bn ? snip.description : snip.descriptionEn || snip.description;
                            return (
                              <div
                                key={snippetKey}
                                className="gs-dark-terminal rounded-md border overflow-hidden"
                              >
                                <div className="gs-terminal-header flex items-center justify-between gap-3 px-3.5 py-2.5">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="text-xs font-medium truncate">
                                      {snippetTitle}
                                    </span>
                                    <span className="gs-terminal-lang hidden sm:inline font-mono text-xs shrink-0">
                                      {snip.language}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(snip.code, snippetKey)}
                                    className={`gs-no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                                      isCopied ? 'gs-terminal-copy-done' : 'gs-terminal-copy'
                                    }`}
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check className="h-3 w-3" aria-hidden="true" />
                                        <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" aria-hidden="true" />
                                        <span>{bn ? 'কপি করুন' : 'Copy'}</span>
                                      </>
                                    )}
                                  </button>
                                </div>

                                {snippetDesc && (
                                  <div className="gs-terminal-desc px-3.5 py-2 text-xs leading-relaxed">
                                    {snippetDesc}
                                  </div>
                                )}

                                <pre
                                  tabIndex={0}
                                  aria-label={bn ? 'কোড স্নিপেট' : 'Code snippet'}
                                  className="gs-terminal-code p-3.5 text-xs font-mono overflow-x-auto max-w-full leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                                >
                                  <code>{snip.code}</code>
                                </pre>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Direct Links to Authoritative Repository Master Docs (.md) */}
                    {article.relatedDocIds && article.relatedDocIds.length > 0 && (
                      <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
                        <div className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                          <FileCode className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                          <span>
                            {bn ? 'সম্পর্কিত পূর্ণাঙ্গ মাস্টার ডকুমেন্ট (.md) পড়ুন' : 'Read Full Repository Master Specifications (.md)'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {article.relatedDocIds.map((docId) => (
                            <button
                              key={`${article.id}-doc-${docId}`}
                              type="button"
                              onClick={() => openMasterDocument(docId)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{docId}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}

            {/* Bottom Navigation CTA */}
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <div className="text-xs font-semibold text-[var(--accent-primary)]">
                  {bn ? 'এখনই এসওসি অপারেশন শুরু করতে চান?' : 'Ready to start SOC operations?'}
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {bn
                    ? 'ইন্টারেক্টিভ কনসোলে প্রবেশ করে লাইভ অ্যালার্ট ট্রায়াজ ও এআই ফরেনসিক পরীক্ষা করুন।'
                    : 'Launch the live interactive console to inspect alerts and run AI briefs.'}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
                {onOpenConsole && (
                  <button
                    type="button"
                    onClick={onOpenConsole}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>{bn ? 'এসওসি কনসোলে যান' : 'Launch SOC Console'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReturnToWebsite(locale)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  <span>{bn ? 'কর্পোরেট হোম' : 'Corporate Home'}</span>
                </button>
              </div>
            </div>
          </main>

          {/* Right Sticky "On This Page" Outline Rail (xl+) */}
          <aside
            aria-label={bn ? 'এই পৃষ্ঠায়' : 'On this page'}
            className="hidden xl:block xl:col-span-3 xl:sticky xl:top-20 space-y-3"
          >
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-4 space-y-3">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {bn ? 'এই পৃষ্ঠায়' : 'On This Page'}
              </div>
              {filteredArticles.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {bn ? 'কোনো প্রবন্ধ নেই' : 'No sections in view'}
                </p>
              ) : (
                <nav aria-label={bn ? 'পৃষ্ঠার সূচিপত্র' : 'Page table of contents'}>
                  <ul className="space-y-1.5 border-l border-[var(--border-subtle)] pl-3">
                    {filteredArticles.map((art) => (
                      <li key={`toc-${art.id}`}>
                        <a
                          href={`#doc-article-${art.id}`}
                          className="block py-0.5 text-xs text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors leading-snug"
                        >
                          {bn ? art.titleBn : art.titleEn}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
              <div className="pt-2.5 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] tabular-nums">
                {filteredArticles.length}{' '}
                {bn ? 'টি নির্দেশিকা প্রদর্শিত' : filteredArticles.length === 1 ? 'guide in section' : 'guides in section'}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Institutional Responsive Footer for Docs Portal */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-secondary)] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Col 1: Brand & Sovereign Trust Statement */}
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <GovShieldMark size={22} className="shrink-0" />
                <span>{bn ? 'GovShield AI · ডকুমেন্টেশন' : 'GovShield AI · Documentation'}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {bn
                  ? 'জাতীয় সার্বভৌম সাইবার নিরাপত্তা প্ল্যাটফর্মের মানসম্পন্ন আর্কিটেকচারাল গাইড, অপারেশনাল রানবুক ও কারিগরি সহায়িকা।'
                  : 'Sovereign technical documentation, operational runbooks, and engineering references for national critical infrastructure.'}
              </p>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <span>{bn ? 'GoB সভরেন ডক্স কোর' : 'GoB Sovereign Docs Core'}</span>
              </div>
            </div>

            {/* Col 2: Core Platform Systems */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {bn ? 'প্ল্যাটফর্ম সিস্টেম' : 'Platform Systems'}
              </div>
              <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                <li>
                  {onOpenConsole ? (
                    <button
                      type="button"
                      onClick={onOpenConsole}
                      className="inline-flex items-center min-h-[24px] py-1 hover:text-[var(--accent-primary)] transition-colors cursor-pointer text-left"
                    >
                      {bn ? 'Enterprise SOC Console (লাইভ)' : 'Enterprise SOC Console (Live)'}
                    </button>
                  ) : (
                    <a href="/console" className="inline-flex items-center min-h-[24px] py-1 hover:text-[var(--accent-primary)] transition-colors">
                      {bn ? 'Enterprise SOC Console (লাইভ)' : 'Enterprise SOC Console (Live)'}
                    </a>
                  )}
                </li>
                <li>
                  {onOpenCommand ? (
                    <button
                      type="button"
                      onClick={onOpenCommand}
                      className="inline-flex items-center min-h-[24px] py-1 hover:text-[var(--status-success)] transition-colors cursor-pointer text-left"
                    >
                      {bn ? 'National Command Portal (কমান্ড)' : 'National Command Portal (Command)'}
                    </button>
                  ) : (
                    <a href="/command" className="inline-flex items-center min-h-[24px] py-1 hover:text-[var(--status-success)] transition-colors">
                      {bn ? 'National Command Portal (কমান্ড)' : 'National Command Portal (Command)'}
                    </a>
                  )}
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onReturnToWebsite(locale)}
                    className="inline-flex items-center min-h-[24px] py-1 hover:text-[var(--text-primary)] transition-colors cursor-pointer text-left"
                  >
                    {bn ? 'কর্পোরেট হোম ও সলিউশন' : 'Corporate Home & Solutions'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 3: Clickable Standard Documentation Index */}
            <div className="space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {bn ? 'প্রযুক্তিগত ডিরেক্টরি (ক্লিক করে পড়ুন)' : 'Technical Directory (Click to Read)'}
              </div>
              <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('readme')}
                    className="inline-flex items-center min-h-[24px] py-1 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    {bn ? 'অ্যাপ্লিকেশন ম্যাট্রিক্স ও কুইক স্টার্ট' : 'Application Matrix & Quick Start'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('architecture')}
                    className="inline-flex items-center min-h-[24px] py-1 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    {bn ? 'Z1–Z4 ট্রাস্ট জোনিং ও সীমানা' : 'Z1–Z4 Trust Zoning & Boundaries'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('deployment')}
                    className="inline-flex items-center min-h-[24px] py-1 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    {bn ? 'ডকার ও এয়ার-গ্যাপড গাইড' : 'Docker & Air-Gapped Guide'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('security')}
                    className="inline-flex items-center min-h-[24px] py-1 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    {bn ? 'জিরো-ট্রাস্ট আইএএম ও MFA পলিসি' : 'Zero-Trust IAM & MFA Policy'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('project-status')}
                    className="inline-flex items-center min-h-[24px] py-1 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    {bn ? 'প্রমাণ-ভিত্তিক গেট লেজার' : 'Evidence-Linked Gate Ledger'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('adr-001')}
                    className="inline-flex items-center min-h-[24px] py-1 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    {bn ? 'আর্কিটেকচার ডিসিশন রেকর্ডস' : 'Architecture Decision Records'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 4: Responsible Disclosure & Assistance */}
            <div className="space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {bn ? 'যোগাযোগ ও নিরাপত্তা' : 'Security & Inquiries'}
              </div>
              <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                <div>
                  <a href="mailto:security@govshield.ai" className="inline-flex items-center min-h-[24px] py-1 hover:text-[var(--accent-primary)] transition-colors">
                    security@govshield.ai
                  </a>
                </div>
                <div>
                  <a href="mailto:info@govshield.ai" className="inline-flex items-center min-h-[24px] py-1 hover:text-[var(--accent-primary)] transition-colors">
                    info@govshield.ai
                  </a>
                </div>
                <div className="text-xs text-[var(--text-muted)] pt-1">
                  {bn ? 'জরুরি ইনসিডেন্ট রেসপন্স ও সিআইআরটি কোঅর্ডিনেশন' : 'Emergency Incident Response & CIRT Coordination'}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Sovereign Residency Trust Strip */}
          <div className="pt-6 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span>Customer-Controlled On-Premises / Air-Gapped Architecture · Profile-Dependent Egress Policy</span>
            </div>
            <div>
              &copy; {new Date().getFullYear()} GovShield AI Technologies. {bn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
