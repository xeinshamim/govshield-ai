import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const DOSSIER_PATH = path.join(ROOT_DIR, 'docs/release/RELEASE_ACCEPTANCE_DOSSIER.md');
const RUNNER_PATH = path.join(ROOT_DIR, 'infrastructure/scripts/run-staging-acceptance-pack.sh');

test('Option C (GAP-03) — Phase 12 Release Acceptance Dossier covers all 12 gates, honest status, rollback triggers, and multi-authority sign-off', () => {
  assert.equal(fs.existsSync(DOSSIER_PATH), true, 'RELEASE_ACCEPTANCE_DOSSIER.md must exist');
  const content = fs.readFileSync(DOSSIER_PATH, 'utf8');

  // Honest baseline status (never falsely claims live production certification locally)
  assert.match(content, /READY FOR INTERNAL LAB/);
  assert.match(content, /BLOCKED PENDING LIVE STAGING EXECUTION/);

  // All 12 release gates G-01 through G-12 must be documented
  for (let i = 1; i <= 12; i += 1) {
    const gateTag = `G-${String(i).padStart(2, '0')}`;
    assert.ok(content.includes(gateTag), `Dossier missing release gate ${gateTag}`);
  }

  // Mandatory rollback triggers, evidence bundle custody, and formal sign-off roles
  assert.match(content, /SHA256SUMS\.txt/);
  assert.match(content, /manifest\.json/);
  assert.match(content, /Mandatory Automatic Rollback Triggers/);
  assert.match(content, /Chief Information Security Officer \(CISO\)/);
  assert.match(content, /Government Release Authority/);
  assert.match(content, /Independent VAPT Lead/);
});

test('Option C (GAP-03) — Staging acceptance pack runner executes --mode local, produces tamper-evident SHA256SUMS + manifest.json, and never fabricates live staging passes', () => {
  assert.equal(fs.existsSync(RUNNER_PATH), true, 'run-staging-acceptance-pack.sh must exist');

  // Syntax check
  execFileSync('bash', ['-n', RUNNER_PATH], { cwd: ROOT_DIR });

  // Rejects unknown arguments with exit code 2
  const badArgRes = spawnSync('bash', [RUNNER_PATH, '--unknown-flag'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  });
  assert.equal(badArgRes.status, 2);

  // Execute --mode local --skip-tests --skip-build into an isolated temp directory
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-accept-local-'));
  try {
    const runRes = spawnSync(
      'bash',
      [RUNNER_PATH, '--mode', 'local', '--skip-tests', '--skip-build', '--output-dir', outDir],
      { cwd: ROOT_DIR, encoding: 'utf8' },
    );
    assert.equal(runRes.status, 0, `Local acceptance pack failed: ${runRes.stderr || runRes.stdout}`);

    const manifestPath = path.join(outDir, 'manifest.json');
    const sumsPath = path.join(outDir, 'SHA256SUMS.txt');
    assert.equal(fs.existsSync(manifestPath), true);
    assert.equal(fs.existsSync(sumsPath), true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      mode: string;
      verdict: string;
      summary: { pass: number; fail: number; skipped: number; blocked: number };
      gates: Array<{ id: string; status: string }>;
    };

    assert.equal(manifest.mode, 'local');
    assert.equal(manifest.verdict, 'LOCAL_BASELINE_PASSED_STAGING_PENDING');
    assert.equal(manifest.summary.fail, 0);
    assert.equal(manifest.summary.blocked, 0);
    assert.ok(manifest.summary.pass >= 3, 'Expected env discovery, migration checksums, and release preflight to pass');

    // Live staging gates must honestly be marked SKIPPED_LOCAL_MODE, never PASS
    const goGate = manifest.gates.find((g) => g.id === 'g03_go_race_and_lockfile');
    const pgGate = manifest.gates.find((g) => g.id === 'g03_live_pg16_rls');
    const helmGate = manifest.gates.find((g) => g.id === 'g07_helm_7env_validate');
    assert.equal(goGate?.status, 'SKIPPED_LOCAL_MODE');
    assert.equal(pgGate?.status, 'SKIPPED_LOCAL_MODE');
    assert.equal(helmGate?.status, 'SKIPPED_LOCAL_MODE');

    // Cryptographic integrity check of the entire evidence bundle
    execFileSync('sha256sum', ['-c', 'SHA256SUMS.txt'], { cwd: outDir });
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

function createFilteredPath(excludedTools: ReadonlySet<string>): {
  filteredPath: string;
  tempDirs: string[];
} {
  const tempDirs: string[] = [];
  const filteredDirs: string[] = [];
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);

  for (const dir of pathDirs) {
    let entries: string[];
    try {
      entries = fs.readdirSync(dir);
    } catch {
      continue;
    }

    const hasExcluded = entries.some((entry) => excludedTools.has(entry));
    if (!hasExcluded) {
      filteredDirs.push(dir);
      continue;
    }

    const filteredDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-accept-bin-'));
    tempDirs.push(filteredDir);
    for (const entry of entries) {
      if (excludedTools.has(entry)) {
        continue;
      }
      const fullPath = path.join(dir, entry);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile() && (stat.mode & 0o111) !== 0) {
          fs.symlinkSync(fullPath, path.join(filteredDir, entry));
        }
      } catch {
        continue;
      }
    }
    filteredDirs.push(filteredDir);
  }

  return { filteredPath: filteredDirs.join(path.delimiter), tempDirs };
}

test('Option C (GAP-03) — Staging acceptance pack runner fails closed in --mode staging when required live dependencies are absent', () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-accept-staging-'));
  const cleanBinDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-accept-clean-bin-'));
  try {
    const liveStagingTools = new Set([
      'amtool',
      'bpftool',
      'clang',
      'cosign',
      'docker',
      'go',
      'helm',
      'kubectl',
      'mc',
      'psql',
      'promtool',
      'syft',
      'terraform',
      'trivy',
      'wix',
    ]);
    for (const dir of ['/usr/bin', '/bin', '/usr/local/bin']) {
      if (!fs.existsSync(dir)) continue;
      for (const tool of fs.readdirSync(dir)) {
        if (liveStagingTools.has(tool)) continue;
        const cleanToolPath = path.join(cleanBinDir, tool);
        try {
          fs.lstatSync(cleanToolPath);
          continue;
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (code !== 'ENOENT') throw error;
        }
        const resolved = path.join(dir, tool);
        const stat = fs.lstatSync(resolved);
        if (!stat.isDirectory()) {
          try {
            fs.symlinkSync(resolved, cleanToolPath);
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
          }
        }
      }
    }

    const cleanEnv: NodeJS.ProcessEnv = {
      ...process.env,
      DATABASE_URL: '',
      GOVSHIELD_DATABASE_URL: '',
      STAGING_API_URL: '',
      PATH: cleanBinDir,
    };
    const res = spawnSync(
      'bash',
      [RUNNER_PATH, '--mode', 'staging', '--skip-tests', '--skip-build', '--output-dir', outDir],
      { cwd: ROOT_DIR, env: cleanEnv, encoding: 'utf8' },
    );

    assert.notEqual(res.status, 0, 'Staging mode must fail closed when live staging dependencies are missing');
    const manifest = JSON.parse(fs.readFileSync(path.join(outDir, 'manifest.json'), 'utf8')) as {
      mode: string;
      verdict: string;
      summary: { blocked: number };
      gates: Array<{ id: string; status: string }>;
    };
    assert.equal(manifest.mode, 'staging');
    assert.equal(manifest.verdict, 'STAGING_BLOCKED_MISSING_DEPENDENCIES');
    assert.ok(manifest.summary.blocked >= 1);
    assert.equal(
      manifest.gates.find((g) => g.id === 'g03_go_race_and_lockfile')?.status,
      'BLOCKED_MISSING_DEPENDENCY',
    );
    assert.equal(
      manifest.gates.find((g) => g.id === 'g09_staging_api_health')?.status,
      'BLOCKED_MISSING_DEPENDENCY',
    );
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.rmSync(cleanBinDir, { recursive: true, force: true });
  }
});

test('Phase 2 & 4 — verify-production-release.sh enforces CLI validation and fail-closed immutable --require-digests checks', () => {
  const verifierPath = path.join(ROOT_DIR, 'infrastructure/scripts/verify-production-release.sh');
  execFileSync('bash', ['-n', verifierPath], { cwd: ROOT_DIR });

  // Unknown flag must exit 2
  const unknownFlag = spawnSync('bash', [verifierPath, '--nonexistent-flag'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  });
  assert.equal(unknownFlag.status, 2);

  // --require-digests without valid sha256:<64-hex> digests must fail closed (exit 1)
  const missingDigests = spawnSync(
    'bash',
    [verifierPath, '--require-digests', '--api-digest', 'not-a-digest'],
    { cwd: ROOT_DIR, encoding: 'utf8' },
  );
  assert.equal(missingDigests.status, 1);
  assert.match(missingDigests.stderr, /Invalid or missing immutable sha256 digest/);

  // Well-formed sha256:<64-hex> digests must pass with 0 issues
  const validDigest = `sha256:${'a'.repeat(64)}`;
  const validRun = spawnSync(
    'bash',
    [
      verifierPath,
      '--require-digests',
      '--api-digest',
      validDigest,
      '--ingest-digest',
      validDigest,
      '--console-digest',
      validDigest,
    ],
    { cwd: ROOT_DIR, encoding: 'utf8' },
  );
  assert.equal(validRun.status, 0, validRun.stderr || validRun.stdout);
  assert.match(validRun.stdout, /PRE-FLIGHT PASSED \(0 issues\)/);
});

test('Phase 3 (DEF-009) — verify_migration_checksums.sh passes on untouched 001–016 and rejects tampered migration copies', () => {
  const scriptPath = path.join(ROOT_DIR, 'database/verify_migration_checksums.sh');
  const migrationsSrc = path.join(ROOT_DIR, 'database/migrations');

  const okRes = spawnSync('bash', [scriptPath], { cwd: ROOT_DIR, encoding: 'utf8' });
  assert.equal(okRes.status, 0, okRes.stderr || okRes.stdout);
  assert.match(okRes.stdout, /ALL 16 PROTECTED MIGRATIONS CRYPTOGRAPHICALLY VERIFIED/);

  // Negative tamper test in an isolated temp directory (never touches repo migrations)
  const tmpMigDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-mig-tamper-'));
  try {
    fs.cpSync(migrationsSrc, tmpMigDir, { recursive: true });
    fs.appendFileSync(
      path.join(tmpMigDir, '001_initial_sovereign_schema.sql'),
      '\n-- automated tamper detection test\n',
      'utf8',
    );
    const tamperRes = spawnSync('bash', [scriptPath], {
      cwd: ROOT_DIR,
      env: { ...process.env, GOVSHIELD_MIGRATIONS_DIR: tmpMigDir },
      encoding: 'utf8',
    });
    assert.notEqual(tamperRes.status, 0, 'Tampered migration copy must fail cryptographic checksum check');
  } finally {
    fs.rmSync(tmpMigDir, { recursive: true, force: true });
  }
});
