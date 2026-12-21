import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../..');

test('Production Readiness — OpenAPI 3.1 documents 100% of Track A FastAPI endpoints', () => {
  const spec = fs.readFileSync(path.join(ROOT, 'docs/api/openapi.yaml'), 'utf8');
  const specPaths = new Set([...spec.matchAll(/^  (\/[^\s:]+):/gm)].map((m) => m[1]));

  const fastApiSrc = fs.readFileSync(path.join(ROOT, 'services/api/app/main.py'), 'utf8');
  const fastRoutes = [
    ...fastApiSrc.matchAll(/@app\.(get|post|put|patch|delete)\("([^"]+)"/g),
  ].map((m) => `${m[1].toUpperCase()} ${m[2]}`);

  assert.ok(fastRoutes.length >= 24, `Expected >= 24 FastAPI routes, found ${fastRoutes.length}`);
  const missing = fastRoutes.filter((r) => !specPaths.has(r.split(' ')[1]));
  assert.deepEqual(missing, [], `FastAPI routes missing from docs/api/openapi.yaml: ${missing.join(', ')}`);
});

test('Production Readiness — All 11 Helm overlays enforce TLS with zero plaintext http:// URLs', () => {
  const helmDir = path.join(ROOT, 'infrastructure/helm/govshield-platform');
  const overlays = [
    'values-dev.yaml',
    'values-integration.yaml',
    'values-sectest.yaml',
    'values-staging.yaml',
    'values-pilot.yaml',
    'values-production.yaml',
    'values-dr.yaml',
    'values-gcc.yaml',
    'values-south-asia.yaml',
    'values-airgapped.yaml',
    'values-multidc.yaml',
  ];

  for (const name of overlays) {
    const content = fs.readFileSync(path.join(helmDir, name), 'utf8');
    const nonCommentLines = content
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'));
    const plaintextHits = nonCommentLines.filter((line) => line.includes('http://'));
    assert.deepEqual(plaintextHits, [], `Plaintext http:// detected in ${name}: ${plaintextHits.join(' | ')}`);
  }
});

test('Production Readiness — Staging & Production env templates enforce TLS and fail-closed controls', () => {
  for (const envFile of ['staging.env.example', 'production.env.example']) {
    const content = fs.readFileSync(path.join(ROOT, 'config/environments', envFile), 'utf8');
    const activeLines = content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'));

    const insecureUrls = activeLines.filter((l) => /\b(http|nats|redis):\/\//.test(l));
    assert.deepEqual(insecureUrls, [], `Insecure non-TLS URL in ${envFile}: ${insecureUrls.join(' | ')}`);
    assert.match(content, /^GOVSHIELD_ALLOW_LOCAL_RATE_LIMITER="false"$/m, `${envFile} must disable local rate limiter`);
    assert.match(content, /^GOVSHIELD_RATE_LIMIT_FAIL_POLICY="closed"$/m, `${envFile} must fail closed`);
    assert.match(content, /^GOVSHIELD_ALLOW_LOCAL_PERSISTENCE="false"$/m, `${envFile} must disable local persistence`);
    assert.match(content, /^GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK="false"$/m, `${envFile} must disable local WORM fallback`);
  }
});

test('Production Readiness — All 6 Dockerfiles pin immutable @sha256 digests on external base images', () => {
  const dockerfiles = [
    'Dockerfile',
    'services/api/Dockerfile',
    'services/ingest/Dockerfile',
    'agents/linux-endpoint/Dockerfile',
    'apps/console/Dockerfile',
    'apps/corporate-web/Dockerfile',
  ];

  for (const rel of dockerfiles) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const fromLines = content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^FROM\s+/.test(l));

    assert.ok(fromLines.length > 0, `No FROM instruction found in ${rel}`);
    for (const line of fromLines) {
      const imageRef = line.split(/\s+/)[1];
      if (imageRef === 'base') continue;
      assert.match(
        imageRef,
        /@sha256:[0-9a-f]{64}$/,
        `Unpinned base image in ${rel}: ${imageRef}`
      );
    }
  }
});

test('Production Readiness — Protected migrations 001–016 match CHECKSUMS.sha256 exactly', () => {
  const migDir = path.join(ROOT, 'database/migrations');
  const checksumLines = fs
    .readFileSync(path.join(migDir, 'CHECKSUMS.sha256'), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  assert.equal(checksumLines.length, 16, 'Expected 16 protected migrations in CHECKSUMS.sha256');
  for (const line of checksumLines) {
    const [expectedHash, filename] = line.split(/\s+/);
    const actualBytes = fs.readFileSync(path.join(migDir, filename));
    const actualHash = crypto.createHash('sha256').update(actualBytes).digest('hex');
    assert.equal(actualHash, expectedHash, `SHA-256 mismatch for protected migration ${filename}`);
  }
});

test('Production Readiness — Go/No-Go matrix uses strict non-percentage gate decisions', () => {
  const matrix = fs.readFileSync(
    path.join(ROOT, 'docs/audit/production-readiness/PRODUCTION_GO_NO_GO.md'),
    'utf8'
  );
  assert.match(matrix, /\| \*\*1\. Internal Lab \/ Development\*\* \| .* \| \*\*`READY`\*\* \|/);
  assert.match(matrix, /\| \*\*2\. Staging\*\* \| .* \| \*\*`NOT VERIFIED`\*\* \|/);
  assert.match(matrix, /\| \*\*3\. Controlled Pilot \(2,500 endpoints\)\*\* \| .* \| \*\*`NOT READY`\*\* \|/);
  assert.match(matrix, /\| \*\*4\. Government Production\*\* \| .* \| \*\*`NOT READY`\*\* \|/);
  assert.match(matrix, /\| \*\*5\. National-Scale Deployment \(Multi-DC\)\*\* \| .* \| \*\*`NOT READY`\*\* \|/);
});

test('Production Readiness — CI, DevSecOps & Staging Acceptance Pack validate all 11 Helm overlays', () => {
  const required = [
    'dev',
    'integration',
    'sectest',
    'staging',
    'pilot',
    'production',
    'dr',
    'south-asia',
    'airgapped',
    'gcc',
    'multidc',
  ];
  const files = [
    '.github/workflows/ci-platform.yml',
    '.github/workflows/devsecops-pipeline.yml',
    'infrastructure/scripts/run-staging-acceptance-pack.sh',
  ];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const missing = required.filter((env) => !content.includes(env));
    assert.deepEqual(missing, [], `${rel} is missing Helm overlay checks: ${missing.join(', ')}`);
  }
});

test('Production Readiness — Signed CD pipeline covers Staging/Pilot and avoids hardcoded cosignVerified', () => {
  const cd = fs.readFileSync(path.join(ROOT, '.github/workflows/cd-release-rollback.yml'), 'utf8');
  assert.match(cd, /-\s+values-staging\.yaml/);
  assert.match(cd, /-\s+values-pilot\.yaml/);
  assert.match(cd, /-\s+values-production\.yaml/);
  assert.match(cd, /-\s+values-multidc\.yaml/);
  assert.match(cd, /-\s+values-airgapped\.yaml/);
  assert.match(cd, /-\s+values-gcc\.yaml/);
  assert.doesNotMatch(cd, /"cosignVerified":\s*true/);
  assert.match(cd, /"cosignVerified":\s*\$\{COSIGN_VERIFIED\}/);
});

