import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  canRoleAccessPortal,
  formatRoleLabel,
  MODULE_CATALOG,
  NAVIGATION_GROUPS,
  PRIMARY_PORTALS,
  resolvePortalForSection,
} from '../../localization/platformCatalog';

const ROOT = process.cwd();

test('Unified platform defines all 4 primary portals with bilingual labels and default themes', () => {
  assert.equal(PRIMARY_PORTALS.length, 4);
  const byId = new Map(PRIMARY_PORTALS.map((p) => [p.id, p]));

  assert.equal(byId.get('soc')?.defaultTheme, 'dark');
  assert.equal(byId.get('forensics')?.defaultTheme, 'dark');
  assert.equal(byId.get('rules')?.defaultTheme, 'dark');
  assert.equal(byId.get('executive')?.defaultTheme, 'light');

  for (const portal of PRIMARY_PORTALS) {
    assert.ok(portal.nameEn.trim().length > 0, `Missing nameEn for ${portal.id}`);
    assert.ok(portal.nameBn.trim().length > 0, `Missing nameBn for ${portal.id}`);
    assert.ok(portal.missionEn.trim().length > 0, `Missing missionEn for ${portal.id}`);
    assert.ok(portal.missionBn.trim().length > 0, `Missing missionBn for ${portal.id}`);
    assert.ok(portal.sections.includes(portal.defaultSection), `defaultSection not in sections for ${portal.id}`);
  }
});

test('All 14 navigation groups and all 36 console modules (including Agency Self-Service and Platform Admin) are mapped without duplicates', () => {
  assert.equal(NAVIGATION_GROUPS.length, 14);
  const groupIds = new Set(NAVIGATION_GROUPS.map((g) => g.id));
  assert.equal(groupIds.size, 14);

  for (const grp of NAVIGATION_GROUPS) {
    assert.ok(grp.titleEn.trim().length > 0);
    assert.ok(grp.titleBn.trim().length > 0);
  }

  assert.equal(MODULE_CATALOG.length, 36);
  const moduleIds = new Set(MODULE_CATALOG.map((m) => m.id));
  assert.equal(moduleIds.size, 36, 'Duplicate module IDs detected in MODULE_CATALOG');
  assert.ok(moduleIds.has('agency_workspace'), 'Missing agency_workspace module in MODULE_CATALOG');
  assert.ok(moduleIds.has('platform_admin'), 'Missing platform_admin module in MODULE_CATALOG');

  for (const mod of MODULE_CATALOG) {
    assert.ok(groupIds.has(mod.groupId), `Unknown groupId ${mod.groupId} on module ${mod.id}`);
    assert.ok(mod.labelEn.trim().length > 0, `Missing labelEn on ${mod.id}`);
    assert.ok(mod.labelBn.trim().length > 0, `Missing labelBn on ${mod.id}`);
    assert.ok(mod.summaryEn.trim().length > 0, `Missing summaryEn on ${mod.id}`);
    assert.ok(mod.summaryBn.trim().length > 0, `Missing summaryBn on ${mod.id}`);
    assert.equal(resolvePortalForSection(mod.id), mod.portalId);
  }

  // Verify every single module ID is still rendered in EnterpriseConsolePortal.tsx
  const consoleSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/EnterpriseConsolePortal.tsx'),
    'utf8',
  );
  for (const mod of MODULE_CATALOG) {
    assert.ok(
      consoleSrc.includes(`activeSection === '${mod.id}'`),
      `Existing console module '${mod.id}' render branch missing from EnterpriseConsolePortal.tsx`,
    );
  }
});

test('RBAC portal visibility enforces role boundaries and localizes role labels', () => {
  const byId = new Map(PRIMARY_PORTALS.map((p) => [p.id, p]));
  const forensics = byId.get('forensics')!;
  const rules = byId.get('rules')!;
  const executive = byId.get('executive')!;

  assert.equal(canRoleAccessPortal(['CISO_VIEWER'], false, executive), true);
  assert.equal(canRoleAccessPortal(['CISO_VIEWER'], false, forensics), false);
  assert.equal(canRoleAccessPortal(['CISO_VIEWER'], false, rules), false);

  assert.equal(canRoleAccessPortal(['FORENSIC_INVESTIGATOR'], false, forensics), true);
  assert.equal(canRoleAccessPortal(['FORENSIC_INVESTIGATOR'], false, rules), false);

  assert.equal(canRoleAccessPortal(['DETECTION_ENGINEER'], false, rules), true);
  assert.equal(canRoleAccessPortal(['DETECTION_ENGINEER'], false, forensics), false);

  assert.equal(canRoleAccessPortal(['READ_ONLY'], true, forensics), true);
  assert.equal(canRoleAccessPortal(['READ_ONLY'], true, rules), true);

  assert.equal(formatRoleLabel('SOC_ANALYST', false), 'SOC Analyst');
  assert.equal(formatRoleLabel('SOC_ANALYST', true), 'এসওসি অ্যানালিস্ট');
  assert.equal(formatRoleLabel('CISO_VIEWER', false), 'Executive CISO');
  assert.equal(formatRoleLabel('CISO_VIEWER', true), 'এক্সিকিউটিভ সিআইএসও');
});

test('Dual theme engine prevents flicker, uses Tailwind v4 @custom-variant dark, and preserves routes and migrations', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('/theme-init.js'),
    'Missing CSP-safe external pre-paint theme script (/theme-init.js) in index.html',
  );
  const themeInitJs = fs.readFileSync(path.join(ROOT, 'public/theme-init.js'), 'utf8');
  assert.ok(themeInitJs.includes('govshield_theme_mode'), 'Missing pre-paint theme initialization in public/theme-init.js');
  assert.ok(themeInitJs.includes('prefers-color-scheme: dark'), 'Missing system theme detection in public/theme-init.js');
  assert.ok(
    themeInitJs.includes("classList.add('dark')") && themeInitJs.includes("classList.remove('dark')"),
    'Missing pre-paint .dark class management in public/theme-init.js',
  );

  const indexCss = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
  assert.ok(indexCss.includes('@custom-variant dark'), 'Missing Tailwind v4 @custom-variant dark in src/index.css');
  for (const token of ['--background:', '--surface:', '--text-primary:', '--border-subtle:', '--status-success:', '--chart-grid:']) {
    assert.ok(indexCss.includes(token), `Missing unified semantic CSS token ${token} in src/index.css`);
  }
  const cssBeforeReducedMotion = indexCss.split('@media (prefers-reduced-motion: reduce)')[0] || indexCss;
  assert.ok(!cssBeforeReducedMotion.includes('!important'), 'Avoid !important override hacks in theme CSS');

  const primitivesSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/ui/PlatformPrimitives.tsx'),
    'utf8',
  );
  for (const symbol of ['ModalDialog', 'WorkflowGuidanceBanner', 'ThemeModeSegmentedControl', 'useChartTheme']) {
    assert.ok(primitivesSrc.includes(symbol), `Missing unified primitive ${symbol} in PlatformPrimitives.tsx`);
  }

  const appTsx = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(appTsx.includes('<ThemeProvider>'), 'ThemeProvider must wrap App');
  for (const routeToken of ['/bn', '/en', '/console', '/command', '/docs', '/privacy', '/terms']) {
    assert.ok(appTsx.includes(`'${routeToken}'`), `Existing route ${routeToken} must be preserved in src/App.tsx`);
  }

  const commandPortal = fs.readFileSync(path.join(ROOT, 'src/components/CommandPortal.tsx'), 'utf8');
  assert.ok(
    commandPortal.includes('COMMAND_THEME_STORAGE_KEY'),
    'CommandPortal must preserve its own dedicated persisted theme preference',
  );

  const consoleSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/console/EnterpriseConsolePortal.tsx'),
    'utf8',
  );
  assert.ok(consoleSrc.includes('SovereignAuthGate'), 'EnterpriseConsolePortal must preserve SovereignAuthGate');
  assert.ok(consoleSrc.includes('fetchVerifiedSession'), 'EnterpriseConsolePortal must preserve server session verification');

  // Verify PostgreSQL migrations 001–013 remain intact
  const migrationsDir = path.join(ROOT, 'database/migrations');
  const migrationFiles = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  for (let i = 1; i <= 13; i += 1) {
    const prefix = String(i).padStart(3, '0') + '_';
    assert.ok(
      migrationFiles.some((f) => f.startsWith(prefix)),
      `Migration ${prefix}*.sql must remain intact`,
    );
  }
});
