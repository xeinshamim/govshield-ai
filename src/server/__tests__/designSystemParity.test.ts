import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  assert.equal(clean.length, 6, `Expected 6-digit hex color, got "${hex}"`);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const linear = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(parseHexToRgb(hexA));
  const l2 = relativeLuminance(parseHexToRgb(hexB));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function extractCssVar(block: string, varName: string): string {
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = block.match(new RegExp(`${escaped}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  assert.ok(match, `Expected hex value for ${varName}`);
  return match[1];
}

test('CSS token parity across root SPA, apps/console, and apps/corporate-web', () => {
  const stylesheets = [
    'src/index.css',
    'apps/console/src/app/globals.css',
    'apps/corporate-web/src/app/globals.css',
  ];

  const requiredTokens = [
    '--background:',
    '--surface:',
    '--surface-secondary:',
    '--surface-elevated:',
    '--border-subtle:',
    '--border-default:',
    '--border-strong:',
    '--text-primary:',
    '--text-secondary:',
    '--text-muted:',
    '--accent-primary:',
    '--accent-primary-hover:',
    '--accent-primary-fg:',
    '--status-success:',
    '--status-warning:',
    '--status-high:',
    '--status-danger:',
    '--status-info:',
    '--radius-sm:',
    '--radius-md:',
    '--radius-lg:',
    '--shadow-surface:',
    '--duration-fast:',
    '--duration-base:',
    '--ease-standard:',
    '--code-bg:',
    '--code-fg:',
    '--chart-grid:',
    '--chart-axis:',
  ];

  const requiredUtilities = [
    'html[lang="bn"]',
    '.gs-skip-link',
    '.gs-card-elevated',
    '.gs-dark-terminal',
    'prefers-reduced-motion: reduce',
    'forced-colors: active',
  ];

  for (const rel of stylesheets) {
    const css = readFile(rel);
    for (const token of requiredTokens) {
      assert.ok(css.includes(token), `${rel} is missing canonical token ${token}`);
    }
    for (const util of requiredUtilities) {
      assert.ok(css.includes(util), `${rel} is missing required utility/media rule ${util}`);
    }
    assert.ok(
      css.includes('[data-theme="light"]'),
      `${rel} must define native [data-theme="light"] tokens`,
    );
  }
});

test('WCAG 2.2 AA contrast ratio verification (>= 4.5:1) for canonical Dark & Light token pairs', () => {
  const css = readFile('src/index.css');
  const lightStart = css.indexOf('[data-theme="light"]');
  assert.ok(lightStart > 0, 'Expected [data-theme="light"] block in src/index.css');

  const darkBlock = css.slice(0, lightStart);
  const lightBlock = css.slice(lightStart, css.indexOf('}', lightStart) + 1);

  const checkBlock = (label: string, block: string) => {
    const bg = extractCssVar(block, '--background');
    const surface = extractCssVar(block, '--surface');
    const textPrimary = extractCssVar(block, '--text-primary');
    const textSecondary = extractCssVar(block, '--text-secondary');
    const textMuted = extractCssVar(block, '--text-muted');
    const accentPrimary = extractCssVar(block, '--accent-primary');
    const accentFg = extractCssVar(block, '--accent-primary-fg');
    const statusSuccess = extractCssVar(block, '--status-success');
    const statusWarning = extractCssVar(block, '--status-warning');
    const statusHigh = extractCssVar(block, '--status-high');
    const statusDanger = extractCssVar(block, '--status-danger');
    const statusInfo = extractCssVar(block, '--status-info');

    const pairs: Array<[string, string, string, number]> = [
      ['text-primary on background', textPrimary, bg, 4.5],
      ['text-primary on surface', textPrimary, surface, 4.5],
      ['text-secondary on background', textSecondary, bg, 4.5],
      ['text-secondary on surface', textSecondary, surface, 4.5],
      ['text-muted on surface', textMuted, surface, 4.5],
      ['accent-primary-fg on accent-primary', accentFg, accentPrimary, 4.5],
      ['status-success on surface', statusSuccess, surface, 4.5],
      ['status-warning on surface', statusWarning, surface, 4.5],
      ['status-high on surface', statusHigh, surface, 4.5],
      ['status-danger on surface', statusDanger, surface, 4.5],
      ['status-info on surface', statusInfo, surface, 4.5],
    ];

    for (const [name, fg, bgHex, minRatio] of pairs) {
      const ratio = contrastRatio(fg, bgHex);
      assert.ok(
        ratio >= minRatio,
        `[${label}] ${name} (${fg} on ${bgHex}) contrast ${ratio.toFixed(2)}:1 < ${minRatio}:1`,
      );
    }
  };

  checkBlock('dark', darkBlock);
  checkBlock('light', lightBlock);
});

test('Dialog primitives enforce unique useId() ARIA bindings with zero static ID collisions', () => {
  const primitives = readFile('src/components/ui/PlatformPrimitives.tsx');
  const securityDialogs = readFile('src/components/ui/SecurityDialogs.tsx');
  const consolePrimitives = readFile('apps/console/src/components/ui/ConsolePrimitives.tsx');

  for (const [file, content] of [
    ['src/components/ui/PlatformPrimitives.tsx', primitives],
    ['src/components/ui/SecurityDialogs.tsx', securityDialogs],
    ['apps/console/src/components/ui/ConsolePrimitives.tsx', consolePrimitives],
  ] as const) {
    assert.ok(content.includes('useId('), `${file} must use React useId() for modal ARIA IDs`);
    assert.ok(
      !content.includes('id="gs-modal-dialog-title"'),
      `${file} must not hardcode static id="gs-modal-dialog-title"`,
    );
    assert.ok(
      !content.includes('id="gs-confirm-title"'),
      `${file} must not hardcode static id="gs-confirm-title"`,
    );
    assert.ok(
      !content.includes('id="gs-reauth-title"'),
      `${file} must not hardcode static id="gs-reauth-title"`,
    );
  }
});

test('Migrated surfaces contain zero hardcoded dark-only hex slabs or decorative border-l stripes', () => {
  const migratedFiles = [
    'src/components/FinanceHiringView.tsx',
    'apps/corporate-web/src/components/ui/SurfaceCard.tsx',
    'apps/console/src/components/PlatformAdminView.tsx',
    'apps/console/src/components/AgencyWorkspaceView.tsx',
    'apps/console/src/components/AlertsWorkbench.tsx',
    'src/site/pages/HomePage.tsx',
    'src/site/pages/PlatformPage.tsx',
    'src/site/pages/SolutionsPage.tsx',
    'src/site/pages/ProductsPage.tsx',
    'src/site/pages/CapabilitiesPage.tsx',
    'src/site/pages/TechnologyPage.tsx',
    'src/site/pages/IndustriesPage.tsx',
    'src/site/pages/ResourcesPage.tsx',
    'src/site/pages/SecurityCompanyContactPages.tsx',
    'src/site/pages/DemoDisclosureSignInPages.tsx',
  ];

  const forbiddenDarkHex = /bg-\[#(?:080C14|111827|111B2E|0B1120|0F172A)\]/;
  for (const rel of migratedFiles) {
    const content = readFile(rel);
    assert.ok(
      !forbiddenDarkHex.test(content),
      `${rel} must not contain hardcoded dark-only background hex classes`,
    );
  }

  const alertsWorkbench = readFile('apps/console/src/components/AlertsWorkbench.tsx');
  assert.ok(
    !/\bborder-l-[24]\b/.test(alertsWorkbench),
    'AlertsWorkbench must not use decorative border-l-2/border-l-4 stripes',
  );
  assert.ok(
    !alertsWorkbench.includes('animate-pulse'),
    'AlertsWorkbench must use ConsoleLoadingSkeleton instead of raw animate-pulse divs',
  );
});

test('Portal differentiation & 3-column Docs architecture invariants hold', () => {
  const banner = readFile('src/components/console/PortalWorkspaceBanner.tsx');
  assert.ok(
    banner.includes('density={portalDensity}') && banner.includes("'compact'") && banner.includes("'executive'"),
    'PortalWorkspaceBanner must apply distinct compact (SOC) and executive (CISO) densities',
  );
  assert.ok(
    banner.includes('Verified Cryptographic Evidence') && banner.includes('AI Hypothesis & Human Sign-Off Boundary'),
    'PortalWorkspaceBanner must render Forensics custody vs AI hypothesis boundary strip',
  );
  assert.ok(
    banner.includes('Detection Gate:'),
    'PortalWorkspaceBanner must render Rules 3-step Detection Gate bar',
  );

  const docs = readFile('src/components/docs/HelpCenterPortal.tsx');
  assert.ok(
    docs.includes('xl:col-span-3') && docs.includes('max-w-[72ch]'),
    'HelpCenterPortal must render a 3-column desktop reading workstation with 72ch prose measure',
  );

  const assurance = readFile('src/components/console/AssuranceEvidencePanel.tsx');
  assert.ok(
    assurance.includes('DataTable'),
    'AssuranceEvidencePanel must use canonical DataTable for ISO/SOC2/VAPT controls',
  );
});

test('Repository-wide UI deep sweep enforces >=12px typography floor, zero animate-pulse, and zero hardcoded hex classes across all TSX surfaces', () => {
  const roots = ['src', 'apps/console/src', 'apps/corporate-web/src'];
  const tsxFiles: string[] = [];

  const walk = (dir: string) => {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) return;
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const rel = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === '__tests__' || ent.name === 'node_modules') continue;
        walk(rel);
      } else if (ent.isFile() && ent.name.endsWith('.tsx')) {
        tsxFiles.push(rel);
      }
    }
  };

  for (const r of roots) walk(r);
  assert.ok(tsxFiles.length > 50, `Expected >50 TSX files across all 3 apps, found ${tsxFiles.length}`);

  const microTextRe = /(?<![a-zA-Z0-9-])text-\[(?:8|9|10|11)px\]/;
  const hardcodedHexClassRe = /\b(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\]/;

  const microTextViolations: string[] = [];
  const pulseViolations: string[] = [];
  const hexViolations: string[] = [];

  for (const rel of tsxFiles) {
    const content = readFile(rel);
    if (microTextRe.test(content)) microTextViolations.push(rel);
    if (content.includes('animate-pulse')) pulseViolations.push(rel);
    if (hardcodedHexClassRe.test(content)) hexViolations.push(rel);
  }

  assert.deepEqual(
    microTextViolations,
    [],
    `Sub-12px micro-text classes found in: ${microTextViolations.join(', ')}`,
  );
  assert.deepEqual(
    pulseViolations,
    [],
    `Raw animate-pulse classes found in: ${pulseViolations.join(', ')}`,
  );
  assert.deepEqual(
    hexViolations,
    [],
    `Hardcoded hex utility classes found in: ${hexViolations.join(', ')}`,
  );
});

