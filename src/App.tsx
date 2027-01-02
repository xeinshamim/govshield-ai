import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './context/ThemeContext';
import { SiteLayout } from './site/components/SiteLayout';
import { HomePage } from './site/pages/HomePage';
import { PlatformPage } from './site/pages/PlatformPage';
import { SolutionsPage } from './site/pages/SolutionsPage';
import { ProductsPage } from './site/pages/ProductsPage';
import { CapabilitiesPage } from './site/pages/CapabilitiesPage';
import { TechnologyPage } from './site/pages/TechnologyPage';
import { IndustriesPage } from './site/pages/IndustriesPage';
import { ResourcesPage } from './site/pages/ResourcesPage';
import {
  CompanyPage,
  ContactPage,
  LegalPage,
  SecurityPage,
} from './site/pages/SecurityCompanyContactPages';
import {
  DemoPage,
  ResponsibleDisclosurePage,
  SignInPage,
} from './site/pages/DemoDisclosureSignInPages';
import { SiteLocale, SitePageKey } from './localization/siteContent';
import { CORPORATE_PRODUCTS, ProductSlug } from './localization/corporateCatalog';

function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      return await loader();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return await loader();
    }
  });
}

const CommandPortal = lazyWithRetry(() =>
  import('./components/CommandPortal').then((m) => ({ default: m.CommandPortal })),
);
const EnterpriseConsolePortal = lazyWithRetry(() =>
  import('./components/console/EnterpriseConsolePortal').then((m) => ({
    default: m.EnterpriseConsolePortal,
  })),
);
const HelpCenterPortal = lazyWithRetry(() =>
  import('./components/docs/HelpCenterPortal').then((m) => ({
    default: m.HelpCenterPortal,
  })),
);

const PortalLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-[var(--gs-bg-canvas)] text-[var(--gs-text-secondary)] flex items-center justify-center text-xs font-mono">
    Loading secure module...
  </div>
);

interface ParsedRoute {
  isCommand: boolean;
  commandSubpath?: string;
  isConsole: boolean;
  consoleSubpath?: string;
  isDocs: boolean;
  locale: SiteLocale;
  pageKey: SitePageKey | 'not_found';
  productSlug?: ProductSlug;
}

const VALID_SUBPAGES = new Set<SitePageKey>([
  'platform',
  'solutions',
  'products',
  'capabilities',
  'technology',
  'industries',
  'security',
  'resources',
  'company',
  'contact',
  'demo',
  'privacy',
  'terms',
  'responsible-disclosure',
  'sign-in',
]);

const VALID_PRODUCT_SLUGS = new Set<ProductSlug>(CORPORATE_PRODUCTS.map((p) => p.slug));

function parsePathname(pathname: string, fallbackLocale: SiteLocale): ParsedRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/command' || clean.startsWith('/command/')) {
    const commandSubpath = clean.startsWith('/command/')
      ? clean.slice('/command/'.length).split('/')[0]
      : undefined;
    return {
      isCommand: true,
      commandSubpath,
      isConsole: false,
      isDocs: false,
      locale: fallbackLocale,
      pageKey: 'home',
    };
  }

  if (clean === '/console' || clean.startsWith('/console/')) {
    const consoleSubpath = clean.startsWith('/console/')
      ? clean.slice('/console/'.length).split('/')[0]
      : undefined;
    return {
      isCommand: false,
      isConsole: true,
      consoleSubpath,
      isDocs: false,
      locale: fallbackLocale,
      pageKey: 'home',
    };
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

  if (clean === '/' || clean === '/en') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: 'en', pageKey: 'home' };
  }

  if (clean === '/bn') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: 'bn', pageKey: 'home' };
  }

  if (clean === '/privacy') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: fallbackLocale, pageKey: 'privacy' };
  }

  if (clean === '/terms') {
    return { isCommand: false, isConsole: false, isDocs: false, locale: fallbackLocale, pageKey: 'terms' };
  }

  if (clean === '/responsible-disclosure') {
    return {
      isCommand: false,
      isConsole: false,
      isDocs: false,
      locale: fallbackLocale,
      pageKey: 'responsible-disclosure',
    };
  }

  if (clean === '/sign-in') {
    return {
      isCommand: false,
      isConsole: false,
      isDocs: false,
      locale: fallbackLocale,
      pageKey: 'sign-in',
    };
  }

  const segments = clean.split('/').filter(Boolean);
  if (segments.length >= 2 && (segments[0] === 'bn' || segments[0] === 'en')) {
    const loc = segments[0] as SiteLocale;
    if (segments.length === 2) {
      if (segments[1] === 'docs' || segments[1] === 'manual' || segments[1] === 'help') {
        return { isCommand: false, isConsole: false, isDocs: true, locale: loc, pageKey: 'home' };
      }
      if (segments[1] === 'about') {
        return { isCommand: false, isConsole: false, isDocs: false, locale: loc, pageKey: 'company' };
      }
      const sub = segments[1] as SitePageKey;
      if (VALID_SUBPAGES.has(sub)) {
        return { isCommand: false, isConsole: false, isDocs: false, locale: loc, pageKey: sub };
      }
    }

    if (segments.length === 3 && segments[1] === 'products') {
      const slug = segments[2] as ProductSlug;
      if (VALID_PRODUCT_SLUGS.has(slug)) {
        return {
          isCommand: false,
          isConsole: false,
          isDocs: false,
          locale: loc,
          pageKey: 'products',
          productSlug: slug,
        };
      }
    }
  }

  return { isCommand: false, isConsole: false, isDocs: false, locale: fallbackLocale, pageKey: 'not_found' };
}

export default function App() {
  const [preferredLocale, setPreferredLocale] = useState<SiteLocale>('en');
  const [pathname, setPathname] = useState<string>(() => {
    const current = window.location.pathname;
    return current === '/' || current === '' ? '/en' : current;
  });

  useEffect(() => {
    if (window.location.pathname === '/' || window.location.pathname === '') {
      window.history.replaceState(null, '', '/en');
    }
    const handlePopState = () => {
      setPathname(window.location.pathname || '/en');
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
      if (parsed.isDocs) {
        navigate(`/${nextLocale}/docs`);
        return;
      }
      if (parsed.pageKey === 'products' && parsed.productSlug) {
        navigate(`/${nextLocale}/products/${parsed.productSlug}`);
        return;
      }
      if (parsed.pageKey === 'home' || parsed.pageKey === 'not_found') {
        navigate(`/${nextLocale}`);
        return;
      }
      navigate(`/${nextLocale}/${parsed.pageKey}`);
    },
    [navigate, parsed.isDocs, parsed.pageKey, parsed.productSlug],
  );

  const renderRoute = () => {
    if (parsed.isDocs) {
      return (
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
      );
    }

    if (parsed.isCommand) {
      return (
        <Suspense fallback={<PortalLoadingFallback />}>
          <CommandPortal
            initialSubpath={parsed.commandSubpath}
            onReturnToWebsite={navigate}
          />
        </Suspense>
      );
    }

    if (parsed.isConsole) {
      return (
        <Suspense fallback={<PortalLoadingFallback />}>
          <EnterpriseConsolePortal
            initialLocale={preferredLocale}
            initialSubpath={parsed.consoleSubpath}
            onReturnToWebsite={() => navigate(`/${preferredLocale}`)}
            onOpenDocs={() => navigate(`/${preferredLocale}/docs`)}
            onOpenCommand={() => navigate('/command')}
            onLocaleChange={(nextLocale) => setPreferredLocale(nextLocale)}
          />
        </Suspense>
      );
    }

    const activeLocale = parsed.locale;
    const layoutKey: SitePageKey = parsed.pageKey === 'not_found' ? 'home' : parsed.pageKey;

    const matchedProduct = parsed.productSlug
      ? CORPORATE_PRODUCTS.find((p) => p.slug === parsed.productSlug)
      : undefined;

    const customTitle = matchedProduct
      ? `${matchedProduct.name[activeLocale]} — GovShield AI`
      : undefined;
    const customDescription = matchedProduct
      ? matchedProduct.tagline[activeLocale]
      : undefined;
    const canonicalSuffixOverride = matchedProduct
      ? `/products/${matchedProduct.slug}`
      : undefined;

    return (
      <SiteLayout
        locale={activeLocale}
        pageKey={layoutKey}
        isNotFound={parsed.pageKey === 'not_found'}
        customTitle={customTitle}
        customDescription={customDescription}
        canonicalSuffixOverride={canonicalSuffixOverride}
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
        {parsed.pageKey === 'products' && (
          <ProductsPage
            locale={activeLocale}
            selectedSlug={parsed.productSlug}
            onNavigate={navigate}
          />
        )}
        {parsed.pageKey === 'capabilities' && (
          <CapabilitiesPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'technology' && (
          <TechnologyPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'industries' && (
          <IndustriesPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'security' && (
          <SecurityPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'resources' && (
          <ResourcesPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'company' && (
          <CompanyPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'contact' && (
          <ContactPage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'demo' && <DemoPage locale={activeLocale} onNavigate={navigate} />}
        {parsed.pageKey === 'privacy' && <LegalPage locale={activeLocale} type="privacy" />}
        {parsed.pageKey === 'terms' && <LegalPage locale={activeLocale} type="terms" />}
        {parsed.pageKey === 'responsible-disclosure' && (
          <ResponsibleDisclosurePage locale={activeLocale} onNavigate={navigate} />
        )}
        {parsed.pageKey === 'sign-in' && <SignInPage locale={activeLocale} onNavigate={navigate} />}
        {parsed.pageKey === 'not_found' && (
          <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-6">
            <div className="text-xs font-mono font-semibold text-[var(--accent-primary)]">HTTP 404</div>
            <h1 className="text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
              {activeLocale === 'bn' ? 'পৃষ্ঠাটি খুঁজে পাওয়া যায়নি' : 'Page Not Found'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-lg mx-auto">
              {activeLocale === 'bn'
                ? 'অনুরোধকৃত ঠিকানাটি বর্তমানে সক্রিয় নেই। নিচের মূল সেকশনগুলো থেকে আপনার প্রয়োজনীয় পৃষ্ঠায় যান।'
                : 'The requested URL is not active. Continue to one of the core sections below.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/en')}
                className="px-4 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
              >
                English Home (/en)
              </button>
              <button
                type="button"
                onClick={() => navigate('/bn')}
                className="px-4 py-2.5 min-h-[44px] text-sm font-semibold rounded-md bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] transition-colors cursor-pointer"
              >
                বাংলা হোম (/bn)
              </button>
              <button
                type="button"
                onClick={() => navigate(`/${activeLocale}/platform`)}
                className="px-4 py-2.5 min-h-[44px] text-sm font-medium rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {activeLocale === 'bn' ? 'প্ল্যাটফর্ম' : 'Platform'}
              </button>
              <button
                type="button"
                onClick={() => navigate(`/${activeLocale}/docs`)}
                className="px-4 py-2.5 min-h-[44px] text-sm font-medium rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {activeLocale === 'bn' ? 'ডকুমেন্টেশন' : 'Documentation'}
              </button>
            </div>
          </div>
        )}
      </SiteLayout>
    );
  };

  return (
    <ThemeProvider>
      <ErrorBoundary>{renderRoute()}</ErrorBoundary>
    </ThemeProvider>
  );
}
