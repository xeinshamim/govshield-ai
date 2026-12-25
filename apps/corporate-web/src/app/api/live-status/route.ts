import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function safeCountFiles(dirPath: string, pattern: RegExp): number | null {
  try {
    if (!fs.existsSync(dirPath)) return null;
    return fs
      .readdirSync(dirPath, { withFileTypes: true })
      .filter((entry) => entry.isFile() && pattern.test(entry.name)).length;
  } catch {
    return null;
  }
}

export function GET() {
  const cwd = process.cwd();
  const repoRoot = path.resolve(cwd, '..', '..');
  const rawProfile = (process.env.GOVSHIELD_DEPLOYMENT_PROFILE || 'connected').trim().toLowerCase();
  const deploymentProfile = rawProfile === 'airgapped' ? 'airgapped' : 'connected';

  const migrationsCount = safeCountFiles(
    path.join(repoRoot, 'database', 'migrations'),
    /^\d{3}_.+\.sql$/,
  );
  const helmOverlaysCount = safeCountFiles(
    path.join(repoRoot, 'infrastructure', 'helm', 'govshield-platform'),
    /^values-.+\.yaml$/,
  );
  const docsAuditCount = safeCountFiles(path.join(repoRoot, 'docs', 'audit'), /\.md$/i);

  return NextResponse.json(
    {
      status: 'ok',
      service: 'govshield-corporate-web',
      provenance: 'LIVE_SERVER',
      deploymentProfile,
      uptimeSeconds: Math.floor(process.uptime()),
      supportedLocales: ['bn', 'en'],
      timestamp: new Date().toISOString(),
      repositoryFacts: {
        postgresMigrationsCount: migrationsCount,
        helmOverlaysCount,
        auditReportsCount: docsAuditCount,
      },
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        Pragma: 'no-cache',
      },
    },
  );
}
