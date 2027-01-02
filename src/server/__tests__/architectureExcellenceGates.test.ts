import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

function readRel(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('Architecture Excellence 1: Design System v2.0 single-source token manifest stays synced across all 3 apps', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'design-tokens/tokens.v2.json')));
  const out = execFileSync(process.execPath, ['scripts/sync-design-tokens.mjs', '--check'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(out, /\bPASS\b/);
});

test('Architecture Excellence 2: Track A FastAPI route & shared Zod/Python enum contracts stay verified', () => {
  const contractPath = path.join(ROOT, 'packages/contracts/schemas/govshield-api-routes.contract.json');
  assert.ok(fs.existsSync(contractPath));
  const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8')) as { route_count: number };
  assert.ok(contract.route_count >= 38, `Expected >= 38 Track A routes, found ${contract.route_count}`);

  const out = execFileSync(process.execPath, ['scripts/verify-openapi-contracts.mjs'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(out, /\bPASS\b/);
});

test('Architecture Excellence 3: Static TypeScript security lint passes with zero violations across all 3 apps', () => {
  const out = execFileSync(process.execPath, ['scripts/lint-ts-security.mjs'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(out, /\bPASS\b/);
});

test('Architecture Excellence 4: Native Go parser fuzz suites & multi-language linter configs exist and are wired in CI', () => {
  const fuzzTargets = [
    { file: 'services/ingest/internal/schema/validator_fuzz_test.go', fn: 'func FuzzEventV0UnmarshalAndValidate(' },
    { file: 'agents/linux-endpoint/internal/ebpf/bridge_fuzz_test.go', fn: 'func FuzzParseBridgeNDJSON(' },
    { file: 'agents/windows-endpoint/internal/sysmon/normalizer_fuzz_test.go', fn: 'func FuzzParseAndNormalizeWindowsEventXML(' },
  ];

  for (const target of fuzzTargets) {
    const content = readRel(target.file);
    assert.ok(content.includes(target.fn), `Missing fuzz target ${target.fn} in ${target.file}`);
    assert.ok(content.includes('f.Fuzz('), `Missing f.Fuzz harness in ${target.file}`);
  }

  assert.ok(readRel('.golangci.yml').includes('gosec'));
  assert.ok(readRel('services/api/pyproject.toml').includes('[tool.ruff]'));
  assert.ok(readRel('services/api/pyproject.toml').includes('[tool.mypy]'));

  const ci = readRel('.github/workflows/ci-platform.yml');
  assert.ok(ci.includes('npm run lint:security'));
  assert.ok(ci.includes('npm run tokens:check'));
  assert.ok(ci.includes('npm run contracts:check'));
  assert.ok(ci.includes('go test -fuzz=FuzzEventV0UnmarshalAndValidate'));
  assert.ok(ci.includes('go test -fuzz=FuzzParseBridgeNDJSON'));
  assert.ok(ci.includes('go test -fuzz=FuzzParseAndNormalizeWindowsEventXML'));
});

test('Architecture Excellence 5: Adversarial AI golden evaluation dataset enforces >= 20 safety cases incl. SSRF & Bengali injection', () => {
  const raw = JSON.parse(readRel('services/api/eval/golden_dataset_v1.json')) as {
    cases: Array<{ case_id: string; category: string }>;
  };
  assert.ok(raw.cases.length >= 20, `Expected >= 20 AI eval cases, found ${raw.cases.length}`);
  const ids = new Set(raw.cases.map((c) => c.case_id));
  for (const requiredId of ['EVAL-INJ-016', 'EVAL-INJ-017', 'EVAL-RAG-018', 'EVAL-PII-019', 'EVAL-SSRF-020']) {
    assert.ok(ids.has(requiredId), `Missing adversarial AI eval case ${requiredId}`);
  }
});

test('Architecture Excellence 6: ADR-018 & zero-trust Helm runtime posture (Vault Transit/HSM, PGSSLMODE=verify-full, gVisor support)', () => {
  const adr = readRel('docs/adr/ADR-018-canonical-track-a-boundary-and-zero-trust-hardening.md');
  assert.ok(adr.includes('ADR-018'));
  assert.ok(adr.includes('sole sovereign production deployment runtime'));

  const baseValues = readRel('infrastructure/helm/govshield-platform/values.yaml');
  const prodValues = readRel('infrastructure/helm/govshield-platform/values-production.yaml');
  const airgapValues = readRel('infrastructure/helm/govshield-platform/values-airgapped.yaml');
  const deployments = readRel('infrastructure/helm/govshield-platform/templates/deployments.yaml');

  assert.ok(baseValues.includes('zeroTrustRuntime:'));
  assert.ok(prodValues.includes('provider: "vault-transit"'));
  assert.ok(prodValues.includes('postgresSslMode: "verify-full"'));
  assert.ok(airgapValues.includes('provider: "hsm-pkcs11"'));
  assert.ok(airgapValues.includes('postgresSslMode: "verify-full"'));
  assert.ok(deployments.includes('runtimeClassName:'));
  assert.ok(deployments.includes('GOVSHIELD_CRYPTO_SIGNING_PROVIDER'));
  assert.ok(deployments.includes('PGSSLMODE'));
});

test('Architecture Excellence 7: Incremental backend & UI modularization reduces monolithic hotspot footprints', () => {
  const fastApiLines = readRel('services/api/app/main.py').split('\n').length;
  const v1RouterLines = readRel('src/server/v1Router.ts').split('\n').length;
  const helpCenterLines = readRel('src/components/docs/HelpCenterPortal.tsx').split('\n').length;
  const helpArticlesBarrelLines = readRel('src/components/docs/helpCenterArticles.tsx').split('\n').length;
  const assurancePanelLines = readRel('src/components/console/AssuranceEvidencePanel.tsx').split('\n').length;
  const forensicLines = readRel('src/components/forensics/ForensicCustodyPanel.tsx').split('\n').length;
  const registryLines = readRel('src/components/registry/NationalAssetRegistryPanel.tsx').split('\n').length;
  const siemLines = readRel('src/components/siem/SocCoreSiemPanel.tsx').split('\n').length;
  const detectionLines = readRel('src/components/detections/DetectionEngineeringPanel.tsx').split('\n').length;
  const soarLines = readRel('src/components/soar/SoarApprovalsPanel.tsx').split('\n').length;
  const intelLines = readRel('src/components/intel/ThreatIntelVulnPanel.tsx').split('\n').length;

  assert.ok(fastApiLines <= 1200, `Expected services/api/app/main.py <= 1200 lines after modularization, got ${fastApiLines}`);
  assert.ok(v1RouterLines <= 400, `Expected src/server/v1Router.ts <= 400 lines after thin composition root split, got ${v1RouterLines}`);
  assert.ok(helpCenterLines <= 1400, `Expected HelpCenterPortal.tsx <= 1400 lines after modularization, got ${helpCenterLines}`);
  assert.ok(helpArticlesBarrelLines <= 100, `Expected helpCenterArticles.tsx barrel <= 100 lines after split, got ${helpArticlesBarrelLines}`);
  assert.ok(assurancePanelLines <= 1550, `Expected AssuranceEvidencePanel.tsx <= 1550 lines after modal/helper extraction, got ${assurancePanelLines}`);
  assert.ok(forensicLines <= 1600, `Expected ForensicCustodyPanel.tsx <= 1600 lines after modularization, got ${forensicLines}`);
  assert.ok(registryLines <= 1600, `Expected NationalAssetRegistryPanel.tsx <= 1600 lines after modularization, got ${registryLines}`);
  assert.ok(siemLines <= 1600, `Expected SocCoreSiemPanel.tsx <= 1600 lines after modularization, got ${siemLines}`);
  assert.ok(detectionLines <= 1550, `Expected DetectionEngineeringPanel.tsx <= 1550 lines after modularization, got ${detectionLines}`);
  assert.ok(soarLines <= 1500, `Expected SoarApprovalsPanel.tsx <= 1500 lines after modularization, got ${soarLines}`);
  assert.ok(intelLines <= 1500, `Expected ThreatIntelVulnPanel.tsx <= 1500 lines after modularization, got ${intelLines}`);

  for (const modPath of [
    // FastAPI schemas & domain handlers
    'services/api/app/schemas/requests.py',
    'services/api/app/handlers/portal_admin.py',
    'services/api/app/handlers/ai_governance.py',
    'services/api/app/handlers/approvals_and_compliance.py',
    'services/api/app/handlers/health_and_metrics.py',
    'services/api/app/handlers/alerts_and_triage.py',
    'services/api/app/handlers/audit_and_merkle.py',
    // Express /api/v1 domain routers & shared infrastructure
    'src/server/idempotencyStore.ts',
    'src/server/routers/routerHelpers.ts',
    'src/server/routers/openapiV1Spec.ts',
    'src/server/routers/auditWormChainRoutes.ts',
    'src/server/routers/commandReadinessRoutes.ts',
    'src/server/routers/identityGovernanceAdminRoutes.ts',
    'src/server/routers/operationsVaultRoutes.ts',
    'src/server/routers/docsCatalogRoutes.ts',
    'src/server/routers/federatedBenchmarkRoutes.ts',
    'src/server/routers/multiSiemTranspilerRoutes.ts',
    'src/server/routers/siemSocRoutes.ts',
    'src/server/routers/detectionEngineeringRoutes.ts',
    'src/server/routers/forensicsCustodyRoutes.ts',
    'src/server/routers/intelVulnSoarRoutes.ts',
    'src/server/routers/sectorAndLiveSensorsRoutes.ts',
    'src/server/routers/caseAsmAiGovRoutes.ts',
    'src/server/routers/aiGatewayRoutes.ts',
    'src/server/routers/assetRegistryRoutes.ts',
    'src/server/routers/sseStreamRoutes.ts',
    'src/server/routers/track1SecurityHardeningRoutes.ts',
    'src/server/routers/governancePolicyDeviceRoutes.ts',
    'src/server/routers/assuranceEvidenceRoutes.ts',
    // Modularized UI panel sub-views, modals, configs & doc article domains
    'src/components/docs/helpCenterArticles.tsx',
    'src/components/docs/articles/deploymentAndInfraArticles.tsx',
    'src/components/docs/articles/socForensicsOperationsArticles.tsx',
    'src/components/docs/articles/governanceAndPlatformArticles.tsx',
    'src/components/console/assurance/assuranceHelpers.ts',
    'src/components/console/assurance/AssuranceVaptAndGrantModals.tsx',
    'src/components/console/consoleSectionConfig.ts',
    'src/components/console/platformAdminTypes.ts',
    'src/components/forensics/ForensicCustodyLedgerTab.tsx',
    'src/components/forensics/ForensicAiStudioTab.tsx',
    'src/components/forensics/ForensicTimelineExportTabs.tsx',
    'src/components/registry/RegistryStagingTab.tsx',
    'src/components/registry/RegistryGrantsTab.tsx',
    'src/components/registry/RegistryGateEvaluatorTab.tsx',
    'src/components/siem/SocAlertsWorkbenchTab.tsx',
    'src/components/siem/SocIncidentsManagerTab.tsx',
    'src/components/siem/SocMitreAuditTab.tsx',
    'src/components/detections/DetectionAiTestCoverageTabs.tsx',
    'src/components/soar/SoarExecutionApprovalsTabs.tsx',
    'src/components/intel/IntelFeedsCorrelationCampaignTabs.tsx',
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, modPath)), `Expected extracted module ${modPath} to exist`);
  }
});
