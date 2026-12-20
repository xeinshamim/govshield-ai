import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  GetObjectCommand,
  GetObjectLockConfigurationCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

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
  s3VersionId?: string;
  s3Etag?: string;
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

function sha256Base64(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('base64');
}

function md5Base64(buf: Buffer): string {
  return crypto.createHash('md5').update(buf).digest('base64');
}

export class WormObjectStoreService {
  private readonly wormRoot: string;
  private readonly bucket: string;
  private s3Client: S3Client | null = null;
  private s3EndpointMemo = '';
  private minioObjectLockVerified: boolean | null = null;

  private readonly customS3Client: S3Client | null = null;

  constructor(baseDir?: string, options?: { s3Client?: S3Client; bucket?: string }) {
    const resolvedBase =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    this.wormRoot = path.resolve(resolvedBase, 'worm-vault');
    this.bucket =
      options?.bucket?.trim() ||
      process.env.GOVSHIELD_S3_BUCKET?.trim() ||
      process.env.MINIO_BUCKET?.trim() ||
      'govshield-sovereign-worm';
    this.customS3Client = options?.s3Client ?? null;
    fs.mkdirSync(this.wormRoot, { recursive: true });
  }

  private getS3EnvConfig(): {
    endpoint: string;
    accessKey: string;
    secretKey: string;
    region: string;
    useSsl: boolean;
  } | null {
    const endpoint =
      process.env.GOVSHIELD_S3_ENDPOINT?.trim() ||
      process.env.MINIO_ENDPOINT?.trim() ||
      '';
    const accessKey =
      process.env.GOVSHIELD_S3_ACCESS_KEY?.trim() ||
      process.env.MINIO_ACCESS_KEY?.trim() ||
      '';
    const secretKey =
      process.env.GOVSHIELD_S3_SECRET_KEY?.trim() ||
      process.env.MINIO_SECRET_KEY?.trim() ||
      '';
    if (!endpoint || !accessKey || !secretKey) {
      return null;
    }
    const region =
      process.env.GOVSHIELD_S3_REGION?.trim() ||
      process.env.MINIO_REGION?.trim() ||
      'bd-dhaka-1';
    const rawSsl =
      process.env.GOVSHIELD_S3_USE_SSL?.trim() ??
      process.env.MINIO_USE_SSL?.trim();
    const useSsl = rawSsl !== 'false';
    return { endpoint, accessKey, secretKey, region, useSsl };
  }

  public isMinioConfigured(): boolean {
    return Boolean(this.customS3Client || this.getS3EnvConfig());
  }

  private getS3Client(): S3Client | null {
    if (this.customS3Client) {
      return this.customS3Client;
    }
    const cfg = this.getS3EnvConfig();
    if (!cfg) {
      return null;
    }
    const endpoint = /^https?:\/\//i.test(cfg.endpoint)
      ? cfg.endpoint
      : `${cfg.useSsl ? 'https' : 'http'}://${cfg.endpoint}`;
    if (!this.s3Client || this.s3EndpointMemo !== endpoint) {
      this.s3Client = new S3Client({
        endpoint,
        region: cfg.region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: cfg.accessKey,
          secretAccessKey: cfg.secretKey,
        },
      });
      this.s3EndpointMemo = endpoint;
    }
    return this.s3Client;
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
   * Async production-grade WORM write.
   * When MinIO S3 credentials are configured, issues a real S3 PutObject with
   * ObjectLockMode=COMPLIANCE, ObjectLockRetainUntilDate, ObjectLockLegalHoldStatus,
   * and SHA-256 checksum verification before writing local mirror metadata.
   * Fails closed if MinIO is configured and the S3 PutObject fails.
   */
  public async putWormObjectAsync(params: {
    tenantId: string;
    objectKey: string;
    content: Buffer | string;
    actorUid: string;
    retentionDays?: number;
    legalHold?: boolean;
  }): Promise<WormObjectMetadata> {
    const buf = Buffer.isBuffer(params.content)
      ? params.content
      : Buffer.from(params.content, 'utf8');

    const { objectPath, metaPath, normalizedKey } = this.resolveSafeLocalPaths(
      params.tenantId,
      params.objectKey,
    );

    const client = this.getS3Client();
    if (!client) {
      if (process.env.NODE_ENV === 'production' && process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK !== 'true') {
        throw new Error(
          'Production Security Failure: MinIO/S3 Object Lock (GOVSHIELD_S3_ENDPOINT/ACCESS_KEY/SECRET_KEY or MINIO_*) is required in production mode.',
        );
      }
      return this.putWormObject(params);
    }

    const digest = sha256Buffer(buf);
    const retentionDays = Math.min(
      Math.max(Math.round(params.retentionDays ?? Number(process.env.GOVSHIELD_WORM_RETENTION_DAYS || 365)), 30),
      3650,
    );
    const storedAtMs = Date.now();
    const retainUntil = new Date(storedAtMs + retentionDays * 86_400_000);
    const retentionUntilIso = retainUntil.toISOString();
    const keyVersion = process.env.GOVSHIELD_BACKUP_KEY_VERSION?.trim() || 'kv-sovereign-v1';
    const s3Key = `${params.tenantId}/${normalizedKey}`;
    const legalHold = params.legalHold ?? true;

    const putRes = await client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: s3Key,
        Body: buf,
        ContentMD5: md5Base64(buf),
        ChecksumSHA256: sha256Base64(buf),
        ObjectLockMode: 'COMPLIANCE',
        ObjectLockRetainUntilDate: retainUntil,
        ObjectLockLegalHoldStatus: legalHold ? 'ON' : 'OFF',
        Metadata: {
          'govshield-tenant-id': params.tenantId,
          'govshield-actor-uid': params.actorUid,
          'govshield-sha256': digest,
          'govshield-key-version': keyVersion,
        },
      }),
    );

    // Read-back verification from S3 before committing metadata
    const getRes = await client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: s3Key,
        VersionId: putRes.VersionId,
      }),
    );
    const bytes = getRes.Body ? Buffer.from(await getRes.Body.transformToByteArray()) : Buffer.alloc(0);
    if (sha256Buffer(bytes) !== digest || bytes.byteLength !== buf.byteLength) {
      throw new Error('MinIO S3 WORM read-back SHA-256 verification failed.');
    }

    const metadata: WormObjectMetadata = {
      objectKey: normalizedKey,
      tenantId: params.tenantId,
      uri: `s3://${this.bucket}/${s3Key}`,
      bucket: this.bucket,
      byteCount: buf.byteLength,
      sha256: digest,
      lockMode: 'COMPLIANCE',
      legalHold,
      encryptionKeyVersion: keyVersion,
      retentionDays,
      retentionUntilIso,
      storedAtIso: new Date(storedAtMs).toISOString(),
      actorUid: params.actorUid,
      backend: 'MINIO_S3',
      s3VersionId: putRes.VersionId,
      s3Etag: putRes.ETag,
    };

    // Write local mirror metadata (non-authoritative cache for fast inspection)
    fs.mkdirSync(path.dirname(objectPath), { recursive: true });
    if (!fs.existsSync(metaPath)) {
      const tmpMetaPath = `${metaPath}.tmp-${process.pid}`;
      fs.writeFileSync(tmpMetaPath, JSON.stringify(metadata, null, 2), { encoding: 'utf8', mode: 0o444 });
      fs.renameSync(tmpMetaPath, metaPath);
    }

    this.minioObjectLockVerified = true;
    return metadata;
  }

  /**
   * Synchronous local write-once (0o444) vault write for development/sandbox workflows.
   * Always truthfully records backend='LOCAL_WORM_VAULT' (never claims MINIO_S3 without real S3 PutObject).
   */
  public putWormObject(params: {
    tenantId: string;
    objectKey: string;
    content: Buffer | string;
    actorUid: string;
    retentionDays?: number;
    legalHold?: boolean;
  }): WormObjectMetadata {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK !== 'true'
    ) {
      throw new Error(
        'Synchronous local WORM write is prohibited in production mode; use putWormObjectAsync() with MinIO S3 Object Lock.',
      );
    }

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
      backend: 'LOCAL_WORM_VAULT',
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

  /**
   * Async production-grade WORM read supporting MinIO/S3 Object Lock as well as
   * local write-once vault fallback in development/sandbox mode.
   */
  public async getWormObjectAsync(params: {
    tenantId: string;
    objectKey: string;
    versionId?: string;
  }): Promise<{ content: Buffer; metadata: WormObjectMetadata }> {
    const { metaPath, normalizedKey } = this.resolveSafeLocalPaths(
      params.tenantId,
      params.objectKey,
    );
    const client = this.getS3Client();
    if (!client) {
      if (
        process.env.NODE_ENV === 'production' &&
        process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK !== 'true'
      ) {
        throw new Error(
          'Production Security Failure: MinIO/S3 Object Lock credentials required to read WORM objects in production.',
        );
      }
      return this.getWormObject(params);
    }

    const s3Key = `${params.tenantId}/${normalizedKey}`;
    const [headRes, getRes] = await Promise.all([
      client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: s3Key,
          VersionId: params.versionId,
        }),
      ),
      client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: s3Key,
          VersionId: params.versionId,
        }),
      ),
    ]);

    const content = getRes.Body
      ? Buffer.from(await getRes.Body.transformToByteArray())
      : Buffer.alloc(0);

    let mirrorMeta: Partial<WormObjectMetadata> = {};
    if (fs.existsSync(metaPath)) {
      try {
        mirrorMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<WormObjectMetadata>;
      } catch {
        mirrorMeta = {};
      }
    }

    const s3Meta = headRes.Metadata ?? getRes.Metadata ?? {};
    const expectedSha = s3Meta['govshield-sha256'] || mirrorMeta.sha256 || '';
    const expectedByteCount =
      typeof headRes.ContentLength === 'number'
        ? headRes.ContentLength
        : (mirrorMeta.byteCount ?? content.byteLength);
    const lockMode =
      headRes.ObjectLockMode === 'GOVERNANCE' || headRes.ObjectLockMode === 'COMPLIANCE'
        ? headRes.ObjectLockMode
        : (mirrorMeta.lockMode ?? 'COMPLIANCE');
    const legalHold =
      headRes.ObjectLockLegalHoldStatus !== undefined
        ? headRes.ObjectLockLegalHoldStatus === 'ON'
        : (mirrorMeta.legalHold ?? true);

    const metadata: WormObjectMetadata = {
      objectKey: normalizedKey,
      tenantId: s3Meta['govshield-tenant-id'] || params.tenantId,
      uri: `s3://${this.bucket}/${s3Key}`,
      bucket: this.bucket,
      byteCount: expectedByteCount,
      sha256: expectedSha,
      lockMode,
      legalHold,
      encryptionKeyVersion:
        s3Meta['govshield-key-version'] || mirrorMeta.encryptionKeyVersion || 'kv-sovereign-v1',
      retentionDays: mirrorMeta.retentionDays ?? 365,
      retentionUntilIso:
        headRes.ObjectLockRetainUntilDate instanceof Date
          ? headRes.ObjectLockRetainUntilDate.toISOString()
          : (mirrorMeta.retentionUntilIso ?? new Date().toISOString()),
      storedAtIso:
        headRes.LastModified instanceof Date
          ? headRes.LastModified.toISOString()
          : (mirrorMeta.storedAtIso ?? new Date().toISOString()),
      actorUid: s3Meta['govshield-actor-uid'] || mirrorMeta.actorUid || 'unknown',
      backend: 'MINIO_S3',
      s3VersionId: headRes.VersionId ?? getRes.VersionId ?? mirrorMeta.s3VersionId,
      s3Etag: headRes.ETag ?? getRes.ETag ?? mirrorMeta.s3Etag,
    };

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
        ? `WORM integrity verified (${metadata.byteCount} bytes, backend=${metadata.backend}, lock=${metadata.lockMode}, sha256=${actualSha256.slice(0, 12)}...).`
        : 'WORM object checksum or byte count mismatch detected.',
    };
  }

  public async verifyWormObjectIntegrityAsync(params: {
    tenantId: string;
    objectKey: string;
    expectedSha256?: string;
    versionId?: string;
  }): Promise<WormVerificationResult> {
    const { content, metadata } = await this.getWormObjectAsync(params);
    const actualSha256 = sha256Buffer(content);
    const expectedSha = params.expectedSha256 || metadata.sha256;
    const byteCountMatch = content.byteLength === metadata.byteCount;
    const shaMatch = Boolean(expectedSha) && actualSha256 === expectedSha;
    const verified = shaMatch && byteCountMatch;

    return {
      verified,
      objectKey: metadata.objectKey,
      expectedSha256: expectedSha,
      actualSha256,
      byteCountMatch,
      detail: verified
        ? `WORM integrity verified (${metadata.byteCount} bytes, backend=${metadata.backend}, lock=${metadata.lockMode}, sha256=${actualSha256.slice(0, 12)}...).`
        : 'WORM object checksum or byte count mismatch detected.',
    };
  }

  public async verifyMinioHealthAsync(): Promise<WormStorageHealthStatus> {
    const client = this.getS3Client();
    if (!client) {
      return this.getHealthStatus();
    }
    try {
      await client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      const lockCfg = await client.send(
        new GetObjectLockConfigurationCommand({ Bucket: this.bucket }),
      );
      const lockEnabled = lockCfg.ObjectLockConfiguration?.ObjectLockEnabled === 'Enabled';
      this.minioObjectLockVerified = lockEnabled;
      return {
        mode: 'MINIO_S3_OBJECT_LOCK',
        healthy: lockEnabled,
        bucketOrRoot: this.bucket,
        objectLockSupported: lockEnabled,
        detail: lockEnabled
          ? `Live MinIO S3 Object Lock COMPLIANCE verified on bucket '${this.bucket}'.`
          : `MinIO bucket '${this.bucket}' is reachable but S3 Object Lock is NOT enabled.`,
      };
    } catch (err: unknown) {
      this.minioObjectLockVerified = false;
      const msg = err instanceof Error ? err.message : 'MinIO probe failed';
      return {
        mode: 'MINIO_S3_OBJECT_LOCK',
        healthy: false,
        bucketOrRoot: this.bucket,
        objectLockSupported: false,
        detail: `MinIO S3 health probe failed for bucket '${this.bucket}': ${msg}`,
      };
    }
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
        detail:
          'FATAL: MinIO S3 Object Lock configuration (MINIO_ENDPOINT/ACCESS_KEY/SECRET_KEY) required in production mode. Fail-closed enforced.',
      };
    }

    if (minioConfigured) {
      return {
        mode: 'MINIO_S3_OBJECT_LOCK',
        healthy: this.minioObjectLockVerified !== false,
        bucketOrRoot: this.bucket,
        objectLockSupported: this.minioObjectLockVerified === true,
        detail:
          this.minioObjectLockVerified === true
            ? `MinIO S3 Object Lock verified for bucket '${this.bucket}'.`
            : `MinIO S3 endpoint configured for bucket '${this.bucket}' (run async health probe to verify live Object Lock).`,
      };
    }

    const writable = fs.existsSync(this.wormRoot);
    return {
      mode: 'LOCAL_WORM_VAULT',
      healthy: writable,
      bucketOrRoot: 'worm-vault',
      objectLockSupported: false,
      detail:
        'Local write-once filesystem vault active (chmod 0o444 only — NOT cryptographic S3 Object Lock; configure MINIO_ENDPOINT/ACCESS_KEY/SECRET_KEY for production).',
    };
  }
}

export const wormObjectStore = new WormObjectStoreService();
