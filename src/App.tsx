import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SiteLayout } from './site/components/SiteLayout';
import { HomePage } from './site/pages/HomePage';
import { PlatformPage } from './site/pages/PlatformPage';
import { SolutionsPage } from './site/pages/SolutionsPage';
import { TechnologyPage } from './site/pages/TechnologyPage';
import { IndustriesPage } from './site/pages/IndustriesPage';
import {
  CompanyPage,
  ContactPage,
  LegalPage,
  SecurityPage,
} from './site/pages/SecurityCompanyContactPages';
import { SiteLocale, SitePageKey } from './localization/siteContent';

const CommandPortal = lazy(() =>
  import('./components/CommandPortal').then((m) => ({ default: m.CommandPortal })),
);
const EnterpriseConsolePortal = lazy(() =>
  import('./components/console/EnterpriseConsolePortal').then((m) => ({
    default: m.EnterpriseConsolePortal,
  })),
);
const HelpCenterPortal = lazy(() =>
  import('./components/docs/HelpCenterPortal').then((m) => ({
    default: m.HelpCenterPortal,
  })),
);

const PortalLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-[#0B1120] text-slate-300 flex items-center justify-center text-xs font-mono">
    Loading secure module...
  </div>
);

interface ParsedRoute {
  isCommand: boolean;
  isConsole: boolean;
  isDocs: boolean;
  locale: SiteLocale;
  pageKey: SitePageKey | 'not_found';
}

const VALID_SUBPAGES = new Set<SitePageKey>([
  'platform',
  'solutions',
  'technology',
  'industries',
  'security',
  'company',
  'contact',
  'privacy',
  'terms',
]);

function parsePathname(pathname: string, fallbackLocale: SiteLocale): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/command' || clean.startsWith('/command/')) {
    return { isCommand: true, isConsole: false, isDocs: false, locale: fallbackLocale, pageKey: 'home' };
  }

  if (clean === '/console' || clean.startsWith('/console/')) {
    return { isCommand: false, isConsole: true, isDocs: false, locale: fallbackLocale, pageKey: 'home' };
  }

  if (
    clean === '/docs' ||
    clean.startsWith('/docs/') ||
    clean === '/manual' ||
    clean.startsWith('/manual/') ||
    clean === '/help' ||
    clean.startsWith('/help/')
  ) {
    return { isCommand: false, isConsole: false, isDocs: true, locale: fallbackLocale, pageKey: 'home' };
  }

  if (clean === '/' || clean === '/bn') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: 'bn', pageKey: 'home' };
  }

  if (clean === '/en') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: 'en', pageKey: 'home' };
  }

  if (clean === '/privacy') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: fallbackLocale, pageKey: 'privacy' };
  }

  if (clean === '/terms') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: fallbackLocale, pageKey: 'terms' };
  }

  const segments = clean.split('/').filter(Boolean);
  if (segments.length === 2 && (segments[0] === 'bn' || segments[0] === 'en')) {
    const loc = segments[0] as SiteLocale;
    if (segments[1] === 'docs' || segments[1] === 'manual' || segments[1] === 'help') {
      return { isCommand: false, isConsole: false, isDocs: true, locale: loc, pageKey: 'home' };
    }
    const sub = segments[1] as SitePageKey;
    if (VALID_SUBPAGES.has(sub)) {
      return { isCommand: false, isConsole: false, isDocs: false, locale: loc, pageKey: sub };
    }
  }

  return { isCommand: false, isConsole: false, isDocs: false, locale: fallbackLocale, pageKey: 'not_found' };
}

export default function App() {
  const [preferredLocale, setPreferredLocale] = useState<SiteLocale>('bn');
  const [pathname, setPathname] = useState<string>(() => {
    const current = window.location.pathname;
    return current === '/' || current === '' ? '/bn' : current;
  });

  useEffect(() => {
    if (window.location.pathname === '/' || window.location.pathname === '') {
      window.history.replaceState(null, '', '/bn');
    }
    const handlePopState = () => {
      setPathname(window.location.pathname || '/bn');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState(null, '', nextPath);
      setPathname(nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const parsed = parsePathname(pathname, preferredLocale);

  useEffect(() => {
    if (!parsed.isCommand && !parsed.isConsole && (pathname.startsWith('/bn') || pathname.startsWith('/en'))) {
      setPreferredLocale((prev) => (prev === parsed.locale ? prev : parsed.locale));
    }
  }, [parsed.isCommand, parsed.isConsole, parsed.locale, pathname]);

  const handleSwitchLocale = useCallback(
    (nextLocale: SiteLocale) => {
      setPreferredLocale(nextLocale);
      if (parsed.pageKey === 'privacy' || parsed.pageKey === 'terms') {
        navigate(`/${nextLocale}/${parsed.pageKey}`);
        return;
      }
      if (parsed.pageKey === 'home' || parsed.pageKey === 'not_found') {
        navigate(`/${nextLocale}`);
        return;
      }
      navigate(`/${nextLocale}/${parsed.pageKey}`);
    },
    [navigate, parsed.pageKey],
  );

  if (parsed.isDocs) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<PortalLoadingFallback />}>
          <HelpCenterPortal
            initialLocale={parsed.locale}
            onReturnToWebsite={(loc) => navigate(`/${loc || parsed.locale}`)}
            onOpenConsole={() => navigate('/console')}
            onOpenCommand={() => navigate('/command')}
            onLocaleChange={(nextLocale) => {
              setPreferredLocale(nextLocale);
              navigate(`/${nextLocale}/docs`);
            }}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (parsed.isCommand) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<PortalLoadingFallback />}>
          <CommandPortal onReturnToWebsite={navigate} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (parsed.isConsole) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<PortalLoadingFallback />}>
          <EnterpriseConsolePortal
            initialLocale={preferredLocale}
            onReturnToWebsite={() => navigate(`/${preferredLocale}`)}
            onOpenDocs={() => navigate('/docs')}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const activeLocale = parsed.locale;
  const layoutKey: SitePageKey = parsed.pageKey === 'not_found' ? 'home' : parsed.pageKey;

  return (
    <ErrorBoundary>
      <SiteLayout
        locale={activeLocale}
        pageKey={layoutKey}
        isNotFound={parsed.pageKey === 'not_found'}
        onNavigate={navigate}
        onSwitchLocale={handleSwitchLocale}
      >
        {parsed.pageKey === 'home' && <HomePage locale={activeLocale} onNavigate={navigate} />}
        {parsed.pageKey === 'platform' && (
          <PlatformPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'solutions' && (
          <SolutionsPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'technology' && <TechnologyPage locale={activeLocale} />}
        {parsed.pageKey === 'industries' && (
          <IndustriesPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'security' && <SecurityPage locale={activeLocale} />}
        {parsed.pageKey === 'company' && <CompanyPage locale={activeLocale} />}
        {parsed.pageKey === 'contact' && <ContactPage locale={activeLocale} />}
        {parsed.pageKey === 'privacy' && <LegalPage locale={activeLocale} type="privacy" />}
        {parsed.pageKey === 'terms' && <LegalPage locale={activeLocale} type="terms" />}
        {parsed.pageKey === 'not_found' && (
          <div className="max-w-[700px] mx-auto px-4 py-24 text-center space-y-5">
            <div className="text-xs font-mono text-cyan-400">404</div>
            <h1 className="text-2xl font-bold text-slate-100">
              {activeLocale === 'bn' ? 'পৃষ্ঠাটি খুঁজে পাওয়া যায়নি' : 'Page Not Found'}
            </h1>
            <p className="text-sm text-slate-400">
              {activeLocale === 'bn'
                ? 'অনুরোধকৃত URL-টি পাওয়া যায়নি। নিচের বাটনে ক্লিক করে হোমপেজে ফিরে যান।'
                : 'The requested URL could not be found. Return to the GovShield AI homepage below.'}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/bn')}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                বাংলা হোম (/bn)
              </button>
              <button
                type="button"
                onClick={() => navigate('/en')}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-[#162033] border border-slate-700 text-slate-200 hover:border-cyan-500 cursor-pointer"
              >
                English Home (/en)
              </button>
            </div>
          </div>
        )}
      </SiteLayout>
    </ErrorBoundary>
  );
}
