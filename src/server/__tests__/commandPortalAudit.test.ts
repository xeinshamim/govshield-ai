import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMMAND_NAV_GROUPS,
  COMMAND_PORTAL_MODULES,
  COMMAND_THEME_STORAGE_KEY,
  resolveCommandInitialTab,
  VALID_COMMAND_TABS,
} from '../../localization/commandPortalCatalog';

const ROOT = process.cwd();

test('Command Portal preserves all 19 existing module IDs across 3 Z4 governance groups without duplicates', () => {
  assert.equal(COMMAND_NAV_GROUPS.length, 3);
  assert.equal(COMMAND_PORTAL_MODULES.length, 19);
  assert.equal(VALID_COMMAND_TABS.size, 19);

  const expectedLegacyKeys = [
    'foundation',
    'registry',
    'siem',
    'detections',
    'forensic_custody',
    'intel_vuln',
    'soar_approvals',
    'sector_modules',
    'backup',
    'logs',
    'finops',
    'comms',
    'roadmap',
    'phases',
    'risks',
    'overview',
    'gates',
    'finance',
    'forensics',
  ];

  for (const key of expectedLegacyKeys) {
    assert.ok(VALID_COMMAND_TABS.has(key), `Missing existing Command Portal module ID: ${key}`);
  }

  const groupIds = new Set(COMMAND_NAV_GROUPS.map((g) => g.id));
  for (const mod of COMMAND_PORTAL_MODULES) {
    assert.ok(groupIds.has(mod.groupId), `Invalid groupId on ${mod.key}`);
    assert.ok(mod.labelEn.trim().length > 0, `Missing labelEn on ${mod.key}`);
    assert.ok(mod.labelBn.trim().length > 0, `Missing labelBn on ${mod.key}`);
    assert.ok(mod.summaryEn.trim().length > 0, `Missing summaryEn on ${mod.key}`);
    assert.ok(mod.summaryBn.trim().length > 0, `Missing summaryBn on ${mod.key}`);
    assert.ok(mod.apiBacking.trim().length > 0, `Missing apiBacking on ${mod.key}`);
  }

  assert.equal(resolveCommandInitialTab('soar_approvals'), 'soar_approvals');
  assert.equal(resolveCommandInitialTab('backup'), 'backup');
  assert.equal(resolveCommandInitialTab('unknown_tab'), 'overview');

  const commandSrc = fs.readFileSync(path.join(ROOT, 'src/components/CommandPortal.tsx'), 'utf8');
  for (const key of expectedLegacyKeys) {
    assert.ok(
      commandSrc.includes(`activeTab === '${key}'`),
      `Existing Command Portal render branch '${key}' missing from CommandPortal.tsx`,
    );
  }
});

test('Command Portal maintains separate Z4 shell, dedicated theme preference, server verification, and zero fabricated telemetry', () => {
  const commandSrc = fs.readFileSync(path.join(ROOT, 'src/components/CommandPortal.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');

  // Separate route boundary from /console
  assert.ok(appSrc.includes("clean === '/command'"), '/command route must be preserved separately in App.tsx');
  assert.ok(appSrc.includes("clean === '/console'"), '/console route must remain separate from /command');

  // Dedicated theme preference isolated from /console auto-switching
  assert.equal(COMMAND_THEME_STORAGE_KEY, 'govshield_command_theme_mode');
  assert.ok(commandSrc.includes('COMMAND_THEME_STORAGE_KEY'));

  // Zero fabricated DEFCON status
  assert.ok(!commandSrc.includes('DEFCON 4'), 'CommandPortal must not display fabricated DEFCON status');

  // Privileged Z4 boundary, server session verification, agency scoping, and confirmation dialog
  assert.ok(commandSrc.includes('Z4-Privileged-Management'));
  assert.ok(commandSrc.includes('SovereignAuthGate'));
  assert.ok(commandSrc.includes('fetchVerifiedSession'));
  assert.ok(commandSrc.includes('listAccessibleTenants'));
  assert.ok(commandSrc.includes('fetchExecutiveSummary'));
  assert.ok(commandSrc.includes('ConfirmationDialog'));
  assert.ok(commandSrc.includes('/api/health'));
  assert.ok(commandSrc.includes('/api/v1/events/stream?once=true'));
});

test('Backend privileged Command Portal routes enforce server-side auth, admin RBAC, and MFA step-up', () => {
  const routerSrc = fs.readFileSync(path.join(ROOT, 'src/server/v1Router.ts'), 'utf8');

  // Verify privileged backup creation enforces auth + MFA step-up + tenant role authorization
  const backupPostIdx = routerSrc.indexOf("'/operations/backups',\n  requireVerifiedAuth,\n  requirePrivilegedMfa");
  assert.ok(backupPostIdx > 0, 'POST /operations/backups must enforce requireVerifiedAuth and requirePrivilegedMfa');

  // Verify role grant/revoke & break-glass enforce auth + platform admin + MFA step-up
  assert.ok(
    routerSrc.includes("'/admin/roles/grant',\n  requireVerifiedAuth,\n  requirePlatformAdmin,\n  requirePrivilegedMfa"),
    'POST /admin/roles/grant must enforce auth + platform admin + MFA',
  );
  assert.ok(
    routerSrc.includes("'/admin/roles/revoke',\n  requireVerifiedAuth,\n  requirePlatformAdmin,\n  requirePrivilegedMfa"),
    'POST /admin/roles/revoke must enforce auth + platform admin + MFA',
  );
  assert.ok(
    routerSrc.includes("'/admin/break-glass',\n  requireVerifiedAuth,\n  requirePlatformAdmin,\n  requirePrivilegedMfa"),
    'POST /admin/break-glass must enforce auth + platform admin + MFA',
  );
});

test('Firestore tenant scoping avoids unauthorized auditEvents queries and preserves owner fallback in rules', () => {
  const commandSrc = fs.readFileSync(path.join(ROOT, 'src/components/CommandPortal.tsx'), 'utf8');
  const logsSrc = fs.readFileSync(path.join(ROOT, 'src/components/operations/UnifiedPlatformLogsPanel.tsx'), 'utf8');
  const foundationSrc = fs.readFileSync(path.join(ROOT, 'src/lib/foundationStore.ts'), 'utf8');
  const rulesSrc = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');

  assert.ok(
    commandSrc.includes('<UnifiedPlatformLogsPanel locale={language} tenantId={selectedTenantId} />'),
    'CommandPortal must pass selectedTenantId to UnifiedPlatformLogsPanel',
  );
  assert.ok(
    !logsSrc.includes('DEFAULT_PILOT_TENANT_ID'),
    'UnifiedPlatformLogsPanel must not hardcode DEFAULT_PILOT_TENANT_ID queries',
  );
  assert.ok(
    foundationSrc.includes('fsAdmin.isFirestorePlatformAdmin'),
    'listAccessibleTenants must verify Firestore platformAdmin doc before querying collection(db, tenants)',
  );
  assert.ok(
    rulesSrc.includes('function isTenantOwner(tenantId)') &&
      rulesSrc.includes('isTenantOwner(tenantId) &&'),
    'firestore.rules must recognize verified tenant owners when no explicit membership record overrides them',
  );
});

test('Role request and four-eyes approval routes enforce verified auth, Platform Admin, and MFA step-up', () => {
  const routerSrc = fs.readFileSync(path.join(ROOT, 'src/server/v1Router.ts'), 'utf8');
  assert.ok(
    routerSrc.includes("v1Router.get('/roles/requests', requireVerifiedAuth"),
    'GET /roles/requests must enforce requireVerifiedAuth',
  );
  assert.ok(
    routerSrc.includes("v1Router.post('/roles/requests', requireVerifiedAuth"),
    'POST /roles/requests must enforce requireVerifiedAuth',
  );
  assert.ok(
    routerSrc.includes(
      "'/admin/roles/requests/:id/decision',\n  requireVerifiedAuth,\n  requirePlatformAdmin,\n  requirePrivilegedMfa",
    ),
    'POST /admin/roles/requests/:id/decision must enforce auth + platform admin + MFA step-up',
  );
});


