import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  assert.equal(full.length, 6, `Invalid hex color: ${hex}`);
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function extractCssThemeTokens(cssContent: string, theme: 'dark' | 'light'): Record<string, string> {
  const blockPattern =
    theme === 'dark'
      ? /:root,\s*\n?\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/m
      : /\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/m;
  const match = cssContent.match(blockPattern);
  assert.ok(match, `Could not locate ${theme} theme token block`);
  const tokens: Record<string, string> = {};
  const propRegex = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g;
  let propMatch: RegExpExecArray | null;
  while ((propMatch = propRegex.exec(match[1])) !== null) {
    tokens[propMatch[1]] = propMatch[2];
  }
  return tokens;
}

function collectTsxFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

test('WCAG 2.1 AA contrast ratios (>= 4.5:1) hold mathematically across Dark and Light tokens in all 3 frontend apps', () => {
  const cssFiles = [
    'src/index.css',
    'apps/console/src/app/globals.css',
    'apps/corporate-web/src/app/globals.css',
  ];

  for (const relPath of cssFiles) {
    const css = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    for (const theme of ['dark', 'light'] as const) {
      const tokens = extractCssThemeTokens(css, theme);

      const pairs: Array<[string, string, number]> = [
        ['--text-primary', '--background', 7.0],
        ['--text-primary', '--surface', 7.0],
        ['--text-primary', '--surface-elevated', 7.0],
        ['--text-secondary', '--background', 4.5],
        ['--text-secondary', '--surface', 4.5],
        ['--text-muted', '--background', 4.5],
        ['--text-muted', '--surface', 4.5],
        ['--text-muted', '--surface-elevated', 4.5],
        ['--accent-primary-fg', '--accent-primary', 4.5],
        ['--accent-primary-fg', '--accent-primary-hover', 4.5],
      ];

      for (const [fgKey, bgKey, minRatio] of pairs) {
        assert.ok(tokens[fgKey], `Missing ${fgKey} in ${relPath} (${theme})`);
        assert.ok(tokens[bgKey], `Missing ${bgKey} in ${relPath} (${theme})`);
        const ratio = contrastRatio(tokens[fgKey], tokens[bgKey]);
        assert.ok(
          ratio >= minRatio,
          `Contrast failure in ${relPath} [${theme}]: ${fgKey} (${tokens[fgKey]}) on ${bgKey} (${tokens[bgKey]}) = ${ratio.toFixed(2)}:1 (expected >= ${minRatio}:1)`,
        );
      }
    }
  }
});

test('All 3 frontend apps unify theme persistence on govshield_theme_mode with pre-paint zero-FOUC initialization', () => {
  const initScripts = [
    'public/theme-init.js',
    'apps/console/public/theme-init.js',
    'apps/corporate-web/public/theme-init.js',
  ];
  for (const rel of initScripts) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes('govshield_theme_mode'), `${rel} must read canonical govshield_theme_mode key`);
    assert.ok(
      src.includes('data-theme') || src.includes('dataset.theme'),
      `${rel} must apply data-theme / dataset.theme pre-paint`,
    );
  }

  for (const layoutRel of [
    'apps/console/src/app/layout.tsx',
    'apps/corporate-web/src/app/layout.tsx',
  ]) {
    const layout = fs.readFileSync(path.join(ROOT, layoutRel), 'utf8');
    assert.ok(layout.includes('suppressHydrationWarning'), `${layoutRel} must set suppressHydrationWarning`);
    assert.ok(layout.includes('/theme-init.js'), `${layoutRel} must load /theme-init.js pre-paint`);
    assert.ok(layout.includes('viewportFit'), `${layoutRel} must export viewport with viewportFit`);
    assert.ok(layout.includes('min-h-dvh'), `${layoutRel} must use dynamic viewport height min-h-dvh`);
  }

  const themeSyncConsumers = [
    'src/context/ThemeContext.tsx',
    'src/components/CommandPortal.tsx',
    'apps/console/src/components/ConsoleShell.tsx',
    'apps/corporate-web/src/components/layout/SiteHeader.tsx',
  ];
  for (const rel of themeSyncConsumers) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes('govshield_theme_mode'), `${rel} must read/write canonical govshield_theme_mode`);
  }
});

test('Safe-area insets, viewport-fit=cover, overflow-x: clip, and iOS 16px anti-zoom guardrails exist across all 3 apps', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('viewport-fit=cover'), 'index.html viewport meta must include viewport-fit=cover');

  for (const cssRel of [
    'src/index.css',
    'apps/console/src/app/globals.css',
    'apps/corporate-web/src/app/globals.css',
  ]) {
    const css = fs.readFileSync(path.join(ROOT, cssRel), 'utf8');
    assert.ok(css.includes('overflow-x: clip'), `${cssRel} must apply overflow-x: clip on html/body`);
    assert.ok(css.includes('max(16px, 1rem)'), `${cssRel} must enforce >=16px mobile input font-size to prevent iOS Safari auto-zoom`);
    assert.ok(css.includes('env(safe-area-inset-top'), `${cssRel} must define .gs-safe-top safe-area inset`);
    assert.ok(css.includes('env(safe-area-inset-bottom'), `${cssRel} must define .gs-safe-bottom safe-area inset`);
  }
});

test('All mobile navigation drawers and popovers wire useFocusTrap with role="dialog" and aria-modal="true"', () => {
  for (const hookRel of [
    'src/hooks/useFocusTrap.ts',
    'apps/console/src/hooks/useFocusTrap.ts',
    'apps/corporate-web/src/hooks/useFocusTrap.ts',
  ]) {
    const hookSrc = fs.readFileSync(path.join(ROOT, hookRel), 'utf8');
    assert.ok(
      /['"]Escape['"]/.test(hookSrc),
      `${hookRel} must handle Escape key dismissal`,
    );
    assert.ok(
      /['"]Tab['"]/.test(hookSrc) && hookSrc.includes('shiftKey'),
      `${hookRel} must trap Tab/Shift+Tab focus cycling`,
    );
  }

  const dialogSurfaces = [
    'src/components/console/EnterpriseConsolePortal.tsx',
    'src/components/CommandPortal.tsx',
    'src/site/components/SiteLayout.tsx',
    'src/components/docs/HelpCenterPortal.tsx',
    'src/components/console/NotificationCenterPopover.tsx',
    'apps/console/src/components/ConsoleShell.tsx',
    'apps/corporate-web/src/components/layout/SiteHeader.tsx',
  ];

  for (const rel of dialogSurfaces) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(/useFocusTrap(?:<[^>]+>)?\(/.test(src), `${rel} must invoke useFocusTrap`);
    assert.ok(src.includes('role="dialog"'), `${rel} must set role="dialog" on drawer/popover surface`);
    assert.ok(src.includes('aria-modal="true"'), `${rel} must set aria-modal="true" on drawer/popover surface`);
  }

  const notifSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/NotificationCenterPopover.tsx'),
    'utf8',
  );
  assert.ok(
    notifSrc.includes('fixed inset-x-3'),
    'NotificationCenterPopover must render a viewport-safe mobile sheet to avoid 320px-430px clipping',
  );
});

test('Zero clickable <tr onClick> table rows exist without keyboard operability (tabIndex and onKeyDown)', () => {
  const roots = [
    path.join(ROOT, 'src'),
    path.join(ROOT, 'apps/console/src'),
    path.join(ROOT, 'apps/corporate-web/src'),
  ];

  const violations: string[] = [];
  for (const rootDir of roots) {
    for (const filePath of collectTsxFiles(rootDir)) {
      const content = fs.readFileSync(filePath, 'utf8');
      let idx = 0;
      while ((idx = content.indexOf('<tr', idx)) !== -1) {
        const nextChar = content[idx + 3];
        if (nextChar && !/[\s>]/.test(nextChar)) {
          idx += 3;
          continue;
        }
        // Scan balanced JSX tag end '>' ignoring '=>' inside { ... }
        let pos = idx + 3;
        let braceDepth = 0;
        let inQuote: string | null = null;
        while (pos < content.length) {
          const ch = content[pos];
          if (inQuote) {
            if (ch === inQuote && content[pos - 1] !== '\\') inQuote = null;
          } else if (ch === '"' || ch === "'" || ch === '`') {
            inQuote = ch;
          } else if (ch === '{') {
            braceDepth += 1;
          } else if (ch === '}') {
            braceDepth = Math.max(0, braceDepth - 1);
          } else if (ch === '>' && braceDepth === 0) {
            break;
          }
          pos += 1;
        }
        const tag = content.slice(idx, pos + 1);
        if (tag.includes('onClick=')) {
          if (!tag.includes('onKeyDown=') || !tag.includes('tabIndex=')) {
            const line = content.slice(0, idx).split('\n').length;
            violations.push(`${path.relative(ROOT, filePath)}:${line}`);
          }
        }
        idx = pos + 1;
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found clickable <tr onClick> rows missing keyboard handlers (tabIndex + onKeyDown): ${violations.join(', ')}`,
  );
});

test('Responsive mobile card fallbacks, tablet icon rails, and migrations 001-016 are intact', () => {
  const primitives = fs.readFileSync(path.join(ROOT, 'src/components/ui/PlatformPrimitives.tsx'), 'utf8');
  assert.ok(primitives.includes('md:hidden') && primitives.includes('hidden md:block'), 'DataTable must provide mobile card fallback alongside md+ table');

  const overview = fs.readFileSync(path.join(ROOT, 'src/components/OverviewView.tsx'), 'utf8');
  assert.ok(overview.includes('md:hidden') && overview.includes('hidden md:block'), 'OverviewView roadmap must provide mobile stacked milestone cards alongside md+ Gantt');

  const alertsWb = fs.readFileSync(path.join(ROOT, 'apps/console/src/components/AlertsWorkbench.tsx'), 'utf8');
  assert.ok(alertsWb.includes('md:hidden') && alertsWb.includes('hidden md:block'), 'AlertsWorkbench must provide mobile alert cards alongside md+ table');
  assert.ok(alertsWb.includes('lg:grid-cols-12'), 'AlertsWorkbench split-view must activate on lg tablets (1024px+)');
  for (const legacyHex of ['bg-[#111827]', 'bg-[#0D1426]', 'bg-[#0A0F1E]']) {
    assert.ok(!alertsWb.includes(legacyHex), `AlertsWorkbench must use semantic CSS tokens instead of hardcoded ${legacyHex}`);
  }

  for (const shellRel of [
    'apps/console/src/components/ConsoleShell.tsx',
    'src/components/console/EnterpriseConsolePortal.tsx',
    'src/components/CommandPortal.tsx',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, shellRel), 'utf8');
    assert.ok(src.includes('w-16'), `${shellRel} must provide a tablet md:w-16 adaptive icon rail`);
  }

  const migrationsDir = path.join(ROOT, 'database/migrations');
  const migrationFiles = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  for (let i = 1; i <= 16; i += 1) {
    const prefix = String(i).padStart(3, '0') + '_';
    assert.ok(
      migrationFiles.some((f) => f.startsWith(prefix)),
      `Historical migration ${prefix}*.sql must remain untouched`,
    );
  }
});
