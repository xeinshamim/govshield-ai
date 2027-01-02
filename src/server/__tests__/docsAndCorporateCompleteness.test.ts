import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  listMasterDocsCatalog,
  listPublicMasterDocsCatalog,
  loadAllowlistedDocument,
  loadRestrictedDocument,
} from '../docsService.ts';

const ROOT = process.cwd();

test('Master Docs Catalog: all 73 registered Markdown files exist on disk, are non-stub, and enforce restricted isolation', () => {
  const catalog = listMasterDocsCatalog();
  const publicCatalog = listPublicMasterDocsCatalog();

  assert.ok(catalog.length >= 73, `Expected >= 73 master docs, found ${catalog.length}`);
  assert.equal(publicCatalog.length, catalog.length);

  const seenIds = new Set<string>();
  for (const entry of catalog) {
    assert.ok(!seenIds.has(entry.docId), `Duplicate docId detected: ${entry.docId}`);
    seenIds.add(entry.docId);

    const fullPath = path.resolve(ROOT, entry.filePath);
    assert.ok(fs.existsSync(fullPath), `Missing Markdown file for docId=${entry.docId}: ${entry.filePath}`);

    const loaded = entry.restricted
      ? loadRestrictedDocument(entry.docId)
      : loadAllowlistedDocument(entry.docId);
    assert.ok(loaded, `Failed to load catalog document docId=${entry.docId}`);
    assert.ok(
      loaded.lineCount >= 30,
      `Document ${entry.docId} (${entry.filePath}) is too short (${loaded.lineCount} lines); expected >= 30 lines`,
    );

    if (entry.restricted) {
      assert.equal(
        loadAllowlistedDocument(entry.docId),
        null,
        `Restricted doc ${entry.docId} must NOT be accessible via public loadAllowlistedDocument()`,
      );
      const pubEntry = publicCatalog.find((p) => p.docId === entry.docId);
      assert.ok(pubEntry, `Missing public catalog metadata for ${entry.docId}`);
      assert.equal(
        pubEntry.filePath,
        undefined,
        `Restricted doc ${entry.docId} must omit filePath from public catalog`,
      );
    }
  }
});

test('Help Center Articles: every relatedDocIds reference resolves to a valid Master Docs catalog entry', () => {
  const catalogIds = new Set(listMasterDocsCatalog().map((d) => d.docId));
  const articlesDir = path.resolve(ROOT, 'src/components/docs/articles');
  const articleFiles = [
    path.resolve(ROOT, 'src/components/docs/helpCenterArticles.tsx'),
    ...fs
      .readdirSync(articlesDir)
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => path.join(articlesDir, f)),
  ];
  const articlesSource = articleFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

  const relatedBlocks = [...articlesSource.matchAll(/relatedDocIds:\s*\[([^\]]+)\]/g)];
  assert.ok(
    relatedBlocks.length >= 19,
    `Expected >= 19 Help Center articles with relatedDocIds links, found ${relatedBlocks.length}`,
  );

  for (const match of relatedBlocks) {
    const ids = [...match[1].matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
    assert.ok(ids.length >= 1, 'relatedDocIds array must not be empty');
    for (const id of ids) {
      assert.ok(
        catalogIds.has(id),
        `Help Center article references unknown relatedDocId '${id}' not in MASTER_DOCS_CATALOG`,
      );
    }
  }
});

test('Corporate Website (Track A): all 19 localized routes and 32 public Zone Z1 docs exist and are indexed in sitemap.ts', () => {
  const requiredPageFiles = [
    'apps/corporate-web/src/app/[locale]/page.tsx',
    'apps/corporate-web/src/app/[locale]/capabilities/page.tsx',
    'apps/corporate-web/src/app/[locale]/company/page.tsx',
    'apps/corporate-web/src/app/[locale]/contact/page.tsx',
    'apps/corporate-web/src/app/[locale]/demo/page.tsx',
    'apps/corporate-web/src/app/[locale]/docs/page.tsx',
    'apps/corporate-web/src/app/[locale]/docs/[docId]/page.tsx',
    'apps/corporate-web/src/app/[locale]/industries/page.tsx',
    'apps/corporate-web/src/app/[locale]/platform/page.tsx',
    'apps/corporate-web/src/app/[locale]/privacy/page.tsx',
    'apps/corporate-web/src/app/[locale]/products/page.tsx',
    'apps/corporate-web/src/app/[locale]/products/[slug]/page.tsx',
    'apps/corporate-web/src/app/[locale]/resources/page.tsx',
    'apps/corporate-web/src/app/[locale]/responsible-disclosure/page.tsx',
    'apps/corporate-web/src/app/[locale]/security/page.tsx',
    'apps/corporate-web/src/app/[locale]/sign-in/page.tsx',
    'apps/corporate-web/src/app/[locale]/solutions/page.tsx',
    'apps/corporate-web/src/app/[locale]/technology/page.tsx',
    'apps/corporate-web/src/app/[locale]/terms/page.tsx',
  ];

  for (const rel of requiredPageFiles) {
    assert.ok(fs.existsSync(path.resolve(ROOT, rel)), `Missing Track A corporate page: ${rel}`);
  }

  // Verify every Zone Z1 public doc in corporate docsReader exists on disk and never exposes restricted runbooks
  const docsReaderSrc = fs.readFileSync(
    path.resolve(ROOT, 'apps/corporate-web/src/lib/docsReader.ts'),
    'utf8',
  );
  const restrictedPaths = new Set(
    listMasterDocsCatalog()
      .filter((d) => d.restricted)
      .map((d) => d.filePath),
  );
  const publicDocPaths = [...docsReaderSrc.matchAll(/relativePath:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.ok(publicDocPaths.length >= 30, `Expected >= 30 Zone Z1 public docs, found ${publicDocPaths.length}`);
  for (const relPath of publicDocPaths) {
    assert.ok(fs.existsSync(path.resolve(ROOT, relPath)), `Missing public doc on disk: ${relPath}`);
    assert.equal(
      restrictedPaths.has(relPath),
      false,
      `Zone Z1 corporate docsReader must NEVER expose restricted document: ${relPath}`,
    );
  }

  const sitemapSource = fs.readFileSync(
    path.resolve(ROOT, 'apps/corporate-web/src/app/sitemap.ts'),
    'utf8',
  );
  for (const route of [
    '/platform',
    '/products',
    '/capabilities',
    '/docs',
    '/resources',
    '/security',
    '/demo',
    '/responsible-disclosure',
    '/sign-in',
  ]) {
    assert.ok(
      sitemapSource.includes(route),
      `Expected corporate route '${route}' to be indexed in apps/corporate-web/src/app/sitemap.ts`,
    );
  }

  const headerSource = fs.readFileSync(
    path.resolve(ROOT, 'apps/corporate-web/src/components/layout/SiteHeader.tsx'),
    'utf8',
  );
  const footerSource = fs.readFileSync(
    path.resolve(ROOT, 'apps/corporate-web/src/components/layout/SiteFooter.tsx'),
    'utf8',
  );
  assert.ok(headerSource.includes('/docs'), 'SiteHeader must link to /docs');
  assert.ok(footerSource.includes('/docs'), 'SiteFooter must link to /docs');
});

test('Track A Console: Four-Eyes Approvals BFF routes and UI workbench enforce CSRF, auth, Zod, and no-store', () => {
  const bffFiles = [
    {
      file: 'apps/console/src/app/api/console/approvals/requests/route.ts',
      upstream: '/api/v1/approvals/requests',
      schema: 'CreateApprovalRequestSchema.safeParse',
    },
    {
      file: 'apps/console/src/app/api/console/approvals/[approvalId]/decide/route.ts',
      upstream: '/decide',
      schema: 'DecideApprovalRequestSchema.safeParse',
    },
    {
      file: 'apps/console/src/app/api/console/approvals/[approvalId]/execute/route.ts',
      upstream: '/execute',
      schema: 'ExecuteApprovalRequestSchema.safeParse',
    },
  ];

  for (const item of bffFiles) {
    const full = path.resolve(ROOT, item.file);
    assert.ok(fs.existsSync(full), `Missing Track A approvals BFF route: ${item.file}`);
    const src = fs.readFileSync(full, 'utf8');
    assert.ok(src.includes('verifyConsoleMutationOrigin(request)'), `${item.file} missing CSRF guard`);
    assert.ok(src.includes('requireConsoleBearer(request)'), `${item.file} missing bearer/session auth`);
    assert.ok(src.includes(item.schema), `${item.file} missing strict Zod validation`);
    assert.ok(src.includes(item.upstream), `${item.file} missing upstream Control Plane route`);
    assert.ok(src.includes('jsonNoStore('), `${item.file} missing Cache-Control: no-store`);
  }

  const consoleAppSrc = fs.readFileSync(
    path.resolve(ROOT, 'apps/console/src/components/ConsoleApp.tsx'),
    'utf8',
  );
  const consoleSectionSrc = fs.readFileSync(
    path.resolve(ROOT, 'apps/console/src/app/[section]/page.tsx'),
    'utf8',
  );
  assert.ok(consoleAppSrc.includes('ApprovalsCenterView'), 'ConsoleApp must render ApprovalsCenterView');
  assert.ok(consoleSectionSrc.includes('"approvals"'), 'Console [section] route must allow approvals');
});
