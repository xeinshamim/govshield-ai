import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildPublicLiveStatusSnapshot } from '../publicLiveStatus.ts';

const REPO_ROOT = process.cwd();

function readText(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

describe('Corporate Website & Docs Portal — Real-Time Data & Zero-Fake Contracts', () => {
  it('buildPublicLiveStatusSnapshot returns live server facts with zero secret/path leakage', () => {
    const snap = buildPublicLiveStatusSnapshot({
      healthy: true,
      rateLimiterHealthy: true,
      databaseMode: 'POSTGRESQL',
      wormStorageHealthy: true,
      revocationCompliant: true,
      workspaceRoot: REPO_ROOT,
      env: { GOVSHIELD_DEPLOYMENT_PROFILE: 'airgapped', GOVSHIELD_ENVIRONMENT_TIER: 'CONTROLLED_STAGING' },
    });

    assert.equal(snap.status, 'ok');
    assert.equal(snap.provenance, 'LIVE_SERVER');
    assert.equal(snap.deploymentProfile, 'airgapped');
    assert.equal(snap.environmentTier, 'CONTROLLED_STAGING');
    assert.equal(snap.subsystems.rateLimiter, 'HEALTHY');
    assert.equal(snap.subsystems.persistence, 'CONNECTED');
    assert.equal(snap.subsystems.wormStorage, 'HEALTHY');
    assert.equal(snap.subsystems.revocationPosture, 'COMPLIANT');
    assert.ok(snap.repositoryFacts.docsCatalogTotal > 0, 'Expected real docs catalog count > 0');
    assert.ok(
      snap.repositoryFacts.docsPublicCount + snap.repositoryFacts.docsRestrictedCount ===
        snap.repositoryFacts.docsCatalogTotal,
    );
    assert.ok(
      snap.repositoryFacts.postgresMigrationsCount !== null &&
        snap.repositoryFacts.postgresMigrationsCount > 0,
      'Expected real migrations count > 0',
    );
    assert.ok(
      typeof snap.uptimeSeconds === 'number' && snap.uptimeSeconds >= 0,
      'Expected numeric uptimeSeconds',
    );
    assert.ok(!Number.isNaN(Date.parse(snap.timestamp)), 'Expected valid ISO timestamp');

    const serialized = JSON.stringify(snap);
    assert.doesNotMatch(serialized, /\/app\/applet|filePath|hostname|secret|password|token|apiKey/i);
  });

  it('buildPublicLiveStatusSnapshot returns null for unreadable dirs instead of fabricating counts', () => {
    const snap = buildPublicLiveStatusSnapshot({
      healthy: false,
      rateLimiterHealthy: false,
      databaseMode: 'UNAVAILABLE',
      wormStorageHealthy: false,
      revocationCompliant: false,
      workspaceRoot: path.join(REPO_ROOT, '__does_not_exist_dir__'),
      env: {},
    });

    assert.equal(snap.status, 'degraded');
    assert.equal(snap.deploymentProfile, 'connected');
    assert.equal(snap.environmentTier, 'INTERNAL_LAB');
    assert.equal(snap.subsystems.rateLimiter, 'DEGRADED');
    assert.equal(snap.subsystems.persistence, 'UNAVAILABLE');
    assert.equal(snap.subsystems.wormStorage, 'UNAVAILABLE');
    assert.equal(snap.subsystems.revocationPosture, 'SINGLE_NODE_DEV');
    assert.equal(snap.repositoryFacts.postgresMigrationsCount, null);
    assert.equal(snap.repositoryFacts.helmOverlaysCount, null);
    assert.equal(snap.repositoryFacts.adrDocumentsCount, null);
    assert.equal(snap.repositoryFacts.auditReportsCount, null);
  });

  it('Track B server exposes /api/public/live-status while keeping /api/health minimized', () => {
    const serverSrc = readText('server.ts');
    assert.match(serverSrc, /import\s+\{\s*buildPublicLiveStatusSnapshot\s*\}\s+from\s+'\.\/src\/server\/publicLiveStatus\.ts';/);
    assert.match(serverSrc, /app\.get\('\/api\/public\/live-status'/);
    assert.match(serverSrc, /app\.get\('\/api\/health',\s*handlePublicReadinessHealth\)/);
  });

  it('Track A and Track B corporate websites wire LivePlatformStatusStrip with no fake metrics', () => {
    assert.match(readText('src/site/pages/HomePage.tsx'), /<LivePlatformStatusStrip/);
    assert.match(readText('src/site/pages/SecurityCompanyContactPages.tsx'), /<LivePlatformStatusStrip/);
    assert.match(readText('apps/corporate-web/src/components/sections/HomeView.tsx'), /<LivePlatformStatusStrip/);
    assert.match(readText('apps/corporate-web/src/app/api/live-status/route.ts'), /export const dynamic = 'force-dynamic';/);
    assert.doesNotMatch(
      readText('apps/corporate-web/src/components/sections/HomeView.tsx'),
      /100% On-Premises Data Residency/,
    );
  });

  it('HelpCenterPortal embeds LivePlatformStatusStrip and removes demo/sample/overstated copy', () => {
    const portal = readText('src/components/docs/HelpCenterPortal.tsx');
    const articles = [
      'src/components/docs/helpCenterArticles.tsx',
      'src/components/docs/articles/deploymentAndInfraArticles.tsx',
      'src/components/docs/articles/socForensicsOperationsArticles.tsx',
      'src/components/docs/articles/governanceAndPlatformArticles.tsx',
    ]
      .map((rel) => readText(rel))
      .join('\n');
    const combined = `${portal}\n${articles}`;
    assert.match(portal, /<LivePlatformStatusStrip/);
    assert.match(combined, /PLAN_APPROVED_NO_CONNECTOR/);
    assert.doesNotMatch(combined, /asset-demo-01/);
    assert.doesNotMatch(combined, /REAL vs\. DEMO/);
    assert.doesNotMatch(combined, /DEMO ট্যাগে/);
    assert.doesNotMatch(combined, /<SAMPLE_CANDIDATE>/);
    assert.doesNotMatch(combined, /evidence_media_sample\.mp4/);
    assert.doesNotMatch(combined, /100% On-Premises Data Residency/);
  });

  it('MasterDocsReader supports real-time disk refresh and toggleable Live Sync polling', () => {
    const reader = readText('src/components/docs/MasterDocsReader.tsx');
    assert.match(reader, /const \[autoSync, setAutoSync\] = useState\(false\)/);
    assert.match(reader, /Live Sync ON/);
    assert.match(reader, /Refresh document from server/);
    assert.match(reader, /lastModifiedIso/);
  });

  it('Corporate website and catalog copy avoids overstated absolutes and clarifies SOAR connector posture', () => {
    const trackBSiteContent = readText('src/localization/siteContent.ts');
    const trackBProducts = readText('src/localization/corporateCatalog.ts');
    const trackBSolutions = readText('src/site/pages/SolutionsPage.tsx');
    const trackASiteContent = readText('apps/corporate-web/src/content/siteContent.ts');
    const trackASolutions = readText('apps/corporate-web/src/app/[locale]/solutions/page.tsx');

    assert.match(trackBSiteContent, /PLAN_APPROVED_NO_CONNECTOR/);
    assert.match(trackBProducts, /PLAN_APPROVED_NO_CONNECTOR/);

    for (const content of [
      trackBSiteContent,
      trackBSolutions,
      trackASiteContent,
      trackASolutions,
    ]) {
      assert.doesNotMatch(content, /100% of telemetry/);
      assert.doesNotMatch(content, /১০০% ডেটা/);
      assert.doesNotMatch(content, /100% customer-controlled/);
      assert.doesNotMatch(content, /100% physically isolated/);
      assert.doesNotMatch(content, /100% offline local inference/);
      assert.doesNotMatch(content, /100% on-premises & air-gapped/);
      assert.doesNotMatch(content, /Zero Cloud Egress/);
    }
  });

  it('Corporate websites and Docs Portal cover all implemented platform subsystems and keep governance docs restricted', () => {
    const corpCatalog = readText('src/localization/corporateCatalog.ts');
    const trackBSite = readText('src/localization/siteContent.ts');
    const trackASite = readText('apps/corporate-web/src/content/siteContent.ts');
    const portal = readText('src/components/docs/HelpCenterPortal.tsx');
    const articles = [
      'src/components/docs/helpCenterArticles.tsx',
      'src/components/docs/articles/deploymentAndInfraArticles.tsx',
      'src/components/docs/articles/socForensicsOperationsArticles.tsx',
      'src/components/docs/articles/governanceAndPlatformArticles.tsx',
    ]
      .map((rel) => readText(rel))
      .join('\n');
    const combinedPortalDocs = `${portal}\n${articles}`;

    for (const token of [
      'Multi-SIEM',
      'Kill Switch',
      'Command Portal',
      'Assurance Evidence Vault',
      'federated',
      'PQC',
      'BGP/DNS',
      'SBOM/OSV',
      'STIX 2.1',
      'HIBP',
    ]) {
      assert.ok(
        corpCatalog.toLowerCase().includes(token.toLowerCase()),
        `Expected corporateCatalog.ts to cover ${token}`,
      );
    }

    assert.match(trackBSite, /5-Level Kill Switch|5-level runtime AI emergency kill switch/);
    assert.match(trackBSite, /Multi-SIEM Transpiler|Multi-SIEM transpiler/);
    assert.match(trackASite, /5-Level Kill Switch|5-level runtime AI emergency kill switch/);
    assert.match(trackASite, /Multi-SIEM transpiler|Multi-SIEM Transpiler/);

    for (const guideId of [
      'ai-kill-switch-command-guide',
      'multi-siem-transpiler-guide',
      'command-agency-portal-guide',
      'assurance-evidence-vapt-guide',
      'federated-benchmarking-guide',
      'sovereign-backups-devices-guide',
    ]) {
      assert.ok(combinedPortalDocs.includes(`id: '${guideId}'`), `Missing Docs Portal guide ${guideId}`);
    }

    const publicSetMatch = portal.match(/const PUBLIC_DOC_CATEGORIES = new Set<GuideCategory>\(\[([^\]]+)\]\)/);
    assert.ok(publicSetMatch, 'Expected PUBLIC_DOC_CATEGORIES declaration');
    assert.doesNotMatch(publicSetMatch[1], /platform_governance|assurance_resilience/);
  });
});
