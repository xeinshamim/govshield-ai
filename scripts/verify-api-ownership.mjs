#!/usr/bin/env node
/**
 * GovShield AI — Express vs. FastAPI Authoritative API Ownership Verifier (ADR-024)
 *
 * Ensures that:
 * 1. Every normalized METHOD + PATH overlap between Track B Express (`src/server/routers/*.ts`)
 *    and Track A FastAPI (`packages/contracts/schemas/govshield-api-routes.contract.json`)
 *    is explicitly documented in `docs/adr/ADR-024-express-vs-fastapi-api-ownership-matrix.md`.
 * 2. No undocumented route collision can be introduced silently across runtimes.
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
const ADR_PATH = path.join(
  ROOT,
  'docs',
  'adr',
  'ADR-024-express-vs-fastapi-api-ownership-matrix.md',
);
const ROUTERS_DIR = path.join(ROOT, 'src', 'server', 'routers');

function normalizePath(p) {
  return p.replace(/:[^/]+/g, '{param}').replace(/\{[^}]+\}/g, '{param}');
}

if (!fs.existsSync(CONTRACT_PATH)) {
  console.error('[ownership:check] Missing govshield-api-routes.contract.json');
  process.exit(1);
}
if (!fs.existsSync(ADR_PATH)) {
  console.error('[ownership:check] Missing docs/adr/ADR-024-express-vs-fastapi-api-ownership-matrix.md');
  process.exit(1);
}

const contract = JSON.parse(fs.readFileSync(CONTRACT_PATH, 'utf8'));
const fastapiRoutes = new Set(
  (contract.routes || []).map((r) => `${String(r.method).toUpperCase()} ${normalizePath(r.path)}`),
);

const expressRoutes = new Set();
let expressDeclarationCount = 0;

for (const fileName of fs.readdirSync(ROUTERS_DIR).sort()) {
  if (!fileName.endsWith('.ts') || fileName === 'openapiV1Spec.ts' || fileName === 'routerHelpers.ts') {
    continue;
  }
  const src = fs.readFileSync(path.join(ROUTERS_DIR, fileName), 'utf8');
  const routeRegex = /(?:router|v1Router)\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g;
  for (const match of src.matchAll(routeRegex)) {
    expressDeclarationCount += 1;
    const method = match[1].toUpperCase();
    const rawPath = match[2].startsWith('/api/')
      ? match[2]
      : `/api/v1${match[2].startsWith('/') ? '' : '/'}${match[2]}`;
    expressRoutes.add(`${method} ${normalizePath(rawPath)}`);
  }
}

const actualOverlaps = new Set(
  [...expressRoutes].filter((endpoint) => fastapiRoutes.has(endpoint)),
);

const adrText = fs.readFileSync(ADR_PATH, 'utf8');
const documentedOverlaps = new Set();
for (const match of adrText.matchAll(/\|\s*`(GET|POST|PUT|PATCH|DELETE)\s+(\/api\/v1\/[^`]+)`\s*\|/g)) {
  documentedOverlaps.add(`${match[1].toUpperCase()} ${normalizePath(match[2])}`);
}

const undocumented = [...actualOverlaps].filter((e) => !documentedOverlaps.has(e)).sort();
const stale = [...documentedOverlaps].filter((e) => !actualOverlaps.has(e)).sort();

if (undocumented.length > 0 || stale.length > 0) {
  console.error('[ownership:check] FAILED — ADR-024 Express vs. FastAPI collision drift:');
  for (const item of undocumented) {
    console.error(`  - Undocumented overlap in code (add to ADR-024 or rename): ${item}`);
  }
  for (const item of stale) {
    console.error(`  - Stale ADR-024 entry no longer overlapping in code: ${item}`);
  }
  process.exit(1);
}

console.log(
  `[ownership:check] PASS — ${actualOverlaps.size} Express (${expressDeclarationCount}) <-> FastAPI (${contract.routes.length}) overlaps verified and governed by ADR-024.`,
);
