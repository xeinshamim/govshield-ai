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

test('Semantic status and accent button foreground tokens meet WCAG AA (>= 4.5:1) in dark and light themes', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
  for (const theme of ['dark', 'light'] as const) {
    const tokens = extractCssThemeTokens(css, theme);
    const pairs: Array<[string, string]> = [
      ['--accent-primary-fg', '--accent-primary'],
      ['--status-success-fg', '--status-success'],
      ['--status-warning-fg', '--status-warning'],
      ['--status-danger-fg', '--status-danger'],
    ];
    for (const [fgKey, bgKey] of pairs) {
      assert.ok(tokens[fgKey], `Missing ${fgKey} in src/index.css (${theme})`);
      assert.ok(tokens[bgKey], `Missing ${bgKey} in src/index.css (${theme})`);
      const ratio = contrastRatio(tokens[fgKey], tokens[bgKey]);
      assert.ok(
        ratio >= 4.5,
        `WCAG AA contrast violation in src/index.css [${theme}]: ${fgKey} (${tokens[fgKey]}) on ${bgKey} (${tokens[bgKey]}) = ${ratio.toFixed(2)}:1`,
      );
    }
  }
});

test('Zero low-contrast text-white on bright semantic fills and zero undefined --accent-secondary tokens remain in SPA & Console UI', () => {
  const roots = [path.join(ROOT, 'src'), path.join(ROOT, 'apps/console/src')];
  const lowContrastRegex =
    /className=(?:["'`]|{[`"'])[^"'`}]*(?:bg-\[var\(--(?:accent-(?:primary|secondary)|status-[a-z]+)\)\][^"'`}]*text-white|bg-(?:emerald|rose|amber)-600[^"'`}]*text-white)/;
  const violations: string[] = [];
  const undefinedTokenViolations: string[] = [];

  for (const rootDir of roots) {
    for (const filePath of collectTsxFiles(rootDir)) {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n');
      lines.forEach((line, idx) => {
        if (lowContrastRegex.test(line)) {
          violations.push(`${path.relative(ROOT, filePath)}:${idx + 1}`);
        }
        if (line.includes('--accent-secondary')) {
          undefinedTokenViolations.push(`${path.relative(ROOT, filePath)}:${idx + 1}`);
        }
      });
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found low-contrast text-white on semantic/600 fills: ${violations.join(', ')}`,
  );
  assert.deepEqual(
    undefinedTokenViolations,
    [],
    `Found undefined --accent-secondary token references: ${undefinedTokenViolations.join(', ')}`,
  );
});

test('All <th> table headers across SPA and Console specify an explicit scope attribute', () => {
  const roots = [path.join(ROOT, 'src'), path.join(ROOT, 'apps/console/src')];
  const missingScope: string[] = [];

  for (const rootDir of roots) {
    for (const filePath of collectTsxFiles(rootDir)) {
      const content = fs.readFileSync(filePath, 'utf8');
      let idx = 0;
      while ((idx = content.indexOf('<th', idx)) !== -1) {
        const nextChar = content[idx + 3];
        if (nextChar && !/[\s>]/.test(nextChar)) {
          idx += 3;
          continue;
        }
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
        if (!/\bscope\s*=/.test(tag)) {
          const line = content.slice(0, idx).split('\n').length;
          missingScope.push(`${path.relative(ROOT, filePath)}:${line}`);
        }
        idx = pos + 1;
      }
    }
  }

  assert.deepEqual(
    missingScope,
    [],
    `Found <th> elements missing scope attribute: ${missingScope.join(', ')}`,
  );
});

test('Multi-SIEM Transpiler and Platform Admin Session Revocation enforce confirmation and MFA step-up controls', () => {
  const transpilerPanel = fs.readFileSync(
    path.join(ROOT, 'src/components/detections/MultiSiemTranspilerPanel.tsx'),
    'utf8',
  );
  assert.ok(transpilerPanel.includes('ConfirmationDialog'), 'MultiSiemTranspilerPanel must import/render ConfirmationDialog');
  assert.ok(transpilerPanel.includes('ReauthenticationDialog'), 'MultiSiemTranspilerPanel must import/render ReauthenticationDialog');
  assert.ok(transpilerPanel.includes('TRANSPILER_DEPLOY'), 'MultiSiemTranspilerPanel must pass TRANSPILER_DEPLOY action context');

  const transpilerClient = fs.readFileSync(
    path.join(ROOT, 'src/lib/transpilationClient.ts'),
    'utf8',
  );
  assert.ok(
    transpilerClient.includes('X-GovShield-MFA-Assertion'),
    'transpilationClient must forward X-GovShield-MFA-Assertion header during deploy',
  );

  const adminWorkspace = fs.readFileSync(
    path.join(ROOT, 'src/components/console/PlatformAdminWorkspace.tsx'),
    'utf8',
  );
  assert.ok(adminWorkspace.includes('ConfirmationDialog'), 'PlatformAdminWorkspace must use ConfirmationDialog');
  assert.ok(adminWorkspace.includes('confirmLogoutAllOpen'), 'PlatformAdminWorkspace must gate Logout All Devices with confirmLogoutAllOpen');
});

test('AssuranceEvidencePanel uses accessible ModalDialog, ARIA tablist/tab semantics, and labeled peer-review textarea', () => {
  const panel = fs.readFileSync(
    path.join(ROOT, 'src/components/console/AssuranceEvidencePanel.tsx'),
    'utf8',
  );
  assert.ok(panel.includes('<ModalDialog'), 'AssuranceEvidencePanel must use accessible ModalDialog');
  assert.ok(panel.includes('role="tablist"') && panel.includes('role="tab"'), 'AssuranceEvidencePanel must expose ARIA tablist/tab roles');
  assert.ok(panel.includes('aria-selected='), 'AssuranceEvidencePanel tabs must declare aria-selected');
  assert.ok(
    /aria-label=.*peer|Peer Review/i.test(panel),
    'AssuranceEvidencePanel peer-review textarea must have an accessible aria-label',
  );
  assert.ok(
    !/fixed inset-0 z-50[^"\n]*bg-black\/60/.test(panel),
    'AssuranceEvidencePanel must not retain un-trapped raw z-50 bg-black/60 modal overlays',
  );
});

test('Firebase error sanitizer redacts PII and portals enforce idle session monitoring, cross-tab sync, and CSP nonces', () => {
  const firebaseSrc = fs.readFileSync(path.join(ROOT, 'src/lib/firebase.ts'), 'utf8');
  assert.ok(firebaseSrc.includes('broadcastSessionSync'), 'firebase.ts must broadcast cross-tab session events');
  assert.ok(firebaseSrc.includes("broadcastSessionSync('revoked'"), 'firebase.ts must broadcast revoked session sync events');
  assert.ok(
    !/email\s*:\s*auth\.currentUser\?\.email/.test(firebaseSrc) &&
      !/providerInfo\s*:/.test(firebaseSrc),
    'handleFirestoreError must redact user email and providerInfo from thrown diagnostic errors',
  );

  for (const portalRel of [
    'src/components/console/EnterpriseConsolePortal.tsx',
    'src/components/CommandPortal.tsx',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, portalRel), 'utf8');
    assert.ok(src.includes('subscribeCrossTabSessionSync'), `${portalRel} must subscribe to cross-tab session sync`);
    assert.ok(src.includes('useIdleSessionMonitor'), `${portalRel} must enforce useIdleSessionMonitor`);
    assert.ok(src.includes('SessionExpiryDialog'), `${portalRel} must render SessionExpiryDialog`);
  }

  const consoleLayout = fs.readFileSync(path.join(ROOT, 'apps/console/src/app/layout.tsx'), 'utf8');
  assert.ok(/dynamic\s*=\s*['"]force-dynamic['"]/.test(consoleLayout), 'Next.js console root layout must declare force-dynamic for nonce SSR');
  assert.ok(consoleLayout.includes('x-nonce'), 'Next.js console root layout must read x-nonce header');
});
