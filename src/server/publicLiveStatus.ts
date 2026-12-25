import fs from 'fs';
import path from 'path';
import { listMasterDocsCatalog } from './docsService.ts';

export interface PublicLiveStatusSnapshot {
  status: 'ok' | 'degraded';
  service: string;
  provenance: 'LIVE_SERVER';
  environmentTier: 'INTERNAL_LAB' | 'CONTROLLED_STAGING';
  deploymentProfile: 'connected' | 'airgapped';
  uptimeSeconds: number;
  timestamp: string;
  subsystems: {
    rateLimiter: 'HEALTHY' | 'DEGRADED';
    persistence: 'CONNECTED' | 'LOCAL_DEV' | 'UNAVAILABLE';
    wormStorage: 'HEALTHY' | 'UNAVAILABLE';
    revocationPosture: 'COMPLIANT' | 'SINGLE_NODE_DEV';
  };
  repositoryFacts: {
    docsCatalogTotal: number;
    docsPublicCount: number;
    docsRestrictedCount: number;
    docsLastUpdatedIso: string | null;
    postgresMigrationsCount: number | null;
    helmOverlaysCount: number | null;
    adrDocumentsCount: number | null;
    auditReportsCount: number | null;
  };
}

function safeCountMatchingFiles(dirPath: string, pattern: RegExp): number | null {
  try {
    if (!fs.existsSync(dirPath)) return null;
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile() && pattern.test(entry.name)).length;
  } catch {
    return null;
  }
}

function resolveLatestDocsModifiedIso(workspaceRoot: string): string | null {
  const catalog = listMasterDocsCatalog();
  let latestMs = 0;
  for (const entry of catalog) {
    const resolved = path.resolve(workspaceRoot, entry.filePath);
    if (!resolved.startsWith(`${workspaceRoot}${path.sep}`)) continue;
    try {
      const stat = fs.statSync(resolved);
      if (stat.mtimeMs > latestMs) {
        latestMs = stat.mtimeMs;
      }
    } catch {
      // Skip unreadable/missing doc file without fabricating timestamp
    }
  }
  return latestMs > 0 ? new Date(latestMs).toISOString() : null;
}

export function buildPublicLiveStatusSnapshot(params: {
  healthy: boolean;
  rateLimiterHealthy: boolean;
  databaseMode: string;
  wormStorageHealthy: boolean;
  revocationCompliant: boolean;
  workspaceRoot?: string;
  env?: NodeJS.ProcessEnv;
}): PublicLiveStatusSnapshot {
  const workspaceRoot = params.workspaceRoot ?? process.cwd();
  const env = params.env ?? process.env;
  const catalog = listMasterDocsCatalog();
  const docsPublicCount = catalog.filter((d) => !d.restricted).length;
  const docsRestrictedCount = catalog.length - docsPublicCount;

  const adrRootCount = safeCountMatchingFiles(
    path.join(workspaceRoot, 'docs/adr'),
    /^ADR-\d+.*\.md$/i,
  );
  const adrNestedCount = safeCountMatchingFiles(
    path.join(workspaceRoot, 'docs/architecture/adrs'),
    /^ADR-\d+.*\.md$/i,
  );
  const adrDocumentsCount =
    adrRootCount === null && adrNestedCount === null
      ? null
      : (adrRootCount ?? 0) + (adrNestedCount ?? 0);

  const persistence: PublicLiveStatusSnapshot['subsystems']['persistence'] =
    params.databaseMode === 'UNAVAILABLE'
      ? 'UNAVAILABLE'
      : params.databaseMode === 'POSTGRESQL' || params.databaseMode === 'POSTGRES'
        ? 'CONNECTED'
        : 'LOCAL_DEV';

  const rawProfile = (env.GOVSHIELD_DEPLOYMENT_PROFILE || 'connected').trim().toLowerCase();
  const deploymentProfile: 'connected' | 'airgapped' =
    rawProfile === 'airgapped' ? 'airgapped' : 'connected';

  const rawTier = (env.GOVSHIELD_ENVIRONMENT_TIER || '').trim().toUpperCase();
  const environmentTier: 'INTERNAL_LAB' | 'CONTROLLED_STAGING' =
    rawTier === 'CONTROLLED_STAGING' ? 'CONTROLLED_STAGING' : 'INTERNAL_LAB';

  return {
    status: params.healthy ? 'ok' : 'degraded',
    service: 'govshield-platform-web',
    provenance: 'LIVE_SERVER',
    environmentTier,
    deploymentProfile,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    subsystems: {
      rateLimiter: params.rateLimiterHealthy ? 'HEALTHY' : 'DEGRADED',
      persistence,
      wormStorage: params.wormStorageHealthy ? 'HEALTHY' : 'UNAVAILABLE',
      revocationPosture: params.revocationCompliant ? 'COMPLIANT' : 'SINGLE_NODE_DEV',
    },
    repositoryFacts: {
      docsCatalogTotal: catalog.length,
      docsPublicCount,
      docsRestrictedCount,
      docsLastUpdatedIso: resolveLatestDocsModifiedIso(workspaceRoot),
      postgresMigrationsCount: safeCountMatchingFiles(
        path.join(workspaceRoot, 'database/migrations'),
        /^\d{3}_.+\.sql$/,
      ),
      helmOverlaysCount: safeCountMatchingFiles(
        path.join(workspaceRoot, 'infrastructure/helm/govshield-platform'),
        /^values-.+\.yaml$/,
      ),
      adrDocumentsCount,
      auditReportsCount: safeCountMatchingFiles(
        path.join(workspaceRoot, 'docs/audit'),
        /\.md$/i,
      ),
    },
  };
}
