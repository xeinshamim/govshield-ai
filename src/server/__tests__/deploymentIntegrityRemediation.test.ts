import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();

function readText(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function sha256File(relPath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, relPath))).digest('hex');
}

test('DEF-01 — govshield/dr-tools Dockerfile exists, is digest-pinned, non-root, and wired into Harbor pipeline', () => {
  const drDockerfile = readText('infrastructure/dr/Dockerfile');
  assert.match(drDockerfile, /^FROM alpine:3\.21@sha256:[0-9a-f]{64}$/m);
  assert.ok(drDockerfile.includes('postgresql16-client'));
  assert.ok(drDockerfile.includes('age'));
  assert.ok(drDockerfile.includes('USER 10001:10001'));
  assert.ok(drDockerfile.includes('COPY --chmod=0555 backup-sovereign-state.sh /opt/govshield/dr/backup-sovereign-state.sh'));
  assert.ok(drDockerfile.includes('COPY --chmod=0555 restore-sovereign-state.sh /opt/govshield/dr/restore-sovereign-state.sh'));

  const harborScript = readText('infrastructure/harbor/harbor-build-sign-push.sh');
  assert.ok(harborScript.includes('"govshield-dr-tools|infrastructure/dr/Dockerfile|infrastructure/dr"'));
});

test('DEF-02 — Root Dockerfile explicitly supports opt-in /opt/pysigma-venv build while defaulting to minimal fail-closed runtime', () => {
  const rootDockerfile = readText('Dockerfile');
  assert.ok(rootDockerfile.includes('ARG GOVSHIELD_ENABLE_PYSIGMA=0'));
  assert.ok(rootDockerfile.includes('/opt/pysigma-venv/bin/pip install --no-cache-dir -r /app/services/pysigma_worker/requirements-pysigma.txt'));
  assert.ok(rootDockerfile.includes('USER 10001:10001'));
});

test('DEF-04 — Node 22 LTS engines, lockfiles, and strict npm ci enforcement across all workspaces and GitHub Actions', () => {
  for (const rel of ['.', 'apps/console', 'apps/corporate-web']) {
    const pkg = JSON.parse(readText(path.join(rel, 'package.json')));
    const lock = JSON.parse(readText(path.join(rel, 'package-lock.json')));
    assert.ok(
      typeof pkg.engines?.node === 'string' && pkg.engines.node.includes('22'),
      `${rel}/package.json must declare Node 22 engines`,
    );
    assert.equal(lock.lockfileVersion, 3, `${rel}/package-lock.json must be lockfileVersion 3`);
  }

  for (const wf of ['.github/workflows/ci-platform.yml', '.github/workflows/devsecops-pipeline.yml']) {
    const content = readText(wf);
    assert.ok(!content.includes('|| npm install'), `${wf} must not silently fall back to npm install`);
    assert.ok(!content.includes('node-version: "24"'), `${wf} must align on Node 22 LTS matching Dockerfiles`);
    assert.ok(content.includes('node-version: "22"'), `${wf} must pin Node 22`);
  }
});

test('DEF-06 — Compose image tags, healthchecks, metrics token enforcement, and GitLab CI Cosign verification are aligned', () => {
  const platformCompose = readText('infrastructure/docker/docker-compose.platform.yml');
  assert.ok(platformCompose.includes('image: govshield/corporate-web:1.0.0'));
  assert.ok(!platformCompose.includes('image: govshield/corporate-web:0.1.0'));
  assert.ok(
    platformCompose.includes(
      'GOVSHIELD_METRICS_SCRAPE_TOKEN: ${GOVSHIELD_METRICS_SCRAPE_TOKEN:?GOVSHIELD_METRICS_SCRAPE_TOKEN must be set}',
    ),
  );
  assert.ok(!platformCompose.includes('GOVSHIELD_METRICS_SCRAPE_TOKEN: ${GOVSHIELD_METRICS_SCRAPE_TOKEN:-}'));

  const corpCompose = readText('apps/corporate-web/docker-compose.yml');
  assert.ok(corpCompose.includes("fetch('http://127.0.0.1:3000/api/health')"));
  assert.ok(!corpCompose.includes('"wget"'));

  const gitlabCi = readText('.gitlab-ci.yml');
  assert.ok(gitlabCi.includes('root-workspace-test:'));
  assert.ok(gitlabCi.includes('postgres-migrations-rls:'));
  assert.ok(gitlabCi.includes('supply-chain-trivy-scan:'));
  assert.ok(gitlabCi.includes('cosign verify --key'));
  assert.ok(gitlabCi.includes('image: alpine:3.21'));
});

test('DEF-07 — Workspace hygiene excludes obsolete artifacts and mirrored cross-app public assets maintain SHA-256 parity', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'bun.lock')), false, 'Obsolete bun.lock must not exist');
  assert.equal(
    fs.existsSync(path.join(ROOT, 'dist/assets/aistudio')),
    false,
    'Production dist/assets/aistudio must never be emitted by Vite build',
  );
  assert.ok(readText('.gitignore').includes('public/assets/aistudio/'));
  assert.ok(readText('.dockerignore').includes('public/assets/aistudio'));
  assert.ok(readText('vite.config.ts').includes("path.resolve(distDir, 'assets/aistudio')"));
  assert.ok(readText('server.ts').includes("app.use('/assets/aistudio'"));
  assert.equal(fs.existsSync(path.join(ROOT, 'test-results')), false, 'Stale test-results must not exist');

  const mirroredPairs: Array<[string, string]> = [
    ['src/assets/images/airgap-vault-topology.webp', 'apps/corporate-web/public/images/airgap-vault-topology.webp'],
    ['public/assets/og-govshield-hero.jpg', 'apps/corporate-web/public/images/og-govshield-hero.jpg'],
    [
      'public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf',
      'apps/corporate-web/public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf',
    ],
  ];
  for (const [srcA, srcB] of mirroredPairs) {
    assert.equal(sha256File(srcA), sha256File(srcB), `Mirrored asset SHA-256 mismatch: ${srcA} vs ${srcB}`);
  }
});
