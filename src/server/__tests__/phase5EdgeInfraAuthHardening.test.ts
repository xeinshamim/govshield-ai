import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MetricsService,
  escapePrometheusLabel,
  normalizeMetricRoute,
} from '../metricsService.ts';

const REPO_ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

test('Phase 5: govshield-console NetworkPolicy allows Redis 6379 egress under default-deny', () => {
  const netpol = readRepoFile('infrastructure/helm/govshield-platform/templates/networkpolicies.yaml');
  assert.match(netpol, /name:\s*govshield-default-deny-all/);

  const consoleSectionStart = netpol.indexOf('name: govshield-console-netpol');
  assert.ok(consoleSectionStart > 0, 'govshield-console-netpol must exist');
  const nextDocIdx = netpol.indexOf('\n---', consoleSectionStart);
  const consoleSection = netpol.slice(consoleSectionStart, nextDocIdx === -1 ? undefined : nextDocIdx);

  assert.match(consoleSection, /app\.kubernetes\.io\/name:\s*govshield-redis/);
  assert.match(consoleSection, /port:\s*6379/);
  assert.match(consoleSection, /app\.kubernetes\.io\/name:\s*govshield-api/);
  assert.match(consoleSection, /app\.kubernetes\.io\/name:\s*govshield-keycloak/);
});

test('Phase 5: ExternalSecret defines all required secretKeyRef entries from deployments.yaml', () => {
  const deployments = readRepoFile('infrastructure/helm/govshield-platform/templates/deployments.yaml');
  const externalSecrets = readRepoFile('infrastructure/helm/govshield-platform/templates/external-secrets.yaml');

  const requiredKeys = [
    'database-url',
    'redis-url',
    'oidc-console-client-secret',
    'console-session-secret',
  ];
  for (const key of requiredKeys) {
    assert.match(
      externalSecrets,
      new RegExp(`secretKey:\\s*${key}\\b`),
      `ExternalSecret missing required key ${key}`,
    );
  }

  // Every non-optional secretKeyRef block in deployments.yaml must exist in external-secrets.yaml
  const secretKeyRefs = [...deployments.matchAll(/secretKeyRef:\s*\n\s*name:[^\n]+\n\s*key:\s*([a-z0-9-]+)(?:\n\s*optional:\s*(true|false))?/g)];
  assert.ok(secretKeyRefs.length >= 4, 'Expected secretKeyRef entries in deployments.yaml');
  for (const match of secretKeyRefs) {
    const key = match[1];
    const isOptional = match[2] === 'true';
    if (!isOptional) {
      assert.match(
        externalSecrets,
        new RegExp(`secretKey:\\s*${key}\\b`),
        `Non-optional deployments.yaml secretKeyRef "${key}" is missing from external-secrets.yaml`,
      );
    }
  }

  // Specifically verify govshield-console REDIS_URL is mandatory (optional: false)
  const consoleStart = deployments.indexOf('eq $item.envType "console"');
  assert.ok(consoleStart > 0);
  const consoleBlock = deployments.slice(consoleStart, deployments.indexOf('volumeMounts:', consoleStart));
  assert.match(
    consoleBlock,
    /name:\s*REDIS_URL[\s\S]*?key:\s*redis-url\s*\n\s*optional:\s*false/,
    'govshield-console REDIS_URL must be optional: false when distributed revocation is required',
  );
  assert.match(consoleBlock, /name:\s*GOVSHIELD_REQUIRE_DISTRIBUTED_REVOCATION\s*\n\s*value:\s*"true"/);
});

test('Phase 5: docker-compose console waits for healthy Redis and ingest fails closed on partial mTLS', () => {
  const compose = readRepoFile('infrastructure/docker/docker-compose.platform.yml');
  const consoleStart = compose.indexOf('  govshield-console:');
  assert.ok(consoleStart > 0);
  const nextSvcIdx = compose.indexOf('\n  ollama:', consoleStart);
  const consoleBlock = compose.slice(consoleStart, nextSvcIdx === -1 ? undefined : nextSvcIdx);
  assert.match(consoleBlock, /redis:\s*\n\s*condition:\s*service_healthy/);

  const ingestMain = readRepoFile('services/ingest/cmd/ingest/main.go');
  assert.match(ingestMain, /MinVersion:\s*tls\.VersionTLS13/);
  assert.match(ingestMain, /ClientAuth:\s*tls\.RequireAndVerifyClientCert/);
  assert.match(ingestMain, /hasAnyTLS\s*:=\s*tlsCertFile != "" \|\| tlsKeyFile != "" \|\| tlsCAFile != ""/);
  assert.match(ingestMain, /if hasAnyTLS && !mtlsEnabled\s*\{\s*log\.Fatalf/);
  assert.match(ingestMain, /if mtlsEnabled\s*\{[\s\S]*?StatusUnauthorized/);
});

test('Phase 5: MetricsService escapes Prometheus labels, normalizes dynamic routes, and bounds cardinality', async () => {
  assert.equal(escapePrometheusLabel('a"b\\c\nd\re'), 'a\\"b\\\\c\\nd\\re');
  assert.equal(
    normalizeMetricRoute('/api/v1/cases/11111111-2222-3333-4444-555555555555/items/98765'),
    '/api/v1/cases/:id/items/:id',
  );
  assert.equal(
    normalizeMetricRoute('/api/v1/objects/0123456789abcdef0123456789abcdef'),
    '/api/v1/objects/:id',
  );

  const svc = new MetricsService();
  svc.recordHttpRequest('GET', '/api/probe"}\nfake_metric 1', 404);
  for (let i = 0; i < 650; i++) {
    svc.recordHttpRequest('GET', `/api/dynamic-route-prefix-${i}`, 404);
  }
  const output = await svc.generatePrometheusMetrics();
  assert.doesNotMatch(output, /^fake_metric 1$/m, 'Prometheus exposition must not allow newline label injection');
  assert.match(output, /route="\/api\/probe\\"\}\s*fake_metric 1"/);
  assert.match(output, /route="\/__overflow__"/, 'High-cardinality routes must collapse into /__overflow__');

  const httpLines = output
    .split('\n')
    .filter((line) => line.startsWith('govshield_http_requests_total{'));
  assert.ok(httpLines.length <= 513, `Expected bounded HTTP metric series <= 513, got ${httpLines.length}`);
});

test('Phase 5: server.ts normalizes Origin host comparison and denies tenantless non-admin AI analyze calls', () => {
  const serverSource = readRepoFile('server.ts');
  assert.match(
    serverSource,
    /const originHost = new URL\(origin\)\.host\.toLowerCase\(\);\s*\n\s*if \(originHost !== rawExpectedHost\.toLowerCase\(\)\)/,
    '/api/contact must compare Origin and Host case-insensitively',
  );
  assert.match(
    serverSource,
    /const verifiedTenantId\s*=\s*requestedTenant\s*\|\|\s*assignedTenant\s*\|\|\s*\(req\.authIdentity!\.isPlatformAdmin \? 'tenant-bd-sovereign-pilot' : ''\);/,
    '/api/ai/analyze must not assign default pilot tenant to non-admin callers without tenant membership',
  );
  assert.match(serverSource, /typeSlug:\s*'tenant-membership-required'/);
});
