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

type GuideCategory =
  | 'windows'
  | 'docker'
  | 'websites_50k'
  | 'soc_manual'
  | 'radar_sim'
  | 'approvals_cli'
  | 'soar_range'
  | 'ciso_forensics'
  | 'rbac_matrix'
  | 'pilot_iso'
  | 'nextgen_soc'
  | 'pqc_critical_infra'
  | 'platform_governance'
  | 'assurance_resilience'
  | 'system_docs';

interface CodeSnippet {
  language: 'powershell' | 'bash' | 'python' | 'json' | 'yaml';
  title: string;
  titleEn?: string;
  code: string;
  description?: string;
  descriptionEn?: string;
}

interface DocArticle {
  id: string;
  category: GuideCategory;
  titleBn: string;
  titleEn: string;
  summaryBn: string;
  summaryEn: string;
  readTime: string;
  badgeBn: string;
  badgeEn: string;
  snippets?: CodeSnippet[];
  contentBn: React.ReactNode;
  contentEn: React.ReactNode;
}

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
      badge: '23 Master Docs',
    },
  ];

  const articles: DocArticle[] = useMemo(
    () => [
      // 1. Windows Native Setup
      {
        id: 'windows-setup',
        category: 'windows',
        titleBn: 'উইন্ডোজ মেশিনে ডকার ছাড়া সরাসরি Python ও Node.js দিয়ে রান করার পূর্ণাঙ্গ গাইড',
        titleEn: 'Comprehensive Windows Native Setup Guide with Python & Node.js (No Docker Required)',
        summaryBn:
          'উইন্ডোজ PowerShell ব্যবহার করে ভার্চুয়াল এনভায়রনমেন্ট তৈরি, নির্ভরতা ইনস্টলেশন, সভরেন OIDC সিক্রেট সেটআপ এবং ব্যাকএন্ড-ফ্রন্টএন্ড একসাথে চালু করার ধাপ।',
        summaryEn:
          'Step-by-step setup using Windows PowerShell: venv creation, Python/Node dependency installation, sovereign OIDC / RS256 and secret configuration, and running servers concurrently.',
        readTime: '5 min read',
        badgeBn: 'উইন্ডোজ ১০ / ১১',
        badgeEn: 'Windows 10 / 11',
        snippets: [
          {
            language: 'powershell',
            title: 'ধাপ ১: PowerShell Execution Policy অনুমতি নিশ্চিতকরণ',
            titleEn: 'Step 1: Confirm PowerShell Execution Policy',
            description:
              'যদি স্ক্রিপ্ট রান করার সময় ExecutionPolicy সংক্রান্ত লাল ত্রুটি আসে, তবে অ্যাডমিনিস্ট্রেটর হিসেবে PowerShell খুলে এটি রান করুন:',
            descriptionEn:
              'If PowerShell blocks script execution with an ExecutionPolicy error, open PowerShell as Administrator and run:',
            code: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`,
          },
          {
            language: 'powershell',
            title: 'ধাপ ২: রুট ওয়ার্কস্পেস ও এক্সপ্রেস সার্ভার চালু (Node.js 22 LTS)',
            titleEn: 'Step 2: Start Root Workspace & Express Server (Node.js 22 LTS)',
            description: 'প্রজেক্ট রুটে প্রবেশ করে ডিপেন্ডেন্সি ইনস্টল এবং পোর্ট ৩০০০-এ সার্ভার চালু করুন:',
            descriptionEn: 'Navigate to the project root, install dependencies, and start the server on port 3000:',
            code: `cd \\path\\to\\govshield-ai
copy .env.example .env
npm install
npm run lint
npm test
npm run dev`,
          },
          {
            language: 'powershell',
            title: 'ধাপ ৩: সভরেন এনভায়রনমেন্ট ও সার্ভার-সাইড MFA স্টেপ-আপ ভেরিয়েবল সেটআপ',
            titleEn: 'Step 3: Configure Sovereign Environment & Server-Side MFA Step-Up Vars',
            description: 'প্রোডাকশন/স্টেজিং রান করার আগে ৩২+ অক্ষরের ইউনিক সিক্রেট জেনারেট করে সেট করুন (কখনোই সোর্স কোডে লিখবেন না):',
            descriptionEn: 'Generate and export a unique 32+ character secret before staging or production runs (never commit secrets to source code):',
            code: `$env:NODE_ENV="development"
$env:GOVSHIELD_MFA_MODE="hmac_stepup"
$env:GOVSHIELD_MFA_STEPUP_SECRET="<GENERATE_32_PLUS_CHAR_SECRET>"
$env:GOVSHIELD_RATE_LIMIT_FAIL_POLICY="closed"
$env:REDIS_URL="redis://127.0.0.1:6379"`,
          },
          {
            language: 'powershell',
            title: 'ধাপ ৪: পাইথন কন্ট্রোল প্লেন ইউনিট ও ইন্টিগ্রেশন টেস্ট (services/api)',
            titleEn: 'Step 4: Run Python Control Plane Unit & Integration Tests (services/api)',
            description: 'FastAPI/Python কোর মডিউল ও রেগুলেটরি চেক রান করুন:',
            descriptionEn: 'Run the FastAPI/Python core control-plane modules and regulatory checks:',
            code: `$env:PYTHONPATH="services\\api"
python -m unittest discover -s services\\api\\tests -v`,
          },
          {
            language: 'powershell',
            title: 'ধাপ ৫: লোকাল হেলথ ও ডিস্ট্রিবিউটেড লিমিটার ভেরিফিকেশন',
            titleEn: 'Step 5: Verify Local Health & Distributed Rate Limiter',
            description: 'এন্ডপয়েন্ট ও সিকিউরিটি টেস্ট সঠিকভাবে কাজ করছে কি না যাচাই করুন:',
            descriptionEn: 'Confirm the health endpoint and security middleware respond as expected:',
            code: `# হেলথ ও রেট-লিমিটার প্রোব (Port 3000)
Invoke-RestMethod -Uri "http://127.0.0.1:3000/api/health" -Method Get`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              উইন্ডোজে GovShield AI চালানোর জন্য ডকারের কোনো বাধ্যবাধকতা নেই। আপনি সরাসরি উইন্ডোজ ১০ বা
              ১১ এর সাধারণ <strong>PowerShell</strong> টার্মিনাল ব্যবহার করে পাইথন ৩.১১+ এবং নোড.জেএস
              ১৮+ এর মাধ্যমে সম্পূর্ণ প্ল্যাটফর্মটি লোকাল মেশিনে চালাতে পারবেন।
            </p>
            <div className="rounded-md border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-4">
              <h4 className="text-xs font-semibold text-[var(--accent-primary)] uppercase tracking-wide">
                প্রয়োজনীয় প্রি-রিকুইজিট (Windows Prerequisites):
              </h4>
              <ul className="mt-2 list-disc list-inside space-y-1 text-[var(--text-secondary)] text-xs font-mono">
                <li>Python 3.11 অথবা 3.12 (Add python.exe to PATH টিক দেওয়া থাকতে হবে)</li>
                <li>Node.js 18.x অথবা 20.x LTS</li>
                <li>Git for Windows</li>
                <li>Windows PowerShell 5.1 অথবা PowerShell 7+</li>
              </ul>
            </div>
            <p>
              নিচের কোড ব্লকগুলো পর্যায়ক্রমে আপনার PowerShell-এ কপি-পেস্ট করে সহজেই সার্ভার রান করতে
              পারবেন।
            </p>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Docker is completely optional for running GovShield AI on Windows. You can execute both
              the FastAPI sovereign core and the React SOC console natively on Windows 10/11 using
              standard <strong>PowerShell</strong>, Python 3.11+, and Node.js 18+.
            </p>
            <div className="rounded-md border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-4">
              <h4 className="text-xs font-semibold text-[var(--accent-primary)] uppercase tracking-wide">
                Windows Prerequisites:
              </h4>
              <ul className="mt-2 list-disc list-inside space-y-1 text-[var(--text-secondary)] text-xs font-mono">
                <li>Python 3.11 or 3.12 (ensure &quot;Add python.exe to PATH&quot; was selected)</li>
                <li>Node.js 18.x or 20.x LTS</li>
                <li>Git for Windows</li>
                <li>Windows PowerShell 5.1 or PowerShell 7+</li>
              </ul>
            </div>
            <p>
              Follow the copyable PowerShell instructions below sequentially to bring up both tiers.
            </p>
          </div>
        ),
      },

      // 2. Docker Deployment
      {
        id: 'docker-deployment',
        category: 'docker',
        titleBn: 'ডকার ডেস্কটপ ও এন্টারপ্রাইজ কন্টেইনার কম্পোজ আর্কিটেকচার',
        titleEn: 'Docker Desktop & Enterprise Container Compose Architecture',
        summaryBn:
          'সম্পূর্ণ আইসোলেটেড এয়ার-গ্যাপড এনভায়রনমেন্টে Keycloak, PostgreSQL, Redis, vLLM এবং GovShield কোর একসাথে রান করার ১-কমান্ড পদ্ধতি।',
        summaryEn:
          'Single-command deployment with Keycloak OIDC, PostgreSQL, Redis, local vLLM AI model, and GovShield core under air-gapped isolation.',
        readTime: '4 min read',
        badgeBn: 'ডকার কম্পোজ',
        badgeEn: 'Docker Compose',
        snippets: [
          {
            language: 'bash',
            title: 'ডকার কম্পোজ ১-কমান্ড স্টার্টআপ',
            titleEn: 'Docker Compose One-Command Startup',
            description: 'ইনফ্রাস্ট্রাকচার ফোল্ডার থেকে সম্পূর্ণ স্ট্যাক ব্যাকগ্রাউন্ডে চালু করুন:',
            descriptionEn: 'Launch the full platform stack in detached mode from the infrastructure folder:',
            code: `# সম্পূর্ণ প্ল্যাটফর্ম চালু করুন
docker compose -f infrastructure/docker/docker-compose.platform.yml up -d

# কন্টেইনারগুলোর লাইভ স্ট্যাটাস দেখুন
docker compose -f infrastructure/docker/docker-compose.platform.yml ps`,
          },
          {
            language: 'bash',
            title: 'লাইভ লগস পর্যবেক্ষণ',
            titleEn: 'Tail Live Container Logs',
            description: 'কোর সার্ভিস ও ডিটেকশন ইঞ্জিনের লাইভ লগ দেখার কমান্ড:',
            descriptionEn: 'Follow live logs for core API services and the SOC console:',
            code: `# API কোর লুপ লগ
docker logs -f govshield-api-core

# কনসোল এক্সেস লগ
docker logs -f govshield-soc-console`,
          },
          {
            language: 'bash',
            title: 'ডকার স্ট্যাক বন্ধ বা রিস্টার্ট করা',
            titleEn: 'Stop or Restart the Docker Stack',
            code: `# সার্ভিস বন্ধ করুন
docker compose -f infrastructure/docker/docker-compose.platform.yml down

# ভলিউম সহ ক্লিন রিস্টার্ট
docker compose -f infrastructure/docker/docker-compose.platform.yml down -v
docker compose -f infrastructure/docker/docker-compose.platform.yml up -d --build`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              সার্ভার বা ডেভ এনভায়রনমেন্টে যদি Docker Desktop বা Docker Engine থাকে, তবে একক
              কমান্ডেই সবকটি মাইক্রোসার্ভিস (Keycloak IAM, PostgreSQL DB, Redis Bus, AI Engine, API
              Core, SOC Console) স্বয়ংক্রিয়ভাবে আপ হয়ে যায়।
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Web Console:</span> http://localhost:3000
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Core API:</span> http://localhost:8000
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Keycloak OIDC:</span> http://localhost:8080
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Local vLLM AI:</span> http://localhost:8001
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              When deploying via Docker Engine or Docker Desktop on Windows/Linux, GovShield launches as
              a tightly orchestrated microservice stack. All communications happen on internal
              isolated bridge networks with zero outbound telemetries.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Web Console:</span> http://localhost:3000
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Core API:</span> http://localhost:8000
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Keycloak OIDC:</span> http://localhost:8080
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <span className="text-[var(--accent-primary)] font-semibold">Local vLLM AI:</span> http://localhost:8001
              </div>
            </div>
          </div>
        ),
      },

      // 3. Large-Scale Public Portal Reference Architecture
      {
        id: 'websites-50k-architecture',
        category: 'websites_50k',
        titleBn: 'রেফারেন্স আর্কিটেকচার: বৃহৎ স্কেল পাবলিক পোর্টাল ও ডিফেসমেন্ট প্রতিরক্ষা',
        titleEn: 'Reference Architecture: Large-Scale Public Portal & Defacement Defense',
        summaryBn:
          'বৃহৎ মাল্টি-টেন্যান্ট সরকারি ও প্রাতিষ্ঠানিক ওয়েব অবকাঠামোর জন্য প্রস্তাবিত ৩-স্তরীয় প্রতিরক্ষা নকশা: Linux eBPF FIM, OCSF 1.1 ইনজেশন ও মানব-অনুমোদিত WORM রিকভারি।',
        summaryEn:
          'Reference 3-tier defense architecture for multi-tenant public portal estates: Linux eBPF FIM, OCSF 1.1 ingestion, Sigma correlation, and human-approved WORM recovery.',
        readTime: '6 min read',
        badgeBn: 'রেফারেন্স আর্কিটেকচার',
        badgeEn: 'Reference Design',
        snippets: [
          {
            language: 'json',
            title: 'সিগমা এফআইএম ডিটেকশন রুল উদাহরণ (gs-fim-webroot-defacement-001)',
            titleEn: 'Sample Sigma FIM Detection Rule (gs-fim-webroot-defacement-001)',
            description:
              'ওয়েবরুটে অননুমোদিত ফাইল পরিবর্তন শনাক্ত করে ৪-আইস রিভিউ কিউতে পাঠানোর ডিটেকশন রুল:',
            descriptionEn:
              'Detection rule that flags unauthorized webroot file changes and routes them to the four-eyes review queue:',
            code: `{
  "id": "gs-fim-webroot-defacement-001",
  "title": "Unauthorized Webroot Modification (Defacement Detection)",
  "status": "experimental",
  "author": "GovShield Detection Engineering",
  "logsource": {
    "category": "file_integrity_monitoring",
    "product": "linux_ebpf_agent"
  },
  "detection": {
    "selection": {
      "file.path|startswith": ["/var/www/html/", "/usr/share/nginx/html/"],
      "file.name|endswith": [".php", ".html", ".js"],
      "event.action": ["modify", "create", "rename"]
    },
    "filter_authorized_ci": {
      "process.executable": "/opt/ci-cd/deployer-agent"
    },
    "condition": "selection and not filter_authorized_ci"
  },
  "mitre_attack": ["T1491.002", "T1059.004"],
  "response": {
    "mode": "human_four_eyes_approval_required",
    "playbook": "quarantine_and_verify_worm_snapshot"
  }
}`,
          },
          {
            language: 'python',
            title: 'রেফারেন্স অ্যাসিনক্রোনাস ডোম ইন্টিগ্রিটি চেকার প্যাটার্ন (Illustrative)',
            titleEn: 'Reference Async DOM Integrity Checker Pattern (Illustrative)',
            description: 'অনুমোদিত স্কোপভুক্ত পোর্টালগুলোর SHA-256 হ্যাশ যাচাইয়ের রেফারেন্স প্যাটার্ন (সার্ভার-অথরাইজড কনকারেন্সি):',
            descriptionEn: 'Illustrative pattern for checking SHA-256 hashes across authorized portals with server-controlled concurrency:',
            code: `import asyncio
import hashlib
from typing import Dict, List

# অনুমোদিত পোর্টালগুলোর DOM SHA-256 ইন্টিগ্রিটি যাচাই (Reference Pattern)
async def verify_portal_integrity(target_url: str, expected_dom_sha256: str) -> Dict:
    async with httpx.AsyncClient(timeout=4.0, verify=True) as client:
        response = await client.get(target_url)
        content_hash = hashlib.sha256(response.content).hexdigest()

        if content_hash != expected_dom_sha256:
            return {
                "url": target_url,
                "status": "INTEGRITY_MISMATCH_ALERT",
                "action_required": "ESCALATE_TO_SOC_FOUR_EYES_REVIEW"
            }
        return {"url": target_url, "status": "VERIFIED_INTEGRITY"}

async def bounded_portal_sweep(targets: List[Dict], max_concurrency: int = 50):
    semaphore = asyncio.Semaphore(max_concurrency)
    async def bound_worker(target):
        async with semaphore:
            return await verify_portal_integrity(target["url"], target["hash"])
    return await asyncio.gather(*(bound_worker(t) for t in targets))`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              জাতীয় ও প্রাতিষ্ঠানিক ওয়েব পোর্টাল অবকাঠামো (মন্ত্রণালয়, অধিদপ্তর ও সংস্থা পোর্টাল)
              সুরক্ষিত রাখতে GovShield AI একটি <strong>৩-স্তরীয় রেফারেন্স আর্কিটেকচার</strong>{' '}
              প্রস্তাব করে (নোট: নিচের ডিজাইনটি পাইলট ও স্টেজিং ভেরিফিকেশনের জন্য নির্ধারিত রেফারেন্স
              আর্কিটেকচার—কোনো অপ্রমাণিত লাইভ ডিপ্লয়মেন্ট দাবি নয়):
            </p>

            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
                <div className="flex items-center gap-2 text-[var(--accent-primary)] font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    ১
                  </span>
                  স্তর-১: হোস্ট-লেভেল Linux eBPF ও SHA-256 FIM টেলিমেট্রি
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  ওয়েব সার্ভার হোস্টে <code className="text-[var(--accent-primary)]">agents/linux-endpoint</code>-এর
                  eBPF সেন্সর ও SHA-256 FIM কালেক্টর ওয়েবরুট ফাইল পরিবর্তন পর্যবেক্ষণ করে mTLS 1.3
                  চ্যানেলে Go ইনজেস্ট গেটওয়েতে পাঠায়। অননুমোদিত{' '}
                  <code className="text-[var(--accent-primary)]">index.php</code> বা ওয়েবশেল পরিবর্তন শনাক্ত হলে
                  Sigma রুল অ্যালার্ট তৈরি করে এবং ৪-আইস মানব অনুমোদনের মাধ্যমে WORM ব্যাকআপ থেকে
                  রিকভারি পরিচালনা করা হয়।
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
                <div className="flex items-center gap-2 text-[var(--accent-primary)] font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    ২
                  </span>
                  স্তর-২: Go Ingest গেটওয়ে ও NATS JetStream ব্যাকপ্রেশার পাইপলাইন
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Go ইনজেস্ট গেটওয়ে প্রতিটি এজেন্টের mTLS সার্টিফিকেট থেকে টেন্যান্ট আইডি যাচাই
                  করে, O(1) বাউন্ডেড LRU ডিডুপ্লিকেশন প্রয়োগ করে এবং NATS JetStream-এ টেকসইভাবে
                  ইভেন্ট প্রকাশ করে। ডিজাইন টার্গেট: ৫,০০০ EPS সাসটেইনড ও ১০,০০০ EPS বার্স্ট (স্টেজিং
                  লোড সোকে যাচাইযোগ্য)।
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
                <div className="flex items-center gap-2 text-[var(--accent-primary)] font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    ৩
                  </span>
                  স্তর-৩: PostgreSQL RLS মাল্টি-টেন্যান্ট আইসোলেশন ও STIX 2.1 শেয়ারিং
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  প্রতিটি সংস্থার টেলিমেট্রি PostgreSQL Row-Level Security (RLS) দ্বারা সম্পূর্ণ
                  বিচ্ছিন্ন থাকে। অনুমোদিত TLP নীতিমালা অনুসরণ করে যাচাইকৃত STIX 2.1 IOC ফিড
                  কেন্দ্রীয়ভাবে শেয়ার করা যায়; কোনো স্বয়ংক্রিয় একতরফা ব্লকলিস্ট প্রয়োগ করা হয় না।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              To protect large multi-tenant public portal estates, GovShield AI defines a{' '}
              <strong>3-tier reference defense architecture</strong> (Note: this describes the
              engineered reference design for authorized pilot and staging validation, not a claim of
              live production deployment across national portals):
            </p>

            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
                <div className="flex items-center gap-2 text-[var(--accent-primary)] font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    1
                  </span>
                  Tier 1: Host-Level Linux eBPF &amp; SHA-256 FIM Telemetry
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  On Linux hosting clusters, <code className="text-[var(--accent-primary)]">agents/linux-endpoint</code>{' '}
                  monitors webroot integrity and process lineage over mTLS 1.3 with bounded local disk
                  spooling. Unauthorized <code className="text-[var(--accent-primary)]">index.php</code> or webshell
                  changes trigger Sigma alerts and queue WORM snapshot restoration behind mandatory
                  four-eyes human approval.
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
                <div className="flex items-center gap-2 text-[var(--accent-primary)] font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    2
                  </span>
                  Tier 2: Go Ingest Gateway &amp; NATS JetStream Pipeline
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  The Go ingest gateway enforces mTLS certificate-to-tenant binding, O(1) bounded LRU
                  deduplication, and synchronous NATS JetStream publishing with explicit HTTP 503
                  backpressure (engineering target: 5,000 EPS sustained / 10,000 EPS burst, pending
                  staging soak verification).
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)] p-4">
                <div className="flex items-center gap-2 text-[var(--accent-primary)] font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    3
                  </span>
                  Tier 3: PostgreSQL RLS Tenant Isolation &amp; TLP STIX 2.1 Sharing
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  Each agency operates inside strict PostgreSQL Row-Level Security (RLS) boundaries.
                  Verified indicators can be exported as TLP-governed STIX 2.1 bundles for coordinated
                  defense without autonomous unilateral firewall mutations.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      // 4. SOC Analyst User Manual
      {
        id: 'soc-analyst-manual',
        category: 'soc_manual',
        titleBn: 'এসওসি অ্যানালিস্ট ও অপারেটর হ্যান্ডবুক (দৈনন্দিন ওয়ার্কফ্লো)',
        titleEn: 'SOC Analyst & Operator Handbook (Daily Investigation Workflow)',
        summaryBn:
          'কনসোলে লগইন থেকে শুরু করে অ্যালার্ট ট্রায়াজ, লোকাল এআই ফরেনসিক বিশ্লেষণ, ফোর-আইজ অনুমোদন এবং WORM অডিট চেইন ভেরিফিকেশনের পূর্ণ নির্দেশিকা।',
        summaryEn:
          'Complete operational workflow: Console authentication, alert triage, deterministic local AI forensic summaries, dual-control approvals, and WORM verification.',
        readTime: '7 min read',
        badgeBn: 'অপারেশনাল এসওপি',
        badgeEn: 'Operational SOP',
        snippets: [
          {
            language: 'bash',
            title: 'OIDC Bearer Token দিয়ে API-তে অ্যালার্ট কোয়েরি (cURL)',
            titleEn: 'Query Alerts API with OIDC Bearer Token (cURL)',
            description: 'সরাসরি টার্মিনাল বা স্ক্রিপ্ট থেকে অ্যালার্ট তালিকা পাওয়ার নির্দেশ:',
            descriptionEn: 'Fetch the alert list directly from a terminal or automation script:',
            code: `curl -X GET "http://127.0.0.1:8000/api/v1/alerts" \\
  -H "Authorization: Bearer <YOUR_OIDC_JWT_TOKEN>" \\
  -H "Content-Type: application/json"`,
          },
          {
            language: 'bash',
            title: 'লোকাল সভরেন এআই অ্যানালাইসিস ইনভোকেশন (cURL)',
            titleEn: 'Invoke Local Sovereign AI Analysis (cURL)',
            description: 'ডেটা এক্সফিলট্রেশন ছাড়া এয়ার-গ্যাপড এলএলএম ফরেনসিক ইনফারেন্স:',
            descriptionEn: 'Run air-gapped sovereign LLM forensic triage without external data egress:',
            code: `curl -X POST "http://127.0.0.1:8000/api/v1/alerts/<ALERT_ID>/analyze" \\
  -H "Authorization: Bearer <YOUR_OIDC_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "tenant_id": "<TENANT_UUID>"
  }'`,
          },
          {
            language: 'bash',
            title: 'ডুয়াল-কন্ট্রোল (Four-Eyes) অনুমোদন সাবমিশন (cURL)',
            titleEn: 'Submit Dual-Control (Four-Eyes) Approval Request (cURL)',
            description: 'গুরুত্বপূর্ণ অ্যাকশন (আইসোলেশন বা রুল পরিবর্তন) অনুমোদনের জন্য প্রেরণ:',
            descriptionEn: 'Submit high-impact actions (host isolation or rule changes) for peer approval:',
            code: `curl -X POST "http://127.0.0.1:8000/api/v1/approvals/requests" \\
  -H "Authorization: Bearer <YOUR_OIDC_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "action_type": "network_isolate_host",
    "target_resource": "gw-cbs-prd-01.bank.internal",
    "justification": "T1059.004 reverse shell identified by SOC Lead"
  }'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h4 className="text-sm font-semibold text-[var(--accent-primary)]">
              দৈনন্দিন এসওসি অ্যানালিস্ট স্ট্যান্ডার্ড অপারেটিং প্রসিডিউর (SOP):
            </h4>
            <ol className="list-decimal list-inside space-y-3 text-[var(--text-secondary)] text-xs">
              <li className="leading-relaxed">
                <strong>এসওসি কনসোলে প্রবেশ:</strong> ব্রাউজারে{' '}
                <code className="text-[var(--accent-primary)]">/console</code>-এ যান। সাইন-ইন গেট থেকে আপনার
                অনুমোদিত <strong>Google / Firebase</strong> অথবা অফিশিয়াল{' '}
                <strong>Keycloak OIDC</strong> অ্যাকাউন্ট দিয়ে যাচাইকৃত সেশন চালু করুন।
              </li>
              <li className="leading-relaxed">
                <strong>অ্যালার্ট ওয়ার্কবেঞ্চ পরিদর্শন:</strong> সাইডবার থেকে{' '}
                <em>অ্যালার্ট ওয়ার্কবেঞ্চ</em> ট্যাবে যান। সিভিয়ারিটি ফিল্টার (Critical, High,
                Medium) ও স্ট্যাটাস ফিল্টার দেখে সর্বোচ্চ অগ্রাধিকারের ঘটনা নির্বাচন করুন।
              </li>
              <li className="leading-relaxed">
                <strong>লোকাল সভরেন এআই ব্রিফ ইনভোক:</strong> অ্যালার্ট বিস্তারিত প্যানেলে গিয়ে{' '}
                <span className="text-[var(--accent-primary)] font-medium">&quot;লোকাল সভরেন এআই বিশ্লেষণ চালান&quot;</span>{' '}
                বোতামে চাপ দিন। সিস্টেমটি সম্পূর্ণ অন-প্রেমিস লোকাল মডেল (অথবা অফলাইন ডিটারমিনিস্টিক
                ফলব্যাক) ব্যবহার করে বাংলা ও ইংরেজিতে প্রমাণ-ভিত্তিক ঘটনা বিশ্লেষণ ও প্রতিকারের সুপারিশ
                প্রদান করবে।
              </li>
              <li className="leading-relaxed">
                <strong>ট্রায়াজ মতামত ও হ্যাশ কমিট:</strong> নতুন স্ট্যাটাস (যেমন:{' '}
                <code>in_progress</code> বা <code>resolved</code>) এবং বাধ্যতামূলক জাস্টিফিকেশন নোট লিখে{' '}
                <em>ট্রায়াজ সম্পন্ন করুন</em>। এটি স্বয়ংক্রিয়ভাবে অডিট লেজারে SHA-256 কমিট হবে।
              </li>
              <li className="leading-relaxed">
                <strong>WORM চেইন ইন্টিগ্রিটি টেস্ট:</strong> সাইডবারের <em>WORM অডিট চেইন</em> মেনুতে
                গিয়ে <strong>লেজার ক্রিপ্টোগ্রাফিক যাচাই করুন</strong> বোতাম চাপুন। এটি জেনেসিস ব্লক
                থেকে বর্তমান টিপ পর্যন্ত হ্যাশ রি-কম্পিউট করে চেইনের নির্ভুলতা নিশ্চিত করে।
              </li>
            </ol>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h4 className="text-sm font-semibold text-[var(--accent-primary)]">
              Daily SOC Analyst Standard Operating Procedure (SOP):
            </h4>
            <ol className="list-decimal list-inside space-y-3 text-[var(--text-secondary)] text-xs">
              <li className="leading-relaxed">
                <strong>Connect to SOC Console:</strong> Navigate to{' '}
                <code className="text-[var(--accent-primary)]">/console</code> and authenticate with your authorized{' '}
                <strong>Google / Firebase</strong> operator account or official{' '}
                <strong>Keycloak OIDC</strong> credentials via the Sovereign Auth Gate.
              </li>
              <li className="leading-relaxed">
                <strong>Inspect Alerts Workbench:</strong> In the sidebar, select{' '}
                <em>Alerts Workbench</em>. Filter by severity (Critical, High) and select high-priority
                incidents.
              </li>
              <li className="leading-relaxed">
                <strong>Trigger Local Sovereign AI Brief:</strong> In the alert detail view, click{' '}
                <span className="text-[var(--accent-primary)] font-medium">
                  &quot;Generate Local Sovereign AI Brief&quot;
                </span>
                . The local air-gapped model produces forensic summaries and remediation suggestions in
                both English and Bengali without outbound telemetry.
              </li>
              <li className="leading-relaxed">
                <strong>Submit Triage &amp; WORM Commit:</strong> Choose status (e.g.{' '}
                <code>in_progress</code> or <code>resolved</code>), enter mandatory analyst notes, and
                submit. An immutable SHA-256 entry is logged to the WORM ledger.
              </li>
              <li className="leading-relaxed">
                <strong>Verify WORM Audit Ledger:</strong> Switch to the <em>Audit Verifier</em> tab and
                click <strong>Verify Cryptographic Hash Chain</strong> to confirm zero tampering from
                genesis to current tip.
              </li>
            </ol>
          </div>
        ),
      },

      // 5. Threat Radar & FIM Sandbox (Lab Simulation)
      {
        id: 'radar-sim-guide',
        category: 'radar_sim',
        titleBn: 'থ্রেট রাডার ও FIM রিকভারি স্যান্ডবক্স (ল্যাব সিমুলেশন গাইড)',
        titleEn: 'Threat Radar & FIM Recovery Sandbox (Lab Simulation Guide)',
        summaryBn:
          'কনসোলের স্যান্ডবক্স ওয়ার্কবেঞ্চে আঞ্চলিক অ্যালার্ট ভিজ্যুয়ালাইজেশন এবং অনুমোদিত ফাইল-ইন্টিগ্রিটি (FIM) টেম্পারিং ও WORM রিকভারি ড্রিল অনুশীলনের নির্দেশিকা।',
        summaryEn:
          'Guide to inspecting tenant-scoped threat alerts in the Threat Radar view and running controlled file-integrity (FIM) tampering and WORM recovery lab drills.',
        readTime: '6 min read',
        badgeBn: 'ল্যাব স্যান্ডবক্স',
        badgeEn: 'Lab Sandbox',
        snippets: [
          {
            language: 'bash',
            title: 'টেন্যান্ট-স্কোপড FIM ও অ্যালার্ট স্ট্যাটাস যাচাই (API)',
            titleEn: 'Check Tenant-Scoped FIM & Alert Status (API)',
            description: 'অথেনটিকেটেড টেন্যান্টের বর্তমান অ্যালার্ট ও অ্যাসেট টেলিমেট্রি যাচাই:',
            descriptionEn: 'Inspect active alerts and asset telemetry for the authenticated tenant:',
            code: `curl -s "http://127.0.0.1:8000/api/v1/alerts" \\
  -H "Authorization: Bearer <YOUR_OIDC_JWT_TOKEN>"`,
          },
          {
            language: 'bash',
            title: 'Go Ingest গেটওয়ে হেলথ ও রেডিনেস যাচাই',
            titleEn: 'Verify Go Ingest Gateway Health & Readiness',
            description: 'NATS JetStream কানেক্টিভিটি ও ইনজেশন স্ট্যাটাস পরীক্ষা:',
            descriptionEn: 'Check NATS JetStream connectivity and ingestion gateway readiness:',
            code: `curl -s "http://127.0.0.1:9091/readyz"`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield AI কনসোলে অন্তর্ভুক্ত <strong>থ্রেট রাডার</strong> ও{' '}
              <strong>FIM রিকভারি স্যান্ডবক্স</strong> অপারেটরদের জন্য নিয়ন্ত্রিত প্রশিক্ষণ ও
              সিচুয়েশনাল অ্যাওয়ারনেস প্রদান করে।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">১. থ্রেট রাডার ইন্টারফেস:</strong> টেন্যান্ট-ভিত্তিক
                নথিভুক্ত অ্যাসেট ও সক্রিয় অ্যালার্টগুলোর সিভিয়ারিটি ও MITRE ATT&amp;CK ট্যাকটিক
                ভিজ্যুয়ালাইজ করে। শুধুমাত্র অথেনটিকেটেড লাইভ API রেকর্ড দেখানো হয় (কোনো ডেমো বা সিমুলেটেড
                ডেটা ইনজেক্ট করা হয় না; রেকর্ড না থাকলে খালি অবস্থা দেখানো হয়)।
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">২. FIM রিকভারি ড্রিল স্যান্ডবক্স:</strong> অনুমোদিত
                স্যান্ডবক্স পরিবেশে অননুমোদিত ফাইল পরিবর্তনের SHA-256 হ্যাশ অমিল শনাক্তকরণ এবং
                মানব অনুমোদনের মাধ্যমে WORM ব্যাকআপ থেকে রিস্টোর প্রক্রিয়া অনুশীলন করা যায়।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              The <strong>Threat Radar</strong> and <strong>FIM Recovery Sandbox</strong> provide
              operator situational awareness and controlled drill workflows inside authorized lab
              environments.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">1. Threat Radar Interface:</strong> Visualizes
                tenant-scoped alerts, severity tiers, and MITRE ATT&amp;CK tactics across registered
                assets strictly from authenticated live backend APIs (empty state is shown when no
                records exist; no demo or simulated data is injected).
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">2. FIM Recovery Sandbox:</strong> Enables analysts to
                rehearse webroot hash-mismatch detection, alert triage, and four-eyes approved WORM
                snapshot recovery in non-production environments.
              </div>
            </div>
          </div>
        ),
      },

      // 6. Four-Eyes Approvals & CLI Sandbox
      {
        id: 'approvals-cli-guide',
        category: 'approvals_cli',
        titleBn: 'ফোর-আইজ ডুয়াল-কন্ট্রোল অনুমোদন ও সভরেন সিএলআই টার্মিনাল গাইড',
        titleEn: 'Four-Eyes Dual-Control Approval Engine & Sovereign CLI Terminal Guide',
        summaryBn:
          'ক্রিটিক্যাল অ্যাকশনে (যেমন: সার্ভার হোস্ট আইসোলেশন ও নতুন সিগমা রুল ডিপ্লয়) দ্বিতীয় কর্মকর্তার ডিজিটাল স্বাক্ষর নীতি এবং ব্রাউজার সিএলআই টার্মিনাল ব্যবহারের সম্পূর্ণ নিয়মাবলী।',
        summaryEn:
          'Complete procedural guide for dual-officer zero-trust authorization on containment actions and executing live commands in the browser CLI terminal.',
        readTime: '5 min read',
        badgeBn: 'ডুয়াল কন্ট্রোল ও শেল',
        badgeEn: 'Dual Control & Shell',
        snippets: [
          {
            language: 'bash',
            title: 'সিএলআই টার্মিনাল থেকে অনুমোদন রিকোয়েস্ট তৈরি',
            titleEn: 'Create Approval Request from CLI Terminal',
            description: 'একটি ব্যাংকিং সার্ভার বিচ্ছিন্ন করতে রিকোয়েস্ট সাবমিশন:',
            descriptionEn: 'Submit an isolation approval request for a banking server:',
            code: `govshield approval submit \\
  --action network_isolate_host \\
  --target gw-cbs-prd-01.bank.internal \\
  --reason "T1059.004 active reverse shell"`,
          },
          {
            language: 'bash',
            title: 'দ্বিতীয় সিনিয়র অফিসার হিসেবে ডিজিটাল সাইন ও অনুমোদন',
            titleEn: 'Cosign & Approve as Second Senior Officer',
            description: 'ওআইডিসি টোকেন ভ্যালিডেশন সহ ফোর-আইজ অনুমোদন:',
            descriptionEn: 'Approve a pending request with OIDC token validation under four-eyes policy:',
            code: `govshield approval sign --request-id appr-2026-091 --mfa-totp 849201`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              এন্টারপ্রাইজ ব্যাংকিং ও জাতীয় সুরক্ষায় <strong>জিরো-ট্রাস্ট ডুয়াল কন্ট্রোল</strong> একটি
              মৌলিক শর্ত। কোনো একজন এসওসি অ্যানালিস্ট চাইলে একক সিদ্ধান্তে উৎপাদনশীল সার্ভার নেটওয়ার্ক বিচ্ছিন্ন
              বা ফায়ারওয়াল রুল পরিবর্তন করতে পারেন না।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">১ম পদক্ষেপ:</strong> ইনিশিয়েটর কর্মকর্তা সিস্টেমে
                প্রয়োজনীয় জাস্টিফিকেশন নোট সহ অ্যাকশন রিকোয়েস্ট তৈরি করেন (`Pending Second Sign-off`)।
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">২য় পদক্ষেপ:</strong> ভিন্ন একজন ঊর্ধ্বতন কর্মকর্তা
                (যেমন: সার্ট ডিরেক্টর বা সুপারএডমিন) অডিট লগ যাচাই করে স্বাক্ষর দিলেই কেবল অ্যাকশনটি
                হার্ডওয়্যার স্তরে কার্যকর হয় এবং WORM লেজারে SHA-256 কমিট হয়।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              In banking and sovereign infrastructure, <strong>Zero-Trust Dual Control</strong> prevents
              insider sabotage and unilateral operational errors. Privileged actions require two distinct
              verified identities.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">Step 1:</strong> The initiating analyst files a request
                with technical justification (`Pending Second Sign-off`).
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">Step 2:</strong> A separate authorized officer
                (Director/Superadmin) verifies evidence and signs with MFA before hardware execution and
                WORM SHA-256 ledger recording.
              </div>
            </div>
          </div>
        ),
      },

      // 7. SOAR Runbooks & Cyber Range Drills
      {
        id: 'soar-range-guide',
        category: 'soar_range',
        titleBn: '৪-আইস এসওএআর (SOAR) প্লেবুক ও সাইবার রেঞ্জ মহড়া গাইড',
        titleEn: 'Four-Eyes SOAR Playbooks & Cyber Range Drill Guide',
        summaryBn:
          'ব্লাস্ট-রেডিয়াস ড্রাই-রান, ৪-আইস মানব অনুমোদন, প্যাসিভ OT ইন্টারলক ও রোলব্যাক-প্রস্তুত SOAR প্লেবুক এবং টেবিলটপ সাইবার মহড়ার নির্দেশিকা।',
        summaryEn:
          'Guide to blast-radius dry-run evaluation, four-eyes human-approved SOAR playbooks, reversible rollback controls, and tabletop cyber readiness drills.',
        readTime: '6 min read',
        badgeBn: 'এসওএআর ও মহড়া',
        badgeEn: 'SOAR & Drills',
        snippets: [
          {
            language: 'bash',
            title: 'SOAR প্লেবুক ড্রাই-রান মূল্যায়ন ও অনুমোদন অনুরোধ (API)',
            titleEn: 'SOAR Playbook Dry-Run Evaluation & Approval Request (API)',
            description: 'উচ্চ-প্রভাব প্লেবুক চালানোর আগে ব্লাস্ট-রেডিয়াস যাচাই ও ৪-আইস কিউতে সাবমিট করুন:',
            descriptionEn: 'Assess blast radius and enqueue high-impact playbooks for four-eyes approval before execution:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/soar/dry-run" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"playbookId":"pb-host-containment","targetAssetId":"<TARGET_ASSET_ID>","tenantId":"<TENANT_ID>"}'`,
          },
          {
            language: 'bash',
            title: 'দ্বিতীয় অনুমোদনকারীর (Peer Officer) এক্সিকিউশন গেট যাচাই',
            titleEn: 'Verify Second Approver (Peer Officer) Execution Gate',
            description: 'সেপারেশন-অব-ডিউটিজ নীতি অনুসারে ভিন্ন অনুমোদনকারীর MFA-যাচাইকৃত সিদ্ধান্ত:',
            descriptionEn: 'Execute the MFA-verified decision from a distinct peer officer under separation-of-duties rules:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/soar/evaluate-execution" \\
  -H "Authorization: Bearer <PEER_APPROVER_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"playbookId":"pb-host-containment","dryRunId":"<DRY_RUN_ID>","justification":"Verified dry-run blast radius and approved rollback plan"}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield প্ল্যাটফর্মে <strong>SOAR Playbooks</strong> সর্বদা{' '}
              <strong>ড্রাই-রান মূল্যায়ন এবং ৪-আইস মানব অনুমোদনের</strong> মাধ্যমে নিয়ন্ত্রিত হয়—কোনো
              একক বাটন বা AI স্বয়ংক্রিয়ভাবে প্রোডাকশন সিস্টেম বিচ্ছিন্ন করে না। বাহ্যিক ফায়ারওয়াল/EDR
              কানেক্টর সংযুক্ত না থাকলে অনুমোদিত সিদ্ধান্ত <code>PLAN_APPROVED_NO_CONNECTOR</code> হিসেবে
              অডিটেবল গভর্ন্যান্স লেজারে রেকর্ড হয়।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">১. মানব-অনুমোদিত এসওএআর রানবুক:</strong> প্রতিটি
                কনটেইনমেন্ট প্লেবুক প্রথমে ব্লাস্ট-রেডিয়াস ড্রাই-রানে যাচাই হয়, প্যাসিভ OT ইন্টারলক
                পরীক্ষা করে, এবং দ্বিতীয় অনুমোদনকারীর (Separation of Duties) সাইন-অফের পর রোলব্যাক
                পরিকল্পনাসহ অডিট লেজারে অনুমোদিত প্ল্যান হিসেবে সংরক্ষিত হয়।
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">২. সাইবার রেঞ্জ মহড়া:</strong> অনুমোদিত নন-প্রোডাকশন
                পরিবেশে নিয়ন্ত্রিত অ্যাটাক সিনারিও চালিয়ে SOC টিমের MTTD এবং MTTR পরিমাপ ও উন্নত করা
                হয়।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              <strong>SOAR Playbooks</strong> enforce mandatory dry-run evaluation and{' '}
              <strong>four-eyes human approval</strong>—neither AI nor a single operator can
              unilaterally execute disruptive containment actions. When no external firewall/EDR
              connector is provisioned, approved executions are recorded truthfully in the audit
              ledger as <code>PLAN_APPROVED_NO_CONNECTOR</code> rather than claiming live device
              isolation.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">1. Human-Governed SOAR Runbooks:</strong> Validates
                policy guardrails, blocks active OT writes, evaluates blast radius in dry-run mode,
                and logs reversible rollback steps and governance decisions after independent peer
                approval (<code>PLAN_APPROVED_NO_CONNECTOR</code> when connectors are not attached).
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">2. Cyber Range Drills:</strong> Structured tabletop
                and non-production exercises measuring institutional MTTD and MTTR against documented
                MITRE ATT&amp;CK scenarios.
              </div>
            </div>
          </div>
        ),
      },

      // 8. CISO Executive Hub & Forensic Evidence Dossiers
      {
        id: 'ciso-forensics-guide',
        category: 'ciso_forensics',
        titleBn: 'সিআইএসও এক্সিকিউটিভ ড্যাশবোর্ড ও WORM ফরেনসিক ডসিয়ার গাইড',
        titleEn: 'CISO Executive Hub & WORM Forensic Evidence Dossier Guide',
        summaryBn:
          'প্রতিষ্ঠানব্যাপী ঝুঁকি ও কমপ্লায়েন্স তদারকি, অডিট জবাবদিহি এবং চেইন-অব-কাস্টডি যাচাইয়ের জন্য SHA-256 হ্যাশ-চেইনযুক্ত WORM ফরেনসিক ডসিয়ার তৈরি।',
        summaryEn:
          'Executive risk oversight, compliance readiness tracking, and cryptographically hash-chained WORM evidence dossiers engineered to support chain-of-custody verification and legal review.',
        readTime: '5 min read',
        badgeBn: 'সিআইএসও ও ফরেনসিক্স',
        badgeEn: 'CISO & Forensics',
        snippets: [
          {
            language: 'bash',
            title: 'WORM ফরেনসিক কেস এভিডেন্স ডসিয়ার সিল ও এক্সপোর্ট (API)',
            titleEn: 'Seal & Export WORM Forensic Evidence Dossier (API)',
            description: 'SHA-256 কাস্টডি হ্যাশসহ ফরেনসিক ডসিয়ার সিল করার API কল:',
            descriptionEn: 'API call to seal and export a forensic case dossier with SHA-256 chain-of-custody hashing:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/forensics/dossiers" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"caseId":"case-example-001","includeCustodyLedger":true}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              প্রযুক্তিগত প্রতিরক্ষার পাশাপাশি নির্বাহী বোর্ড গভর্নেন্স এবং প্রাতিষ্ঠানিক আইনি
              পর্যালোচনার জন্য যাচাইযোগ্য প্রমাণপত্র সংরক্ষণ GovShield AI-এর অন্যতম মূল লক্ষ্য।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">১. সিআইএসও এক্সিকিউটিভ হাব:</strong> টেন্যান্ট-ভিত্তিক
                রিস্ক রেজিস্টার, সক্রিয় ইনসিডেন্ট সারাংশ, কমপ্লায়েন্স রেডিনেস স্ট্যাটাস এবং অ্যাটাস্টেশন
                রিপোর্ট এক্সপোর্ট সুবিধা প্রদান করে (কোনো মনগড়া বা কাল্পনিক আর্থিক স্কোর নয়)।
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">২. ফরেনসিক এভিডেন্স ডসিয়ার:</strong> অপরিবর্তনীয়
                SHA-256 হ্যাশ-চেইন ও ক্রমানুসারী চেইন-অব-কাস্টডি লগসহ ফরেনসিক প্রমাণ সংরক্ষণ করে, যা
                প্রাতিষ্ঠানিক ও আইনি পর্যালোচনায় সহায়ক (নোট: আনুষ্ঠানিক বিচারিক গ্রহণযোগ্যতা সংশ্লিষ্ট
                আইনি কর্তৃপক্ষের প্রক্রিয়ার অধীন)।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield bridges operational cyber defense with executive board governance and
              verifiable digital evidence preservation.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">1. CISO Hub:</strong> Consolidates live tenant risk
                registers, open incidents, compliance control readiness, and signed attestation exports
                without fabricated placeholder scores.
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)]">2. Forensic Dossier:</strong> Packages SHA-256
                artifact digests, timeline records, and immutable WORM chain-of-custody logs designed
                to support formal institutional and legal review (judicial admissibility remains
                subject to applicable statutory procedures).
              </div>
            </div>
          </div>
        ),
      },

      // 9. IAM & Role Matrix
      {
        id: 'rbac-matrix-deepdive',
        category: 'rbac_matrix',
        titleBn: 'আইএএম রোল ও পারমিশন ম্যাট্রিক্স (cross_tenant_scope কেন denied থাকে?)',
        titleEn: 'IAM Roles & Capability Matrix (Why cross_tenant_scope is Denied for Tenants)',
        summaryBn:
          'মাল্টি-টেন্যান্ট ডেটা সুরক্ষা নীতি: সোনালী ব্যাংকের অ্যানালিস্ট কেন রূপালী ব্যাংক বা প্রতিরক্ষা মন্ত্রণালয়ের ডেটা দেখতে পারেন না এবং সুপারএডমিন রোল কীভাবে কাজ করে।',
        summaryEn:
          'Tenant isolation policy: Why Sonali Bank SOC leads cannot view Janata Bank or Ministry of Defense data, and how the platform_superadmin cross-tenant scope operates.',
        readTime: '5 min read',
        badgeBn: 'জিরো ট্রাস্ট আইএএম',
        badgeEn: 'Zero-Trust IAM',
        snippets: [
          {
            language: 'json',
            title: 'সোনালী ব্যাংক এসওসি লিড রোল টোকেন পেলোড (soc_lead)',
            titleEn: 'Sonali Bank SOC Lead Token Payload (soc_lead)',
            description: 'যেখানে cross_tenant_scope কঠোরভাবে False থাকে:',
            descriptionEn: 'Scoped tenant token where cross_tenant_scope is strictly false:',
            code: `{
  "sub": "soc-lead-sonali-01",
  "iss": "https://auth.govshield.bd/realms/govshield-sovereign",
  "tenant_id": "sonali-bank-prd",
  "roles": ["soc_lead"],
  "capabilities": {
    "alerts:read": true,
    "alerts:triage": true,
    "ai:analyze": true,
    "rules:read": true,
    "audit_logs:read": true,
    "cross_tenant_scope": false
  },
  "mfa_verified": true
}`,
          },
          {
            language: 'json',
            title: 'জাতীয় সেন্ট্রাল সুপারএডমিন রোল টোকেন পেলোড (platform_superadmin)',
            titleEn: 'National Central Superadmin Token Payload (platform_superadmin)',
            description: 'যেখানে cross_tenant_scope True অনুমোদিত থাকে:',
            descriptionEn: 'National oversight token where cross_tenant_scope is authorized true:',
            code: `{
  "sub": "superadmin-cirt-lead",
  "iss": "https://auth.govshield.bd/realms/govshield-sovereign",
  "tenant_id": "cirt-national-center",
  "roles": ["platform_superadmin"],
  "capabilities": {
    "alerts:read": true,
    "alerts:triage": true,
    "ai:analyze": true,
    "rules:read": true,
    "rules:write": true,
    "audit_logs:read": true,
    "cross_tenant_scope": true
  },
  "mfa_verified": true
}`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <div className="rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4">
              <div className="flex items-center gap-2 text-[var(--status-warning)] font-semibold text-xs uppercase tracking-wider">
                <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" />
                গুরুত্বপূর্ণ সিকিউরিটি প্রশ্ন: `cross_tenant_scope` ডিনাইড (Denied) কেন?
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                বাংলাদেশ ডিজিটাল নিরাপত্তা বিধি এবং বাংলাদেশ ব্যাংকের সাইবার গাইডলাইন অনুযায়ী কোনো
                একটি নির্দিষ্ট ব্যাংকের (যেমন: সোনালী ব্যাংক) এসওসি অ্যানালিস্ট বা লিড অন্য কোনো ব্যাংকের
                (যেমন: রূপালী ব্যাংক) বা সরকারি মন্ত্রণালয়ের সার্ভার ডেটা, নেটওয়ার্ক টপোলজি বা অ্যালার্ট
                পরিদর্শন করার অধিকার পান না। এটিকে বলা হয় <strong>ব্লাস্ট রেডিয়াস কন্টেনমেন্ট (Blast Radius Containment)</strong>।
                যদি একজন অপারেটরের ক্রেডেনশিয়াল হ্যাকডও হয়, আক্রমণকারী শুধু ঐ একটি টেন্যান্টের ভেতরে সীমাবদ্ধ
                থাকবে—জাতীয় সার্ভার আক্রান্ত হবে না।
              </p>
            </div>

            <h4 className="text-sm font-semibold text-[var(--accent-primary)] pt-2">
              GovShield প্ল্যাটফর্মের ৫টি নির্ধারিত রোল ও তাদের পারমিশন ম্যাট্রিক্স:
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-[var(--border-subtle)] rounded">
                <thead className="bg-[var(--surface-secondary)] text-[var(--text-secondary)] font-mono">
                  <tr>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">রোল (Role)</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">অ্যালার্ট রিড</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">ট্রায়াজ ও এআই</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">রুল পরিবর্তন</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">ক্রস-টেন্যান্ট স্কোপ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <tr className="bg-[var(--accent-subtle)] font-medium text-[var(--text-primary)]">
                    <td className="p-2 font-mono text-[var(--accent-primary)]">platform_superadmin</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-success)] font-bold">অনুমোদিত (Cross-Tenant Active)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--accent-primary)]">soc_lead</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-warning)]">ফোর-আইজ অনুমোদনে</td>
                    <td className="p-2 text-[var(--status-danger)] font-semibold">Denied (Tenant Isolated)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--text-secondary)]">soc_analyst</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--text-secondary)]">security_auditor</td>
                    <td className="p-2 text-[var(--status-success)]">শুধু রিড-অনলি</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--text-secondary)]">threat_hunter</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-success)]">অনুমোদিত</td>
                    <td className="p-2 text-[var(--status-warning)]">সিমুলেশন মোড</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <div className="rounded-md border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4">
              <div className="flex items-center gap-2 text-[var(--status-warning)] font-semibold text-xs uppercase tracking-wider">
                <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" />
                Critical Security Design: Why `cross_tenant_scope` is Denied for Tenants
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                Under Bangladesh Central Bank guidelines and national sovereign compliance, a SOC lead
                from Sonali Bank must never be allowed to access alerts, telemetry, or network mappings of
                another institution (e.g. Janata Bank or the Ministry of Defense). This principle of{' '}
                <strong>Blast Radius Containment</strong> ensures that even if an operator account is
                compromised, an attacker cannot pivot horizontally across the national infrastructure.
              </p>
            </div>

            <h4 className="text-sm font-semibold text-[var(--accent-primary)] pt-2">
              GovShield 5 Role Capability &amp; Permission Matrix:
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-[var(--border-subtle)] rounded">
                <thead className="bg-[var(--surface-secondary)] text-[var(--text-secondary)] font-mono">
                  <tr>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">Role</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">Alerts Read</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">Triage &amp; AI</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">Rule Mutation</th>
                    <th scope="col" className="p-2 border-b border-[var(--border-subtle)]">Cross Tenant Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <tr className="bg-[var(--accent-subtle)] font-medium text-[var(--text-primary)]">
                    <td className="p-2 font-mono text-[var(--accent-primary)]">platform_superadmin</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-success)] font-bold">Permitted (Cross-Tenant Active)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--accent-primary)]">soc_lead</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-warning)]">Dual-Control Only</td>
                    <td className="p-2 text-[var(--status-danger)] font-semibold">Denied (Tenant Isolated)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--text-secondary)]">soc_analyst</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--text-secondary)]">security_auditor</td>
                    <td className="p-2 text-[var(--status-success)]">Read-Only</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-[var(--text-secondary)]">threat_hunter</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-success)]">Permitted</td>
                    <td className="p-2 text-[var(--status-warning)]">Simulation Only</td>
                    <td className="p-2 text-[var(--status-danger)]">Denied</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ),
      },

      // 6. Pilot Onboarding & ISO 27001 Readiness
      {
        id: 'pilot-onboarding-iso',
        category: 'pilot_iso',
        titleBn: 'পাইলট টেন্যান্ট অনবোর্ডিং, গেট G6 ও ISO 27001 রেডিনেস প্যাক গাইড',
        titleEn: 'Pilot Tenant Onboarding, Gate G6 Checklist & ISO 27001 Readiness Pack',
        summaryBn:
          'নতুন প্রতিষ্ঠানের জন্য টেন্যান্ট প্রোভিশনিং স্ক্রিপ্ট (onboard-pilot-tenant.sh), স্বয়ংক্রিয় Node/Python/Go টেস্ট সুইট যাচাই এবং ISO/IEC 27001 রেডিনেস প্যাক এক্সপোর্ট।',
        summaryEn:
          'Parameterized tenant onboarding scripts (onboard-pilot-tenant.sh), automated Node/Python/Go test verification suites, and ISO/IEC 27001 readiness evidence pack export.',
        readTime: '5 min read',
        badgeBn: 'পাইলট রেডিনেস',
        badgeEn: 'Pilot Readiness',
        snippets: [
          {
            language: 'bash',
            title: 'নতুন পাইলট টেন্যান্ট প্রোভিশনিং স্ক্রিপ্ট (Illustrative Dry-Run)',
            titleEn: 'Pilot Tenant Provisioning Script (Illustrative Dry-Run)',
            description: 'infrastructure/pilots/onboard-pilot-tenant.sh ব্যবহার করে ড্রাই-রান যাচাই করুন:',
            descriptionEn: 'Validate tenant onboarding safely using infrastructure/pilots/onboard-pilot-tenant.sh in dry-run mode:',
            code: `DRY_RUN=1 bash infrastructure/pilots/onboard-pilot-tenant.sh \\
  --tenant-id "11111111-1111-4111-8111-111111111111" \\
  --tenant-name "Example Pilot Institution" \\
  --track bank_revenue_track`,
          },
          {
            language: 'bash',
            title: 'পূর্ণাঙ্গ সিকিউরিটি ও কন্ট্রোল প্লেন টেস্ট সুইট রান (Root + Track A + Python)',
            titleEn: 'Run Full Security & Control Plane Test Suite (Root + Track A + Python)',
            description: 'সকল RBAC, OIDC, রেট-লিমিট, ব্যাকআপ ড্রিল, কনটেন্ট অডিট ও ৪-আইজ অ্যাপ্রুভাল যাচাই:',
            descriptionEn: 'Verify RBAC, OIDC, rate limiting, backup drills, content audits, and four-eyes approvals:',
            code: `npm test
npm --prefix apps/corporate-web test
PYTHONPATH=services/api GOVSHIELD_TESTING=1 python3 -m unittest discover -s services/api/tests -v`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              অনুমোদিত পাইলট অংশীদার অনবোর্ড করার সময় <strong>Gate G6 ভেরিফিকেশন চেকলিস্ট</strong>{' '}
              ও <strong>ISO/IEC 27001 রেডিনেস প্যাক</strong> যাচাই করা হয় (নোট: স্বাধীন অ্যাক্রেডিটেড
              Stage 1/2 অডিট সম্পন্ন না হওয়া পর্যন্ত কোনো ISO সার্টিফিকেশন দাবি করা হয় না):
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 p-2.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    ISO/IEC 27001 Annex A.8 অ্যালাইন্ড কন্ট্রোল:
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">
                    WORM অডিট লগ ট্যাম্পার-এভিডেন্ট SHA-256 হ্যাশ-চেইন ও রেডিনেস এভিডেন্স এক্সপোর্ট।
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    ডুয়াল-কন্ট্রোল (ফোর-আইজ প্রিন্সিপল):
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">
                    কোনো একক ব্যক্তি বা AI স্বাধীনভাবে প্রোডাকশন হোস্ট বিচ্ছিন্ন বা রুল পাবলিশ করতে পারে না।
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    অন-প্রেমিস ডেটা রেসিডেন্সি আর্কিটেকচার:
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">
                    গ্রাহক-নিয়ন্ত্রিত অবকাঠামো ও এয়ার-গ্যাপ প্রোফাইলে শূন্য বাধ্যতামূলক ক্লাউড ইগ্রেস।
                  </span>
                </div>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              During authorized pilot onboarding, operators execute the{' '}
              <strong>Gate G6 Pilot Readiness</strong> checklist and export the{' '}
              <strong>ISO/IEC 27001 Readiness Evidence Pack</strong> (Note: GovShield AI does not yet
              hold formal ISO/IEC 27001 certification; certification requires independent accredited Stage 1 &amp; 2
              external audits):
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 p-2.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    ISO/IEC 27001 Annex A.8 Aligned Controls:
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">
                    Tamper-evident WORM SHA-256 audit hash-chain verification and JSON evidence pack
                    export.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    Dual-Control (Four-Eyes Principle):
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">
                    No single operator or AI service can isolate hosts or publish production rules
                    unilaterally.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    On-Premises Data Residency Architecture:
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">
                    Engineered so all telemetry and local AI inference stay inside customer-controlled
                    infrastructure with zero mandatory cloud egress.
                  </span>
                </div>
              </div>
            </div>
          </div>
        ),
      },

      // 11. NextGen SOC Operations (Verified & Reference Capabilities)
      {
        id: 'ai-rule-builder-guide',
        category: 'nextgen_soc',
        titleBn: 'AI-সহায়ক সিগমা রুল ওয়ার্কবেঞ্চ ম্যানুয়াল (Sigma YAML + Peer Review)',
        titleEn: 'AI-Assisted Sigma Rule Workbench Guide (Sigma YAML + Peer Review)',
        summaryBn:
          'Sigma YAML ডিটেকশন রুল ড্রাফটিং, MITRE ATT&CK ট্যাগিং, পজিটিভ/নেগেটিভ ফিক্সচার টেস্ট এবং ডুয়াল-কন্ট্রোল পিয়ার রিভিউয়ের মাধ্যমে নিয়ন্ত্রিত পাবলিশিং নির্দেশিকা।',
        summaryEn:
          'Drafting validated Sigma YAML detection rules with MITRE ATT&CK mapping, positive/negative test fixture replay, and mandatory four-eyes peer approval before activation.',
        readTime: '6 min read',
        badgeBn: 'সিগমা ও পিয়ার রিভিউ',
        badgeEn: 'Sigma & Governance',
        snippets: [
          {
            language: 'yaml',
            title: 'সিগমা ডিটেকশন রুল স্পেসিফিকেশন উদাহরণ (Sigma YAML)',
            titleEn: 'Sample Sigma Detection Rule Specification (Sigma YAML)',
            description: 'ওয়েবশেল ও সন্দেহজনক POST পেলোড শনাক্তের জন্য ড্রাফট সিগমা রুল:',
            descriptionEn: 'Draft Sigma rule targeting webshells and suspicious base64 POST payloads:',
            code: `title: Suspicious Webshell Payload in Uploads Directory
id: gs-sigma-webshell-example-001
status: test
description: Detects suspicious base64 execution payloads posted to web upload paths
logsource:
  category: webserver
  product: nginx
detection:
  selection:
    c-method: 'POST'
    cs-uri-stem|contains: '/uploads/'
    cs-uri-query|contains: 'base64_decode'
  condition: selection
level: high
tags:
  - attack.persistence
  - attack.t1505.003`,
          },
          {
            language: 'bash',
            title: 'ডিটেকশন রুল ভ্যালিডেশন ও ড্রাফট সাবমিশন (API)',
            titleEn: 'Validate & Submit Draft Detection Rule (API)',
            description: 'স্কিমা যাচাই ও পিয়ার রিভিউয়ের জন্য ড্রাফট রুল নিবন্ধন:',
            descriptionEn: 'Validate rule schema and submit a draft rule for peer review:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/detections/rules" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Webshell Upload Check","sigmaYaml":"...","mitreTechniques":["T1505.003"]}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield AI-এর <strong>AI Rule Builder Workbench</strong> ডিটেকশন ইঞ্জিনিয়ারদের
              দ্রুত স্ট্যান্ডার্ড <strong>Sigma YAML</strong> ড্রাফট প্রস্তুত করতে সহায়তা করে। কোনো
              AI-সহায়ক রুল কখনোই সরাসরি প্রোডাকশনে সক্রিয় হয় না—প্রতিটি রুলকে সিনট্যাক্স ভ্যালিডেশন,
              পজিটিভ/নেগেটিভ ফিক্সচার টেস্ট এবং দ্বিতীয় ইঞ্জিনিয়ারের পিয়ার অনুমোদন অতিক্রম করতে হয়।
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">MITRE ATT&amp;CK ও ফিক্সচার টেস্ট</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  প্রতিটি রুলে MITRE ATT&amp;CK টেকনিক ট্যাগ যুক্ত হয় এবং পাবলিশের আগে নমুনা পেলোডে
                  পজিটিভ ও নেগেটিভ টেস্ট চালানো হয়।
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">সেপারেশন অব ডিউটিজ ও রোলব্যাক</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  রুলের লেখক নিজে তা অনুমোদন করতে পারেন না; ভার্সন হিস্ট্রি ও সাইনড রোলব্যাক সংরক্ষিত
                  থাকে।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              The <strong>AI Rule Builder Workbench</strong> assists detection engineers in drafting
              standardized <strong>Sigma YAML</strong> rules with MITRE ATT&amp;CK metadata. AI-drafted
              rules never activate automatically—every rule must pass schema validation, positive and
              negative test fixture verification, and independent peer human approval.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">Fixture Replay &amp; ATT&amp;CK Mapping</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Indexes MITRE tactics and validates rule matching against benign and malicious sample
                  payloads prior to review submission.
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">Dual-Control Publishing &amp; Rollback</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Enforces separation of duties so rule authors cannot self-approve production rules,
                  preserving full versioned rollback history.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'dark-web-intel-guide',
        category: 'nextgen_soc',
        titleBn: 'ক্রেডেনশিয়াল এক্সপোজার যাচাই (HIBP K-Anonymity) ও সেশন প্রত্যাহার',
        titleEn: 'Credential Exposure Verification (HIBP K-Anonymity) & Session Revocation',
        summaryBn:
          'ক্রেডেনশিয়াল ফাঁস যাচাইয়ের জন্য গোপনীয়তা-সংরক্ষণকারী SHA-1 K-Anonymity প্রোব এবং অনুমোদিত অপারেটরদের মাধ্যমে OIDC/সেশন প্রত্যাহার প্রটোকল।',
        summaryEn:
          'Privacy-preserving SHA-1 K-Anonymity password exposure checks paired with server-side session revocation ledgers and OIDC Back-Channel Logout 1.0.',
        readTime: '5 min read',
        badgeBn: 'ক্রেডেনশিয়াল ও সেশন',
        badgeEn: 'Identity & Revocation',
        snippets: [
          {
            language: 'bash',
            title: 'REST API-এর মাধ্যমে HIBP K-Anonymity পাসওয়ার্ড এক্সপোজার যাচাই',
            titleEn: 'Check HIBP K-Anonymity Password Exposure via REST API',
            description: 'ভেরিফায়েড Bearer টোকেনসহ K-Anonymity API (/api/v1/live/check-hibp-pwned) ব্যবহার করুন:',
            descriptionEn: 'Call the k-anonymity password breach check API (/api/v1/live/check-hibp-pwned) with a verified Bearer token:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/live/check-hibp-pwned" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"candidateSecret": "<CANDIDATE_SECRET>"}'`,
          },
          {
            language: 'bash',
            title: 'কম্প্রোমাইজড সেশন প্রত্যাহার (Global Logout / Revocation Ledger)',
            titleEn: 'Revoke Compromised Sessions (Global Logout / Revocation Ledger)',
            description: 'অথেনটিকেটেড ব্যবহারকারীর সকল সক্রিয় সেশন প্রত্যাহারের API কল:',
            descriptionEn: 'Revoke every active session for the authenticated principal:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/auth/logout-all" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"reason":"COMPROMISED_CREDENTIAL_RESPONSE"}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              ক্রেডেনশিয়াল ফাঁস প্রতিরোধে GovShield AI <strong>HIBP K-Anonymity</strong> পদ্ধতি
              ব্যবহার করে (যেখানে পুরো পাসওয়ার্ড কখনোই পাঠানো হয় না—কেবল SHA-1 হ্যাশের প্রথম ৫টি
              অক্ষর যাচাই হয়) এবং সার্ভার-সাইড সেশন রিভোকেশন লেজারের মাধ্যমে দ্রুত কম্প্রোমাইজড সেশন
              বাতিল করে। (নোট: স্বয়ংক্রিয় ডার্কনেট/Tor স্ক্র্যাপিং বর্তমান প্রোডাকশন বিল্ডে অন্তর্ভুক্ত
              নয়; অপ্ট-ইন ক্রেডেনশিয়াল ইন্টেলিজেন্স ফিড অনুমোদিত কানেক্টেড প্রোফাইলে ব্যবহারযোগ্য।)
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>K-Anonymity সুরক্ষা:</strong> কাঁচা পাসওয়ার্ড বা সংবেদনশীল গোপনীয় তথ্য কখনোই নেটওয়ার্কের বাইরে পাঠানো হয় না।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>সার্ভার-সাইড সেশন রিভোকেশন:</strong> OIDC Back-Channel Logout 1.0 এবং মাল্টি-ইনস্ট্যান্স রিভোকেশন লেজারের মাধ্যমে টোকেন বাতিল।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              To counter compromised credential reuse, GovShield AI implements privacy-preserving{' '}
              <strong>HIBP K-Anonymity</strong> prefix verification (never transmitting plaintext
              secrets) alongside server-side session revocation ledgers and OIDC Back-Channel Logout
              1.0. (Note: automated Tor/darknet forum scraping is not shipped in the core codebase;
              external threat feeds are strictly opt-in under Connected On-Premises profiles.)
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>K-Anonymity Privacy:</strong> Only the first 5 characters of a SHA-1 digest are queried during opt-in exposure checks.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>Immediate Token Revocation:</strong> Revokes active sessions across API instances via the local/distributed revocation ledger and OIDC Back-Channel Logout.</span>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'network-topology-guide',
        category: 'nextgen_soc',
        titleBn: 'জিরো-ট্রাস্ট টপোলজি, mTLS 1.3 ও নিয়ন্ত্রিত সেগমেন্টেশন গাইড',
        titleEn: 'Zero-Trust Topology, mTLS 1.3 & Controlled Segmentation Guide',
        summaryBn:
          'টেন্যান্ট অ্যাসেটগুলোর মধ্যে mTLS 1.3 ক্রিপ্টোগ্রাফিক ট্রাস্ট, ডিফল্ট-ডিনাই Kubernetes NetworkPolicies এবং ৪-আইস অনুমোদিত আইসোলেশন ওয়ার্কফ্লো।',
        summaryEn:
          'mTLS 1.3 transport authentication, default-deny Kubernetes NetworkPolicies, and four-eyes approved containment workflows across segmented enterprise estates.',
        readTime: '7 min read',
        badgeBn: 'জিরো-ট্রাস্ট ও mTLS',
        badgeEn: 'Zero-Trust & mTLS',
        snippets: [
          {
            language: 'bash',
            title: 'Kubernetes Default-Deny ও Air-Gap NetworkPolicy যাচাই',
            titleEn: 'Verify Kubernetes Default-Deny & Air-Gap NetworkPolicy',
            description: 'Helm চার্ট থেকে জিরো-ইগ্রেস নেটওয়ার্ক পলিসি টেমপ্লেট পরীক্ষা করুন:',
            descriptionEn: 'Render and inspect zero-egress NetworkPolicy templates from the Helm chart:',
            code: `helm template govshield infrastructure/helm/govshield-platform \\
  -f infrastructure/helm/govshield-platform/values-airgapped.yaml \\
  --show-only templates/networkpolicies.yaml`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield AI-এর অভ্যন্তরীণ সার্ভিস ও এজেন্ট যোগাযোগ <strong>mTLS 1.3</strong> সার্টিফিকেট
              এবং <strong>Default-Deny Kubernetes NetworkPolicies</strong> দ্বারা সুরক্ষিত। প্রতিটি
              টেন্যান্টের অ্যাসেট ও নির্ভরতা কনসোলে দৃশ্যমান থাকে।
            </p>
            <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded space-y-1">
              <div className="font-semibold text-[var(--status-danger)]">৪-আইস অনুমোদিত সেগমেন্টেশন ওয়ার্কফ্লো:</div>
              <p className="text-[var(--text-secondary)] text-xs">
                কোনো হোস্ট বা সার্ভিস আইসোলেট করার আগে SOAR প্লেবুকে ব্লাস্ট-রেডিয়াস ড্রাই-রান এবং
                পৃথক অনুমোদনকারীর (Four-Eyes) স্বাক্ষর বাধ্যতামূলক; প্রতিটি সিদ্ধান্ত WORM অডিট লেজারে
                সংরক্ষিত হয়।
              </p>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              Agent-to-ingest and inter-service communications enforce <strong>mTLS 1.3</strong>{' '}
              certificate-to-tenant binding alongside <strong>default-deny Kubernetes NetworkPolicies</strong>{' '}
              with zero wildcard internet egress in air-gapped profiles.
            </p>
            <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded space-y-1">
              <div className="font-semibold text-[var(--status-danger)]">Four-Eyes Controlled Containment:</div>
              <p className="text-[var(--text-secondary)] text-xs">
                Host isolation and segmentation changes are queued through the SOAR four-eyes approval
                gate with dry-run blast-radius review and immutable WORM audit logging rather than
                unilateral 1-click disruption.
              </p>
            </div>
          </div>
        ),
      },

      {
        id: 'bgp-dns-sentinel-guide',
        category: 'nextgen_soc',
        titleBn: 'প্যাসিভ BGP/RPKI ও DNSSEC টেলিমেট্রি মনিটরিং গাইড',
        titleEn: 'Passive BGP/RPKI & DNSSEC Telemetry Monitoring Guide',
        summaryBn:
          'প্রতিষ্ঠানের অনুমোদিত ASN প্রিফিক্স ও ডোমেইনের DNSSEC/RPKI পসচার পর্যবেক্ষণ ও অ্যানোমালি অ্যালার্টিংয়ের রেফারেন্স গাইড।',
        summaryEn:
          'Reference guide for passive RPKI ROA posture observation and DNSSEC validation monitoring across authorized institutional domains and ASNs.',
        readTime: '6 min read',
        badgeBn: 'BGP ও DNSSEC',
        badgeEn: 'Passive BGP & DNS',
        snippets: [
          {
            language: 'bash',
            title: 'অ্যাসেট এক্সটার্নাল সারফেস ও DNS/TLS পসচার প্রোব (API)',
            titleEn: 'Probe External Asset Surface & DNS/TLS Posture (API)',
            description: 'অনুমোদিত ডোমেইনের DNS/TLS কনফিগারেশন যাচাইয়ের জন্য ASM এন্ডপয়েন্ট:',
            descriptionEn: 'Use the ASM endpoint to inspect DNS and TLS posture for authorized domains:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/asm/scan-surface" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"tenantId":"<TENANT_ID>","domain":"example.org"}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              BGP প্রিফিক্স হাইজ্যাক ও DNS স্পুফিং শনাক্তে GovShield AI অনুমোদিত ডোমেইন ও ASN-এর
              প্যাসিভ অ্যাটাক সারফেস (ASM), DNS ও TLS পসচার পর্যবেক্ষণ করে। (নোট: অপারেটর রাউটারে
              স্বয়ংক্রিয় BGP রুট-লকিং চালানো হয় না—যেকোনো নেটওয়ার্ক রাউটিং পরিবর্তন সংশ্লিষ্ট টেলকো
              ও নেটওয়ার্ক অপারেটরের অনুমোদনে পরিচালিত হয়।)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">প্যাসিভ RPKI ও ASN পর্যবেক্ষণ</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  অনুমোদিত ASN ও IP প্রিফিক্সের অসঙ্গতি শনাক্ত করে SOC অ্যালার্ট কিউতে সতর্কবার্তা
                  পাঠানো হয়।
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">DNS ও TLS সারফেস ভ্যালিডেশন</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  ASM স্ক্যানার অনুমোদিত ডোমেইনের DNS রেকর্ড, সার্টিফিকেট মেয়াদ ও TLS কনফিগারেশন
                  পর্যবেক্ষণ করে।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield AI supports passive external attack surface (ASM), DNS, and TLS posture
              monitoring for authorized institutional domains and ASNs. (Note: GovShield AI does not
              autonomously modify carrier BGP routers; any routing remediation is executed by
              authorized network operators.)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">Passive RPKI &amp; Prefix Observation</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Surfaces origin-validation anomalies and route-change alerts into the SOC triage
                  queue for operator verification.
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">DNS &amp; TLS Posture Inspection</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Monitors authorized domains for DNS configuration drift, certificate expiry, and
                  weak TLS cipher suites.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'voice-dispatcher-guide',
        category: 'nextgen_soc',
        titleBn: 'এসওসি অডিও অ্যালার্ট ও বহুভাষিক ভয়েস ডিসপ্যাচার সিস্টেম',
        titleEn: 'SOC Acoustic Alerting & Bilingual Voice Dispatcher System',
        summaryBn:
          'গুরুত্বপূর্ণ সাইবার ইনসিডেন্টে ব্রাউজার-নেটিভ Web Audio সিন্থেটিক টোন এবং বাংলা ও ইংরেজিতে SpeechSynthesis (TTS) অপারেটর নোটিফিকেশন।',
        summaryEn:
          'Browser-native Web Audio API acoustic alerts paired with bilingual SpeechSynthesis (TTS) operator notifications with zero external audio fetches.',
        readTime: '4 min read',
        badgeBn: 'অডিও অ্যালার্ট ও TTS',
        badgeEn: 'Web Audio & TTS',
        snippets: [
          {
            language: 'bash',
            title: 'ট্যাকটিক্যাল বুলেটিন ও অপারেটর অ্যাকনলেজমেন্ট (API)',
            titleEn: 'Tactical Bulletin & Operator Acknowledgment (API)',
            description: 'টেন্যান্ট-স্কোপড অপারেটর বুলেটিন পোস্ট করার বাস্তব এন্ডপয়েন্ট:',
            descriptionEn: 'Live endpoint for publishing tenant-scoped operator bulletins and acknowledgments:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/operations/bulletins" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"severity":"HIGH","title":"SOC Shift Advisory","message":"Verify pending four-eyes approvals."}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              উচ্চ-চাপের সাইবার সিকিউরিটি অপারেশনের সময় মনিটরে ছোট টেক্সট নোটিফিকেশন নজর এড়িয়ে যেতে
              পারে। GovShield AI-এর <strong>ভয়েস ডিসপ্যাচার</strong> ব্রাউজারের{' '}
              <strong>Web Audio API</strong> ব্যবহার করে একটি স্বতন্ত্র ডুয়াল-টোন সিন্থেটিক অডিও
              অ্যালার্ট তৈরি করে এবং ব্রাউজারের <strong>SpeechSynthesis</strong> ইঞ্জিনের সাহায্যে
              বাংলা ও ইংরেজিতে পরিস্থিতির সংক্ষিপ্ত বার্তা শোনায়।
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>শূন্য বাহ্যিক অডিও লোড:</strong> কোনো বহিরাগত mp3 বা ক্লাউড API ছাড়াই সম্পূর্ণ অফলাইন সিন্থেসাইজড অডিও।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>দ্বিভাষিক ঘোষণা:</strong> বাংলা (bn-BD) ও ইংরেজি (en-US) উভয় ভাষায় কনসোল অ্যালার্ট ঘোষণা ও ব্রডকাস্ট লগ।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              During high-tempo SOC operations, silent dashboard updates can be missed. The{' '}
              <strong>Voice Alert &amp; Audio Dispatcher</strong> generates browser-native acoustic
              tones via <strong>Web Audio API</strong> oscillators paired with bilingual{' '}
              <strong>SpeechSynthesis (TTS)</strong> announcements in Bengali and English.
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>Air-Gap Safe Synthesis:</strong> Requires zero external sound assets or cloud TTS fetches.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>Bilingual Console Broadcast:</strong> Supports bn-BD and en-US operator alerts with local broadcast history.</span>
              </div>
            </div>
          </div>
        ),
      },

      // 12. PQC Readiness, Passive SCADA & Strategic Infrastructure Guides
      {
        id: 'pqc-inventory-guide',
        category: 'pqc_critical_infra',
        titleBn: 'পোস্ট-কোয়ান্টাম ক্রিপ্টোগ্রাফি (PQC) রেডিনেস ও HNDL ইনভেন্টরি গাইড',
        titleEn: 'Post-Quantum Cryptography (PQC) Readiness & HNDL Inventory Guide',
        summaryBn:
          '"Harvest Now, Decrypt Later" (HNDL) ঝুঁকি মূল্যায়নে লাইভ TLS সাইফার প্রোব এবং NIST FIPS 203/204/205 মাইগ্রেশন রোডম্যাপ প্রস্তুতির নির্দেশিকা।',
        summaryEn:
          'Live TLS cipher inspection and Harvest-Now-Decrypt-Later (HNDL) risk scoring aligned with NIST FIPS 203/204/205 cryptographic agility planning.',
        readTime: '6 min read',
        badgeBn: 'PQC রেডিনেস',
        badgeEn: 'PQC Readiness',
        snippets: [
          {
            language: 'bash',
            title: 'টেন্যান্ট PQC HNDL ঝুঁকি ও TLS পসচার অ্যাসেসমেন্ট (API)',
            titleEn: 'Tenant PQC HNDL Risk & TLS Posture Assessment (API)',
            description: 'লাইভ TLS হ্যান্ডশেক বিশ্লেষণ করে PQC ইনভেন্টরিতে সংরক্ষণের বাস্তব এন্ডপয়েন্ট:',
            descriptionEn: 'Analyze live TLS handshakes and store findings in the tenant PQC risk inventory:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/sector/pqc-assets" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"hostname":"portal.example.org","tlsProtocol":"TLSv1.3","cipherName":"TLS_AES_256_GCM_SHA384","retentionYears":10}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              দীর্ঘমেয়াদি সংবেদনশীল এনক্রিপ্টেড ট্র্যাফিক ভবিষ্যতের কোয়ান্টাম কম্পিউটারের মাধ্যমে
              ডিক্রিপ্ট হওয়ার ঝুঁকি — <strong>Harvest Now, Decrypt Later (HNDL)</strong> — মূল্যায়নের
              জন্য GovShield AI-এর <strong>PQC Readiness Inventory</strong> লাইভ TLS সাইফার ও
              সার্টিফিকেট প্রোব করে NIST <strong>FIPS 203 (ML-KEM)</strong>,{' '}
              <strong>FIPS 204 (ML-DSA)</strong> ও <strong>FIPS 205</strong> মানদণ্ডের বিপরীতে
              প্রস্তুতি স্কোর সংরক্ষণ করে। (নোট: বর্তমান রিলিজে PQC ইনভেন্টরি ও HNDL ঝুঁকি মূল্যায়ন
              বাস্তবায়িত; স্বয়ংক্রিয় হাইব্রিড কী-এক্সচেঞ্জ ও PQC সার্টিফিকেট রোলআউট ক্রিপ্টোগ্রাফিক
              অ্যাজিলিটি রোডম্যাপে রয়েছে।)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">বাস্তবায়িত: লাইভ TLS ও HNDL ইনভেন্টরি</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  প্রতিটি অনুমোদিত ডোমেইনের TLS প্রটোকল, সাইফার সুইট ও ডেটা সংরক্ষণের মেয়াদ অনুযায়ী
                  HNDL ঝুঁকি স্কোর (0–100) অডিট লগসহ সংরক্ষণ করে।
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">রোডম্যাপ: হাইব্রিড ML-KEM/ML-DSA ট্রান্সপোর্ট</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  X25519+ML-KEM-768 হাইব্রিড TLS 1.3 ও PKI সার্টিফিকেট মাইগ্রেশন পরিকল্পিত রোডম্যাপের
                  অংশ হিসেবে ধাপে ধাপে যুক্ত হবে।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              To prepare institutions against <strong>Harvest Now, Decrypt Later (HNDL)</strong>{' '}
              risks, GovShield AI&apos;s <strong>PQC Readiness Inventory</strong> inspects live TLS
              handshakes and cipher suites, persisting audited HNDL risk scores aligned with NIST{' '}
              <strong>FIPS 203 (ML-KEM)</strong>, <strong>FIPS 204 (ML-DSA)</strong>, and{' '}
              <strong>FIPS 205</strong> migration planning. (Note: PQC readiness inventory and HNDL
              scoring are implemented today; automated hybrid ML-KEM/ML-DSA transport migration and
              hybrid PKI issuance are on the cryptographic agility roadmap.)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">Implemented: Live TLS &amp; HNDL Scoring</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Captures observed TLS ciphers and secrecy retention horizons to classify assets from
                  CRITICAL_LEGACY through PQC_READY.
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-[var(--accent-primary)] mb-1">Roadmap: Hybrid ML-KEM/ML-DSA Rollout</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Hybrid X25519+ML-KEM-768 key exchange and HSM-backed PQC PKI migration are tracked
                  for future cryptographic agility phases.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'supply-chain-sbom-guide',
        category: 'pqc_critical_infra',
        titleBn: 'সফটওয়্যার সাপ্লাই চেইন, Syft SBOM ও Cosign ভেরিফিকেশন গাইড',
        titleEn: 'Software Supply Chain, Syft SBOM & Cosign Verification Guide',
        summaryBn:
          'কন্টেইনার ইমেজ ও ডিপেন্ডেন্সির জন্য Syft SBOM (CycloneDX/SPDX), Trivy ভলনারেবিলিটি স্ক্যান এবং Cosign ক্রিপ্টোগ্রাফিক সিগনেচার যাচাই নির্দেশিকা।',
        summaryEn:
          'Generating Syft SBOMs (CycloneDX/SPDX), running Trivy vulnerability gates, and verifying Cosign container signatures for air-gapped release bundles.',
        readTime: '5 min read',
        badgeBn: 'সাপ্লাই চেইন ও SBOM',
        badgeEn: 'Syft & Cosign',
        snippets: [
          {
            language: 'bash',
            title: 'এয়ার-গ্যাপ অফলাইন বান্ডল ও Syft SBOM যাচাই স্ক্রিপ্ট',
            titleEn: 'Air-Gapped Offline Bundle & Syft SBOM Verification Script',
            description: 'রিপোজিটরিতে থাকা বাস্তব এয়ার-গ্যাপ ভেরিফিকেশন স্ক্রিপ্ট ব্যবহার করুন:',
            descriptionEn: 'Run the repository air-gapped bundle and SBOM verification script:',
            code: `bash infrastructure/airgap/build-airgap-bundle.sh
bash infrastructure/airgap/verify-airgap-bundle.sh`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              সাপ্লাই চেইন আক্রমণ (যেমন কম্প্রোমাইজড ওপেন-সোর্স প্যাকেজ) মোকাবিলায় GovShield AI-এর
              CI ও এয়ার-গ্যাপ প্যাকেজিং পাইপলাইনে <strong>Syft SBOM</strong> (CycloneDX/SPDX),{' '}
              <strong>Trivy</strong> স্ক্যান এবং <strong>Cosign</strong> ক্রিপ্টোগ্রাফিক সিগনেচার
              যাচাই অন্তর্ভুক্ত রয়েছে।
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>অফলাইন আর্টিফ্যাক্ট ভেরিফিকেশন:</strong> এয়ার-গ্যাপ ডিপ্লয়মেন্টের আগে SHA-256 ডাইজেস্ট ও Cosign সিগনেচার যাচাই বাধ্যতামূলক।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>ইমিউটেবল ডাইজেস্ট পিনিং:</strong> প্রোডাকশন রিলিজে মিউটেবল ট্যাগের পরিবর্তে <code>@sha256:</code> ডাইজেস্ট পিনিং নীতি অনুসরণ করা হয়।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              To harden against upstream supply-chain tampering, GovShield AI integrates{' '}
              <strong>Syft SBOM</strong> generation (CycloneDX/SPDX), <strong>Trivy</strong>{' '}
              vulnerability scanning, and <strong>Cosign</strong> artifact signing into its CI and
              air-gap bundle workflows.
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>Offline Bundle Verification:</strong> Verifies SHA-256 checksums and Cosign signatures prior to air-gapped installation.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>Immutable Digest Policy:</strong> Production deployments require pinned <code>@sha256:</code> digests rather than mutable image tags.</span>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'scada-ics-defense-guide',
        category: 'pqc_critical_infra',
        titleBn: 'প্যাসিভ-অনলি OT/SCADA ইন্ডাস্ট্রিয়াল মনিটরিং ম্যানুয়াল',
        titleEn: 'Passive-Only OT/SCADA Industrial Monitoring Guide',
        summaryBn:
          'জ্বালানি, বিদ্যুৎ ও ইউটিলিটি নেটওয়ার্কে SPAN/ডেটা ডায়োডের মাধ্যমে প্যাসিভ Modbus/DNP3/IEC-104 পর্যবেক্ষণ এবং সার্ভার-এনফোর্সড HTTP 403 অ্যাক্টিভ-রাইট ইন্টারলক।',
        summaryEn:
          'Passive-only SPAN/Data Diode observation of Modbus TCP, DNP3, and IEC 60870-5-104 telemetry with a server-enforced HTTP 403 interlock blocking all active OT write commands.',
        readTime: '7 min read',
        badgeBn: 'প্যাসিভ OT / SCADA',
        badgeEn: 'Passive-Only OT',
        snippets: [
          {
            language: 'bash',
            title: 'প্যাসিভ OT পর্যবেক্ষণ রেকর্ড ও অ্যাক্টিভ-রাইট ইন্টারলক যাচাই (API)',
            titleEn: 'Record Passive OT Observation & Verify Active-Write Interlock (API)',
            description: 'প্যাসিভ SPAN/TAP ইভেন্ট সংরক্ষণ (অ্যাক্টিভ রাইট রিকোয়েস্ট সার্ভার HTTP 403-এ ব্লক করে):',
            descriptionEn: 'Store passive SPAN/TAP observations (active write requests are blocked fail-closed with HTTP 403):',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/sector/ot-observations" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"protocol":"MODBUS_TCP","tapMode":"PASSIVE_SPAN","passiveOnlyEnforced":true,"allowActiveWriteCommand":false}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              ইন্ডাস্ট্রিয়াল কন্ট্রোল ও বিদ্যুৎ/জ্বালানি অবকাঠামোতে ফিজিক্যাল নিরাপত্তা সর্বোচ্চ
              অগ্রাধিকার। GovShield AI-এর <strong>OT/SCADA মনিটর</strong> কঠোরভাবে{' '}
              <strong>প্যাসিভ-অনলি (SPAN / অপটিক্যাল ডেটা ডায়োড)</strong> মোডে Modbus TCP, DNP3 ও
              IEC 60870-5-104 টেলিমেট্রি পর্যবেক্ষণ ও WORM অডিট লগ করে।
            </p>
            <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded space-y-1">
              <div className="font-semibold text-[var(--status-success)]">সার্ভার-এনফোর্সড অ্যাক্টিভ-রাইট ইন্টারলক (Fail-Closed HTTP 403):</div>
              <p className="text-[var(--text-secondary)] text-xs">
                সফটওয়্যার বা AI কখনোই কোনো PLC বা সাবস্টেশনে অ্যাক্টিভ কমান্ড বা স্বয়ংক্রিয় এয়ার-গ্যাপ
                কিল-সুইচ চালায় না। যেকোনো অ্যাক্টিভ পোলিং বা রাইট রিকোয়েস্ট ব্যাকএন্ডে HTTP 403 দিয়ে
                ব্লক হয়; যেকোনো ফিজিক্যাল বিচ্ছিন্নতা কেবল অনুমোদিত ইন্ডাস্ট্রিয়াল সেফটি প্রকৌশলীদের
                মাধ্যমে সম্পন্ন হয়।
              </p>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              Physical operational safety is non-negotiable in industrial control networks. GovShield
              AI&apos;s <strong>OT/SCADA Monitor</strong> operates strictly in{' '}
              <strong>passive-only (SPAN / optical data diode)</strong> mode, recording Modbus TCP,
              DNP3, and IEC 60870-5-104 anomalies into immutable WORM audit logs.
            </p>
            <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded space-y-1">
              <div className="font-semibold text-[var(--status-success)]">Server-Enforced Active-Write Interlock (Fail-Closed HTTP 403):</div>
              <p className="text-[var(--text-secondary)] text-xs">
                Neither GovShield AI nor its AI gateway executes active PLC commands or autonomous
                substation kill-switches. Any active polling or write request is rejected server-side
                with HTTP 403; physical isolation remains strictly under certified OT safety engineers.
              </p>
            </div>
          </div>
        ),
      },

      {
        id: 'satellite-maritime-guide',
        category: 'pqc_critical_infra',
        titleBn: 'অরবিটাল লিংক জ্যামিতি ও প্যাসিভ মেরিটাইম টেলিমেট্রি গাইড',
        titleEn: 'Orbital Link Geometry & Passive Maritime Telemetry Guide',
        summaryBn:
          'জিওস্টেশনারি স্যাটেলাইট লুক-অ্যাঙ্গেল (Azimuth/Elevation/Slant Range/RTT) গণনা এবং প্যাসিভ মেরিটাইম/পোর্ট টেলিমেট্রি লগিং মডিউল নির্দেশিকা।',
        summaryEn:
          'Geostationary satellite look-angle physics calculator (Azimuth, Elevation, Slant Range, RTT) paired with passive maritime and port telemetry logging.',
        readTime: '5 min read',
        badgeBn: 'প্যাসিভ অরবিটাল ও মেরিটাইম',
        badgeEn: 'Orbital & Maritime',
        snippets: [
          {
            language: 'bash',
            title: 'প্যাসিভ অরবিটাল ও মেরিটাইম টেলিমেট্রি রেকর্ড (API)',
            titleEn: 'Record Passive Orbital & Maritime Telemetry (API)',
            description: 'কনসোলের স্যাটেলাইট/মেরিটাইম ভিউ থেকে প্যাসিভ অবজারভেশন লগ করার কাঠামো:',
            descriptionEn: 'Payload structure for logging passive satellite and maritime observations from the console:',
            code: `# Console module computes spherical-trigonometry look angles locally
# and records immutable passive telemetry via authenticated tenant APIs`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              কনসোলের <strong>অরবিটাল ও মেরিটাইম টেলিমেট্রি</strong> মডিউলটি গোলকীয় ত্রিকোণমিতি
              ব্যবহার করে জিওস্টেশনারি স্যাটেলাইট গ্রাউন্ড স্টেশনের Azimuth, Elevation, Slant Range
              এবং সিগন্যাল রাউন্ড-ট্রিপ টাইম (RTT) গণনা করে এবং অনুমোদিত টেন্যান্টের প্যাসিভ লগ
              সংরক্ষণ করে। (নোট: এটি প্যাসিভ টেলিমেট্রি ও জ্যামিতি বিশ্লেষণ মডিউল—সরাসরি কোনো স্যাটেলাইট
              ট্রান্সপন্ডার বা বন্দর ক্রেন PLC নিয়ন্ত্রণ করে না।)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-teal-400 mb-1">অরবিটাল লুক-অ্যাঙ্গেল গণনা</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  গ্রাউন্ড স্টেশনের স্থানাঙ্ক ও অরবিটাল স্লটের ভিত্তিতে Azimuth, Elevation ও Slant
                  Range গণনা করে।
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-teal-400 mb-1">প্যাসিভ পোর্ট ও AIS অ্যানোমালি লগ</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  অনুমোদিত মেরিটাইম ও পোর্ট নেটওয়ার্কের প্যাসিভ টেলিমেট্রি অডিট লেজারে সংরক্ষণ করে।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              The console&apos;s <strong>Orbital &amp; Maritime Telemetry</strong> module computes
              geostationary ground-station look angles (Azimuth, Elevation, Slant Range, and
              speed-of-light RTT) using spherical trigonometry and logs passive tenant observations.
              (Note: this module performs passive telemetry logging and physics calculations—it does
              not directly control satellite transponders or port crane PLCs.)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-teal-400 mb-1">Look-Angle Physics Calculator</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Calculates deterministic Azimuth, Elevation, and Slant Range from ground-station
                  coordinates and orbital longitude.
                </p>
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <div className="font-semibold text-teal-400 mb-1">Passive Maritime Telemetry Log</div>
                <p className="text-[var(--text-secondary)] text-xs">
                  Persists passive port and vessel anomaly observations into tenant-isolated audit
                  records.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'deepfake-radar-guide',
        category: 'pqc_critical_infra',
        titleBn: 'মিডিয়া অথেনটিসিটি ও ডিসইনফরমেশন ট্রেয়াজ গাইড',
        titleEn: 'Media Authenticity & Disinformation Triage Guide',
        summaryBn:
          'সন্দেহজনক অডিও/ভিডিও বা ডিজিটাল মিডিয়ার মেটাডেটা, SHA-256 হ্যাশ ও অ্যানালিস্ট-যাচাইকৃত ফরেনসিক রিবাটাল ডসিয়ার তৈরির নির্দেশিকা।',
        summaryEn:
          'Recording media SHA-256 provenance, inspecting metadata anomalies, and exporting analyst-reviewed disinformation triage dossiers.',
        readTime: '5 min read',
        badgeBn: 'মিডিয়া ফরেনসিক্স',
        badgeEn: 'Media Authenticity',
        snippets: [
          {
            language: 'bash',
            title: 'মিডিয়া ফাইলের SHA-256 হ্যাশ ও কাস্টডি রেকর্ড তৈরি',
            titleEn: 'Compute SHA-256 Hash & Custody Record for Media Files',
            description: 'সন্দেহজনক মিডিয়া ফাইলের অখণ্ডতা যাচাইয়ে স্থানীয় SHA-256 ডাইজেস্ট গণনা:',
            descriptionEn: 'Compute a local SHA-256 digest to preserve forensic integrity for media files:',
            code: `sha256sum <PATH_TO_EVIDENCE_FILE>`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              সন্দেহজনক সিন্থেটিক অডিও বা ভিডিও গুজব যাচাইয়ে GovShield AI-এর{' '}
              <strong>মিডিয়া অথেনটিসিটি ও ডিসইনফরমেশন ট্রেয়াজ</strong> ওয়ার্কস্পেস ফাইলের SHA-256
              ডাইজেস্ট, মেটাডেটা বিশ্লেষণ এবং অ্যানালিস্ট-পর্যালোচিত ফ্যাক্ট-চেক ডসিয়ার সংরক্ষণ করে।
              (নোট: কোনো অপ্রমাণিত স্বয়ংক্রিয় ডিপফেক নির্ভুলতা শতাংশ দাবি করা হয় না—চূড়ান্ত যাচাই
              সর্বদা মানব ফরেনসিক বিশেষজ্ঞদের মাধ্যমে সম্পন্ন হয়।)
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>SHA-256 প্রোভেন্যান্স ও মেটাডেটা:</strong> সন্দেহজনক মিডিয়া ফাইলের ক্রিপ্টোগ্রাফিক হ্যাশ ও কাস্টডি টাইমলাইন সংরক্ষণ।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>অ্যানালিস্ট-স্বাক্ষরিত ডসিয়ার এক্সপোর্ট:</strong> প্রাতিষ্ঠানিক যাচাইয়ের জন্য স্ট্রাকচার্ড JSON ডসিয়ার এক্সপোর্ট।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              The <strong>Media Authenticity &amp; Disinformation Triage</strong> workspace computes
              SHA-256 media digests, inspects file metadata signals, and exports analyst-reviewed
              evidence dossiers. (Note: GovShield AI makes no unverified automated deepfake accuracy
              percentage claims; final authenticity determinations always require human forensic
              review.)
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>SHA-256 Provenance &amp; Metadata:</strong> Captures cryptographic file hashes and custody timestamps for suspect media.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span><strong>Analyst-Reviewed Dossier Export:</strong> Produces structured JSON triage artifacts for institutional communication teams.</span>
              </div>
            </div>
          </div>
        ),
      },

      // 14. AI Kill Switch, Multi-SIEM Transpiler & Command Portal Governance
      {
        id: 'ai-kill-switch-command-guide',
        category: 'platform_governance',
        titleBn: '৫-স্তরের AI ইমার্জেন্সি কিল সুইচ, ডুয়াল-কন্ট্রোল অ্যাকশন ও গ্লোবাল সেশন রিভোকেশন',
        titleEn: '5-Level AI Emergency Kill Switch, Dual-Control Actions & Global Session Revocation',
        summaryBn:
          'রানটাইম AI শাটডাউন স্তরসমূহ (Global, External Egress, Model, Agency, Feature), ব্রেক-গ্লাস রিভিউ, ডুয়াল-কন্ট্রোল ক্রিটিক্যাল অ্যাকশন প্রপোজাল ও তাৎক্ষণিক সেশন রিভোকেশন।',
        summaryEn:
          'Operational guide to the 5-level runtime AI kill switch, break-glass reviews, dual-control critical action proposals, MFA step-up verification, and global logout revocation.',
        readTime: '7 min read',
        badgeBn: 'AI গভর্ন্যান্স',
        badgeEn: 'AI Kill Switch',
        snippets: [
          {
            language: 'bash',
            title: 'AI কিল সুইচের বর্তমান অবস্থা যাচাই',
            titleEn: 'Inspect Current 5-Level AI Kill Switch Posture',
            description: 'প্ল্যাটফর্ম অ্যাডমিন টোকেন দিয়ে সক্রিয় কিল সুইচ ও এক্সটার্নাল ইগ্রেস স্টেট দেখুন:',
            descriptionEn: 'Query active runtime kill-switch scopes and external egress posture:',
            code: `curl -s "http://127.0.0.1:3000/api/v1/ai/kill-switch/status" \\
  -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>"`,
          },
          {
            language: 'bash',
            title: 'ক্রিটিক্যাল অ্যাকশন প্রপোজাল তালিকা ও গ্লোবাল সেশন রিভোকেশন',
            titleEn: 'List Critical Action Proposals & Revoke Sessions',
            description: 'ডুয়াল-কন্ট্রোল অনুমোদন কিউ ও MFA-যাচাইকৃত সেশন প্রত্যাহার:',
            descriptionEn: 'Inspect dual-control proposals and revoke active principal sessions:',
            code: `curl -s "http://127.0.0.1:3000/api/v1/critical-actions/proposals" \\
  -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>"

curl -X POST "http://127.0.0.1:3000/api/v1/auth/logout-all" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{}'`,
          },
        ],
        contentBn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield AI-এর <strong>৫-স্তরের AI কিল সুইচ</strong> প্ল্যাটফর্ম অ্যাডমিনদের রানটাইমে তাৎক্ষণিকভাবে{' '}
              <code>/api/v1/ai/kill-switch/global</code>, <code>external-egress</code>, <code>model</code>,{' '}
              <code>agency</code> এবং <code>feature</code> স্তরে AI ইনফারেন্স বন্ধ করার ক্ষমতা দেয়।
            </p>
            <p className="text-xs">
              প্রতিটি ক্রিটিক্যাল অ্যাকশন প্রপোজাল (<code>/api/v1/critical-actions/proposals</code>) সেপারেশন-অব-ডিউটিজ ও
              ট্যাম্পার-এভিডেন্ট অডিট চেইনে নথিভুক্ত হয়।
            </p>
          </div>
        ),
        contentEn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              The <strong>5-level runtime AI kill switch</strong> lets authorized platform administrators halt AI
              inference immediately across <code>global</code>, <code>external-egress</code>, <code>model</code>,{' '}
              <code>agency</code>, and <code>feature</code> scopes—with break-glass decisions recorded in the audit chain.
            </p>
            <p className="text-xs">
              Critical mutations are staged through <code>/api/v1/critical-actions/proposals</code> with mandatory
              dual-control sign-off, MFA step-up verification, and immediate session revocation support.
            </p>
          </div>
        ),
      },
      {
        id: 'multi-siem-transpiler-guide',
        category: 'platform_governance',
        titleBn: 'মাল্টি-SIEM ট্রান্সপাইলার ও হাইব্রিড SOC কভারেজ গাইড',
        titleEn: 'Multi-SIEM Transpiler & Hybrid SOC Coverage Guide',
        summaryBn:
          'সিগমা ডিটেকশন রুল থেকে একাধিক SIEM টার্গেটে আর্টিফ্যাক্ট ট্রান্সপাইলেশন, পিয়ার রিভিউ, ডিপ্লয় গেট ও হাইব্রিড কভারেজ ট্র্যাকিং।',
        summaryEn:
          'Transpile validated Sigma YAML rules to supported SIEM targets, enforce peer review before deployment, and monitor hybrid SOC coverage.',
        readTime: '5 min read',
        badgeBn: 'ট্রান্সপাইলার',
        badgeEn: 'Multi-SIEM',
        snippets: [
          {
            language: 'bash',
            title: 'সাপোর্টেড SIEM টার্গেট, আর্টিফ্যাক্ট ও হাইব্রিড কভারেজ যাচাই',
            titleEn: 'List Transpiler Targets, Artifacts & SOC Coverage',
            description: 'রুল বিল্ডার পোর্টাল টোকেনসহ ট্রান্সপাইলার এন্ডপয়েন্ট কল করুন:',
            descriptionEn: 'Query supported targets, transpiled artifacts, and hybrid SOC coverage metrics:',
            code: `curl -s "http://127.0.0.1:3000/api/v1/transpiler/targets" \\
  -H "Authorization: Bearer <DETECTION_ENGINEER_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/transpiler/artifacts" \\
  -H "Authorization: Bearer <DETECTION_ENGINEER_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/transpiler/soc-coverage" \\
  -H "Authorization: Bearer <DETECTION_ENGINEER_TOKEN>"`,
          },
        ],
        contentBn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              অনুমোদিত সিগমা রুলগুলো <code>/api/v1/transpiler/transpile</code> এন্ডপয়েন্টে রূপান্তর করে{' '}
              <code>submit → review → deploy</code> ওয়ার্কফ্লোর মাধ্যমে হাইব্রিড SOC পরিবেশে প্রকাশ করা যায়।
            </p>
          </div>
        ),
        contentEn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Transpiled detection artifacts move through a strict <code>submit → review → deploy</code> lifecycle
              (<code>/api/v1/transpiler/artifacts/:artifactId/*</code>) preventing unreviewed rules from reaching
              downstream SIEM pipelines.
            </p>
          </div>
        ),
      },
      {
        id: 'command-agency-portal-guide',
        category: 'platform_governance',
        titleBn: 'ন্যাশনাল সাইবার কমান্ড পোর্টাল (/command), এজেন্সি স্ব-সেবা ও পোর্টাল অ্যাসাইনমেন্ট',
        titleEn: 'National Cyber Command Portal (/command), Agency Self-Service & Portal Assignments',
        summaryBn:
          'কমান্ড পোর্টাল ওভারভিউ, সময়সীমাবদ্ধ পোর্টাল অ্যাসাইনমেন্ট (রিভোক/রিনিউ), ব্রেক-গ্লাস অ্যাক্সেস এবং সংস্থা স্ব-সেবা ওয়ার্কস্পেস পরিচালনা।',
        summaryEn:
          'Manage the isolated Command Portal (/command), time-bounded portal assignments with renewal/revocation, break-glass reviews, and agency self-service isolation.',
        readTime: '6 min read',
        badgeBn: 'কমান্ড পোর্টাল',
        badgeEn: 'Command & Agency',
        snippets: [
          {
            language: 'bash',
            title: 'কমান্ড ওভারভিউ, পোর্টাল অ্যাসাইনমেন্ট ও ব্রেক-গ্লাস তালিকা',
            titleEn: 'Inspect Command Overview, Portal Assignments & Break-Glass Queue',
            description: 'অনুমোদিত কমান্ড/অ্যাডমিন টোকেনসহ এক্সেস গভর্ন্যান্স এন্ডপয়েন্ট:',
            descriptionEn: 'Verify command overview, active portal assignments, and break-glass records:',
            code: `curl -s "http://127.0.0.1:3000/api/v1/command/overview" \\
  -H "Authorization: Bearer <COMMAND_AUTHORIZED_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/admin/portal-assignments" \\
  -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/admin/break-glass" \\
  -H "Authorization: Bearer <PLATFORM_ADMIN_TOKEN>"`,
          },
        ],
        contentBn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              কর্পোরেট ওয়েবসাইট থেকে সম্পূর্ণ পৃথক <strong>Command Portal (/command)</strong> জাতীয় ও সংস্থাগত
              তদারকি পরিচালনা করে। প্রতিটি পোর্টাল অ্যাসাইনমেন্ট সময়সীমাবদ্ধ—মেয়াদ শেষ হলে স্বয়ংক্রিয়ভাবে অ্যাক্সেস
              বাতিল হয় এবং <code>renew</code> বা <code>revoke</code> অ্যাকশন অডিট লেজারে সংরক্ষিত থাকে।
            </p>
          </div>
        ),
        contentEn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              The isolated <strong>National Cyber Command Portal (/command)</strong> coordinates multi-agency oversight,
              stage gates (G0–G6), and risk posture. Every operator portal assignment supports explicit expiration,
              renewal (<code>/admin/portal-assignments/:id/renew</code>), and immediate revocation.
            </p>
          </div>
        ),
      },

      // 15. Assurance Evidence Vault, Federated Benchmarking & Sovereign Backups
      {
        id: 'assurance-evidence-vapt-guide',
        category: 'assurance_resilience',
        titleBn: 'অ্যাশিওরেন্স এভিডেন্স ভল্ট, VAPT ফাইন্ডিং ও অ্যাসেসর গ্র্যান্ট গাইড',
        titleEn: 'Assurance Evidence Vault, VAPT Findings & Assessor Grants Guide',
        summaryBn:
          'কন্ট্রোল এভিডেন্স সংগ্রহ/আপলোড, পিয়ার রিভিউ, VAPT ফাইন্ডিং ট্র্যাকিং, সময়সীমাবদ্ধ এক্সটার্নাল অ্যাসেসর গ্র্যান্ট এবং অডিট এক্সপোর্ট।',
        summaryEn:
          'Collect and review audit evidence, track VAPT findings, issue time-bounded assessor grants, and download verifiable assurance export packs.',
        readTime: '6 min read',
        badgeBn: 'অ্যাশিওরেন্স ও VAPT',
        badgeEn: 'Assurance Vault',
        snippets: [
          {
            language: 'bash',
            title: 'অ্যাশিওরেন্স ওভারভিউ ও স্বয়ংক্রিয় এভিডেন্স সংগ্রহ',
            titleEn: 'Fetch Assurance Overview & Collect Evidence',
            description: 'অথেনটিকেটেড টোকেনসহ অ্যাশিওরেন্স ভল্ট API কল করুন:',
            descriptionEn: 'Read assurance posture and trigger controlled evidence collection:',
            code: `curl -s "http://127.0.0.1:3000/api/v1/assurance/overview" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/assurance/vapt-findings" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>"`,
          },
        ],
        contentBn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              বাহ্যিক অডিট বা ISO/IEC 27001 প্রস্তুতির জন্য প্রতিটি কন্ট্রোল এভিডেন্স{' '}
              <code>/api/v1/assurance/evidence/collect</code> অথবা <code>upload</code> এর মাধ্যমে জমা নিয়ে পিয়ার
              রিভিউয়ের পর <code>/api/v1/assurance/exports</code> থেকে ডাউনলোড করা যায়। (এটি অভ্যন্তরীণ প্রস্তুতি
              ওয়ার্কফ্লো—কোনো স্বাধীন সার্টিফিকেশনের বিকল্প নয়।)
            </p>
          </div>
        ),
        contentEn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Supports control-level evidence collection, upload, review, VAPT finding tracking, and time-bounded
              assessor grants. Formal external certification still requires independent accredited audits.
            </p>
          </div>
        ),
      },
      {
        id: 'federated-benchmarking-guide',
        category: 'assurance_resilience',
        titleBn: 'সম্মতিভিত্তিক ফেডারেটেড ক্রস-এজেন্সি বেঞ্চমার্কিং',
        titleEn: 'Consent-Gated Federated Cross-Agency Benchmarking',
        summaryBn:
          'টেন্যান্ট কনসেন্টের মাধ্যমে ব্যক্তিগত বা সংবেদনশীল লগ শেয়ার না করেই সমষ্টিগত পসচার বেঞ্চমার্কিং এবং অডিট ট্রেইল।',
        summaryEn:
          'Opt-in tenant benchmarking that aggregates posture signals across agencies without exposing raw tenant logs or secrets.',
        readTime: '5 min read',
        badgeBn: 'বেঞ্চমার্কিং',
        badgeEn: 'Federated Bench',
        snippets: [
          {
            language: 'bash',
            title: 'টেন্যান্ট ওভারভিউ, ন্যাশনাল অ্যাগ্রিগেট ও বেঞ্চমার্ক অডিট',
            titleEn: 'Query Tenant Benchmark Overview, National Aggregate & Audit Log',
            description: 'সম্মতিভিত্তিক বেঞ্চমার্কিং এন্ডপয়েন্টসমূহ:',
            descriptionEn: 'Retrieve tenant-scoped benchmarks, national aggregates, and audit records:',
            code: `curl -s "http://127.0.0.1:3000/api/v1/benchmarks/tenant/overview" \\
  -H "Authorization: Bearer <ORG_ADMIN_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/benchmarks/national/aggregate" \\
  -H "Authorization: Bearer <COMMAND_AUTHORIZED_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/benchmarks/audit" \\
  -H "Authorization: Bearer <COMMAND_AUTHORIZED_TOKEN>"`,
          },
        ],
        contentBn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              কোনো সংস্থা স্পষ্ট সম্মতি (<code>/api/v1/benchmarks/tenant/consent</code>) না দিলে তার তথ্য জাতীয়
              অ্যাগ্রিগেট বেঞ্চমার্কিংয়ে অন্তর্ভুক্ত হয় না। প্রতিটি সাবমিশন অডিট লগে লিপিবদ্ধ থাকে।
            </p>
          </div>
        ),
        contentEn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Agencies control participation explicitly via <code>/api/v1/benchmarks/tenant/consent</code>; raw
              operational telemetry is never shared across tenant boundaries.
            </p>
          </div>
        ),
      },
      {
        id: 'sovereign-backups-devices-guide',
        category: 'assurance_resilience',
        titleBn: 'সভরিন ব্যাকআপ DR ড্রিল, সিকিউর টিম বুলেটিন ও ডিভাইস রেজিস্ট্রি',
        titleEn: 'Sovereign Backup DR Drills, Secure Team Bulletins & Device Registry',
        summaryBn:
          'ব্যাকআপ ম্যানিফেস্ট ও DR ড্রিল যাচাই, সিকিউর টিম বুলেটিন অ্যাকনলেজমেন্ট এবং অনুমোদিত ডিভাইস/এন্ডপয়েন্ট রেজিস্ট্রেশন ও রিভোকেশন।',
        summaryEn:
          'Verify backup manifests and DR drills, acknowledge operational team bulletins, and manage device enrollment/revocation.',
        readTime: '5 min read',
        badgeBn: 'ব্যাকআপ ও ডিভাইস',
        badgeEn: 'DR & Devices',
        snippets: [
          {
            language: 'bash',
            title: 'ব্যাকআপ DR, টিম বুলেটিন ও ডিভাইস রেজিস্ট্রি API',
            titleEn: 'Query Sovereign Backups, Team Bulletins & Device Registry',
            description: 'কমান্ড বা অনুমোদিত পোর্টাল টোকেনসহ অপারেশনাল এন্ডপয়েন্টসমূহ:',
            descriptionEn: 'Check sovereign backup manifests, operational bulletins, and registered devices:',
            code: `curl -s "http://127.0.0.1:3000/api/v1/operations/backups" \\
  -H "Authorization: Bearer <COMMAND_AUTHORIZED_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/operations/bulletins" \\
  -H "Authorization: Bearer <COMMAND_AUTHORIZED_TOKEN>"

curl -s "http://127.0.0.1:3000/api/v1/devices" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>"`,
          },
        ],
        contentBn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              DR রিকভারি প্রস্তুতি যাচাইয়ে <code>/api/v1/operations/backups/:id/drill</code>, জরুরি যোগাযোগের জন্য{' '}
              <code>/api/v1/operations/bulletins/:id/ack</code> এবং ডিভাইস লাইফসাইকেল নিয়ন্ত্রণে{' '}
              <code>/api/v1/devices/register</code> ও <code>/api/v1/devices/:deviceId/revoke</code> ব্যবহৃত হয়।
            </p>
          </div>
        ),
        contentEn: (
          <div className="space-y-3 text-sm text-[var(--text-secondary)] leading-relaxed">
            <p>
              Run restore verification drills via <code>/api/v1/operations/backups/:id/drill</code>, track team
              acknowledgements via <code>/api/v1/operations/bulletins/:id/ack</code>, and enforce endpoint lifecycle
              hygiene through <code>/api/v1/devices/register</code> and <code>revoke</code>.
            </p>
          </div>
        ),
      },

      // 13. System Architecture, ADRs & Operational Runbooks
      {
        id: 'system-docs-master-catalog',
        category: 'system_docs',
        titleBn: 'মাস্টার ইঞ্জিনিয়ারিং ডকুমেন্টেশন ডিরেক্টরি (১৫টি মানসম্পন্ন আর্কিটেকচারাল ও অপারেশনাল ডকুমেন্ট)',
        titleEn: 'Master Engineering Documentation Directory (15 Standard Architectural & Operational Docs)',
        summaryBn:
          'সিস্টেম আর্কিটেকচার, ডিরেক্টরি লেআউট, এনভায়রনমেন্ট ভেরিয়েবল, ইনস্টলেশন, টেস্ট সুট, ডাটাবেজ স্কিমা, মাইগ্রেশন, ট্রাবলশুটিং ও এডিআর-এর সম্পূর্ণ প্রযুক্তিগত বিবরণী।',
        summaryEn:
          'Complete repository specifications covering monorepo layout, environment variables, multi-tenant database schemas, migrations, test assertions, runbooks, and ADRs.',
        readTime: '6 min read',
        badgeBn: '১৫টি কোর ডকুমেন্ট',
        badgeEn: '15 Core Docs',
        snippets: [
          {
            language: 'bash',
            title: 'মনোরিপো টাইপচেক, ফায়ারস্টোর রুলস ও সিকিউরিটি টেস্ট সুট',
            titleEn: 'Monorepo Typecheck, Firestore Rules & Security Test Suite',
            description: 'রুট ওয়ার্কস্পেস ও স্ট্যান্ডঅ্যালোন পোর্টাল যাচাইয়ের বাস্তব কমান্ড:',
            descriptionEn: 'Commands to typecheck, lint, test, and validate Firestore rules across the workspace:',
            code: `npm run lint
npx eslint firestore.rules
npm test
npm run build`,
          },
          {
            language: 'bash',
            title: 'ডকুমেন্টেশন ক্যাটালগ ও সার্ভার এন্ডপয়েন্ট যাচাইকরণ',
            titleEn: 'Verify Documentation Catalog & Server Endpoints',
            description: 'লাইভ ডকুমেন্টেশন ক্যাটালগ এবং রেস্ট্রিক্টেড অ্যাক্সেস গেট যাচাইয়ের বাস্তব কমান্ড:',
            descriptionEn: 'Verify the live documentation catalog endpoint and restricted access gate:',
            code: `curl -s http://127.0.0.1:3000/api/v1/docs/catalog
curl -s http://127.0.0.1:3000/api/v1/docs/document?docId=architecture
curl -s http://127.0.0.1:3000/api/v1/docs/restricted -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>"`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield AI একটি জাতীয় সার্বভৌম সাইবার প্রতিরক্ষা প্ল্যাটফর্ম। আন্তর্জাতিক নিরাপত্তা মানদণ্ড এবং মাস্টার ইঞ্জিনিয়ারিং নির্দেশিকা অনুযায়ী সম্পূর্ণ সিস্টেমটি মাস্টার ডকুমেন্ট ও এডিআর-এ সুসংগঠিত। নিচের যেকোনো ডকুমেন্টে ক্লিক করে সরাসরি লাইভ বিবরণী পড়তে পারবেন:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">১. প্ল্যাটফর্ম ওভারভিউ ও সিস্টেম আর্কিটেকচার</strong>
                প্ল্যাটফর্ম সারসংক্ষেপ, অ্যাপ্লিকেশন ম্যাট্রিক্স, ট্রাস্ট জোনিং (Z1-Public, Z2-SOC, Z3-Ingest, Z4-Command) এবং কোর মডিউল সীমানা।
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">২. ভেরিফিকেশন গেট লেজার ও অডিট সংশোধন</strong>
                প্রমাণ-ভিত্তিক ভেরিফিকেশন লেজার এবং অডিট সংশোধন (F-01–F-10) পিওসি প্রমাণ।
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">৩. আর্কিটেকচার ডিসিশন রেকর্ডস (ADR)</strong>
                গভর্ন্যান্স, ডাটাবেস ডিজাইন ও কোর প্ল্যাটফর্ম সিদ্ধান্তসমূহ (ADR-001 থেকে ADR-022)।
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">৪. জিরো-ট্রাস্ট আইএএম ও এপিআই কন্ট্র্যাক্ট</strong>
                জিরো-ট্রাস্ট আইএএম, MFA স্টেপ-আপ, Redis রেট লিমিট ও সার্ভার ব্যাকআপ ভল্ট কন্ট্র্যাক্ট।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p>
              GovShield AI maintains master engineering specifications, runbooks, evidence ledgers, and Architecture Decision Records directly in version control. Click any document below to inspect its live verified content:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">1. Platform Overview &amp; System Architecture</strong>
                Platform overview, Top-Level Application Matrix, trust zoning (Z1-Public, Z2-SOC, Z3-Ingest, Z4-Command), and module boundaries.
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">2. Verification Gate Ledger &amp; Audit Remediation</strong>
                Evidence-linked gate status ledger (IMPLEMENTED to ACCEPTED) and security remediation PoC records.
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">3. Architecture Decision Records (ADRs)</strong>
                Core governance, database topology, and platform design records (ADR-001 through ADR-022).
              </div>
              <div className="p-3 bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded">
                <strong className="text-[var(--accent-primary)] block mb-1">4. Zero-Trust IAM &amp; API Contracts</strong>
                Zero-Trust IAM governance, MFA step-up enforcement, Redis rate limiting, and backup vault API contracts.
              </div>
            </div>
          </div>
        ),
      },
    ],
    []
  );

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

            {/* Mobile Quick Navigation Toggle */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="docs-mobile-portal-menu"
              aria-label={bn ? 'পোর্টাল মেনু খুলুন' : 'Toggle portal navigation menu'}
              className="md:hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Quick Portal Switcher Drawer */}
        {mobileNavOpen && (
          <div
            ref={mobileMenuRef}
            id="docs-mobile-portal-menu"
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            aria-label={bn ? 'ডকুমেন্টেশন পোর্টাল মেনু' : 'Documentation portal menu'}
            className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3 space-y-3 focus:outline-none"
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

      {/* Hero Search Section */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--surface)] px-4 sm:px-6 py-8">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <div className="text-xs font-mono text-[var(--accent-primary)]">
            {bn
              ? 'জাতীয় সাইবার প্রতিরক্ষা ডকুমেন্টেশন ও অপারেশনাল ম্যানুয়াল'
              : 'Sovereign Cyber Defense Documentation & Operational Manual'}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {bn
              ? 'GovShield AI নলেজ বেস ও ইউজার ম্যানুয়াল'
              : 'GovShield AI Knowledge Base & User Manual'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed">
            {bn
              ? 'উইন্ডোজ ও ডকার সেটআপ, বৃহৎ স্কেল পোর্টাল রেফারেন্স আর্কিটেকচার, এসওসি অপারেশনস, লাইভ মাস্টার ডক্স ও জিরো-ট্রাস্ট আরব্যাক পলিসির পূর্ণাঙ্গ নির্দেশিকা।'
              : 'End-to-end instructions for Windows/Docker setup, large-scale portal reference architecture, SOC operations, live repository Master Docs, and Zero-Trust RBAC governance.'}
          </p>

          {/* Search Bar */}
          <div className="relative max-w-xl mx-auto mt-2">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={bn ? 'ডকুমেন্টেশন অনুসন্ধান করুন' : 'Search documentation'}
              placeholder={
                bn
                  ? 'সব ক্যাটাগরিতে খুঁজুন (যেমন: windows, docker, ebpf, soc, pqc, rbac)...'
                  : 'Search across all 13 categories (e.g., windows, docker, ebpf, soc, pqc, rbac)...'
              }
              className="w-full min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--surface-secondary)] pl-10 pr-16 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={bn ? 'অনুসন্ধান মুছুন' : 'Clear search query'}
                className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {bn ? 'মুছুন' : 'Clear'}
              </button>
            )}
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
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-20 space-y-3">
            <div className="text-xs font-semibold text-[var(--text-muted)] px-1">
              {bn ? 'গাইড ক্যাটাগরি' : 'Guide Categories'}
            </div>

            <div className="space-y-1">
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
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[var(--accent-primary)]/50 bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold'
                        : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} aria-hidden="true" />
                      <span className="text-xs font-medium truncate">{bn ? cat.labelBn : cat.labelEn}</span>
                    </div>
                    <span className="text-xs font-mono text-[var(--text-muted)] shrink-0 ml-2 inline-flex items-center gap-1">
                      {isRestricted && !isRestrictedVerified && <Lock className="h-3 w-3 text-[var(--status-warning)]" aria-hidden="true" />}
                      <span>{cat.badge}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Help Card */}
            <div className="mt-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <HelpCircle className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>{bn ? 'জরুরি সহায়তা ও হেল্পডেস্ক' : 'Emergency Assistance'}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {bn
                  ? 'সরকারি দপ্তর বা ব্যাংকিং প্রতিষ্ঠানের জন্য বিশেষায়িত অন-প্রিমিস ডেপ্লয়মেন্ট সহায়তার জন্য যোগাযোগ করুন:'
                  : 'For specialized on-premise government deployment or national CERT coordination:'}
              </p>
              <div className="text-xs font-mono text-[var(--accent-primary)] bg-[var(--surface-secondary)] p-2.5 rounded border border-[var(--border-subtle)] space-y-1">
                <div>Security: security@govshield.ai</div>
                <div>Enterprise: info@govshield.ai</div>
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
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{bn ? 'গুগল প্রাতিষ্ঠানিক অ্যাকাউন্টে সাইন ইন' : 'Sign in with Verified Identity'}</span>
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
                    className="scroll-mt-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] gs-card-elevated p-6 space-y-6"
                  >
                    {/* Header info */}
                    <div className="border-b border-[var(--border-subtle)] pb-4 space-y-2 max-w-[72ch]">
                      <div className="flex flex-wrap items-center gap-2">
                        {isSearching && catMeta && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory(article.category);
                              setSearchQuery('');
                            }}
                            className="rounded bg-[var(--surface-secondary)] border border-[var(--border-subtle)] px-2 py-0.5 text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                          >
                            {bn ? catMeta.labelBn : catMeta.labelEn}
                          </button>
                        )}
                        <span className="rounded bg-[var(--accent-subtle)] border border-[var(--border-subtle)] px-2 py-0.5 text-xs font-mono font-semibold text-[var(--accent-primary)]">
                          {bn ? article.badgeBn : article.badgeEn}
                        </span>
                        <span className="text-xs font-mono text-[var(--text-muted)] flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {article.readTime}
                        </span>
                      </div>

                      <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)]">
                        {bn ? article.titleBn : article.titleEn}
                      </h2>

                      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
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
                          onRequestSignIn={() => void signInWithGoogle()}
                          onActiveDocChange={setActiveMasterDocId}
                        />
                      </div>
                    )}

                    {/* Code Snippets with 1-Click Copy (Print-Ready .gs-dark-terminal) */}
                    {article.snippets && article.snippets.length > 0 && (
                      <div className="space-y-4 pt-2">
                        <div className="text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-1.5">
                          <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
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
                                  className="gs-terminal-code p-3.5 text-xs font-mono overflow-x-auto leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                                >
                                  <code>{snip.code}</code>
                                </pre>
                              </div>
                            );
                          })}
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
              <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[var(--surface)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--accent-primary)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0" aria-hidden="true" />
                <span>{bn ? 'GoB সভরেন ডক্স কোর' : 'GoB Sovereign Docs Core'}</span>
              </div>
            </div>

            {/* Col 2: Core Platform Systems */}
            <div className="space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--text-primary)]">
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
