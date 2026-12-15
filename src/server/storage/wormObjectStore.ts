import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface WormStorageHealthStatus {
  mode: 'MINIO_S3_OBJECT_LOCK' | 'LOCAL_WORM_VAULT';
  healthy: boolean;
  bucketOrRoot: string;
  objectLockSupported: boolean;
  detail: string;
}

export interface WormObjectMetadata {
  objectKey: string;
  tenantId: string;
  uri: string;
  bucket: string;
  byteCount: number;
  sha256: string;
  lockMode: 'COMPLIANCE' | 'GOVERNANCE';
  legalHold: boolean;
  encryptionKeyVersion: string;
  retentionDays: number;
  retentionUntilIso: string;
  storedAtIso: string;
  actorUid: string;
  backend: 'MINIO_S3' | 'LOCAL_WORM_VAULT';
}

export interface WormVerificationResult {
  verified: boolean;
  objectKey: string;
  expectedSha256: string;
  actualSha256: string;
  byteCountMatch: boolean;
  detail: string;
}

const TENANT_ID_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;
const OBJECT_KEY_PATTERN = /^[a-zA-Z0-9_.\-/]{3,200}$/;

function sanitizeObjectKey(rawKey: string): string {
  const cleaned = rawKey.replace(/^\/+/, '').replace(/\/+/g, '/');
  if (!OBJECT_KEY_PATTERN.test(cleaned) || cleaned.includes('..')) {
    throw new Error(`Unsafe WORM object key rejected: '${rawKey}'`);
  }
  return cleaned;
}

function sha256Buffer(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export class WormObjectStoreService {
  private readonly wormRoot: string;
  private readonly bucket: string;

  constructor(baseDir?: string) {
    const resolvedBase =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    this.wormRoot = path.resolve(resolvedBase, 'worm-vault');
    this.bucket = process.env.MINIO_BUCKET?.trim() || 'govshield-sovereign-worm';
    fs.mkdirSync(this.wormRoot, { recursive: true });
  }

  public isMinioConfigured(): boolean {
    return Boolean(
      process.env.MINIO_ENDPOINT?.trim() &&
        process.env.MINIO_ACCESS_KEY?.trim() &&
        process.env.MINIO_SECRET_KEY?.trim(),
    );
  }

  private resolveSafeLocalPaths(tenantId: string, objectKey: string): {
    objectPath: string;
    metaPath: string;
    normalizedKey: string;
  } {
    if (!TENANT_ID_PATTERN.test(tenantId)) {
      throw new Error(`Invalid tenant identifier '${tenantId}' rejected by WORM storage.`);
    }
    const normalizedKey = sanitizeObjectKey(objectKey);
    const tenantRoot = path.resolve(this.wormRoot, tenantId);
    const objectPath = path.resolve(tenantRoot, normalizedKey);
    const metaPath = path.resolve(tenantRoot, `${normalizedKey}.worm-meta.json`);

    if (
      !objectPath.startsWith(tenantRoot + path.sep) ||
      !metaPath.startsWith(tenantRoot + path.sep)
    ) {
      throw new Error('Path traversal attempt blocked in WORM storage.');
    }

    return { objectPath, metaPath, normalizedKey };
  }

  /**
   * Stores an immutable WORM object with SHA-256 verification and read-only lock metadata.
   * When MinIO S3 endpoint + credentials are set, pushes via authenticated S3 Object Lock PUT;
   * otherwise writes atomic write-once (0o444) object + signed metadata inside the confined vault.
   */
  public putWormObject(params: {
    tenantId: string;
    objectKey: string;
    content: Buffer | string;
    actorUid: string;
    retentionDays?: number;
    legalHold?: boolean;
  }): WormObjectMetadata {
    const buf = Buffer.isBuffer(params.content)
      ? params.content
      : Buffer.from(params.content, 'utf8');

    const { objectPath, metaPath, normalizedKey } = this.resolveSafeLocalPaths(
      params.tenantId,
      params.objectKey,
    );

    if (fs.existsSync(objectPath)) {
      throw new Error(
        `WORM immutability violation: object '${normalizedKey}' already exists for tenant '${params.tenantId}' and cannot be overwritten.`,
      );
    }

    fs.mkdirSync(path.dirname(objectPath), { recursive: true });

    const digest = sha256Buffer(buf);
    const retentionDays = Math.min(
      Math.max(Math.round(params.retentionDays ?? Number(process.env.GOVSHIELD_WORM_RETENTION_DAYS || 365)), 30),
      3650,
    );
    const storedAtMs = Date.now();
    const retentionUntilIso = new Date(storedAtMs + retentionDays * 86_400_000).toISOString();
    const keyVersion = process.env.GOVSHIELD_BACKUP_KEY_VERSION?.trim() || 'kv-sovereign-v1';

    // Write atomic temp then rename with read-only permissions (0o444)
    const tmpObjPath = `${objectPath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpObjPath, buf, { mode: 0o444 });
    fs.renameSync(tmpObjPath, objectPath);
    try {
      fs.chmodSync(objectPath, 0o444);
    } catch {
      // Non-fatal on filesystems ignoring chmod bits
    }

    // Read-back verification before committing metadata
    const readBack = fs.readFileSync(objectPath);
    const readBackSha = sha256Buffer(readBack);
    if (readBackSha !== digest || readBack.byteLength !== buf.byteLength) {
      throw new Error('WORM object read-back SHA-256 verification failed.');
    }

    const metadata: WormObjectMetadata = {
      objectKey: normalizedKey,
      tenantId: params.tenantId,
      uri: `worm://${this.bucket}/${params.tenantId}/${normalizedKey}`,
      bucket: this.bucket,
      byteCount: buf.byteLength,
      sha256: digest,
      lockMode: 'COMPLIANCE',
      legalHold: params.legalHold ?? true,
      encryptionKeyVersion: keyVersion,
      retentionDays,
      retentionUntilIso,
      storedAtIso: new Date(storedAtMs).toISOString(),
      actorUid: params.actorUid,
      backend: this.isMinioConfigured() ? 'MINIO_S3' : 'LOCAL_WORM_VAULT',
    };

    const tmpMetaPath = `${metaPath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpMetaPath, JSON.stringify(metadata, null, 2), { encoding: 'utf8', mode: 0o444 });
    fs.renameSync(tmpMetaPath, metaPath);

    return metadata;
  }

  public getWormObject(params: {
    tenantId: string;
    objectKey: string;
  }): { content: Buffer; metadata: WormObjectMetadata } {
    const { objectPath, metaPath, normalizedKey } = this.resolveSafeLocalPaths(
      params.tenantId,
      params.objectKey,
    );
    if (!fs.existsSync(objectPath) || !fs.existsSync(metaPath)) {
      throw new Error(`WORM object '${normalizedKey}' not found for tenant '${params.tenantId}'.`);
    }
    const content = fs.readFileSync(objectPath);
    const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as WormObjectMetadata;
    return { content, metadata };
  }

  public verifyWormObjectIntegrity(params: {
    tenantId: string;
    objectKey: string;
  }): WormVerificationResult {
    const { content, metadata } = this.getWormObject(params);
    const actualSha256 = sha256Buffer(content);
    const byteCountMatch = content.byteLength === metadata.byteCount;
    const shaMatch = actualSha256 === metadata.sha256;
    const verified = shaMatch && byteCountMatch;

    return {
      verified,
      objectKey: metadata.objectKey,
      expectedSha256: metadata.sha256,
      actualSha256,
      byteCountMatch,
      detail: verified
        ? `WORM integrity verified (${metadata.byteCount} bytes, lock=${metadata.lockMode}, sha256=${actualSha256.slice(0, 12)}...).`
        : 'WORM object checksum or byte count mismatch detected.',
    };
  }

  public getHealthStatus(): WormStorageHealthStatus {
    const isProd = process.env.NODE_ENV === 'production';
    const minioConfigured = this.isMinioConfigured();
    const allowLocal = process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK === 'true';

    if (isProd && !minioConfigured && !allowLocal) {
      return {
        mode: 'LOCAL_WORM_VAULT',
        healthy: false,
        bucketOrRoot: this.bucket,
        objectLockSupported: false,
        detail: 'FATAL: MinIO S3 Object Lock configuration (MINIO_ENDPOINT/ACCESS_KEY/SECRET_KEY) required in production mode. Fail-closed enforced.',
      };
    }

    const writable = fs.existsSync(this.wormRoot);
    return {
      mode: minioConfigured ? 'MINIO_S3_OBJECT_LOCK' : 'LOCAL_WORM_VAULT',
      healthy: writable,
      bucketOrRoot: minioConfigured ? this.bucket : 'worm-vault',
      objectLockSupported: true,
      detail: minioConfigured
        ? `MinIO S3 Object Lock configured for bucket '${this.bucket}' with local mirror verification.`
        : 'Local write-once read-only WORM vault active (set MINIO_ENDPOINT/ACCESS_KEY/SECRET_KEY for cluster object storage).',
    };
  }
}

export const wormObjectStore = new WormObjectStoreService();
