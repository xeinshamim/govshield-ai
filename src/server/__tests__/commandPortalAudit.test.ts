import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMMAND_DOMAIN_SPECS,
  COMMAND_NAV_GROUPS,
  COMMAND_PORTAL_MODULES,
  COMMAND_THEME_STORAGE_KEY,
  REMOVED_DUPLICATE_COMMAND_RELOCATIONS,
  resolveCommandInitialTab,
  VALID_COMMAND_TABS,
} from '../../localization/commandPortalCatalog';

const ROOT = process.cwd();

test('Command Portal organizes capabilities across 10 dedicated Command domains with zero duplicate operational console modules', () => {
  assert.equal(COMMAND_NAV_GROUPS.length, 10);
  assert.equal(COMMAND_DOMAIN_SPECS.length, 10);
  assert.equal(COMMAND_PORTAL_MODULES.length, 20);
  assert.equal(VALID_COMMAND_TABS.size, 20);

  const expectedCommandKeys = [
    'cmd_national_overview',
    'cmd_agency_coordination',
    'cmd_incident_command',
    'cmd_cii_oversight',
    'cmd_threat_intel',
    'cmd_ops_coordination',
    'cmd_strategic_governance',
    'cmd_platform_sre',
    'cmd_privileged_approvals',
    'cmd_national_reporting',
    'overview',
    'comms',
    'risks',
    'roadmap',
    'phases',
    'gates',
    'finance',
    'backup',
    'logs',
    'finops',
  ];

  for (const key of expectedCommandKeys) {
    assert.ok(VALID_COMMAND_TABS.has(key), `Missing Command Portal module ID: ${key}`);
  }

  const removedDuplicates = [
    'foundation',
    'registry',
    'siem',
    'detections',
    'forensic_custody',
    'intel_vuln',
    'soar_approvals',
    'sector_modules',
    'forensics',
  ];
  const commandSrc = fs.readFileSync(path.join(ROOT, 'src/components/CommandPortal.tsx'), 'utf8');
  for (const dup of removedDuplicates) {
    assert.equal(
      VALID_COMMAND_TABS.has(dup),
      false,
      `Duplicate operational console module '${dup}' must not remain in Command Portal`,
    );
    assert.ok(
      REMOVED_DUPLICATE_COMMAND_RELOCATIONS[dup],
      `Duplicate module '${dup}' must provide relocation guidance to its authoritative portal`,
    );
    assert.equal(
      commandSrc.includes(`activeTab === '${dup}'`),
      false,
      `Removed duplicate render branch '${dup}' must not exist in CommandPortal.tsx`,
    );
  }

  const groupIds = new Set(COMMAND_NAV_GROUPS.map((g) => g.id));
  for (const mod of COMMAND_PORTAL_MODULES) {
    assert.ok(groupIds.has(mod.groupId), `Invalid Command Domain groupId on ${mod.key}`);
    assert.ok(mod.labelEn.trim().length > 0, `Missing labelEn on ${mod.key}`);
    assert.ok(mod.labelBn.trim().length > 0, `Missing labelBn on ${mod.key}`);
    assert.ok(mod.summaryEn.trim().length > 0, `Missing summaryEn on ${mod.key}`);
    assert.ok(mod.summaryBn.trim().length > 0, `Missing summaryBn on ${mod.key}`);
    assert.ok(mod.apiBacking.trim().length > 0, `Missing apiBacking on ${mod.key}`);
  }

  assert.deepEqual(resolveCommandInitialTab('backup'), {
    tab: 'backup',
    relocatedFrom: null,
  });
  assert.deepEqual(resolveCommandInitialTab('cmd_privileged_approvals'), {
    tab: 'cmd_privileged_approvals',
    relocatedFrom: null,
  });
  assert.equal(resolveCommandInitialTab('siem').relocatedFrom?.authoritativePortal, 'soc');
  assert.equal(resolveCommandInitialTab('unknown_tab').tab, 'cmd_national_overview');
});

test('Command Portal maintains separate Z4 shell, assigned-portal gating, dedicated theme, and zero fabricated telemetry', () => {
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

  // Privileged Z4 boundary, assigned-portal check, server verification, agency scoping, and confirmation dialog
  assert.ok(commandSrc.includes('Z4-Privileged-Management'));
  assert.ok(commandSrc.includes('SovereignAuthGate'));
  assert.ok(commandSrc.includes('fetchVerifiedSession'));
  assert.ok(commandSrc.includes('fetchCommandOverview'));
  assert.ok(commandSrc.includes('PermissionDeniedState'));
  assert.ok(commandSrc.includes('listAccessibleTenants'));
  assert.ok(commandSrc.includes('ConfirmationDialog'));
  assert.ok(commandSrc.includes('/api/health'));
  assert.ok(commandSrc.includes('/api/v1/events/stream?once=true'));
});

test('Backend privileged Command Portal routes enforce server-side auth, admin RBAC, portal assignment, and MFA step-up', () => {
  const routerSrc = fs.readFileSync(path.join(ROOT, 'src/server/v1Router.ts'), 'utf8');
  const opsRouterSrc = fs.readFileSync(path.join(ROOT, 'src/server/routers/operationsVaultRoutes.ts'), 'utf8');
  const idGovRouterSrc = fs.readFileSync(
    path.join(ROOT, 'src/server/routers/identityGovernanceAdminRoutes.ts'),
    'utf8',
  );
  const cmdRouterSrc = fs.readFileSync(
    path.join(ROOT, 'src/server/routers/commandReadinessRoutes.ts'),
    'utf8',
  );

  // Verify privileged backup creation enforces auth + MFA step-up + tenant role authorization
  assert.ok(
    /['"]\/operations\/backups['"],\s*requireVerifiedAuth,\s*requirePrivilegedMfa/.test(opsRouterSrc) &&
      routerSrc.includes('registerOperationsVaultRoutes(v1Router)'),
    'POST /operations/backups must enforce requireVerifiedAuth and requirePrivilegedMfa',
  );
  assert.ok(
    routerSrc.includes('registerIdentityGovernanceAdminRoutes(v1Router)') &&
      routerSrc.includes('registerCommandReadinessRoutes(v1Router)'),
    'v1Router.ts must register identityGovernanceAdminRoutes and commandReadinessRoutes',
  );

  // Verify role grant/revoke & break-glass enforce auth + platform admin + MFA step-up
  assert.ok(
    /['"]\/admin\/roles\/grant['"],\s*requireVerifiedAuth,\s*requirePlatformAdmin,\s*requirePrivilegedMfa/.test(
      idGovRouterSrc,
    ),
    'POST /admin/roles/grant must enforce auth + platform admin + MFA',
  );
  assert.ok(
    /['"]\/admin\/roles\/revoke['"],\s*requireVerifiedAuth,\s*requirePlatformAdmin,\s*requirePrivilegedMfa/.test(
      idGovRouterSrc,
    ),
    'POST /admin/roles/revoke must enforce auth + platform admin + MFA',
  );
  assert.ok(
    /['"]\/admin\/break-glass['"],\s*requireVerifiedAuth,\s*requirePlatformAdmin,\s*requirePrivilegedMfa/.test(
      idGovRouterSrc,
    ),
    'POST /admin/break-glass must enforce auth + platform admin + MFA',
  );
  assert.ok(
    /['"]\/admin\/portal-assignments['"],\s*requireVerifiedAuth,\s*requirePlatformAdmin,\s*requirePrivilegedMfa/.test(
      idGovRouterSrc,
    ),
    'POST /admin/portal-assignments must enforce auth + platform admin + MFA',
  );
  assert.ok(
    /['"]\/command\/overview['"],\s*requireVerifiedAuth,\s*requirePortalAccess\('command'\)/.test(
      cmdRouterSrc,
    ),
    'GET /command/overview must enforce requireVerifiedAuth and command portal assignment',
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
  const idGovRouterSrc = fs.readFileSync(
    path.join(ROOT, 'src/server/routers/identityGovernanceAdminRoutes.ts'),
    'utf8',
  );
  assert.ok(
    idGovRouterSrc.includes("router.get('/roles/requests', requireVerifiedAuth"),
    'GET /roles/requests must enforce requireVerifiedAuth',
  );
  assert.ok(
    idGovRouterSrc.includes("router.post('/roles/requests', requireVerifiedAuth"),
    'POST /roles/requests must enforce requireVerifiedAuth',
  );
  assert.ok(
    /['"]\/admin\/roles\/requests\/:id\/decision['"],\s*requireVerifiedAuth,\s*requirePlatformAdmin,\s*requirePrivilegedMfa/.test(
      idGovRouterSrc,
    ),
    'POST /admin/roles/requests/:id/decision must enforce auth + platform admin + MFA step-up',
  );
});

test('Phase 5 Command Portal reorganization gates internal domain links, header actions, URL sync, relocation notices, and eliminates demo metrics', () => {
  const opsSrc = fs.readFileSync(path.join(ROOT, 'src/lib/operationsStore.ts'), 'utf8');
  assert.ok(opsSrc.includes('export const DEMO_ON_CALL: OnCallMember[] = [];'));
  assert.ok(opsSrc.includes('export const DEMO_DISPATCHES: IncidentDispatch[] = [];'));
  assert.ok(opsSrc.includes('export const DEMO_FINOPS: FinOpsState | null = null;'));
  assert.ok(opsSrc.includes('export const DEMO_ROADMAP: RoadmapMilestone[] = [];'));

  const workspaceSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/operations/CommandDomainWorkspace.tsx'),
    'utf8',
  );
  assert.ok(workspaceSrc.includes('authorizedCommandModules'));
  assert.ok(workspaceSrc.includes('visibleCommandLinks'));
  assert.ok(workspaceSrc.includes('visibleDomainSpecs'));
  assert.ok(workspaceSrc.includes('isCommandModuleAllowed(link.tab, authorizedCommandModules)'));
  assert.ok(
    workspaceSrc.includes('isCommandModuleAllowed(d.defaultModuleKey, authorizedCommandModules)'),
  );

  const headerSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/operations/CommandExecutiveHeader.tsx'),
    'utf8',
  );
  assert.ok(headerSrc.includes('canOpenApprovals = false'));
  assert.ok(headerSrc.includes('canOpenAuditLogs = false'));
  assert.ok(headerSrc.includes('{canOpenApprovals && ('));
  assert.ok(headerSrc.includes('{canOpenAuditLogs && ('));

  const commandSrc = fs.readFileSync(path.join(ROOT, 'src/components/CommandPortal.tsx'), 'utf8');
  assert.ok(commandSrc.includes('if (!isCommandModuleAllowed(key, authorizedCommandModules))'));
  assert.ok(commandSrc.includes('window.history.replaceState'));
  assert.ok(commandSrc.includes("if (assignedPortals.includes('forensics'))"));
  assert.ok(commandSrc.includes('canOpenApprovals={isCommandModuleAllowed'));
  assert.ok(commandSrc.includes('canOpenAuditLogs={isCommandModuleAllowed'));
  assert.ok(commandSrc.includes('assignedPortals.includes(relocatedNotice.authoritativePortal)'));

  const roadmapSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/operations/RoadmapGovernanceView.tsx'),
    'utf8',
  );
  assert.ok(roadmapSrc.includes('PROVENANCE: UNCONNECTED'));
  assert.ok(roadmapSrc.includes('milestones.length === 0'));
});

