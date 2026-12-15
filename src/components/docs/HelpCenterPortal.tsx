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
} from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';
import { auth, signInWithGoogle } from '../../lib/firebase';
import { MasterDocsReader } from './MasterDocsReader';

const PUBLIC_DOC_CATEGORIES = new Set<GuideCategory>(['windows', 'docker', 'websites_50k', 'system_docs']);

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
  | 'system_docs';

interface CodeSnippet {
  language: 'powershell' | 'bash' | 'python' | 'json' | 'yaml';
  title: string;
  code: string;
  description?: string;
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
  const [locale, setLocale] = useState<SiteLocale>(initialLocale);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<GuideCategory>('windows');
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [signedInUser, setSignedInUser] = useState<User | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [externalSelectedDocId, setExternalSelectedDocId] = useState<string | null>(null);
  const [restrictedAuthState, setRestrictedAuthState] = useState<RestrictedAuthState>({
    status: 'IDLE',
    runbooks: [],
  });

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
        const token = await signedInUser.getIdToken();
        const res = await fetch('/api/v1/docs/restricted', {
          headers: { Authorization: `Bearer ${token}` },
        });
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
      labelBn: '৩. ৫০,০০০ সরকারি সাইট আর্কিটেকচার',
      labelEn: '3. 50,000 Govt Sites Defense',
      icon: Globe,
      badge: 'eBPF + Go',
    },
    {
      id: 'soc_manual',
      labelBn: '৪. এসওসি অ্যানালিস্ট ইউজার ম্যানুয়াল',
      labelEn: '4. SOC Analyst User Manual',
      icon: Terminal,
      badge: 'Workflow',
    },
    {
      id: 'radar_sim',
      labelBn: '৫. সাইবার থ্রেট র‍্যাডার ও এফআইএম সিমুলেটর',
      labelEn: '5. Threat Radar & FIM Sandbox',
      icon: Radio,
      badge: 'Interactive',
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
      id: 'system_docs',
      labelBn: '১৩. টেকনিক্যাল স্পেকস, এডিআর ও রানবুক (Docs Hub)',
      labelEn: '13. Technical Specs, ADRs & Runbooks (Docs Hub)',
      icon: FileCode,
      badge: '15 Master Docs',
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
          'Step-by-step setup using Windows PowerShell: venv creation, Python/Node dependency installation, sovereign HS256 secret configuration, and running servers concurrently.',
        readTime: '5 min read',
        badgeBn: 'উইন্ডোজ ১০ / ১১',
        badgeEn: 'Windows 10 / 11',
        snippets: [
          {
            language: 'powershell',
            title: 'ধাপ ১: PowerShell Execution Policy অনুমতি নিশ্চিতকরণ',
            description:
              'যদি স্ক্রিপ্ট রান করার সময় ExecutionPolicy সংক্রান্ত লাল ত্রুটি আসে, তবে অ্যাডমিনিস্ট্রেটর হিসেবে PowerShell খুলে এটি রান করুন:',
            code: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`,
          },
          {
            language: 'powershell',
            title: 'ধাপ ২: রুট ওয়ার্কস্পেস ও এক্সপ্রেস সার্ভার চালু (Node.js 22 LTS)',
            description: 'প্রজেক্ট রুটে প্রবেশ করে ডিপেন্ডেন্সি ইনস্টল এবং পোর্ট ৩০০০-এ সার্ভার চালু করুন:',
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
            description: 'প্রোডাকশন/স্টেজিং রান করার আগে ৩২+ অক্ষরের ইউনিক সিক্রেট জেনারেট করে সেট করুন (কখনোই সোর্স কোডে লিখবেন না):',
            code: `$env:NODE_ENV="development"
$env:GOVSHIELD_MFA_MODE="hmac_stepup"
$env:GOVSHIELD_MFA_STEPUP_SECRET="<GENERATE_32_PLUS_CHAR_SECRET>"
$env:GOVSHIELD_RATE_LIMIT_FAIL_POLICY="closed"
$env:REDIS_URL="redis://127.0.0.1:6379"`,
          },
          {
            language: 'powershell',
            title: 'ধাপ ৪: পাইথন কন্ট্রোল প্লেন ইউনিট ও ইন্টিগ্রেশন টেস্ট (services/api)',
            description: 'FastAPI/Python কোর মডিউল ও রেগুলেটরি চেক রান করুন:',
            code: `$env:PYTHONPATH="services\\api"
python -m unittest discover -s services\\api\\tests -v`,
          },
          {
            language: 'powershell',
            title: 'ধাপ ৫: লোকাল হেলথ ও ডিস্ট্রিবিউটেড লিমিটার ভেরিফিকেশন',
            description: 'এন্ডপয়েন্ট ও সিকিউরিটি টেস্ট সঠিকভাবে কাজ করছে কি না যাচাই করুন:',
            code: `# হেলথ ও রেট-লিমিটার প্রোব (Port 3000)
Invoke-RestMethod -Uri "http://127.0.0.1:3000/api/health" -Method Get`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              উইন্ডোজে GovShield AI চালানোর জন্য ডকারের কোনো বাধ্যবাধকতা নেই। আপনি সরাসরি উইন্ডোজ ১০ বা
              ১১ এর সাধারণ <strong>PowerShell</strong> টার্মিনাল ব্যবহার করে পাইথন ৩.১১+ এবং নোড.জেএস
              ১৮+ এর মাধ্যমে সম্পূর্ণ প্ল্যাটফর্মটি লোকাল মেশিনে চালাতে পারবেন।
            </p>
            <div className="rounded-md border border-cyan-500/30 bg-cyan-950/20 p-4">
              <h4 className="text-xs font-semibold text-cyan-300 uppercase tracking-wide">
                প্রয়োজনীয় প্রি-রিকুইজিট (Windows Prerequisites):
              </h4>
              <ul className="mt-2 list-disc list-inside space-y-1 text-slate-300 text-xs font-mono">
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
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              Docker is completely optional for running GovShield AI on Windows. You can execute both
              the FastAPI sovereign core and the React SOC console natively on Windows 10/11 using
              standard <strong>PowerShell</strong>, Python 3.11+, and Node.js 18+.
            </p>
            <div className="rounded-md border border-cyan-500/30 bg-cyan-950/20 p-4">
              <h4 className="text-xs font-semibold text-cyan-300 uppercase tracking-wide">
                Windows Prerequisites:
              </h4>
              <ul className="mt-2 list-disc list-inside space-y-1 text-slate-300 text-xs font-mono">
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
            description: 'ইনফ্রাস্ট্রাকচার ফোল্ডার থেকে সম্পূর্ণ স্ট্যাক ব্যাকগ্রাউন্ডে চালু করুন:',
            code: `# সম্পূর্ণ প্ল্যাটফর্ম চালু করুন
docker compose -f infrastructure/docker/docker-compose.platform.yml up -d

# কন্টেইনারগুলোর লাইভ স্ট্যাটাস দেখুন
docker compose -f infrastructure/docker/docker-compose.platform.yml ps`,
          },
          {
            language: 'bash',
            title: 'লাইভ লগস পর্যবেক্ষণ',
            description: 'কোর সার্ভিস ও ডিটেকশন ইঞ্জিনের লাইভ লগ দেখার কমান্ড:',
            code: `# API কোর লুপ লগ
docker logs -f govshield-api-core

# কনসোল এক্সেস লগ
docker logs -f govshield-soc-console`,
          },
          {
            language: 'bash',
            title: 'ডকার স্ট্যাক বন্ধ বা রিস্টার্ট করা',
            code: `# সার্ভিস বন্ধ করুন
docker compose -f infrastructure/docker/docker-compose.platform.yml down

# ভলিউম সহ ক্লিন রিস্টার্ট
docker compose -f infrastructure/docker/docker-compose.platform.yml down -v
docker compose -f infrastructure/docker/docker-compose.platform.yml up -d --build`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              সার্ভার বা ডেভ এনভায়রনমেন্টে যদি Docker Desktop বা Docker Engine থাকে, তবে একক
              কমান্ডেই সবকটি মাইক্রোসার্ভিস (Keycloak IAM, PostgreSQL DB, Redis Bus, AI Engine, API
              Core, SOC Console) স্বয়ংক্রিয়ভাবে আপ হয়ে যায়।
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Web Console:</span> http://localhost:3000
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Core API:</span> http://localhost:8000
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Keycloak OIDC:</span> http://localhost:8080
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Local vLLM AI:</span> http://localhost:8001
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              When deploying via Docker Engine or Docker Desktop on Windows/Linux, GovShield launches as
              a tightly orchestrated microservice stack. All communications happen on internal
              isolated bridge networks with zero outbound telemetries.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Web Console:</span> http://localhost:3000
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Core API:</span> http://localhost:8000
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Keycloak OIDC:</span> http://localhost:8080
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <span className="text-cyan-400 font-semibold">Local vLLM AI:</span> http://localhost:8001
              </div>
            </div>
          </div>
        ),
      },

      // 3. 50,000 Govt Websites Architecture
      {
        id: 'websites-50k-architecture',
        category: 'websites_50k',
        titleBn: '৫০,০০০ সরকারি ওয়েবসাইট কীভাবে সুরক্ষিত ও ডিফেসমেন্ট-মুক্ত রাখা হয়?',
        titleEn: 'How GovShield Defends 50,000+ Bangladesh Government Websites at Scale',
        summaryBn:
          'জাতীয় ডেটা সেন্টার (BCC/BDCCL)-এ হোস্ট করা ৫০ হাজার পোর্টালের জন্য 3-টিয়ার ডিফেন্স: eBPF কার্নেল এফআইএম, হাই-স্পিড অ্যাসিনক্রোনাস ক্রলার ও অটো-রোলব্যাক।',
        summaryEn:
          '3-tier architecture protecting 50,000 national portals hosted at BCC/BDCCL: Kernel eBPF FIM, high-concurrency Go async crawler pool, and instant immutable rollback.',
        readTime: '6 min read',
        badgeBn: 'সার্ভার + নেটওয়ার্ক টিয়ার',
        badgeEn: 'Server + Network Tier',
        snippets: [
          {
            language: 'json',
            title: 'সিগমা এফআইএম ডিটেকশন রুল (gs-fim-webroot-defacement-001)',
            description:
              'সরকারি ওয়েবরুটে অননুমোদিত ফাইল রাইট বা ইনডেক্স ডিফেসমেন্ট ৫০ মাইক্রোসেকেন্ডে শনাক্তকারী রুল:',
            code: `{
  "id": "gs-fim-webroot-defacement-001",
  "title": "Unauthorized Webroot Modification (Mass Defacement Attempt)",
  "status": "stable",
  "author": "GovShield Sovereign Threat Labs",
  "logsource": {
    "category": "file_integrity_monitoring",
    "product": "ebpf_probe"
  },
  "detection": {
    "selection": {
      "file.path|startswith": ["/var/www/html/", "/usr/share/nginx/html/"],
      "file.name|endswith": [".php", ".html", ".js", ".asp", ".aspx"],
      "event.action": ["modify", "create", "rename"]
    },
    "filter_authorized_ci": {
      "process.executable": "/opt/ci-cd/deployer-agent"
    },
    "condition": "selection and not filter_authorized_ci"
  },
  "mitre_attack": ["T1491.002", "T1059.004"],
  "response": {
    "action": "instant_quarantine_and_restore_worm_snapshot",
    "sla_ms": 50
  }
}`,
          },
          {
            language: 'python',
            title: 'অ্যাসিনক্রোনাস ৫০,০০০ সাইট ইন্টিগ্রিটি স্ক্যানার আর্কিটেকচার',
            description: 'Go Goroutines বা Python AsyncIO দ্বারা ৩ মিনিটে ৫০,০০০ সাইট ভেরিফিকেশন কোড লজিক:',
            code: `import asyncio
import hashlib
from typing import Dict, List

# ৫০,০০০ সাইটের ডিওএম হ্যাশ ভেরিফিকেশন লুপ (Worker Pool)
async def verify_portal_integrity(target_url: str, expected_dom_sha256: str) -> Dict:
    async with httpx.AsyncClient(timeout=4.0, verify=True) as client:
        response = await client.get(target_url)
        content_hash = hashlib.sha256(response.content).hexdigest()
        
        # যদি হ্যাশ অমিল হয় এবং পরিচিত হ্যাকড প্যাটার্ন মেলে
        if content_hash != expected_dom_sha256:
            if b"Hacked By" in response.content or b"Defaced" in response.content:
                return {
                    "url": target_url,
                    "status": "CRITICAL_DEFACEMENT_DETECTED",
                    "action_required": "DNS_FAILOVER_OR_CONTAINER_RESTORE"
                }
        return {"url": target_url, "status": "VERIFIED_INTEGRITY"}

# ৩ মিনিটে ৫০,০০০ পোর্টাল সমান্তরাল কনকারেন্ট স্ক্যানিং
async def mass_scan_all_50000(targets: List[str]):
    semaphore = asyncio.Semaphore(500) # ৫০০ কনকারেন্ট কার্নেল সকেট
    async def bound_worker(target):
        async with semaphore:
            return await verify_portal_integrity(target["url"], target["hash"])
    return await asyncio.gather(*(bound_worker(t) for t in targets))`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              বাংলাদেশ জাতীয় তথ্য বাতায়নে (National Portal Framework) প্রায় <strong>৫০,০০০+</strong>{' '}
              সরকারি ওয়েবসাইট ও সাবডোমেইন সংযুক্ত রয়েছে (যেমন: বিভিন্ন মন্ত্রণালয়, অধিদপ্তর, বিভাগ,
              জেলা ও উপজেলার সরকারি ওয়েব পোর্টাল)। এগুলোকে ম্যানুয়ালি বা সাধারণ অ্যান্টিভাইরাস দিয়ে
              রক্ষা করা অসম্ভব। GovShield AI এই বিশাল স্কেল পরিচালনা করতে <strong>৩-টিয়ার সমন্বিত ডিফেন্স</strong>{' '}
              প্রয়োগ করে:
            </p>

            <div className="space-y-3">
              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    ১
                  </span>
                  টিয়ার-১: ন্যাশনাল ডেটা সেন্টারে হোস্ট-লেভেল eBPF FIM (ইন-সাইড প্রোটেকশন)
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  যেসব কেন্দ্রীয় সার্ভার ক্লাস্টারে (BCC / BDCCL / Tier-IV Data Center) সরকারি
                  ওয়েবসাইটগুলোর Nginx/Apache হোস্ট করা রয়েছে, সেখানে কার্নেল লেভেলে{' '}
                  <code className="text-cyan-300">eBPF FIM (File Integrity Monitoring)</code> এজেন্ট রান
                  করে। কোনো ম্যালিসিয়াস ওয়েব শেল বা অননুমোদিত ইউজার{' '}
                  <code className="text-cyan-300">index.php</code> বা HTML ফাইল পরিবর্তন করার সাথে সাথে
                  ৫০ মাইক্রোসেকেন্ডের মধ্যে ইভেন্টটি ব্লক হয় এবং WORM স্ন্যাপশট থেকে ফাইলটি স্বয়ংক্রিয়ভাবে
                  রিস্টোর হয়ে যায়।
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    ২
                  </span>
                  টিয়ার-২: হাই-কনকারেন্সি অ্যাসিনক্রোনাস ক্রলার পুল (আউট-সাইড প্রোটেকশন)
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  ডিস্ট্রিবিউটেড Go Goroutines বা Python AsyncIO এর মাধ্যমে তৈরি ৫০০+ কনকারেন্ট সকেটের
                  একটি স্ক্যানার বহর। প্রতি ৩ মিনিটে ৫০,০০০ পোর্টালের DOM স্ট্রাকচার হ্যাশ, TLS সার্টিফিকেট
                  ভ্যালিডিটি এবং ডিফেসমেন্ট কীওয়ার্ড (&quot;Hacked By&quot;, ব্ল্যাক ব্যানার, অননুমোদিত
                  স্ক্রিপ্ট ইনজেকশন) রিয়েল-টাইমে পর্যবেক্ষণ করে। কোনো বৈসাদৃশ্য মিললেই তা এসওসি অ্যালার্টে
                  চলে আসে।
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    ৩
                  </span>
                  টিয়ার-৩: মাল্টি-টেন্যান্ট আইসোলেশন ও BGD e-GOV CIRT থ্রেট সিঙ্ক
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  প্রত্যেক মন্ত্রণালয় বা সংস্থার নিজস্ব টেন্যান্টে কেবল তাদের সাইটগুলোর মনিটরিং ডেটা
                  যায়। তবে আক্রমণকারীর আইপি, অ্যাটাক সিগনেচার এবং ম্যালওয়্যার হ্যাশ অবিলম্বে BGD e-GOV
                  CIRT সেন্ট্রাল নোডে রেপ্লিকেট হয়, যার ফলে একটি সাইটে হামলার চেষ্টা হলেই অন্য ৪৯,৯৯৯টি
                  সাইটে হামলাকারীর সোর্স আইপি স্বয়ংক্রিয়ভাবে ব্লকলিস্টে যুক্ত হয়।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              The Bangladesh National Portal Framework encompasses over <strong>50,000+</strong>{' '}
              government portals (ministries, directorates, divisions, district &amp; upazila portals).
              Protecting this massive surface area cannot rely on manual audits. GovShield uses a{' '}
              <strong>3-tier distributed architecture</strong>:
            </p>

            <div className="space-y-3">
              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    1
                  </span>
                  Tier 1: Host-Level eBPF FIM at National Data Center (Inside-Out)
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  At centralized BCC / BDCCL Tier-IV hosting clusters, kernel eBPF probes monitor inotify
                  events on web document roots. If an unauthorized process modifies{' '}
                  <code className="text-cyan-300">index.php</code> or injects webshells, rule{' '}
                  <code className="text-cyan-300">gs-fim-webroot-defacement-001</code> detects it in &lt;50
                  microseconds and triggers an automated immutable restore.
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    2
                  </span>
                  Tier 2: High-Concurrency Async Crawler Pool (Outside-In)
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  A high-speed asynchronous pool powered by Go/Python non-blocking workers sweeps all
                  50,000 websites every 3 minutes. It validates DOM SHA-256 hashes, TLS certificates, DNS
                  integrity, and optical keywords (&quot;Hacked By&quot;, defacement banners).
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0D1426] p-4">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500/20 text-xs">
                    3
                  </span>
                  Tier 3: Multi-Tenant Partitioning &amp; CIRT Threat Replication
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  Each agency inspects their own tenant partition, while attack IoCs (malicious IPs, user
                  agents, payload patterns) instantly replicate to the BGD e-GOV CIRT central ledger,
                  immunizing all other 49,999 sites within seconds.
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
            description: 'সরাসরি টার্মিনাল বা স্ক্রিপ্ট থেকে অ্যালার্ট তালিকা পাওয়ার নির্দেশ:',
            code: `curl -X GET "http://127.0.0.1:8000/api/v1/alerts" \\
  -H "Authorization: Bearer <YOUR_OIDC_JWT_TOKEN>" \\
  -H "Content-Type: application/json"`,
          },
          {
            language: 'bash',
            title: 'লোকাল সভরেন এআই অ্যানালাইসিস ইনভোকেশন (cURL)',
            description: 'ডেটা এক্সফিলট্রেশন ছাড়া এয়ার-গ্যাপড এলএলএম ফরেনসিক ইনফারেন্স:',
            code: `curl -X POST "http://127.0.0.1:8000/api/v1/ai/analyze" \\
  -H "Authorization: Bearer <YOUR_OIDC_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "alert_id": "a71b8e40-5f21-42cb-9861-12f864aa9101",
    "mode": "deterministic_forensic",
    "language": "bn"
  }'`,
          },
          {
            language: 'bash',
            title: 'ডুয়াল-কন্ট্রোল (Four-Eyes) অনুমোদন সাবমিশন (cURL)',
            description: 'গুরুত্বপূর্ণ অ্যাকশন (আইসোলেশন বা রুল পরিবর্তন) অনুমোদনের জন্য প্রেরণ:',
            code: `curl -X POST "http://127.0.0.1:8000/api/v1/approvals/submit" \\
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
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <h4 className="text-sm font-semibold text-cyan-300">
              দৈনন্দিন এসওসি অ্যানালিস্ট স্ট্যান্ডার্ড অপারেটিং প্রসিডিউর (SOP):
            </h4>
            <ol className="list-decimal list-inside space-y-3 text-slate-300 text-xs">
              <li className="leading-relaxed">
                <strong>এসওসি কনসোলে প্রবেশ:</strong> ব্রাউজারে{' '}
                <code className="text-cyan-300">/console</code>-এ যান। সাইন-ইন গেট থেকে আপনার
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
                <span className="text-cyan-300 font-medium">&quot;লোকাল সভরেন এআই বিশ্লেষণ চালান&quot;</span>{' '}
                বোতামে চাপ দিন। সিস্টেমটি সম্পূর্ণ এয়ার-গ্যাপড লোকাল মডেল ব্যবহার করে মাত্র ৬০০
                মিলি-সেকেন্ডে বাংলা ও ইংরেজিতে ঘটনা বিশ্লেষণ ও প্রতিকারের সুপারিশ প্রদান করবে।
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
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <h4 className="text-sm font-semibold text-cyan-300">
              Daily SOC Analyst Standard Operating Procedure (SOP):
            </h4>
            <ol className="list-decimal list-inside space-y-3 text-slate-300 text-xs">
              <li className="leading-relaxed">
                <strong>Connect to SOC Console:</strong> Navigate to{' '}
                <code className="text-cyan-300">/console</code> and authenticate with your authorized{' '}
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
                <span className="text-cyan-300 font-medium">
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

      // 5. Threat Radar & 50k FIM Sandbox
      {
        id: 'radar-sim-guide',
        category: 'radar_sim',
        titleBn: 'লাইভ সাইবার থ্রেট র‍্যাডার ও ৫০,০০০ সরকারি সাইটের এফআইএম স্যান্ডবক্স গাইড',
        titleEn: 'Live Cyber Threat Radar & 50,000 Govt Sites FIM Sandbox Guide',
        summaryBn:
          'বাংলাদেশের ৮টি বিভাগের ভৌগোলিক নোড মনিটরিং, লাইভ ইনকামিং অ্যাটাক ইন্টারসেপশন এবং যেকোনো সরকারি পোর্টালে হ্যাকিং সিমুলেট করে ৫০ মাইক্রোসেকেন্ডে অটো-রোলব্যাক টেস্ট করার পদ্ধতি।',
        summaryEn:
          'Guide to visualizing real-time attack trajectories targeting critical national nodes and simulating instant FIM rollbacks on 50,000 government portals.',
        readTime: '6 min read',
        badgeBn: 'র‍্যাডার ও স্যান্ডবক্স',
        badgeEn: 'Radar & Sandbox',
        snippets: [
          {
            language: 'bash',
            title: 'সিএলআই দিয়ে ৫০,০০০ পোর্টাল অ্যাসিনক্রোনাস ইন্টিগ্রিটি চেক',
            description: 'গো গোরুটিন্স বা পাইথন অ্যাসিনকআইও কর্মী পুল দিয়ে দ্রুত স্ক্যান:',
            code: `govshield scan 50000 --concurrency 500 --verify-dom-hash`,
          },
          {
            language: 'bash',
            title: 'লাইভ থ্রেট র‍্যাডার ও eBPF XDP ডিফ্লেকশন পরিসংখ্যান',
            description: 'কার্নেল লেভেলে প্যাকেট ড্রপ ও লেটেন্সি রিয়েল-টাইম তথ্য:',
            code: `govshield status --radar --kernel-latency`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              GovShield AI কনসোলে অন্তর্ভুক্ত <strong>সাইবার থ্রেট র‍্যাডার</strong> ও{' '}
              <strong>৫০k সাইট এফআইএম সিমুলেটর</strong> জাতীয় সাইবার ডিফেন্সকে সম্পূর্ণ স্বচ্ছ ও
              ইন্টারেক্টিভ করে তোলে।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">১. থ্রেট র‍্যাডার ইন্টারফেস:</strong> কালিয়াকৈর
                ডেটা সেন্টার, সোনালী ব্যাংক সিবিএস গেটওয়ে, চট্টগ্রাম বন্দর ও পাওয়ার গ্রিডের ওপর বহিরাগত
                ডিডস, রিভার্স শেল বা ব্রুটফোর্স আক্রমণের লাইভ গতিপথ প্রদর্শন করে এবং eBPF XDP দ্বারা
                ০.৩৮ms লেটেন্সিতে ড্রপ করে।
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">২. এফআইএম অটো-রোলব্যাক স্যান্ডবক্স:</strong> যেকোনো
                সরকারি পোর্টাল নির্বাচন করে &quot;আক্রমণ সিমুলেট করুন&quot; বাটনে চাপ দিলেই দেখা যাবে কীভাবে
                ৩৮ মাইক্রোসেকেন্ডে ম্যালিসিয়াস কোড শনাক্ত হয়ে WORM ব্যাকআপ থেকে নিমিষেই সাইটটি সচল করা হয়।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              The <strong>Threat Radar Map</strong> and <strong>50k FIM Sandbox</strong> provide
              actionable situational awareness and proving grounds for national cyber resilience.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">1. Threat Radar Interface:</strong> Visualizes real-time
                trajectories of DDoS floods, reverse shell sockets, and auth sprays targeting national
                hubs, confirming 0.38ms kernel-level XDP mitigation.
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">2. FIM Rollback Sandbox:</strong> Allows operators to
                simulate webroot defacements on national portals and observe sub-50µs immutable WORM
                restorations with zero public downtime.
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
            description: 'একটি ব্যাংকিং সার্ভার বিচ্ছিন্ন করতে রিকোয়েস্ট সাবমিশন:',
            code: `govshield approval submit \\
  --action network_isolate_host \\
  --target gw-cbs-prd-01.bank.internal \\
  --reason "T1059.004 active reverse shell"`,
          },
          {
            language: 'bash',
            title: 'দ্বিতীয় সিনিয়র অফিসার হিসেবে ডিজিটাল সাইন ও অনুমোদন',
            description: 'ওআইডিসি টোকেন ভ্যালিডেশন সহ ফোর-আইজ অনুমোদন:',
            code: `govshield approval sign --request-id appr-2026-091 --mfa-totp 849201`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              এন্টারপ্রাইজ ব্যাংকিং ও জাতীয় সুরক্ষায় <strong>জিরো-ট্রাস্ট ডুয়াল কন্ট্রোল</strong> একটি
              মৌলিক শর্ত। কোনো একজন এসওসি অ্যানালিস্ট চাইলে একক সিদ্ধান্তে উৎপাদনশীল সার্ভার নেটওয়ার্ক বিচ্ছিন্ন
              বা ফায়ারওয়াল রুল পরিবর্তন করতে পারেন না।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">১ম পদক্ষেপ:</strong> ইনিশিয়েটর কর্মকর্তা সিস্টেমে
                প্রয়োজনীয় জাস্টিফিকেশন নোট সহ অ্যাকশন রিকোয়েস্ট তৈরি করেন (`Pending Second Sign-off`)।
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">২য় পদক্ষেপ:</strong> ভিন্ন একজন ঊর্ধ্বতন কর্মকর্তা
                (যেমন: সার্ট ডিরেক্টর বা সুপারএডমিন) অডিট লগ যাচাই করে স্বাক্ষর দিলেই কেবল অ্যাকশনটি
                হার্ডওয়্যার স্তরে কার্যকর হয় এবং WORM লেজারে SHA-256 কমিট হয়।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              In banking and sovereign infrastructure, <strong>Zero-Trust Dual Control</strong> prevents
              insider sabotage and unilateral operational errors. Privileged actions require two distinct
              verified identities.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">Step 1:</strong> The initiating analyst files a request
                with technical justification (`Pending Second Sign-off`).
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">Step 2:</strong> A separate authorized officer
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
        titleBn: 'এসওএআর (SOAR) অটোমেশন প্লেবুক ও সাইবার রেঞ্জ ওয়ার-গেম গাইড',
        titleEn: 'SOAR Automation Playbooks & Cyber Range War-Game Guide',
        summaryBn:
          'কোর ব্যাংকিং রিভার্স শেল, র‍্যানসমওয়্যার ও ডিফেসমেন্ট রিকভারির স্বয়ংক্রিয় রানবুক এবং রেড বনাম ব্লু টিম সাইবার মহড়ার নির্দেশিকা।',
        summaryEn:
          'Guide to orchestrated SOAR runbooks and conducting Red vs Blue team war game drills for national cyber readiness.',
        readTime: '6 min read',
        badgeBn: 'এসওএআর ও মহড়া',
        badgeEn: 'SOAR & Drills',
        snippets: [
          {
            language: 'bash',
            title: 'সিএলআই দিয়ে এসওএআর প্লেবুক ট্রিগার',
            description: 'কোর ব্যাংকিং আইসোলেশন প্লেবুক অবিলম্বে কার্যকর করতে:',
            code: `govshield playbook execute pb-cbs-01 --target gw-cbs-prd-01.bank.internal`,
          },
          {
            language: 'bash',
            title: 'সাইবার রেঞ্জ আক্রমণ মহড়া লঞ্চ',
            description: 'লাজারাস গ্রুপ APT-38 ব্যাংকিং হেইস্ট সিমুলেশন শুরু:',
            code: `govshield drill launch --scenario drill-01 --intensity tier-1`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              GovShield প্ল্যাটফর্মে <strong>SOAR Playbooks</strong> জটিল সাইবার আক্রমণ মোকাবিলার
              প্রক্রিয়াকে একক বাটনে নামিয়ে আনে এবং <strong>Cyber Range</strong> টিমকে সবসময় প্রস্তুত রাখে।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">১. এসওএআর রানবুক:</strong> রিভার্স শেল ডিটেক্ট হওয়া মাত্র
                অ্যানালিস্টকে হাত দিয়ে কমান্ড লিখতে হয় না—প্লেবুক নিজ দায়িত্বে সকেট কিল করে, র‍্যাম ডাম্প নেয়,
                হোস্ট আইসোলেট করে এবং ওআইডিসি সেশন ড্রপ করে।
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">২. সাইবার রেঞ্জ মহড়া:</strong> মাসে অন্তত একবার
                রেড-টিম ইনজেকশন চালিয়ে পরিমাপ করা হয় সিস্টেমের MTTD (Mean Time to Detect) এবং MTTR (Mean
                Time to Respond) সন্তোষজনক কি না।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              <strong>SOAR Runbooks</strong> automate multi-step containment sequences while the{' '}
              <strong>Cyber Range</strong> keeps operators battle-tested against nation-state TTPs.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">1. SOAR Runbooks:</strong> Deterministically executes
                socket termination, volatile RAM acquisition, network isolation, and token invalidation.
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">2. Cyber Range:</strong> Measures automated MTTD
                (&lt;50µs SLA) and MTTR (&lt;1s SLA) against Lazarus APT and critical infrastructure
                surges.
              </div>
            </div>
          </div>
        ),
      },

      // 8. CISO Executive Hub & Legal Forensics Dossier
      {
        id: 'ciso-forensics-guide',
        category: 'ciso_forensics',
        titleBn: 'সিআইএসও এক্সিকিউটিভ ড্যাশবোর্ড ও কোর্ট এভিডেন্স ডজিয়ার গাইড',
        titleEn: 'CISO Executive Hub & Digital Forensic Court Dossier Guide',
        summaryBn:
          'বাংলাদেশ সাইবার হেলথ ইনডেক্স, ক্ষতি প্রতিরোধ অডিট এবং সাইবার নিরাপত্তা আইন ২০২৩ অনুযায়ী কোর্ট-রেডি ফরেনসিক কেস তৈরি।',
        summaryEn:
          'Executive oversight metrics, loss aversion auditing, and building legally certified evidence dossiers under Cyber Security Act 2023.',
        readTime: '5 min read',
        badgeBn: 'সিআইএসও ও সাক্ষ্য আইন',
        badgeEn: 'CISO & Evidence',
        snippets: [
          {
            language: 'bash',
            title: 'আইনি ফরেনসিক কেস এভিডেন্স প্যাক এক্সপোর্ট',
            description: 'বাংলাদেশ সাইবার ট্রাইব্যুনালের জন্য ডিজিটাল প্রমাণ সংকলন:',
            code: `govshield forensic export-dossier --case-number BCT-CSA-2026-0041 --format pdf,pcap`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              প্রযুক্তিগত সুরক্ষার পাশাপাশি ব্যাংক বোর্ড এবং বিচারিক আদালতের জন্য প্রয়োজনীয় কাগজপত্র তৈরি
              করা GovShield-এর অন্যতম বিশেষত্ব।
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">১. সিআইএসও এক্সিকিউটিভ হাব:</strong> গভর্নর বা
                ব্যবস্থাপনা পরিচালকদের জন্য সহজবোধ্য স্কোর ([DEMO TARGET]: ৯৪.৮/১০০), আর্থিক ঝুঁকি
                হ্রাস মূল্যায়ন মডেল ([DEMO TARGET]: ৳ ৪২০.৫ কোটি) এবং বোর্ড রিপোর্ট রফতানি সুবিধা।
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">২. ফরেনসিক কোর্ট ডজিয়ার:</strong> সাইবার নিরাপত্তা
                আইন ২০২৩ মোতাবেক অপরিবর্তনীয় WORM হ্যাশ চেইন এবং কাঁচা PCAP প্যাকেট সহ পুলিশ সিআইডি ও
                ট্রাইব্যুনালে পেশযোগ্য আইনি নথিপত্র প্রদান।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              GovShield bridges tactical cyber defense with executive board governance and judicial legal
              admissibility.
            </p>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">1. CISO Hub:</strong> Quantifies institutional posture
                benchmarks ([DEMO TARGET]: 94.8/100) and risk mitigation modeling ([DEMO TARGET]: BDT 420.5 Crore) for board audits.
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300">2. Court Dossier:</strong> Packages raw PCAP captures,
                kernel traces, and cryptographic chain-of-custody seals certified under Cyber Security
                Act 2023.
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
            description: 'যেখানে cross_tenant_scope কঠোরভাবে False থাকে:',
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
            description: 'যেখানে cross_tenant_scope True অনুমোদিত থাকে:',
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
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <div className="rounded-md border border-amber-500/40 bg-amber-950/20 p-4">
              <div className="flex items-center gap-2 text-amber-300 font-semibold text-xs uppercase tracking-wider">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                গুরুত্বপূর্ণ সিকিউরিটি প্রশ্ন: `cross_tenant_scope` ডিনাইড (Denied) কেন?
              </div>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                বাংলাদেশ ডিজিটাল নিরাপত্তা বিধি এবং বাংলাদেশ ব্যাংকের সাইবার গাইডলাইন অনুযায়ী কোনো
                একটি নির্দিষ্ট ব্যাংকের (যেমন: সোনালী ব্যাংক) এসওসি অ্যানালিস্ট বা লিড অন্য কোনো ব্যাংকের
                (যেমন: রূপালী ব্যাংক) বা সরকারি মন্ত্রণালয়ের সার্ভার ডেটা, নেটওয়ার্ক টপোলজি বা অ্যালার্ট
                পরিদর্শন করার অধিকার পান না। এটিকে বলা হয় <strong>ব্লাস্ট রেডিয়াস কন্টেনমেন্ট (Blast Radius Containment)</strong>।
                যদি একজন অপারেটরের ক্রেডেনশিয়াল হ্যাকডও হয়, আক্রমণকারী শুধু ঐ একটি টেন্যান্টের ভেতরে সীমাবদ্ধ
                থাকবে—জাতীয় সার্ভার আক্রান্ত হবে না।
              </p>
            </div>

            <h4 className="text-sm font-semibold text-cyan-300 pt-2">
              GovShield প্ল্যাটফর্মের ৫টি নির্ধারিত রোল ও তাদের পারমিশন ম্যাট্রিক্স:
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-800 rounded">
                <thead className="bg-[#111827] text-slate-300 font-mono">
                  <tr>
                    <th className="p-2 border-b border-slate-800">রোল (Role)</th>
                    <th className="p-2 border-b border-slate-800">অ্যালার্ট রিড</th>
                    <th className="p-2 border-b border-slate-800">ট্রায়াজ ও এআই</th>
                    <th className="p-2 border-b border-slate-800">রুল পরিবর্তন</th>
                    <th className="p-2 border-b border-slate-800">ক্রস-টেন্যান্ট স্কোপ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-400">
                  <tr className="bg-purple-950/20 font-medium text-purple-200">
                    <td className="p-2 font-mono text-purple-300">platform_superadmin</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-emerald-400 font-bold">অনুমোদিত (Cross-Tenant Active)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-cyan-300">soc_lead</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-amber-400">ফোর-আইজ অনুমোদনে</td>
                    <td className="p-2 text-rose-400 font-semibold">Denied (Tenant Isolated)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-slate-300">soc_analyst</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-rose-400">Denied</td>
                    <td className="p-2 text-rose-400">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-slate-300">security_auditor</td>
                    <td className="p-2 text-emerald-400">শুধু রিড-অনলি</td>
                    <td className="p-2 text-rose-400">Denied</td>
                    <td className="p-2 text-rose-400">Denied</td>
                    <td className="p-2 text-rose-400">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-slate-300">threat_hunter</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-emerald-400">অনুমোদিত</td>
                    <td className="p-2 text-amber-400">সিমুলেশন মোড</td>
                    <td className="p-2 text-rose-400">Denied</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <div className="rounded-md border border-amber-500/40 bg-amber-950/20 p-4">
              <div className="flex items-center gap-2 text-amber-300 font-semibold text-xs uppercase tracking-wider">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Critical Security Design: Why `cross_tenant_scope` is Denied for Tenants
              </div>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                Under Bangladesh Central Bank guidelines and national sovereign compliance, a SOC lead
                from Sonali Bank must never be allowed to access alerts, telemetry, or network mappings of
                another institution (e.g. Janata Bank or the Ministry of Defense). This principle of{' '}
                <strong>Blast Radius Containment</strong> ensures that even if an operator account is
                compromised, an attacker cannot pivot horizontally across the national infrastructure.
              </p>
            </div>

            <h4 className="text-sm font-semibold text-cyan-300 pt-2">
              GovShield 5 Role Capability &amp; Permission Matrix:
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-800 rounded">
                <thead className="bg-[#111827] text-slate-300 font-mono">
                  <tr>
                    <th className="p-2 border-b border-slate-800">Role</th>
                    <th className="p-2 border-b border-slate-800">Alerts Read</th>
                    <th className="p-2 border-b border-slate-800">Triage &amp; AI</th>
                    <th className="p-2 border-b border-slate-800">Rule Mutation</th>
                    <th className="p-2 border-b border-slate-800">Cross Tenant Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-400">
                  <tr className="bg-purple-950/20 font-medium text-purple-200">
                    <td className="p-2 font-mono text-purple-300">platform_superadmin</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-emerald-400 font-bold">Permitted (Cross-Tenant Active)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-cyan-300">soc_lead</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-amber-400">Dual-Control Only</td>
                    <td className="p-2 text-rose-400 font-semibold">Denied (Tenant Isolated)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-slate-300">soc_analyst</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-rose-400">Denied</td>
                    <td className="p-2 text-rose-400">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-slate-300">security_auditor</td>
                    <td className="p-2 text-emerald-400">Read-Only</td>
                    <td className="p-2 text-rose-400">Denied</td>
                    <td className="p-2 text-rose-400">Denied</td>
                    <td className="p-2 text-rose-400">Denied</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-mono text-slate-300">threat_hunter</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-emerald-400">Permitted</td>
                    <td className="p-2 text-amber-400">Simulation Only</td>
                    <td className="p-2 text-rose-400">Denied</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ),
      },

      // 6. Pilot Onboarding & ISO 27001
      {
        id: 'pilot-onboarding-iso',
        category: 'pilot_iso',
        titleBn: 'পাইলট টেন্যান্ট অনবোর্ডিং, গেট G6 ও ISO 27001 এভিডেন্স প্যাক গাইড',
        titleEn: 'Pilot Tenant Onboarding, Gate G6 Checklist & ISO 27001 Evidence Pack',
        summaryBn:
          'নতুন কোনো ব্যাংক বা সরকারি দপ্তরের জন্য টেন্যান্ট প্রোভিশনিং স্ক্রিপ্ট (onboard-pilot-tenant.sh), ৩৭/৩৭ পাইথন ও ১২/১২ নোড অডিট টেস্ট যাচাই।',
        summaryEn:
          'Automated onboarding scripts for banks/ministries (onboard-pilot-tenant.sh), 37/37 Python + 12/12 Node test verification, and ISO 27001 evidence pack export.',
        readTime: '5 min read',
        badgeBn: 'পাইলট রেডিনেস',
        badgeEn: 'Pilot Readiness',
        snippets: [
          {
            language: 'bash',
            title: 'নতুন পাইলট টেন্যান্ট প্রোভিশনিং স্ক্রিপ্ট (Bash Dry-Run / Staging)',
            description: 'infrastructure/pilots/onboard-pilot-tenant.sh ব্যবহার করে পাইলট টেন্যান্ট যাচাই করুন:',
            code: `DRY_RUN=1 bash infrastructure/pilots/onboard-pilot-tenant.sh \\
  --tenant-id "11111111-1111-4111-8111-111111111111" \\
  --tenant-name "Sonali Bank PLC Pilot" \\
  --track bank_revenue_track`,
          },
          {
            language: 'bash',
            title: 'পূর্ণাঙ্গ সিকিউরিটি ও কন্ট্রোল প্লেন টেস্ট সুইট রান (৩৭ Python + ১২ Node টেস্ট)',
            description: 'সকল রেগুলেশন, OIDC পলিসি, রেট-লিমিট, ব্যাকআপ ড্রিল ও ৪-আইজ অ্যাপ্রুভাল যাচাই:',
            code: `PYTHONPATH=services/api python3 -m unittest discover -s services/api/tests -v
npm test`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              GovShield প্ল্যাটফর্মে নতুন কোনো প্রাতিষ্ঠানিক ক্লায়েন্ট (যেমন: সোনালী ব্যাংক, বাংলাদেশ
              ব্যাংক, বা আইসিটি বিভাগ) অনবোর্ড করার সময় <strong>Gate G6 ভেরিফিকেশন চেকলিস্ট</strong>{' '}
              বাধ্যতামূলকভাবে সম্পন্ন করতে হয়:
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 p-2.5 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-200">
                    আইএসও ২৭০০১ অ্যানেক্স এ.৮ কন্ট্রোল:
                  </span>{' '}
                  <span className="text-slate-400">
                    WORM অডিট লগ ট্যাম্পার-প্রুফ SHA-256 চেইন ভেরিফাইড।
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-200">
                    ডুয়াল-কন্ট্রোল (ফোর-আইজ প্রিন্সিপল):
                  </span>{' '}
                  <span className="text-slate-400">
                    কোনো একক ব্যক্তি নেটওয়ার্ক বিচ্ছিন্ন বা রুল পরিবর্তন করতে পারবে না।
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-200">
                    সভরেন ডেটা রেসিডেন্সি (Data Sovereignty):
                  </span>{' '}
                  <span className="text-slate-400">
                    সব টেলিমেট্রি ও ইনফারেন্স বাংলাদেশের ভৌগোলিক সীমানায় সম্পন্ন।
                  </span>
                </div>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
            <p>
              When onboarding a new enterprise client (e.g. Sonali Bank, Bangladesh Bank, or ICT
              Division), the platform verifies the mandatory <strong>Gate G6 Pilot Readiness</strong>{' '}
              checklist:
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2 p-2.5 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-200">
                    ISO 27001 Annex A.8 Compliance:
                  </span>{' '}
                  <span className="text-slate-400">
                    WORM tamper-proof SHA-256 audit chain verified from genesis to tip.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-200">
                    Dual-Control (Four-Eyes Principle):
                  </span>{' '}
                  <span className="text-slate-400">
                    No single individual can isolate production hosts or mutate rules.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2 p-2.5 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-200">
                    Sovereign Data Residency Guarantee:
                  </span>{' '}
                  <span className="text-slate-400">
                    Zero telemetry leaves sovereign territory of Bangladesh.
                  </span>
                </div>
              </div>
            </div>
          </div>
        ),
      },

      // 11. NextGen SOC Operations (5-in-1 Sovereign Capabilities)
      {
        id: 'ai-rule-builder-guide',
        category: 'nextgen_soc',
        titleBn: 'এআই থ্রেট হান্টার ও সিগমা রুল জেনারেটর স্টুডিও ম্যানুয়াল (Sigma + eBPF)',
        titleEn: 'AI Threat Hunter & Sigma Rule Generator Studio Guide (Sigma + eBPF)',
        summaryBn:
          'প্রাকৃতিক ভাষার বর্ণনামূলক নির্দেশাবলী (বাংলা/ইংরেজি) থেকে স্বয়ংক্রিয়ভাবে সার্বজনীন সিগমা ডিটেকশন রুল এবং eBPF C কার্নেল প্রোব তৈরির নির্দেশিকা।',
        summaryEn:
          'Synthesizing validated Sigma YAML detection rules and compiling zero-latency eBPF C probes from natural language threat descriptions.',
        readTime: '6 min read',
        badgeBn: 'এআই অটোমেশন ও সিগমা',
        badgeEn: 'AI Synthesis & eBPF',
        snippets: [
          {
            language: 'yaml',
            title: 'জেনারেটেড সিগমা ডিটেকশন রুল স্পেসিফিকেশন (Sigma YAML)',
            description: 'ডাব্লুএএফ বাইপাস ও ওয়েবশেল ইনজেকশন প্রতিহত করার জন্য তৈরি সিগমা রুল:',
            code: `title: Suspicious Web Defacement and PHP WebShell in WAF Bypass
id: bd-cirt-sigma-2026-0042
status: sovereign_production
description: Detects unusual POST requests containing base64 payloads to uploads/ directory
logsource:
  category: webserver
  product: nginx_waf
detection:
  selection:
    c-method: 'POST'
    cs-uri-stem|contains: '/wp-content/uploads/'
    cs-uri-query|contains: 'eval(base64_decode'
  condition: selection
level: critical
tags:
  - attack.persistence
  - attack.t1505.003`,
          },
          {
            language: 'bash',
            title: 'সভরেন ক্লাস্টারে সরাসরি eBPF প্রোব ডেপ্লয়মেন্ট CLI',
            description: 'তৈরিকৃত সিগমা ও কার্নেল প্রোব নোডসমূহে সক্রিয় করতে রান করুন:',
            code: `govshield rules deploy --sigma ./rules/defacement_rule.yml --target ebpf-cluster --namespace sovereign-gov`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              ঐতিহ্যগত এসওসিতে কোনো নতুন সাইবার আক্রমণ শুরু হলে সিগমা বা স্নোর্ট রুল ম্যানুয়ালি লিখতে
              অ্যানালিস্টদের কয়েক ঘণ্টা সময় লাগত। GovShield AI এর <strong>এআই রুল বিল্ডার স্টুডিও</strong>
              অ্যানালিস্টদের প্রাকৃতিক ভাষার বর্ণনামূলক ইনপুট (যেমন: <em>"বাংলাদেশ ব্যাংকের পেমেন্ট সুইচে আনঅথোরাইজড রিভার্স শেল ডিটেক্ট করো"</em>)
              বিশ্লেষণ করে তাৎক্ষণিকভাবে স্ট্যান্ডার্ড <strong>Sigma YAML</strong> এবং হাই-পারফরম্যান্স <strong>eBPF C কার্নেল প্রোব</strong> প্রস্তুত করে দেয়।
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">MITRE ATT&CK ম্যাপিং</div>
                <p className="text-slate-400 text-[11px]">
                  প্রতিটি রুল তৈরির সাথে সাথে স্বয়ংক্রিয়ভাবে টেকনিক আইডি (যেমন: T1059, T1505.003, T1071) ট্যাগ সংযুক্ত করা হয়।
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">eBPF JIT বাইপাস-প্রতিরোধ</div>
                <p className="text-slate-400 text-[11px]">
                  ইউজার-স্পেস ছাড়াই সরাসরি লিনাক্স কার্নেল লেভেলে নেটওয়ার্ক সকেট ফিল্টার করায় শূন্য লেটেন্সিতে আক্রমণ ব্লক হয়।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Traditional detection engineering requires hours of manual syntax authoring during active zero-day incidents.
              The <strong>AI Threat Hunter & Sigma Rule Generator Studio</strong> allows SOC engineers to describe any emerging threat vector in natural language and immediately outputs validated <strong>Sigma YAML</strong> and hot-reloadable <strong>eBPF C kernel probes</strong>.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">Automated ATT&CK Alignment</div>
                <p className="text-slate-400 text-[11px]">
                  Automatically indexes MITRE tactics, logsource criteria, and false-positive suppression rules.
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">Kernel-Level Enforcement</div>
                <p className="text-slate-400 text-[11px]">
                  Bypasses user-space bottleneck by compiling directly into eBPF bytecode loaded on all 50,000 endpoint nodes.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'dark-web-intel-guide',
        category: 'nextgen_soc',
        titleBn: 'ডার্ক ওয়েব নজরদারি ও ফাঁস হওয়া ক্রেডেনশিয়াল সেন্টিনেল',
        titleEn: 'Dark Web Intelligence & Compromised Credential Sentinel',
        summaryBn:
          'টোর ও আন্ডারগ্রাউন্ড ফোরামের লিক ডেটাবেস স্ক্যান করে সরকারি এবং ব্যাংকিং ডোমেইন (@bb.org.bd, @sonali.com.bd) সুরক্ষা ও ১-ক্লিকে বাধ্যতামূলক সেশন লকআউট।',
        summaryEn:
          'Autonomous scraping of underground darknet forums, password hash breach indexing, and 1-click active session quarantine for high-risk accounts.',
        readTime: '5 min read',
        badgeBn: 'ডার্কনেট থ্রেট ইন্টেল',
        badgeEn: 'Dark Web & Identity',
        snippets: [
          {
            language: 'bash',
            title: 'কম্প্রোমাইজড অ্যাকাউন্টের লাইভ সেশন ও ওআইডিসি টোকেন প্রত্যাহার',
            description: 'ডার্কওয়েবে পাসওয়ার্ড লিক হলে তাৎক্ষণিকভাবে ব্যবহারকারীর সক্রিয় সেশন বন্ধ করুন:',
            code: `govshield auth revoke-session --user "it-ops@bb.org.bd" --force --kill-active-tokens --reason "DARKNET_BREACH_DETECTED"`,
          },
          {
            language: 'bash',
            title: 'REST API-এর মাধ্যমে HIBP K-Anonymity পাসওয়ার্ড এক্সপোজার যাচাই',
            description: 'ভেরিফায়েড Bearer টোকেনসহ Express live API (/api/v1/live/check-hibp-pwned) ব্যবহার করুন:',
            code: `curl -X POST "http://127.0.0.1:3000/api/v1/live/check-hibp-pwned" \\
  -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"candidateSecret": "<SAMPLE_CANDIDATE>"}'`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              অধিকাংশ সরকারি সাইবার হামলার প্রাথমিক উৎস হলো ডার্ক ওয়েবে বিক্রি হওয়া তথ্যপ্রযুক্তি কর্মকর্তা বা ব্যাংক নির্বাহীদের এক্সেস ক্রেডেনশিয়াল। GovShield AI এর <strong>ডার্ক ওয়েব সেন্টিনেল</strong> স্বয়ংক্রিয়ভাবে Tor অনিয়ন নেটওয়ার্ক, পেস্ট সাইট এবং হ্যাকার টেলিগ্রাম ফোরাম স্ক্যান করে সরকারি ডোমেইন (@bangladesh.gov.bd, @bb.org.bd, @sonali.com.bd)-এর কোনো ইমেইল বা হ্যাশ লিক হয়েছে কি না তা শনাক্ত করে।
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>হ্যাশ টাইপ অ্যানালাইসিস:</strong> Bcrypt, SHA-256 ও প্লেইনটেক্সট লিক ডিটেকশন ও রিস্ক স্কোরিং।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>১-ক্লিক সেশন কোয়ারেন্টাইন:</strong> ঝুঁকি দেখামাত্র এসওসি থেকে তাৎক্ষণিক পাসওয়ার্ড রিসেট ও ওটিপি ইনভ্যালিডেশন।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Over 80% of targeted national infrastructure attacks begin with stolen credentials traded on illicit darknet forums. The <strong>Dark Web & Threat Intel Sentinel</strong> continuously ingests onion leaks, paste sites, and underground forums, cross-referencing sovereign national identities to alert analysts before an adversary logs in.
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Automated Hash De-anonymization:</strong> Evaluates exposure severity from plaintext dumps to salted hashes.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Instant Session Revocation:</strong> Invalidates JWT tokens, active SSO sessions, and resets credentials with 1-click.</span>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'network-topology-guide',
        category: 'nextgen_soc',
        titleBn: 'জিরো-ট্রাস্ট মেশ টপোলজি ও ইনস্ট্যান্ট মাইক্রো-সেগমেন্টেশন আইসোলেশন',
        titleEn: 'Zero-Trust Mesh Topology & Instant Micro-Segmentation Visualizer',
        summaryBn:
          'কোর ব্যাংকিং (CBS), সুইফট অ্যালায়েন্স এবং জাতীয় ডেটা সেন্টারের মধ্যে mTLS 1.3 এনক্রিপ্টেড ট্র্যাফিক গ্রাফ এবং সাইবার অ্যাটাকের সময় ১-ক্লিক কোয়ারেন্টাইন।',
        summaryEn:
          'Real-time zero-trust network topology connecting Tier-IV DC, Core CBS, and SWIFT gateway with instant micro-segmentation circuit breakers.',
        readTime: '7 min read',
        badgeBn: 'জিরো-ট্রাস্ট ও মাইক্রো-সেগমেন্টেশন',
        badgeEn: 'Zero-Trust & mTLS',
        snippets: [
          {
            language: 'bash',
            title: 'সুইফট গেটওয়ে মাইক্রো-সেগমেন্টেশন আইসোলেশন কমান্ড',
            description: 'সুইফট নেটওয়ার্কে ম্যালওয়্যার ছড়িয়ে পড়া ঠেকাতে মাইক্রো-সেগমেন্টেশন কাট-অফ প্রয়োগ করুন:',
            code: `govshield network isolate --node "node-swift-alliance" --quarantine-level strict --dual-control-bypass false`,
          },
          {
            language: 'bash',
            title: 'mTLS মেশ কানেক্টিভিটি ও লেটেন্সি অডিট',
            description: 'কোর ব্যাংকিং ও ডেটাসেন্টারের নোডগুলোর পারস্পরিক এনক্রিপশন লাইভ অডিট করুন:',
            code: `govshield network status --mesh core-banking --metrics bandwidth,latency,packet_drop`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              জাতীয় আর্থিক অবকাঠামো ও সরকারি ডাটা হাবের মধ্যে সংযোগকারী প্রতিটি নোড <strong>জিরো-ট্রাস্ট আর্কিটেকচার</strong> ও <strong>mTLS 1.3</strong> দ্বারা নিয়ন্ত্রিত হয়। লাইভ টপোলজি ভিউয়ারে কোর ব্যাংকিং সিবিএস ক্লাস্টার, সুইফট আন্তর্জাতিক গেটওয়ে, ন্যাশনাল ডেটা সেন্টার (কালিয়াকৈর) এবং পাবলিক ডিএমজেড-এর পারস্পরিক রিয়েল-টাইম থ্রুপুট দেখা যায়।
            </p>
            <div className="p-3 bg-[#0D1426] border border-slate-800 rounded space-y-1">
              <div className="font-semibold text-rose-400">জরুরি মাইক্রো-সেগমেন্টেশন আইসোলেশন স্যুইচ:</div>
              <p className="text-slate-400 text-[11px]">
                যদি সুইফট বা কোনো নোডে র‍্যানসমওয়্যার সংকেত মেলে, এসওসি ইঞ্জিনিয়ার কোনো ফিজিক্যাল ক্যাবল না খুলেই ১-ক্লিকে নোডটিকে আইসোলেট করতে পারেন। ফলে আক্রমণকারী পাশ্ববর্তী কোর সার্ভারে প্রবেশ করতে পারে না।
              </p>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Inter-service East-West traffic between Bangladesh Bank Core CBS, SWIFT Alliance, and the Tier-IV National Data Center operates on a zero-trust model requiring mutual TLS (mTLS 1.3) verification on every packet.
            </p>
            <div className="p-3 bg-[#0D1426] border border-slate-800 rounded space-y-1">
              <div className="font-semibold text-rose-400">Micro-Segmentation Circuit Breakers:</div>
              <p className="text-slate-400 text-[11px]">
                In the event of an infected host, clicking &quot;Isolate Node&quot; applies immediate iptables/eBPF drop filters, partitioning the compromised component within 8 milliseconds while keeping benign workloads healthy.
              </p>
            </div>
          </div>
        ),
      },

      {
        id: 'bgp-dns-sentinel-guide',
        category: 'nextgen_soc',
        titleBn: 'জাতীয় বিজিপি রুট হাইজ্যাক ও সভরেন ডিএনএস পয়জনিং সেন্টিনেল',
        titleEn: 'Sovereign BGP Route Hijack & Sovereign DNS Poisoning Sentinel',
        summaryBn:
          'জাতীয় এএসএন (BTCL AS24432, BDCCL AS132067, সাবমেরিন কেবল BSCCL) সুরক্ষা, RPKI ROA ক্রিপ্টোগ্রাফিক বৈধতা ও রুট-লকিং মেকানিজম।',
        summaryEn:
          'Defense against sovereign ASN route hijackings, invalid RPKI origin announcements, and DNSSEC root poisoning targeting Bangladeshi national cyberspace.',
        readTime: '6 min read',
        badgeBn: 'টেলকো ও বিজিপি সেন্টিনেল',
        badgeEn: 'Sovereign BGP & DNS',
        snippets: [
          {
            language: 'bash',
            title: 'জাতীয় এএসএন-এর জন্য স্ট্রিক্ট RPKI রুট লক কার্যকর করা',
            description: 'BTCL এবং BDCCL এর রুট সুরক্ষিত রাখতে ফোর্স রুট-লক সক্রিয় করুন:',
            code: `govshield bgp lock-routes --asn AS24432 --enforce-rpki-strict --notify-cirt`,
          },
          {
            language: 'bash',
            title: 'জাতীয় ডিএনএস রেজলভার ইন্টিগ্রিটি ও DNSSEC চেক',
            description: 'সরকারি ডোমেইনের সার্বভৌম রুট ডিএনএস ক্যাশ ভ্যালিডেশন:',
            code: `govshield dns verify --zone "gov.bd" --root-server 103.230.104.1 --check-dnssec`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              বিগত বছরগুলোতে বিভিন্ন দেশের সার্বভৌম ট্র্যাফিক আন্তর্জাতিক বিজিপি হাইজ্যাকিংয়ের মাধ্যমে বিদেশি সার্ভারে রিডাইরেক্ট করার নজির রয়েছে। GovShield AI এর <strong>BGP & DNS Sentinel</strong> বাংলাদেশের ৪টি মূল জাতীয় নেটওয়ার্ক (BTCL AS24432, BDCCL AS132067, সাবমেরিন কেবল BSCCL AS58715, BdREN AS45786) সার্বক্ষণিক পর্যবেক্ষণ করে।
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">RPKI ROA যাচাইকরণ</div>
                <p className="text-slate-400 text-[11px]">
                  রুট অরিজিন অথোরাইজেশন (ROA) ক্রিপ্টোগ্রাফিকভাবে যাচাই করে কোনো অননুমোদিত আপস্ট্রিম আইপি প্রফিক্স দাবি করছে কি না তা প্রতি ৩ সেকেন্ডে যাচাই করা হয়।
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">ডিএনএস পয়জনিং সুরক্ষা</div>
                <p className="text-slate-400 text-[11px]">
                  জাতীয় শীর্ষ ডোমেইন (.gov.bd, .bangladesh.gov.bd) এর অথরিটেটিভ নেমসার্ভারে DNSSEC চেইন এবং ক্যাশ ইন্টিগ্রিটি সুরক্ষিত রাখে।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              State-sponsored adversaries frequently execute Border Gateway Protocol (BGP) prefix hijacks to divert sovereign internet traffic offshore. The <strong>Sovereign BGP & DNS Sentinel</strong> enforces RPKI cryptographically signed Route Origin Authorizations (ROAs) across Bangladesh&apos;s telecom backbones.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">RPKI ROA Strict Verification</div>
                <p className="text-slate-400 text-[11px]">
                  Validates prefix ownership against APNIC trust anchors, invalidating unauthorized BGP path announcements immediately.
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-cyan-300 mb-1">DNSSEC Root Shield</div>
                <p className="text-slate-400 text-[11px]">
                  Guards .gov.bd authoritative nameservers against cache poisoning and unauthorized upstream resolution spoofing.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'voice-dispatcher-guide',
        category: 'nextgen_soc',
        titleBn: 'এসওসি সাইবার সাইরেন ও বহুভাষিক ভয়েস ডিসপ্যাচার সিস্টেম',
        titleEn: 'SOC Critical Audio Siren & Bilingual Voice Dispatcher System',
        summaryBn:
          'জরুরি সাইবার ইনসিডেন্টে শূন্য-লেটেন্সি ওয়েব অডিও সিন্থেটিক সাইরেন এবং বাংলা ও ইংরেজিতে লাইভ টেক্সট-টু-স্পিচ (TTS) অডিও ডিসপ্যাচ প্রটোকল।',
        summaryEn:
          'Browser-native synthetic oscillator sirens paired with bilingual neural speech synthesis for Tier-1 SOC war-room acoustic alerting.',
        readTime: '4 min read',
        badgeBn: 'অডিও অ্যালার্ম ও টিটিএস',
        badgeEn: 'Web Audio & TTS',
        snippets: [
          {
            language: 'bash',
            title: 'জরুরি সাইবার আক্রমণের ভয়েস ডিসপ্যাচ ব্রডকাস্ট পাঠানো',
            description: 'সিআইআরটি ও এসওসি ফ্লোরে বাংলা ভয়েস অ্যালার্ম পাঠাতে সিএলআই কমান্ড:',
            code: `govshield voice broadcast --severity P1_CRITICAL --lang bn-BD --message "সতর্কতা: জাতীয় পেমেন্ট গেটওয়েতে সাইবার আক্রমণ সনাক্ত হয়েছে।"`,
          },
          {
            language: 'bash',
            title: 'এসওসি স্পিকার ও অডিও এলার্ট টেস্টিং প্রটোকল',
            description: 'ওয়ার-রুম স্পিকার অডিও সিন্থেসাইজার টেস্ট করতে রান করুন:',
            code: `govshield voice test-siren --duration-sec 3 --frequency 880 --pattern warble`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              উচ্চ-চাপের সাইবার সিকিউরিটি অপারেশনের সময় মনিটরে ছোট টেক্সট নোটিফিকেশন নজর এড়িয়ে যেতে পারে। GovShield AI এর <strong>ভয়েস ডিসপ্যাচার</strong> ব্রাউজারের <strong>Web Audio API</strong> ব্যবহার করে একটি স্বতন্ত্র ডুয়াল-টোন সিন্থেটিক সাইরেন সাউন্ড তৈরি করে এবং সাথে সাথে ব্রাউজারের <strong>SpeechSynthesis</strong> ইঞ্জিনের সাহায্যে সম্পূর্ণ বাংলায় ও ইংরেজিতে পরিস্থিতির সংক্ষিপ্ত বার্তা মুখে বলে শোনায়।
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>শূন্য এক্সটারনাল অডিও ফাইল লোড:</strong> কোনো mp3 বা অডিও ফাইল ছাড়াই রিয়েল-টাইম সিন্থেসাইজড ফ্রিকোয়েন্সি ওয়েভ।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>দ্বিভাষিক স্পষ্ট ঘোষণা:</strong> বাংলা (bn-BD) ও ইংরেজি (en-US) উভয় ভাষায় ইনসিডেন্ট টাইপ ও টার্গেট সাইট ঘোষণা।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              In high-tempo SOC battlefields, silent dashboard pings can go unnoticed during critical minutes. The <strong>Voice Alert & Audio Dispatcher</strong> synthesizes zero-latency acoustic sirens directly in the browser via <strong>Web Audio API</strong> oscillators, immediately followed by bilingual <strong>SpeechSynthesis (TTS)</strong> announcements in Bengali and English.
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Pure Synthetic Audio Generation:</strong> Requires zero external sound assets or network fetches—pure code oscillators.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Bilingual War-Room Broadcast:</strong> Supports automatic language detection (bn-BD & en-US) with broadcast log history.</span>
              </div>
            </div>
          </div>
        ),
      },

      // 12. PQC, SCADA & Strategic Physical Cyber Defense
      {
        id: 'pqc-inventory-guide',
        category: 'pqc_critical_infra',
        titleBn: 'কোয়ান্টাম-পরবর্তী ক্রিপ্টোগ্রাফি ও ইনভেন্টরি হাব ম্যানুয়াল (NIST FIPS 203/204)',
        titleEn: 'Post-Quantum Cryptography (PQC) & Inventory Hub Guide (FIPS 203/204)',
        summaryBn:
          '"Harvest Now, Decrypt Later" হুমকি মোকাবেলায় ক্লাসিক্যাল RSA-2048/ECC থেকে NIST অনুমোদিত ML-KEM (Kyber) ও ML-DSA (Dilithium) হাইব্রিড রূপান্তর নির্দেশিকা।',
        summaryEn:
          'Migrating sovereign national assets from vulnerable RSA-2048/ECC to quantum-resistant ML-KEM-768 and ML-DSA-65 hybrid cipher suites.',
        readTime: '6 min read',
        badgeBn: 'কোয়ান্টাম ডিফেন্স',
        badgeEn: 'PQC NIST FIPS',
        snippets: [
          {
            language: 'bash',
            title: 'সার্বভৌম অ্যাসেটের PQC অডিট ও হাইব্রিড সার্ট সক্রিয়করণ',
            description: 'বাংলাদেশ ব্যাংক কোর সিবিএস-এর ক্রিপ্টোগ্রাফিক কি-মাইগ্রেশন যাচাই ও কার্যকর করার কমান্ড:',
            code: `govshield pqc audit --domain cbs.bb.org.bd --target-algo "ML-KEM-768" --enforce-hybrid-tls13`,
          },
          {
            language: 'bash',
            title: 'HNDL (Harvest Now Decrypt Later) ঝুঁকি সূচক পরীক্ষা',
            description: '৫০,০০০ সাইটের দীর্ঘমেয়াদী এনক্রিপশন দুর্বলতা মূল্যায়ন:',
            code: `govshield pqc scan-hndl --cluster national-dmz --min-key-bits 4096 --alert-weak-ciphers`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              বিদেশি রাষ্ট্রীয় সাইবার অভিনেতারা বর্তমানে সরকারি ও ব্যাংকিং এনক্রিপ্টেড ট্র্যাফিক সংরক্ষণ করে রাখছে, যাতে ভবিষ্যতে শক্তিশালী কোয়ান্টাম কম্পিউটার আবিষ্কৃত হলে তা ডিক্রিপ্ট করা যায়—যাকে <strong>Harvest Now, Decrypt Later (HNDL)</strong> বলা হয়। GovShield AI এর <strong>PQC Migration Hub</strong> প্রতিটি সার্ভারের বর্তমান অ্যালগরিদম পরীক্ষা করে NIST এর চূড়ান্ত মানদণ্ড <strong>FIPS 203 (ML-KEM / Kyber)</strong> এবং <strong>FIPS 204 (ML-DSA / Dilithium)</strong> এ স্বয়ংক্রিয় হাইব্রিড রূপান্তর নিশ্চিত করে।
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-indigo-400 mb-1">ব্যাকওয়ার্ড কম্প্যাটিবিলিটি</div>
                <p className="text-slate-400 text-[11px]">
                  হাইব্রিড মডেলে X25519 এবং Kyber768 যৌথভাবে কাজ করায় ক্লাসিক্যাল ব্রাউজার ও নতুন কোয়ান্টাম ক্লায়েন্ট উভয়েই নিরবচ্ছিন্ন এক্সেস পায়।
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-indigo-400 mb-1">অটো-সার্টিফিকেট রিনিউয়াল</div>
                <p className="text-slate-400 text-[11px]">
                  মেয়াদোত্তীর্ণ বা অনিরাপদ RSA-2048 সার্টিফিকেট শনাক্ত হলেই ১-ক্লিকে সার্বভৌম ট্রাস্ট নোড থেকে হাইব্রিড PQC সার্ট জারি করা যায়।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Adversaries are actively exfiltrating encrypted national traffic to decrypt it when cryptanalytically relevant quantum computers (CRQCs) emerge. GovShield AI&apos;s <strong>PQC Hub</strong> audits critical infrastructure ciphers against NIST <strong>FIPS 203 (ML-KEM)</strong> and <strong>FIPS 204 (ML-DSA)</strong> standards.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-indigo-400 mb-1">Dual-Layer Hybrid TLS 1.3</div>
                <p className="text-slate-400 text-[11px]">
                  Combines classical Elliptic Curve Diffie-Hellman with post-quantum lattice-based key exchange.
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-indigo-400 mb-1">Cryptographic Agility</div>
                <p className="text-slate-400 text-[11px]">
                  Automates migration without service disruption across 50k government endpoints and banking relays.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'supply-chain-sbom-guide',
        category: 'pqc_critical_infra',
        titleBn: 'সফটওয়্যার সাপ্লাই চেইন ও CycloneDX SBOM সেন্টিনেল',
        titleEn: 'Software Supply Chain & CycloneDX SBOM Sentinel Guide',
        summaryBn:
          'সরকারি রিপোজিটরিতে ওপেন সোর্স লাইব্রেরি স্ক্যানিং, আপস্ট্রিম ব্যাকডোর (XZ-utils, Log4Shell) সনাক্তকরণ ও সিগস্টোর ক্রিপ্টোগ্রাফিক হ্যাশ যাচাই।',
        summaryEn:
          'Continuous Software Bill of Materials (SBOM) generation, upstream zero-day backdoor interception, and Sigstore cryptographic provenance validation.',
        readTime: '5 min read',
        badgeBn: 'সাপ্লাই চেইন ও SBOM',
        badgeEn: 'CycloneDX & Sigstore',
        snippets: [
          {
            language: 'bash',
            title: 'জাতীয় কোডবেস থেকে CycloneDX SBOM জেনারেট ও অডিট',
            description: 'বাংলাদেশ ব্যাংক সুইচিং ইঞ্জিনের লাইভ ডিপেন্ডেন্সি তালিকা তৈরি ও CVE ট্র্যাকিং:',
            code: `govshield sbom generate --repo internal.bb.org.bd/cbs-switch --format cyclonedx-json --out ./sbom.json`,
          },
          {
            language: 'bash',
            title: 'আক্রান্ত বা ব্যাকডোরযুক্ত প্যাকেজ অবিলম্বে কোয়ারেন্টাইন',
            description: 'আপস্ট্রিম বিষাক্ত প্যাকেজ বিচ্ছিন্ন করে সার্বভৌম সুরক্ষিত মিরর থেকে প্যাচ প্রয়োগ:',
            code: `govshield sbom quarantine --package "xz-utils" --version "5.6.0" --apply-patch "5.6.1-patch"`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              আধুনিক সাইবার হামলায় মূল সফটওয়্যারে আক্রমণ না করে ভেন্ডর বা ওপেন সোর্স ডিপেন্ডেন্সিতে ব্যাকডোর ঢুকিয়ে দেওয়ার প্রবণতা (যেমন XZ-utils CVE-2024-3094 বা Log4Shell) বৃদ্ধি পেয়েছে। GovShield AI এর <strong>সাপ্লাই চেইন সেন্টিনেল</strong> প্রতিটি সফটওয়্যার কম্পোনেন্টের <strong>CycloneDX 1.5</strong> এবং <strong>SPDX 2.3</strong> স্পেসিফিকেশন অনুযায়ী পূর্ণাঙ্গ ইনভেন্টরি তৈরি করে এবং Sigstore ক্রিপ্টোগ্রাফিক প্রুফ যাচাই করে।
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>রিয়েল-টাইম CVE অ্যালার্ট:</strong> ডিপেন্ডেন্সিতে CVSS ৯.০+ ঝুঁকি সনাক্ত হওয়া মাত্র তাৎক্ষণিক ওয়ার্কবেঞ্চ অ্যালার্ট।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>সার্বভৌম নিরাপদ মিরর:</strong> বিদেশি পাবলিক রিপোজিটরির ওপর নির্ভরতা কমিয়ে অভ্যন্তরীণ এয়ার-গ্যাপড মিরর থেকে ট্রাস্টেড বিল্ড।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Upstream supply chain subversions bypass conventional perimeter defenses by injecting malicious code into trusted third-party libraries. GovShield AI generates standardized <strong>CycloneDX 1.5</strong> and <strong>SPDX 2.3</strong> SBOM catalogs for all sovereign applications, validating build provenance with Sigstore cosign signatures.
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Zero-Day CVE Ingestion:</strong> Cross-references dependencies against national vulnerability feeds in milliseconds.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Cryptographic Package Locking:</strong> Rejects builds with altered SHA-256 binary digests.</span>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'scada-ics-defense-guide',
        category: 'pqc_critical_infra',
        titleBn: 'জাতীয় পাওয়ার গ্রিড ও স্ক্যাডা/আইসিএস প্রটেকশন ম্যানুয়াল',
        titleEn: 'SCADA, Industrial Control & Smart Grid Cyber Defense Guide',
        summaryBn:
          'BPDB ন্যাশনাল লোড ডেসপ্যাচ সেন্টার (NLDC), ওয়াসা ও তিতাস গ্যাসের Modbus, DNP3 এবং IEC 60870-5-104 প্রটোকল মনিটরিং ও এয়ার-গ্যাপ মেকানিজম।',
        summaryEn:
          'Defending BPDB 400kV Smart Grid, WASA treatment plants, and Titas Gas pipelines with deterministic OT anomaly detection and zero-latency air-gap isolation.',
        readTime: '7 min read',
        badgeBn: 'পাওয়ার গ্রিড ও SCADA',
        badgeEn: 'OT / SCADA Shield',
        snippets: [
          {
            language: 'bash',
            title: 'আক্রান্ত স্ক্যাডা সাবসিস্টেমে তাৎক্ষণিক এয়ার-গ্যাপ কিল-সুইচ প্রয়োগ',
            description: 'পায়রা বিদ্যুৎকেন্দ্রের টারবাইন পিএলসি নেটওয়ার্ক বহির্বিশ্ব থেকে বিচ্ছিন্ন করতে রান করুন:',
            code: `govshield scada airgap --facility "payra-thermal-station" --protocol modbus-tcp --mode isolate-now`,
          },
          {
            language: 'bash',
            title: 'ইন্ডাস্ট্রিয়াল পিএলসি ল্যাডার লজিক ও টেলিমেট্রি অডিট',
            description: 'গ্রিড ফ্রিকোয়েন্সি ও আইইসি-১০৪ কমান্ড স্ট্রিম লাইভ বিশ্লেষণ:',
            code: `govshield scada audit-telemetry --protocol iec-104 --frequency-check 49.98hz --strict-coil-check`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              বিদ্যুৎ গ্রিড বা গ্যাস সরবরাহ ব্যবস্থার মতো ক্রিটিক্যাল ফিজিক্যাল অবকাঠামোতে সাইবার হামলা সরাসরি জানমালের ক্ষতির কারণ হতে পারে। GovShield AI এর <strong>SCADA & ICS ডিফেন্স</strong> সিস্টেম জাতীয় লোড ডেসপ্যাচ সেন্টারের (NLDC) গ্রিড ফ্রিকোয়েন্সি (৪৯.৯৮ Hz), পায়রা তাপবিদ্যুৎ কেন্দ্রের Modbus টেলিকমান্ড এবং তিতাস গ্যাসের পাইপলাইন প্রেসার ২৪/৭ পর্যবেক্ষণ করে।
            </p>
            <div className="p-3 bg-[#0D1426] border border-slate-800 rounded space-y-1">
              <div className="font-semibold text-rose-400">এয়ার-গ্যাপ কিল-সুইচ প্রটোকল:</div>
              <p className="text-slate-400 text-[11px]">
                কোনো পিএলসি কন্ট্রোলারে অননুমোদিত কয়েল কমান্ড বা ল্যাডার লজিক টেম্পারিং শনাক্ত হলে এসওসি অপারেটর ফায়ারওয়াল লেভেলে ০.২ মিলিসেকেন্ডে এয়ার-গ্যাপ সক্রিয় করে প্ল্যান্টকে সাধারণ গ্রিড ব্যাকআপ মোডে স্থানান্তর করতে পারেন।
              </p>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Operational Technology (OT) networks controlling national turbines, substations, and chlorine injection demand deterministic real-time defense. GovShield AI monitors industrial packets across <strong>Modbus TCP, DNP3, and IEC 60870-5-104</strong> to prevent physical sabotage.
            </p>
            <div className="p-3 bg-[#0D1426] border border-slate-800 rounded space-y-1">
              <div className="font-semibold text-rose-400">Deterministic Air-Gap Isolation:</div>
              <p className="text-slate-400 text-[11px]">
                Executing the hardware-level air-gap isolates the targeted substation from public DMZs within 4.2 milliseconds, protecting turbine safety interlocks.
              </p>
            </div>
          </div>
        ),
      },

      {
        id: 'satellite-maritime-guide',
        category: 'pqc_critical_infra',
        titleBn: 'বঙ্গবন্ধু স্যাটেলাইট-১ ও সমুদ্র বন্দর সাইবার ডিফেন্স গাইড',
        titleEn: 'Bangabandhu Satellite-1 & Maritime Port Cyber Defense Guide',
        summaryBn:
          'গাজীপুর ও বেতবুনিয়া মাস্টার আর্থ স্টেশনের AES-256 আপলিঙ্ক সিগন্যাল সুরক্ষা এবং চট্টগ্রাম ও মোংলা সমুদ্র বন্দরের AIS জিপিএস স্পুফিং সনাক্তকরণ।',
        summaryEn:
          'Protecting Bangabandhu Satellite-1 telemetry uplinks against jamming, and defending Bay of Bengal maritime ports against AIS spoofing and TOS ransomware.',
        readTime: '6 min read',
        badgeBn: 'স্যাটেলাইট ও মেরিটাইম',
        badgeEn: 'BS-1 & Bay of Bengal',
        snippets: [
          {
            language: 'bash',
            title: 'বঙ্গবন্ধু স্যাটেলাইট-১ আর্থ স্টেশন টেলিকমান্ড অডিট',
            description: 'গাজীপুর প্রাইমারি এমসিএস আপলিঙ্ক সেশন প্রমাণীকরণ ও ক্যারিয়ার/নয়েজ রেশিও চেক:',
            code: `govshield satellite verify-uplink --station gazipur-mcs --sat bs-1-119e --enforce-aes256-gcm`,
          },
          {
            language: 'bash',
            title: 'বঙ্গোপসাগর এআইএস জিপিএস স্পুফিং রাডার রিক্যালিব্রেশন',
            description: 'চট্টগ্রাম ও মোংলা চ্যানেলের কৃত্রিম জাহাজ কর্ডিনেট ফিল্টারিং:',
            code: `govshield maritime calibrate-ais --port chittagong-cpa --detect-spoofing --vessel-radar active`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              মহাকাশ ও সমুদ্র বন্দর বাংলাদেশের সার্বভৌম অর্থনীতি ও যোগাযোগের মূল ভিত্তি। GovShield AI <strong>বঙ্গবন্ধু স্যাটেলাইট-১ (১১৯.১° পূর্ব)</strong> এর গাজীপুর ও বেতবুনিয়া আর্থ স্টেশনের টেলিকমান্ড আপলিঙ্কে <strong>AES-256-GCM</strong> এনক্রিপশন ও রিপ্লে-অ্যাটাক প্রতিরোধ ব্যবস্থা নিশ্চিত করে। একই সাথে চট্টগ্রাম ও মোংলা বন্দরের <strong>টার্মিনাল অপারেটিং সিস্টেম (TOS)</strong> এবং বঙ্গোপসাগরের নৌযানের AIS জিপিএস স্পুফিং প্রতিহত করে।
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-teal-400 mb-1">অ্যান্টি-জ্যামিং স্পেকট্রাম ফিল্টার</div>
                <p className="text-slate-400 text-[11px]">
                  Ku-ব্যান্ড ও C-ব্যান্ডে যেকোনো অননুমোদিত আরএফ হস্তক্ষেপ ও ক্যারিয়ার-টু-নয়েজ অনুপাত (CNR) বিচ্যুতি তাৎক্ষণিক সনাক্ত করা হয়।
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-teal-400 mb-1">বন্দর ক্রেন পিএলসি শিল্ড</div>
                <p className="text-slate-400 text-[11px]">
                  নিউ মুরিং টার্মিনালের গ্যান্ট্রি ক্রেন কন্ট্রোলারগুলোকে র‍্যানসমওয়্যার ও অননুমোদিত রিমোট কন্ট্রোল থেকে সুরক্ষিত রাখে।
                </p>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Sovereign orbital communication and sea logistics form the backbone of national commerce. GovShield AI monitors <strong>Bangabandhu Satellite-1 (119.1°E)</strong> telecommands with AES-256-GCM authentication, while shielding Chittagong &amp; Mongla Container Terminal Operating Systems (TOS) from supply-chain ransomware and Bay of Bengal AIS GPS spoofing.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-teal-400 mb-1">BS-1 Anti-Jamming RF Guard</div>
                <p className="text-slate-400 text-[11px]">
                  Monitors transponder carrier-to-noise ratio (14.8 dB) and blocks unauthorized uplink frequency overrides.
                </p>
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <div className="font-semibold text-teal-400 mb-1">Maritime AIS Validation</div>
                <p className="text-slate-400 text-[11px]">
                  De-spoofs maritime navigation coordinates to ensure harbor safety across 131+ commercial vessels in Bay of Bengal.
                </p>
              </div>
            </div>
          </div>
        ),
      },

      {
        id: 'deepfake-radar-guide',
        category: 'pqc_critical_infra',
        titleBn: 'এআই ডিপফেক ও সাইবার গুজব ডিফেন্স রেডার ম্যানুয়াল',
        titleEn: 'AI Deepfake & Disinformation Sovereign Radar Guide',
        summaryBn:
          'রাষ্ট্রীয় শীর্ষ কর্মকর্তা ও আর্থিক সংস্থার নামে তৈরি সিন্থেটিক ভয়েস ও ভিডিও সনাক্তকরণ, ফেসিয়াল ল্যান্ডমার্ক ও স্পেকট্রোগ্রাম বিশ্লেষণ এবং CIRT খণ্ডন ডসিয়ার।',
        summaryEn:
          'Multi-modal forensic detection of AI cloned executive voices and deepfake video hoaxes targeting national banking liquidity and public order.',
        readTime: '5 min read',
        badgeBn: 'ডিপফেক ও সোশ্যাল রেডার',
        badgeEn: 'Multi-Modal Forensics',
        snippets: [
          {
            language: 'bash',
            title: 'সন্দেহভাজন মিডিয়া ফাইলে মাল্টি-মডাল ফরেনসিক স্ক্যান রান করা',
            description: 'সোশ্যাল মিডিয়া অডিও বা ভিডিওতে এআই সিন্থেসিস ভেক্টর পরীক্ষা:',
            code: `govshield forensic deepfake-scan --media "./governor_hoax_audio.wav" --type audio --detect-vocoder`,
          },
          {
            language: 'bash',
            title: 'জাতীয় CIRT ফ্যাক্ট-চেক খণ্ডন ডসিয়ার জেনারেশন',
            description: 'মিথ্যা গুজব প্রতিরোধে ডিজিটাল ওয়াটারমার্ক ও প্রমাণপত্র প্যাকেজ তৈরি:',
            code: `govshield forensic generate-rebuttal --incident-id "sample-bb-gov-hoax" --export-dossier-pdf`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              আধুনিক সাইবার যুদ্ধের একটি বড় অস্ত্র হলো কৃত্রিম বুদ্ধিমত্তা দিয়ে তৈরি ডিপফেক ভিডিও ও ভয়েস ক্লোন—যার মাধ্যমে কোনো ব্যাংকে তারল্য সংকট বা শীর্ষ কর্তাদের নামে ভুয়া সিদ্ধান্ত প্রচার করে দেশে বিশৃঙ্খলা তৈরি করা হয়। GovShield AI এর <strong>ডিপফেক ও ডিসইনফরমেশন রেডার</strong> মাল্টি-মডাল ফরেনসিক বিশ্লেষণের মাধ্যমে চোখের পলক পড়ার স্বাভাবিক ছন্দ, কানের বর্ডার ব্লেন্ডিং এবং ভয়েস স্পেকট্রোগ্রামের ভোকোডার আর্টিফ্যাক্ট ([TARGET]: ৯৯.২% নির্ভুলতা) মূল্যায়ন করে।
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>বায়োমেট্রিক ফ্রেম অ্যানালাইসিস:</strong> গ্লোটাল পালস ফ্রিকোয়েন্সি ও রক্ত সঞ্চালনের মাইক্রো-কালার পরিবর্তন স্ক্যান।</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>১-ক্লিক CIRT খণ্ডন প্যাকেজ:</strong> গুজব ছড়ানোর পূর্বেই গণমাধ্যম ও আইন-শৃঙ্খলা বাহিনীর জন্য সত্যতা প্রমাণের প্রযুক্তিগত ডসিয়ার প্রস্তুত।</span>
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              Disinformation warfare utilizing generative AI clones can destabilize financial systems through fabricated bank-run audio or manipulated executive footage. The <strong>AI Deepfake &amp; Disinformation Radar</strong> performs multi-modal forensic inspection evaluating facial landmark boundary gradients and acoustic vocoder phase jitter ([TARGET]: 99.2% evaluation target).
            </p>
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Acoustic Glottal Pulse Verification:</strong> Unmasks synthetic neural speech artifacts within 1.8 seconds.</span>
              </div>
              <div className="flex items-center gap-2 p-2 bg-[#0D1426] border border-slate-800 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span><strong>Instant CIRT Rebuttal Artifacts:</strong> Publishes cryptographically verifiable debunking dossiers for swift public counteraction.</span>
              </div>
            </div>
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
            description: 'রুট ওয়ার্কস্পেস ও স্ট্যান্ডঅ্যালোন পোর্টাল যাচাইয়ের বাস্তব কমান্ড:',
            code: `npm run lint
npx eslint firestore.rules
npm test
npm run build`,
          },
          {
            language: 'bash',
            title: 'ডকুমেন্টেশন ক্যাটালগ ও সার্ভার এন্ডপয়েন্ট যাচাইকরণ',
            description: 'লাইভ ডকুমেন্টেশন ক্যাটালগ এবং রেস্ট্রিক্টেড অ্যাক্সেস গেট যাচাইয়ের বাস্তব কমান্ড:',
            code: `curl -s http://127.0.0.1:3000/api/v1/docs/catalog
curl -s http://127.0.0.1:3000/api/v1/docs/document?docId=architecture
curl -s http://127.0.0.1:3000/api/v1/docs/restricted -H "Authorization: Bearer <YOUR_VERIFIED_ID_TOKEN>"`,
          },
        ],
        contentBn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              GovShield AI একটি জাতীয় সার্বভৌম সাইবার প্রতিরক্ষা প্ল্যাটফর্ম। আন্তর্জাতিক নিরাপত্তা মানদণ্ড এবং মাস্টার ইঞ্জিনিয়ারিং নির্দেশিকা অনুযায়ী সম্পূর্ণ সিস্টেমটি মাস্টার ডকুমেন্ট ও এডিআর-এ সুসংগঠিত। নিচের যেকোনো ডকুমেন্টে ক্লিক করে সরাসরি লাইভ বিবরণী পড়তে পারবেন:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">১. প্ল্যাটফর্ম ওভারভিউ ও সিস্টেম আর্কিটেকচার</strong>
                প্ল্যাটফর্ম সারসংক্ষেপ, অ্যাপ্লিকেশন ম্যাট্রিক্স, ট্রাস্ট জোনিং (Z1-Public, Z2-SOC, Z3-Ingest, Z4-Command) এবং কোর মডিউল সীমানা।
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">২. ভেরিফিকেশন গেট লেজার ও অডিট সংশোধন</strong>
                প্রমাণ-ভিত্তিক ভেরিফিকেশন লেজার এবং অডিট সংশোধন (F-01–F-10) পিওসি প্রমাণ।
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">৩. আর্কিটেকচার ডিসিশন রেকর্ডস (ADR)</strong>
                গভর্ন্যান্স, ডাটাবেস ডিজাইন ও কোর প্ল্যাটফর্ম সিদ্ধান্তসমূহ (ADR-001 থেকে ADR-006 এবং ADR-013)।
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">৪. জিরো-ট্রাস্ট আইএএম ও এপিআই কন্ট্র্যাক্ট</strong>
                জিরো-ট্রাস্ট আইএএম, MFA স্টেপ-আপ, Redis রেট লিমিট ও সার্ভার ব্যাকআপ ভল্ট কন্ট্র্যাক্ট।
              </div>
            </div>
          </div>
        ),
        contentEn: (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <p>
              GovShield AI maintains master engineering specifications, runbooks, evidence ledgers, and Architecture Decision Records directly in version control. Click any document below to inspect its live verified content:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">1. Platform Overview &amp; System Architecture</strong>
                Platform overview, Top-Level Application Matrix, trust zoning (Z1-Public, Z2-SOC, Z3-Ingest, Z4-Command), and module boundaries.
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">2. Verification Gate Ledger &amp; Audit Remediation</strong>
                Evidence-linked gate status ledger (IMPLEMENTED to ACCEPTED) and security remediation PoC records.
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">3. Architecture Decision Records (ADRs)</strong>
                Core governance, database topology, and platform design records (ADR-001 through ADR-006 and ADR-013).
              </div>
              <div className="p-3 bg-[#0D1426] border border-slate-800 rounded">
                <strong className="text-cyan-300 block mb-1">4. Zero-Trust IAM &amp; API Contracts</strong>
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

  // Cross-category search when query is active; active category filter otherwise
  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((art) => {
      if (!q) {
        return art.category === activeCategory;
      }
      return (
        art.titleBn.toLowerCase().includes(q) ||
        art.titleEn.toLowerCase().includes(q) ||
        art.summaryBn.toLowerCase().includes(q) ||
        art.summaryEn.toLowerCase().includes(q) ||
        (art.snippets &&
          art.snippets.some(
            (s) =>
              s.title.toLowerCase().includes(q) ||
              s.code.toLowerCase().includes(q) ||
              (s.description && s.description.toLowerCase().includes(q))
          ))
      );
    });
  }, [articles, activeCategory, searchQuery]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  return (
    <div className="min-h-screen bg-[#0A0F1E] text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0A0F1E]/95 backdrop-blur-md">
        <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 shrink-0">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-sm font-bold tracking-tight text-slate-100">GovShield AI</span>
                <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
                <span className="text-xs font-semibold text-cyan-300 hidden sm:inline">
                  {bn ? 'হেল্প সেন্টার ও ম্যানুয়াল' : 'Help Center & Manual'}
                </span>
                <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-cyan-950/70 border border-cyan-800/50 text-cyan-300 ml-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {bn ? 'সভরেন ডক্স' : 'Sovereign Docs'}
                </span>
              </div>
              <div className="text-xs text-slate-400 truncate max-w-[180px] sm:max-w-md">
                {bn
                  ? 'আর্কিটেকচারাল গাইড, সেটআপ ও লাইভ রানবুক'
                  : 'Architectural Guides, Setup & Live Runbooks'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Direct Link: National Command Portal */}
            {onOpenCommand ? (
              <button
                type="button"
                onClick={onOpenCommand}
                className="hidden md:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/40 hover:text-emerald-100 hover:border-emerald-400/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Server className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
              </button>
            ) : (
              <a
                href="/command"
                className="hidden md:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/40 hover:text-emerald-100 hover:border-emerald-400/70 transition-colors whitespace-nowrap"
              >
                <Server className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
              </a>
            )}

            {/* Direct Link: Enterprise SOC Console */}
            {onOpenConsole ? (
              <button
                type="button"
                onClick={onOpenConsole}
                className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/40 hover:text-cyan-100 hover:border-cyan-400/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Shield className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
              </button>
            ) : (
              <a
                href="/console"
                className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/40 hover:text-cyan-100 hover:border-cyan-400/70 transition-colors whitespace-nowrap"
              >
                <Shield className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
              </a>
            )}

            {/* Unified Language Selector */}
            <div
              role="group"
              aria-label={bn ? 'ভাষা পরিবর্তন করুন' : 'Switch language'}
              className="flex items-center p-0.5 bg-[#111827] border border-slate-800 rounded-md shrink-0"
            >
              <button
                type="button"
                onClick={() => handleSelectLocale('bn')}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'bn'
                    ? 'bg-[#162033] text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => handleSelectLocale('en')}
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  locale === 'en'
                    ? 'bg-[#162033] text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => onReturnToWebsite(locale)}
              className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white hover:border-cyan-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{bn ? 'সাইটে ফিরুন' : 'Website'}</span>
            </button>

            {/* Mobile Quick Navigation Toggle */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-label={bn ? 'পোর্টাল মেনু খুলুন' : 'Toggle portal navigation menu'}
              className="md:hidden inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-slate-700 bg-[#111827] text-slate-200 hover:border-cyan-500 cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Quick Portal Switcher Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-slate-800 bg-[#0D1426] px-4 py-3 flex flex-wrap gap-2">
            {onOpenCommand ? (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenCommand();
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 cursor-pointer"
              >
                <Server className="h-3.5 w-3.5 text-emerald-400" />
                <span>{bn ? 'কমান্ড পোর্টাল' : 'Command Portal'}</span>
              </button>
            ) : (
              <a
                href="/command"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-200"
              >
                <Server className="h-3.5 w-3.5 text-emerald-400" />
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
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/30 px-3 py-1.5 text-xs font-semibold text-cyan-200 cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5 text-cyan-400" />
                <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
              </button>
            ) : (
              <a
                href="/console"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/30 px-3 py-1.5 text-xs font-semibold text-cyan-200"
              >
                <Shield className="h-3.5 w-3.5 text-cyan-400" />
                <span>{bn ? 'এসওসি কনসোল' : 'SOC Console'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onReturnToWebsite(locale);
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{bn ? 'কর্পোরেট সাইট' : 'Corporate Website'}</span>
            </button>
          </div>
        )}
      </header>

      {/* Hero Search Section */}
      <div className="border-b border-slate-800/80 bg-gradient-to-b from-[#0F172A] to-[#0A0F1E] px-4 sm:px-6 py-8">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <div className="text-xs font-mono text-cyan-400">
            {bn
              ? 'জাতীয় সাইবার প্রতিরক্ষা ডকুমেন্টেশন ও অপারেশনাল ম্যানুয়াল'
              : 'Sovereign Cyber Defense Documentation & Operational Manual'}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-100">
            {bn
              ? 'GovShield AI নলেজ বেস ও ইউজার ম্যানুয়াল'
              : 'GovShield AI Knowledge Base & User Manual'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {bn
              ? 'উইন্ডোজ ও ডকার সেটআপ, ৫০,০০০ সাইট মনিটরিং আর্কিটেকচার, এসওসি অপারেশনস, লাইভ মাস্টার ডক্স ও আরব্যাক পলিসির পূর্ণাঙ্গ নির্দেশিকা।'
              : 'End-to-end instructions for Windows/Docker setup, 50k website defense, SOC operations, live repository Master Docs, and Zero-Trust RBAC governance.'}
          </p>

          {/* Search Bar */}
          <div className="relative max-w-xl mx-auto mt-2">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={bn ? 'ডকুমেন্টেশন অনুসন্ধান করুন' : 'Search documentation'}
              placeholder={
                bn
                  ? 'সব ক্যাটাগরিতে খুঁজুন (যেমন: windows, docker, 50000, soc, rbac)...'
                  : 'Search across all 13 categories (e.g., windows, docker, 50000, soc, rbac)...'
              }
              className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-[#111827] pl-10 pr-16 py-2.5 text-xs sm:text-sm text-slate-100 placeholder-slate-400 focus:border-cyan-500 focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={bn ? 'অনুসন্ধান মুছুন' : 'Clear search query'}
                className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-1 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                {bn ? 'মুছুন' : 'Clear'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Mobile Fast-Switch Category Dropdown */}
        <div className="lg:hidden mb-6 p-3.5 rounded-lg border border-slate-800 bg-[#0F172A] space-y-2 shadow-lg">
          <label htmlFor="mobile-category-select" className="flex items-center justify-between text-xs font-mono text-slate-300">
            <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{bn ? 'গাইড ক্যাটাগরি নির্বাচন করুন:' : 'Select Guide Category:'}</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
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
            className="w-full bg-[#111827] border border-slate-700 text-cyan-300 text-xs font-semibold rounded-md p-2.5 focus:border-cyan-500 focus:outline-hidden cursor-pointer"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id} className="bg-[#0A0F1E] text-slate-200">
                {bn ? cat.labelBn : cat.labelEn} [{cat.badge}]
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Navigation Sidebar */}
          <aside className="hidden lg:block lg:col-span-4 space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 px-1">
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
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setSearchQuery('');
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-cyan-500/60 bg-cyan-950/20 text-cyan-300 shadow-xs'
                        : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                      <span className="text-xs font-medium truncate">{bn ? cat.labelBn : cat.labelEn}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2 inline-flex items-center gap-1">
                      {isRestricted && !isRestrictedVerified && <Lock className="h-3 w-3 text-amber-400" />}
                      <span>{cat.badge}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Help Card */}
            <div className="mt-6 rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <HelpCircle className="h-4 w-4 text-cyan-400" />
                <span>{bn ? 'জরুরি সহায়তা ও হেল্পডেস্ক' : 'Emergency Assistance'}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {bn
                  ? 'সরকারি দপ্তর বা ব্যাংকিং প্রতিষ্ঠানের জন্য বিশেষায়িত অন-প্রিমিস ডেপ্লয়মেন্ট সহায়তার জন্য যোগাযোগ করুন:'
                  : 'For specialized on-premise government deployment or national CERT coordination:'}
              </p>
              <div className="text-[11px] font-mono text-cyan-300 bg-[#0D1426] p-2.5 rounded border border-slate-800 space-y-1">
                <div>Email: security@govshield.ai</div>
                <div>Hotline: +880 2 8181 990 (24/7 SOC)</div>
              </div>
            </div>
          </aside>

          {/* Article Details Area */}
          <main className="lg:col-span-8 space-y-6">
            {/* Cross-Category Search Banner */}
            {isSearching && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-4 py-2.5 text-xs">
                <span className="font-mono text-cyan-200">
                  {bn
                    ? `সকল ক্যাটাগরিতে "${searchQuery.trim()}" অনুসন্ধানে ${filteredArticles.length}টি ফলাফল পাওয়া গেছে`
                    : `Found ${filteredArticles.length} match(es) across all categories for "${searchQuery.trim()}"`}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-semibold text-cyan-300 hover:text-white cursor-pointer"
                >
                  {bn ? 'ফিল্টার রিসেট করুন' : 'Reset search'}
                </button>
              </div>
            )}

            {/* Server-Verified Operator Provenance Banner for Restricted Categories */}
            {!isSearching && isActiveCategoryRestricted && signedInUser && restrictedAuthState.status === 'VERIFIED' && restrictedAuthState.verifiedOperator && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>
                      PROVENANCE: REAL · {bn ? 'সার্ভার-যাচাইকৃত অপারেটর সেশন' : 'SERVER-VERIFIED OPERATOR SESSION'}
                    </span>
                  </div>
                  <span className="rounded bg-[#0D1426] border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono text-emerald-200">
                    {restrictedAuthState.verifiedOperator.roles.join(' · ')}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-300">
                  {restrictedAuthState.verifiedOperator.email} · roleSource={restrictedAuthState.verifiedOperator.roleSource} · mfaVerified={String(restrictedAuthState.verifiedOperator.mfaVerified)}
                </div>
                {restrictedAuthState.runbooks.filter((rb) => rb.category === activeCategory).map((rb) => (
                  <div key={rb.id} className="rounded border border-slate-800 bg-[#0D1426] p-3 space-y-1">
                    <div className="text-xs font-semibold text-cyan-300">{bn ? rb.titleBn : rb.titleEn}</div>
                    <div className="text-[11px] text-slate-300 leading-relaxed">{bn ? rb.noteBn : rb.noteEn}</div>
                    <div className="text-[10px] font-mono text-emerald-300 pt-0.5">{rb.commandReference}</div>
                  </div>
                ))}
              </div>
            )}

            {!isSearching && isActiveCategoryRestricted && signedInUser && restrictedAuthState.status === 'LOADING' ? (
              <div className="rounded-lg border border-slate-800 bg-[#111827] p-8 text-center text-xs font-mono text-slate-300">
                {bn ? 'সার্ভার থেকে অপারেটর রোল যাচাই করা হচ্ছে...' : 'Verifying server operator identity & roles...'}
              </div>
            ) : !isSearching && isRestrictedLocked ? (
              <div className="rounded-lg border border-amber-500/40 bg-[#111C2E] p-8 text-center space-y-4">
                <Lock className="h-9 w-9 text-amber-400 mx-auto" />
                <div className="space-y-1.5">
                  <div className="text-xs font-mono text-amber-300">
                    {restrictedAuthState.status === 'UNVERIFIED'
                      ? `PROVENANCE: UNVERIFIED · ${restrictedAuthState.error || 'SERVER AUTHORIZATION REQUIRED'}`
                      : 'RESTRICTED OPERATIONAL RUNBOOK · SERVER AUTHENTICATION REQUIRED'}
                  </div>
                  <h2 className="text-lg font-bold text-slate-100">
                    {bn
                      ? 'সংরক্ষিত অপারেশনাল ডকুমেন্টেশন দেখতে যাচাইকৃত সাইন ইন করুন'
                      : 'Sign In to View Restricted Operational Runbooks'}
                  </h2>
                  <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                    {bn
                      ? 'পাবলিক সেটআপ ও আর্কিটেকচার গাইড সবার জন্য উন্মুক্ত। এসওসি এসওপি, ব্রেক-গ্লাস, এবং আরব্যাক রানবুক অ্যাক্সেস করতে সার্ভার-যাচাইকৃত প্রাতিষ্ঠানিক সেশন প্রয়োজন।'
                      : 'Public architecture and setup guides remain open. Internal SOC SOPs, break-glass protocols, and RBAC matrices require a server-verified institutional sign-in.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{bn ? 'গুগল প্রাতিষ্ঠানিক অ্যাকাউন্টে সাইন ইন' : 'Sign in with Verified Identity'}</span>
                </button>
              </div>
            ) : filteredArticles.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-[#111827] p-8 text-center space-y-3">
                <Search className="h-8 w-8 text-slate-500 mx-auto" />
                <div className="text-sm font-semibold text-slate-200">
                  {bn ? 'কোনো ফলাফল পাওয়া যায়নি' : 'No matching articles found'}
                </div>
                <p className="text-xs text-slate-400">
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
                      className="rounded-lg border border-amber-500/40 bg-[#111C2E] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-mono text-amber-300">
                          <Lock className="h-3 w-3" />
                          <span>{catMeta ? (bn ? catMeta.labelBn : catMeta.labelEn) : article.category}</span>
                        </span>
                        <span className="text-[10px] font-mono text-amber-300">RESTRICTED RUNBOOK</span>
                      </div>
                      <h2 className="text-base font-bold text-slate-100">
                        {bn ? article.titleBn : article.titleEn}
                      </h2>
                      <p className="text-xs text-slate-400">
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
                        className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-[#0D1426] px-3 py-1.5 text-xs font-medium text-amber-200 hover:border-amber-400 cursor-pointer"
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
                    className="rounded-lg border border-slate-800 bg-[#111827] p-6 space-y-6 shadow-sm"
                  >
                    {/* Header info */}
                    <div className="border-b border-slate-800 pb-4 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {isSearching && catMeta && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory(article.category);
                              setSearchQuery('');
                            }}
                            className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-slate-200 hover:text-cyan-300 cursor-pointer"
                          >
                            {bn ? catMeta.labelBn : catMeta.labelEn}
                          </button>
                        )}
                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-mono text-cyan-300">
                          {bn ? article.badgeBn : article.badgeEn}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {article.readTime}
                        </span>
                      </div>

                      <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-100">
                        {bn ? article.titleBn : article.titleEn}
                      </h2>

                      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                        {bn ? article.summaryBn : article.summaryEn}
                      </p>
                    </div>

                    {/* Article Prose Content */}
                    <div>{bn ? article.contentBn : article.contentEn}</div>

                    {/* Live Master Repository Reader embedded in System Docs */}
                    {article.id === 'system-docs-master-catalog' && (
                      <div className="pt-2 border-t border-slate-800/80">
                        <MasterDocsReader
                          locale={locale}
                          externalSelectedDocId={externalSelectedDocId}
                          onClearExternalSelection={() => setExternalSelectedDocId(null)}
                        />
                      </div>
                    )}

                    {/* Code Snippets with 1-Click Copy */}
                    {article.snippets && article.snippets.length > 0 && (
                      <div className="space-y-4 pt-2">
                        <div className="text-xs font-mono uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                          <Terminal className="h-3.5 w-3.5" />
                          <span>
                            {bn ? 'কপিযোগ্য কমান্ড ও কনফিগারেশন রেফারেন্স' : 'Command & Configuration Reference'}
                          </span>
                        </div>

                        <div className="space-y-3">
                          {article.snippets.map((snip, sIdx) => {
                            const snippetKey = `${article.id}-${sIdx}`;
                            const isCopied = copiedSnippet === snippetKey;
                            return (
                              <div
                                key={snippetKey}
                                className="rounded-md border border-slate-800 bg-[#090E1A] overflow-hidden"
                              >
                                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0D1426] border-b border-slate-800/80">
                                  <span className="text-xs font-medium text-slate-200">
                                    {snip.title}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyToClipboard(snip.code, snippetKey)}
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                                      isCopied
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                        : 'bg-[#111827] text-slate-300 hover:text-white border border-slate-700'
                                    }`}
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check className="h-3 w-3 text-emerald-400" />
                                        <span>{bn ? 'কপি হয়েছে' : 'Copied'}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3 text-slate-400" />
                                        <span>{bn ? 'কপি করুন' : 'Copy'}</span>
                                      </>
                                    )}
                                  </button>
                                </div>

                                {snip.description && (
                                  <div className="px-3 py-1.5 text-[11px] text-slate-400 border-b border-slate-800/50 bg-[#0B1020]">
                                    {snip.description}
                                  </div>
                                )}

                                <pre className="p-3 text-xs font-mono text-cyan-300 overflow-x-auto leading-relaxed">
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
            <div className="rounded-lg border border-cyan-500/30 bg-gradient-to-r from-cyan-950/30 to-[#111827] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <div className="text-xs font-semibold text-cyan-300">
                  {bn ? 'এখনই এসওসি অপারেশন শুরু করতে চান?' : 'Ready to start SOC operations?'}
                </div>
                <div className="text-[11px] text-slate-400">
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
                    className="inline-flex items-center gap-1.5 rounded bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors shadow-sm cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>{bn ? 'এসওসি কনসোলে যান' : 'Launch SOC Console'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReturnToWebsite(locale)}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  <span>{bn ? 'কর্পোরেট হোম' : 'Corporate Home'}</span>
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* Institutional Responsive Footer for Docs Portal */}
      <footer className="border-t border-slate-800 bg-[#090E1A] mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Col 1: Brand & Sovereign Trust Statement */}
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-100">
                <BookOpen className="w-4 h-4 text-cyan-400" />
                <span>{bn ? 'GovShield AI · ডকুমেন্টেশন' : 'GovShield AI · Documentation'}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {bn
                  ? 'জাতীয় সার্বভৌম সাইবার নিরাপত্তা প্ল্যাটফর্মের মানসম্পন্ন আর্কিটেকচারাল গাইড, অপারেশনাল রানবুক ও কারিগরি সহায়িকা।'
                  : 'Sovereign technical documentation, operational runbooks, and engineering references for national critical infrastructure.'}
              </p>
              <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#0D1426] border border-cyan-500/20 text-[11px] font-mono text-cyan-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{bn ? 'GoB সভরেন ডক্স কোর' : 'GoB Sovereign Docs Core'}</span>
              </div>
            </div>

            {/* Col 2: Core Platform Systems */}
            <div className="space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300">
                {bn ? 'প্ল্যাটফর্ম সিস্টেম' : 'Platform Systems'}
              </div>
              <ul className="space-y-1.5 text-xs text-slate-400">
                <li>
                  {onOpenConsole ? (
                    <button
                      type="button"
                      onClick={onOpenConsole}
                      className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                    >
                      {bn ? 'Enterprise SOC Console (লাইভ)' : 'Enterprise SOC Console (Live)'}
                    </button>
                  ) : (
                    <a href="/console" className="hover:text-cyan-300 transition-colors">
                      {bn ? 'Enterprise SOC Console (লাইভ)' : 'Enterprise SOC Console (Live)'}
                    </a>
                  )}
                </li>
                <li>
                  {onOpenCommand ? (
                    <button
                      type="button"
                      onClick={onOpenCommand}
                      className="hover:text-emerald-300 transition-colors cursor-pointer text-left"
                    >
                      {bn ? 'National Command Portal (কমান্ড)' : 'National Command Portal (Command)'}
                    </button>
                  ) : (
                    <a href="/command" className="hover:text-emerald-300 transition-colors">
                      {bn ? 'National Command Portal (কমান্ড)' : 'National Command Portal (Command)'}
                    </a>
                  )}
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onReturnToWebsite(locale)}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    {bn ? 'কর্পোরেট হোম ও সলিউশন' : 'Corporate Home & Solutions'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 3: Clickable Standard Documentation Index */}
            <div className="space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300">
                {bn ? 'প্রযুক্তিগত ডিরেক্টরি (ক্লিক করে পড়ুন)' : 'Technical Directory (Click to Read)'}
              </div>
              <ul className="space-y-1.5 text-xs text-slate-400">
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('readme')}
                    className="text-left hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {bn ? 'অ্যাপ্লিকেশন ম্যাট্রিক্স ও কুইক স্টার্ট' : 'Application Matrix & Quick Start'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('architecture')}
                    className="text-left hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {bn ? 'Z1–Z4 ট্রাস্ট জোনিং ও সীমানা' : 'Z1–Z4 Trust Zoning & Boundaries'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('deployment')}
                    className="text-left hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {bn ? 'ডকার ও এয়ার-গ্যাপড গাইড' : 'Docker & Air-Gapped Guide'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('security')}
                    className="text-left hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {bn ? 'জিরো-ট্রাস্ট আইএএম ও MFA পলিসি' : 'Zero-Trust IAM & MFA Policy'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('project-status')}
                    className="text-left hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {bn ? 'প্রমাণ-ভিত্তিক গেট লেজার' : 'Evidence-Linked Gate Ledger'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openMasterDocument('adr-001')}
                    className="text-left hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {bn ? 'আর্কিটেকচার ডিসিশন রেকর্ডস' : 'Architecture Decision Records'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 4: Responsible Disclosure & Assistance */}
            <div className="space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-300">
                {bn ? 'যোগাযোগ ও নিরাপত্তা' : 'Security & Inquiries'}
              </div>
              <div className="space-y-1.5 text-xs text-slate-400">
                <div>
                  <a href="mailto:security@govshield.ai" className="hover:text-cyan-300 transition-colors">
                    security@govshield.ai
                  </a>
                </div>
                <div>
                  <a href="mailto:info@govshield.ai" className="hover:text-cyan-300 transition-colors">
                    info@govshield.ai
                  </a>
                </div>
                <div className="text-[11px] text-slate-400 pt-1">
                  {bn ? 'জরুরি ইনসিডেন্ট রেসপন্স ও সিআইআরটি কোঅর্ডিনেশন' : 'Emergency Incident Response & CIRT Coordination'}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Sovereign Residency Trust Strip */}
          <div className="pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>100% On-Premises Data Residency · Zero Cloud Egress · Bangladesh Sovereign Core</span>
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
