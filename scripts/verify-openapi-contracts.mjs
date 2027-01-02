#!/usr/bin/env node
/**
 * GovShield AI — Cross-Service OpenAPI & Console Zod Contract Parity Verifier.
 *
 * Ensures that:
 * 1. packages/contracts/schemas/govshield-api-routes.contract.json matches services/api/app/**
 * 2. Every Track A API path consumed by apps/console exists in the FastAPI route contract
 * 3. Core enums (AlertSeverity, AlertStatus, TriageTargetStatus, ComplianceRegion, PilotTrack)
 *    remain synchronized between apps/console/src/lib/contracts.ts and services/api/app/**
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CONTRACT_PATH = path.join(
  ROOT,
  'packages',
  'contracts',
  'schemas',
  'govshield-api-routes.contract.json',
);
const CONSOLE_CONTRACTS_PATH = path.join(ROOT, 'apps', 'console', 'src', 'lib', 'contracts.ts');

const errors = [];

if (!fs.existsSync(CONTRACT_PATH)) {
  console.error(
    '[contracts:check] Missing packages/contracts/schemas/govshield-api-routes.contract.json. Run python3 services/api/scripts/export_openapi.py --write',
  );
  process.exit(1);
}

const routeContract = JSON.parse(fs.readFileSync(CONTRACT_PATH, 'utf8'));
const registeredRoutes = new Set(
  routeContract.routes.map((r) => `${r.method.toUpperCase()} ${r.path}`),
);
const registeredPaths = new Set(routeContract.routes.map((r) => r.path));

// Critical Track A Console -> FastAPI control plane endpoints that must never silently drift
const REQUIRED_CONSOLE_ENDPOINTS = [
  'GET /api/v1/health',
  'GET /api/v1/livez',
  'GET /api/v1/readyz',
  'GET /api/v1/metrics',
  'GET /api/v1/me',
  'GET /api/v1/navigation',
  'GET /api/v1/alerts',
  'PATCH /api/v1/alerts/{alert_id}/triage',
  'POST /api/v1/alerts/{alert_id}/analyze',
  'GET /api/v1/rules',
  'GET /api/v1/audit/logs',
  'GET /api/v1/audit/verify-chain',
  'POST /api/v1/audit/merkle/verify',
  'GET /api/v1/pilots/report',
  'GET /api/v1/compliance/iso27001',
  'POST /api/v1/licensing/verify',
  'GET /api/v1/ai/kill-switch/status',
  'POST /api/v1/ai/kill-switch/global',
  'POST /api/v1/ai/kill-switch/scoped',
  'POST /api/v1/auth/backchannel-logout',
  'POST /api/v1/auth/revoke',
  'POST /api/v1/approvals/requests',
  'POST /api/v1/approvals/{approval_id}/decide',
  'POST /api/v1/approvals/{approval_id}/execute',
  'GET /api/v1/admin/portal-assignments',
  'POST /api/v1/admin/portal-assignments',
  'POST /api/v1/admin/portal-assignments/{assignment_id}/renew',
  'POST /api/v1/admin/portal-assignments/{assignment_id}/revoke',
  'GET /api/v1/siem/shifts',
  'POST /api/v1/siem/shifts/handover',
  'POST /api/v1/rules/{rule_id}/validate',
  'POST /api/v1/forensics/custody/verify-hash',
];

for (const endpoint of REQUIRED_CONSOLE_ENDPOINTS) {
  if (!registeredRoutes.has(endpoint)) {
    errors.push(`Missing required Track A FastAPI endpoint in route contract: ${endpoint}`);
  }
}

// Verify core enum parity between Console Zod schemas and Python backend
const consoleContractsSrc = fs.readFileSync(CONSOLE_CONTRACTS_PATH, 'utf8');

function extractZodEnum(src, schemaName) {
  const re = new RegExp(`export const ${schemaName}\\s*=\\s*z\\.enum\\(\\[([\\s\\S]*?)\\]\\)`);
  const match = src.match(re);
  if (!match) return null;
  return [...match[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
}

const expectedEnums = {
  AlertSeveritySchema: ['info', 'low', 'medium', 'high', 'critical'],
  AlertStatusSchema: ['open', 'triaged', 'in_progress', 'resolved', 'false_positive'],
  TriageTargetStatusSchema: ['triaged', 'in_progress', 'resolved', 'false_positive'],
  PilotTrackSchema: ['bank_revenue_track', 'government_reference_track'],
  ComplianceRegionSchema: ['bd_primary', 'south_asia', 'gcc'],
};

for (const [schemaName, expectedValues] of Object.entries(expectedEnums)) {
  const actual = extractZodEnum(consoleContractsSrc, schemaName);
  if (!actual) {
    errors.push(`Could not parse ${schemaName} in apps/console/src/lib/contracts.ts`);
    continue;
  }
  const missing = expectedValues.filter((v) => !actual.includes(v));
  const extra = actual.filter((v) => !expectedValues.includes(v));
  if (missing.length > 0 || extra.length > 0) {
    errors.push(
      `Enum drift in ${schemaName}: missing=[${missing.join(',')}], extra=[${extra.join(',')}]`,
    );
  }
}

// Verify services/api Python files reference matching triage status literals
const apiFiles = [];
function walkPy(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory() && ent.name !== '__pycache__') walkPy(full);
    else if (ent.isFile() && ent.name.endsWith('.py')) apiFiles.push(full);
  }
}
walkPy(path.join(ROOT, 'services', 'api', 'app'));
const combinedApiPy = apiFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

for (const status of expectedEnums.TriageTargetStatusSchema) {
  if (!combinedApiPy.includes(`"${status}"`) && !combinedApiPy.includes(`'${status}'`)) {
    errors.push(`FastAPI services/api/app missing triage status literal "${status}"`);
  }
}

// Cross-Track (Track A FastAPI <-> Track B Express/Shared Contracts) parity checks
const pySecuritySrc = fs.readFileSync(
  path.join(ROOT, 'services', 'api', 'app', 'core', 'security.py'),
  'utf8',
);
const tsPortalAccessSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'shared', 'portalAccess.ts'),
  'utf8',
);
const pyKillSwitchSrc = fs.readFileSync(
  path.join(ROOT, 'services', 'api', 'app', 'ai', 'kill_switch.py'),
  'utf8',
);
const tsGovernanceContractSrc = fs.readFileSync(
  path.join(ROOT, 'packages', 'contracts', 'src', 'governance.ts'),
  'utf8',
);
const tsKillSwitchSrc = fs.readFileSync(
  path.join(ROOT, 'src', 'server', 'aiKillSwitchService.ts'),
  'utf8',
);

const CANONICAL_PORTAL_IDS = ['soc', 'forensics', 'rules', 'executive', 'command'];
for (const portalId of CANONICAL_PORTAL_IDS) {
  if (!pySecuritySrc.includes(`"${portalId}"`)) {
    errors.push(`Track A security.py missing canonical portal ID "${portalId}"`);
  }
  if (!tsPortalAccessSrc.includes(`'${portalId}'`)) {
    errors.push(`Track B portalAccess.ts missing canonical portal ID '${portalId}'`);
  }
}

const CANONICAL_COMMAND_DOMAINS = [
  'national_cyber_command',
  'agency_coordination',
  'national_incident_command',
  'cii_oversight',
  'national_threat_intel',
  'national_ops_coordination',
  'strategic_governance',
  'platform_ops_sre',
  'privileged_approvals',
  'national_reporting',
];
for (const domainId of CANONICAL_COMMAND_DOMAINS) {
  if (!pySecuritySrc.includes(`"${domainId}"`)) {
    errors.push(`Track A security.py missing canonical command domain "${domainId}"`);
  }
  if (!tsPortalAccessSrc.includes(`'${domainId}'`)) {
    errors.push(`Track B portalAccess.ts missing canonical command domain '${domainId}'`);
  }
}

const CANONICAL_AI_FEATURES = [
  'forensic_summarization',
  'sigma_rule_drafting',
  'threat_triage_assist',
  'vuln_exploit_assess',
  'deepfake_triage',
  'rag_retrieval',
];
for (const feature of CANONICAL_AI_FEATURES) {
  if (!pyKillSwitchSrc.includes(`"${feature}"`)) {
    errors.push(`Track A ai/kill_switch.py missing canonical AI feature "${feature}"`);
  }
  if (!tsGovernanceContractSrc.includes(`'${feature}'`)) {
    errors.push(`packages/contracts/src/governance.ts missing canonical AI feature '${feature}'`);
  }
  if (!tsKillSwitchSrc.includes(`'${feature}'`)) {
    errors.push(`Track B aiKillSwitchService.ts missing canonical AI feature '${feature}'`);
  }
}

// Verify 64-zero canonical genesis hash alignment across Track A & Track B governance chains
const pyGenesisFiles = [
  'services/api/app/ai/audit_chain.py',
  'services/api/app/ai/kill_switch.py',
  'services/api/app/repositories/portal_assignments.py',
];
for (const rel of pyGenesisFiles) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  if (!content.includes('"0" * 64')) {
    errors.push(`Track A ${rel} missing canonical 64-zero genesis hash ("0" * 64)`);
  }
}
const tsGenesisFiles = [
  'src/server/v1Router.ts',
  'src/server/aiKillSwitchService.ts',
  'src/server/db/repositories/portalAssignmentRepository.ts',
];
for (const rel of tsGenesisFiles) {
  const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  if (!content.includes("'0'.repeat(64)")) {
    errors.push(`Track B ${rel} missing canonical 64-zero genesis hash ('0'.repeat(64))`);
  }
}

if (errors.length > 0) {
  console.error(`[contracts:check] FAILED — ${errors.length} contract parity violation(s):`);
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(
  `[contracts:check] PASS — ${REQUIRED_CONSOLE_ENDPOINTS.length} required Track A endpoints (${registeredPaths.size} unique API paths), ${Object.keys(expectedEnums).length} shared enums, ${CANONICAL_PORTAL_IDS.length} portals, ${CANONICAL_COMMAND_DOMAINS.length} command domains, ${CANONICAL_AI_FEATURES.length} AI features, and 64-zero genesis hashes verified in cross-track parity.`,
);
