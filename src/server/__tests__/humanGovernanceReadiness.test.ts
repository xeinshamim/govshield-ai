import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadAllowlistedDocument, loadRestrictedDocument } from '../docsService.ts';

const ROOT = process.cwd();

function readRel(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('Human Governance 1: CODEOWNERS, PR template, Issue templates & CONTRIBUTING enforce human sign-off and provenance rules', () => {
  const codeowners = readRel('.github/CODEOWNERS');
  assert.ok(codeowners.includes('/services/api/'), 'CODEOWNERS must cover /services/api/');
  assert.ok(codeowners.includes('/database/migrations/'), 'CODEOWNERS must cover /database/migrations/');
  assert.ok(codeowners.includes('/agents/linux-endpoint/'), 'CODEOWNERS must cover /agents/linux-endpoint/');
  assert.ok(codeowners.includes('/agents/windows-endpoint/'), 'CODEOWNERS must cover /agents/windows-endpoint/');
  assert.ok(codeowners.includes('@govshield-ai/appsec-reviewers'), 'CODEOWNERS must enforce AppSec review on critical boundaries');

  const prTemplate = readRel('.github/PULL_REQUEST_TEMPLATE.md');
  assert.ok(/provenance/i.test(prTemplate), 'PR template must require code provenance disclosure');
  assert.ok(/signed/i.test(prTemplate) || /GPG|SSH/i.test(prTemplate), 'PR template must cover signed commits / human review');
  assert.ok(/RLS|tenant/i.test(prTemplate), 'PR template must include tenant isolation / RLS checklist');

  const secIssue = readRel('.github/ISSUE_TEMPLATE/security_audit_finding.md');
  assert.ok(secIssue.includes('Severity'), 'Security audit finding template must capture severity');

  const rfcIssue = readRel('.github/ISSUE_TEMPLATE/architecture_rfc.md');
  assert.ok(rfcIssue.includes('ADR'), 'Architecture RFC template must reference ADR governance');

  const contributing = readRel('CONTRIBUTING.md');
  assert.ok(contributing.includes('git commit -S'), 'CONTRIBUTING.md must require signed commits');
  assert.ok(contributing.includes('Track A'), 'CONTRIBUTING.md must document Track A sovereign boundary');
  assert.ok(contributing.includes('verify:all'), 'CONTRIBUTING.md must document local verification command');
});

test('Human Governance 2: Handover & Provenance Policy is honest, complete, and restricted in Master Docs Catalog', () => {
  const policyPath = 'docs/governance/HUMAN_ENGINEERING_HANDOVER_AND_PROVENANCE_POLICY.md';
  const policy = readRel(policyPath);

  assert.ok(policy.includes('PENDING_HUMAN_REVIEW') || policy.includes('PENDING_HUMAN_EXECUTION'),
    'Handover policy must explicitly mark external live verification gates as pending human execution/review');
  assert.ok(/never fabricate|forging|honest/i.test(policy),
    'Handover policy must explicitly prohibit fabricating human authorship or audit certifications');
  assert.ok(policy.includes('export-track-a-release.sh'),
    'Handover policy must reference the Track A sovereign release export script');

  // Must be registered as restricted (Z4-Command) in Master Docs Catalog
  assert.equal(
    loadAllowlistedDocument('human-engineering-handover'),
    null,
    'Handover policy must NOT be exposed via unauthenticated public allowlist',
  );
  const restricted = loadRestrictedDocument('human-engineering-handover');
  assert.ok(restricted, 'Handover policy must be registered in MASTER_DOCS_CATALOG as a restricted document');
  assert.ok(restricted.lineCount >= 80, `Expected thorough handover policy (>=80 lines), got ${restricted.lineCount}`);
});

test('Human Governance 3: Track A release isolation script passes --check and exports a clean sovereign tree', () => {
  const scriptPath = path.join(ROOT, 'infrastructure/scripts/export-track-a-release.sh');
  assert.ok(fs.existsSync(scriptPath), 'Missing infrastructure/scripts/export-track-a-release.sh');

  // 1. Bash syntax check
  execFileSync('bash', ['-n', scriptPath], { cwd: ROOT, encoding: 'utf8' });

  // 2. Dry-run boundary check
  const checkOut = execFileSync('bash', [scriptPath, '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.match(checkOut, /TRACK A CHECK PASSED/);

  // 3. Real isolated export into disposable tmpdir outside workspace
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'govshield-track-a-export-'));
  try {
    const exportOut = execFileSync('bash', [scriptPath, '--out', tmpDir], { cwd: ROOT, encoding: 'utf8' });
    assert.match(exportOut, /Track A sovereign release exported cleanly/);

    // Verify Track A core artifacts exist in export
    for (const expected of [
      'services/api/app/main.py',
      'services/ingest/Dockerfile',
      'agents/linux-endpoint/Dockerfile',
      'agents/windows-endpoint/deploy/govshield-windows-agent.wxs',
      'apps/console/package.json',
      'apps/corporate-web/package.json',
      'database/verify_migration_checksums.sh',
      'infrastructure/helm/govshield-platform/values-production.yaml',
      '.github/CODEOWNERS',
      'CONTRIBUTING.md',
      'TRACK_A_MANIFEST.sha256',
    ]) {
      assert.ok(fs.existsSync(path.join(tmpDir, expected)), `Track A export missing expected file: ${expected}`);
    }

    // Verify Track B / AI Studio preview artifacts are strictly excluded
    for (const forbidden of [
      'metadata.json',
      'firebase-applet-config.json',
      'firestore.rules',
      'server.ts',
      'src',
      '.aistudio',
      '.govshield-data',
      'bun.lock',
    ]) {
      assert.equal(
        fs.existsSync(path.join(tmpDir, forbidden)),
        false,
        `Track A export must NOT include AI Studio / Track B artifact: ${forbidden}`,
      );
    }

    // Verify SHA-256 manifest has valid format and >= 100 files
    const manifestLines = fs
      .readFileSync(path.join(tmpDir, 'TRACK_A_MANIFEST.sha256'), 'utf8')
      .trim()
      .split('\n');
    assert.ok(manifestLines.length >= 100, `Expected >= 100 files in TRACK_A_MANIFEST.sha256, got ${manifestLines.length}`);
    assert.match(manifestLines[0], /^[0-9a-f]{64}  .+$/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Human Governance 4: CI and DevSecOps pipelines enforce Track A release boundary & governance gate', () => {
  const ci = readRel('.github/workflows/ci-platform.yml');
  const devsecops = readRel('.github/workflows/devsecops-pipeline.yml');

  assert.ok(
    ci.includes('bash infrastructure/scripts/export-track-a-release.sh --check'),
    'ci-platform.yml must run export-track-a-release.sh --check',
  );
  assert.ok(
    devsecops.includes('bash infrastructure/scripts/export-track-a-release.sh --check'),
    'devsecops-pipeline.yml must run export-track-a-release.sh --check',
  );
});
