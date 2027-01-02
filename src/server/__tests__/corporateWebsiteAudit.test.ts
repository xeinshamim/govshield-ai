import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CORE_MODULES,
  INDUSTRIES_LIST,
  ROUTE_SEO,
  SITE_BRAND,
  TRUST_PILLARS,
} from '../../localization/siteContent';
import {
  CORPORATE_PRODUCTS,
  PLATFORM_CAPABILITIES,
  RESOURCE_LIBRARY,
} from '../../localization/corporateCatalog';

const ROOT = process.cwd();

test('Corporate website provides complete bilingual SEO metadata across all 16 public page keys without unverified claims', () => {
  const requiredKeys = [
    'home',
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
  ] as const;

  for (const key of requiredKeys) {
    const entry = ROUTE_SEO[key];
    assert.ok(entry, `Missing ROUTE_SEO entry for ${key}`);
    assert.ok(entry.title.en.length >= 15, `Short EN title for ${key}`);
    assert.ok(entry.title.bn.length >= 10, `Short BN title for ${key}`);
    assert.ok(entry.description.en.length >= 40, `Short EN description for ${key}`);
    assert.ok(entry.description.bn.length >= 30, `Short BN description for ${key}`);
  }

  assert.equal(
    SITE_BRAND.tagline.en,
    'Sovereign Cyber Defense for National & Critical Infrastructure.',
  );

  // Verify zero fabricated claims, certifications, or placeholder copy
  const serialized = JSON.stringify({
    SITE_BRAND,
    ROUTE_SEO,
    CORE_MODULES,
    INDUSTRIES_LIST,
    TRUST_PILLARS,
    CORPORATE_PRODUCTS,
    PLATFORM_CAPABILITIES,
    RESOURCE_LIBRARY,
  }).toLowerCase();

  assert.equal(serialized.includes('lorem ipsum'), false);
  assert.equal(serialized.includes('iso 27001 certified'), false);
  assert.equal(serialized.includes('soc 2 type ii certified'), false);
  assert.equal(serialized.includes('government endorsed'), false);
});

test('Corporate catalog covers 4 detailed products (verified vs planned), 8 capabilities, 6 industries, and resources', () => {
  assert.equal(CORPORATE_PRODUCTS.length, 4);
  const slugs = CORPORATE_PRODUCTS.map((p) => p.slug);
  assert.deepEqual(slugs, [
    'soc-analyst-console',
    'ai-forensic-studio',
    'ai-rule-builder',
    'executive-ciso',
  ]);

  for (const prod of CORPORATE_PRODUCTS) {
    assert.ok(prod.verifiedCapabilities.length >= 3, `Expected verified capabilities on ${prod.slug}`);
    assert.ok(prod.plannedCapabilities.length >= 2, `Expected planned capabilities on ${prod.slug}`);
    assert.ok(prod.previewModules.length === 3, `Expected 3 preview modules on ${prod.slug}`);
  }

  assert.equal(PLATFORM_CAPABILITIES.length, 8);
  assert.equal(INDUSTRIES_LIST.length, 6);
  const industryIds = new Set(INDUSTRIES_LIST.map((i) => i.id));
  for (const requiredSector of ['government', 'financial', 'telecom', 'energy', 'cni', 'enterprise']) {
    assert.ok(industryIds.has(requiredSector), `Missing industry sector: ${requiredSector}`);
  }

  assert.ok(RESOURCE_LIBRARY.length >= 6);
});

test('Corporate website routes, SEO sitemap, robots isolation, and visual restraint are enforced', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
  const layoutSrc = fs.readFileSync(path.join(ROOT, 'src/site/components/SiteLayout.tsx'), 'utf8');
  const homeSrc = fs.readFileSync(path.join(ROOT, 'src/site/pages/HomePage.tsx'), 'utf8');

  // All 16 pages & isolated platform portals preserved
  for (const routeToken of [
    '/bn',
    '/en',
    '/console',
    '/command',
    '/docs',
    '/privacy',
    '/terms',
    '/responsible-disclosure',
    '/sign-in',
    'products',
    'capabilities',
    'resources',
    'demo',
  ]) {
    assert.ok(appSrc.includes(routeToken), `Missing route token ${routeToken} in src/App.tsx`);
  }

  // Sitemap & Robots isolation
  assert.ok(serverSrc.includes("'/en/products/soc-analyst-console'"));
  assert.ok(serverSrc.includes("'/en/demo'"));
  assert.ok(serverSrc.includes("'/en/responsible-disclosure'"));
  assert.ok(serverSrc.includes("'Disallow: /api/'"));
  assert.ok(serverSrc.includes("'Disallow: /command'"));
  assert.ok(serverSrc.includes("'Disallow: /console'"));

  // Canonical theme tokens (light #f6f5f1 + dark #0a0b0d) + zero decorative pulsing dots on corporate site
  const indexCss = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
  assert.ok(
    layoutSrc.includes('bg-[var(--background)]') && indexCss.includes('--background: #f6f5f1'),
    'Public corporate shell must bind to canonical --background token with #f6f5f1 light theme',
  );
  assert.ok(
    homeSrc.includes('bg-[var(--surface)]') && homeSrc.includes('gs-dark-terminal') && indexCss.includes('--background: #0a0b0d'),
    'Homepage hero must use canonical --surface tokens with dark terminal showcase frame and #0a0b0d dark theme',
  );
  assert.equal(layoutSrc.includes('animate-pulse'), false, 'SiteLayout must not contain decorative pulsing dots');
  assert.equal(homeSrc.includes('animate-pulse'), false, 'HomePage must not contain decorative pulsing dots');

  // Verify hero image asset actually exists on disk
  const heroAssetPath = path.join(ROOT, SITE_BRAND.heroImage.replace(/^\//, ''));
  assert.ok(fs.existsSync(heroAssetPath), `Hero image asset missing at ${heroAssetPath}`);
});
