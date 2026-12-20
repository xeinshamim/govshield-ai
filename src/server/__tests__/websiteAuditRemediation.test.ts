import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();

test('Website Audit Batch 1 — Server hardens headers, blocks /assets/aistudio, minimizes /api/health, serves RFC 9116 security.txt, and emits real HTTP 404s', () => {
  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');

  // Express fingerprinting disabled + modern cross-origin security headers
  assert.ok(serverSrc.includes("app.disable('x-powered-by')"));
  assert.ok(serverSrc.includes("'Cross-Origin-Resource-Policy', 'same-origin'"));
  assert.ok(serverSrc.includes("'Cross-Origin-Opener-Policy', 'same-origin'"));
  assert.ok(serverSrc.includes("'X-Permitted-Cross-Domain-Policies', 'none'"));

  // Public /assets/aistudio blocked with 404 before static serving
  assert.ok(serverSrc.includes("app.use('/assets/aistudio'"));

  // Minimal public /api/health vs admin-gated /api/health/details
  assert.ok(serverSrc.includes("app.get('/api/health', handlePublicReadinessHealth)"));
  assert.ok(serverSrc.includes("'/api/health/details'"));
  assert.ok(serverSrc.includes('requireVerifiedAuth'));
  assert.ok(serverSrc.includes('requirePlatformAdmin'));

  // RFC 9116 /.well-known/security.txt endpoint
  assert.ok(serverSrc.includes("app.get('/.well-known/security.txt'"));
  assert.ok(serverSrc.includes('Contact: mailto:security@govshield.ai'));
  assert.ok(serverSrc.includes('Preferred-Languages: en, bn'));

  // Updated sitemap date (no stale 2026-12-12)
  assert.equal(serverSrc.includes("const lastmod = '2026-12-12'"), false);
  const corpSitemap = fs.readFileSync(
    path.join(ROOT, 'apps/corporate-web/src/app/sitemap.ts'),
    'utf8',
  );
  assert.equal(corpSitemap.includes('2026-12-12'), false);

  // Server-side 404 status for unknown routes instead of Soft-404 200 OK
  assert.ok(serverSrc.includes('const status = isKnownSpaRoute(req.path) ? 200 : 404'));
});

test('Website Audit Batch 2 — Service Worker is syntax-valid, security-bounded, and registered safely', () => {
  const swPath = path.join(ROOT, 'public/sw.js');
  assert.equal(fs.existsSync(swPath), true, 'public/sw.js must exist');

  // Verify valid JS syntax via node --check
  execFileSync('node', ['--check', swPath], { cwd: ROOT });

  const swSrc = fs.readFileSync(swPath, 'utf8');
  for (const blockedPrefix of ['/api/', '/metrics', '/console', '/command', '/assets/aistudio']) {
    assert.ok(swSrc.includes(blockedPrefix), `Service worker must explicitly bypass ${blockedPrefix}`);
  }
  assert.ok(swSrc.includes("request.headers.has('authorization')"));

  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.tsx'), 'utf8');
  assert.ok(mainSrc.includes("navigator.serviceWorker.register('/sw.js'"));
});

test('Website Audit Batch 2 — WAI-ARIA Tabs keyboard navigation, image dimensions/priorities, and Vite bundle hygiene', () => {
  const homeSrc = fs.readFileSync(path.join(ROOT, 'src/site/pages/HomePage.tsx'), 'utf8');
  const archSrc = fs.readFileSync(
    path.join(ROOT, 'src/site/components/ArchitectureExplorer.tsx'),
    'utf8',
  );
  const viteSrc = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');

  // Image dimensions & loading priorities
  assert.ok(homeSrc.includes('fetchPriority="high"'));
  assert.ok(homeSrc.includes('width={1280}'));
  assert.ok(archSrc.includes('loading="lazy"'));
  assert.ok(archSrc.includes('width={1280}'));

  // WAI-ARIA Tabs pattern (tabpanel + aria-controls + arrow keys)
  assert.ok(homeSrc.includes('role="tabpanel"'));
  assert.ok(homeSrc.includes('aria-controls={`product-panel-${prod.slug}`}'));
  assert.ok(homeSrc.includes("e.key === 'ArrowRight'"));
  assert.ok(archSrc.includes('role="tabpanel"'));
  assert.ok(archSrc.includes('aria-controls={`arch-panel-${layer.id}`}'));
  assert.ok(archSrc.includes("e.key === 'ArrowDown'"));

  // Vite strips internal assets/aistudio from dist and excludes heavy portal chunks from marketing preload
  assert.ok(viteSrc.includes("path.resolve(distDir, 'assets/aistudio')"));
  assert.ok(viteSrc.includes("!dep.includes('vendor-charts')"));
  assert.ok(viteSrc.includes("!dep.includes('vendor-firebase')"));
});
