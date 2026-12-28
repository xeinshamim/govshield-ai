import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';

export type RecordProvenance = 'REAL' | 'DEMO' | 'SIMULATED' | 'UNVERIFIED';

export type BackupLifecycleStatus =
  | 'REQUESTED'
  | 'RUNNING'
  | 'STORED'
  | 'CHECKSUM_VERIFIED'
  | 'RESTORE_TESTED'
  | 'FAILED';

export type BackupScopeType =
  | 'FULL_SOVEREIGN_SNAPSHOT'
  | 'FIRESTORE_DATA_EXPORT'
  | 'WORM_AUDIT_ARCHIVE'
  | 'DETECTION_SIGMA_RULES'
  | 'FORENSIC_EVIDENCE_VAULT';

export type StorageTier =
  | 'SOVEREIGN_TIER4_CLOUD'
  | 'ONPREM_AIRGAP_VAULT'
  | 'ENCRYPTED_COLD_TAPE';

export interface SovereignBackupRecord {
  id: string;
  jobId: string;
  name: string;
  type: BackupScopeType;
  storageTier: StorageTier;
  objectLocation: string;
  encryptionKeyVersion: string;
  retentionPolicy: string;
  byteCount: number;
  sizeMb: number;
  sha256Checksum: string;
  status: BackupLifecycleStatus;
  verificationEvidenceRef: string | null;
  verifierUid: string | null;
  targetTenantId: string;
  createdByUid: string;
  createdAtIso: string;
  storedAtIso?: string;
  verifiedAtIso?: string;
  restoreTestedAtIso?: string;
  failureReason?: string;
  provenance: RecordProvenance;
  source: string;
  environment: string;
}

export interface RecoveryDrillRecord {
  id: string;
  backupId: string;
  targetTenantId: string;
  drillMode: 'ISOLATED_ARCHIVE_RESTORE' | 'SIMULATED';
  provenance: 'REAL' | 'SIMULATED';
  executedByUid: string;
  startedAtIso: string;
  completedAtIso: string;
  measuredRpoSec: number | null;
  measuredRtoMs: number;
  invariantChecks: {
    check: string;
    passed: boolean;
    detail: string;
  }[];
  passed: boolean;
  evidenceDigestSha256: string;
  summary: string;
}

export interface TacticalBulletinRecord {
  id: string;
  tenantId: string;
  priority: 'P1_CRITICAL' | 'P2_HIGH' | 'P3_NORMAL';
  titleEn: string;
  titleBn: string;
  authorUid: string;
  authorOfficer: string;
  department: string;
  messageEn: string;
  messageBn: string;
  createdAtIso: string;
  acknowledgedByUids: string[];
  acknowledgedCount: number;
  provenance: RecordProvenance;
  source: string;
  environment: string;
}

interface OperationsStoreState {
  version: number;
  backups: SovereignBackupRecord[];
  drills: RecoveryDrillRecord[];
  bulletins: TacticalBulletinRecord[];
}

export const createBackupRequestSchema = z
  .object({
    tenantId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
    type: z.enum([
      'FULL_SOVEREIGN_SNAPSHOT',
      'FIRESTORE_DATA_EXPORT',
      'WORM_AUDIT_ARCHIVE',
      'DETECTION_SIGMA_RULES',
      'FORENSIC_EVIDENCE_VAULT',
    ]),
    storageTier: z.enum(['SOVEREIGN_TIER4_CLOUD', 'ONPREM_AIRGAP_VAULT', 'ENCRYPTED_COLD_TAPE']),
    retentionDays: z.number().int().min(30).max(3650).optional(),
    // Explicitly reject client-asserted status/checksum fields
    status: z.never({ message: 'Clients cannot set backup verification status directly.' }).optional(),
    sha256Checksum: z.never({ message: 'Clients cannot supply backup checksums directly.' }).optional(),
    verifiedAtIso: z.never({ message: 'Clients cannot supply verification timestamps.' }).optional(),
  })
  .strict();

export const createBulletinRequestSchema = z
  .object({
    tenantId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
    priority: z.enum(['P1_CRITICAL', 'P2_HIGH', 'P3_NORMAL']),
    title: z.string().min(4).max(200),
    message: z.string().min(8).max(2000),
    department: z.string().min(2).max(120).optional(),
  })
  .strict();

const SCOPE_LABELS: Record<BackupScopeType, string> = {
  FULL_SOVEREIGN_SNAPSHOT: 'Full Sovereign Platform Snapshot',
  WORM_AUDIT_ARCHIVE: 'WORM Immutable Audit Chain Export',
  DETECTION_SIGMA_RULES: 'Sigma Rules & Detection Matrix Backup',
  FIRESTORE_DATA_EXPORT: 'National Asset Registry DB Export',
  FORENSIC_EVIDENCE_VAULT: 'Forensic Evidence Chain Archive',
};

export class OperationsVaultService {
  private readonly dataDir: string;
  private readonly vaultDir: string;
  private readonly storePath: string;
  private readonly ephemeralDevEncKey: Buffer;
  private state: OperationsStoreState;

  constructor(baseDir?: string) {
    this.dataDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    this.vaultDir = path.join(this.dataDir, 'backup-vault');
    fs.mkdirSync(this.vaultDir, { recursive: true });
    this.storePath = path.join(this.dataDir, 'operations-vault.json');
    this.ephemeralDevEncKey = crypto.randomBytes(32);
    this.state = this.loadState();
  }

  private resolveBackupEncryptionKey(): Buffer {
    const rawKeyMaterial = process.env.GOVSHIELD_BACKUP_ENCRYPTION_KEY?.trim();
    if (rawKeyMaterial) {
      if (process.env.NODE_ENV === 'production' && rawKeyMaterial.length < 32) {
        throw new Error(
          'Production Security Failure: GOVSHIELD_BACKUP_ENCRYPTION_KEY must be at least 32 characters.',
        );
      }
      return crypto.createHash('sha256').update(rawKeyMaterial, 'utf8').digest();
    }
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Production Security Failure: GOVSHIELD_BACKUP_ENCRYPTION_KEY is required for authenticated backup vault encryption.',
      );
    }
    const devKeyPath = path.join(this.vaultDir, '.vault-dev.key');
    if (fs.existsSync(devKeyPath)) {
      try {
        const stored = fs.readFileSync(devKeyPath, 'utf8').trim();
        if (stored.length >= 32) {
          return crypto.createHash('sha256').update(stored, 'utf8').digest();
        }
      } catch {
        // Fallback to ephemeralDevEncKey
      }
    } else {
      try {
        fs.mkdirSync(this.vaultDir, { recursive: true });
        const generated = crypto.randomBytes(32).toString('hex');
        fs.writeFileSync(devKeyPath, generated, { encoding: 'utf8', mode: 0o600 });
        return crypto.createHash('sha256').update(generated, 'utf8').digest();
      } catch {
        // Fallback to ephemeralDevEncKey
      }
    }
    return this.ephemeralDevEncKey;
  }

  private getEnvironmentLabel(): string {
    return process.env.NODE_ENV === 'production' ? 'production' : 'sandbox-preview';
  }

  private loadState(): OperationsStoreState {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<OperationsStoreState>;
        return {
          version: 1,
          backups: Array.isArray(parsed.backups) ? parsed.backups : [],
          drills: Array.isArray(parsed.drills) ? parsed.drills : [],
          bulletins: Array.isArray(parsed.bulletins) ? parsed.bulletins : [],
        };
      }
    } catch {
      // Fallback to clean state if unreadable
    }
    const clean: OperationsStoreState = {
      version: 1,
      backups: [],
      drills: [],
      bulletins: [],
    };
    this.persistState(clean);
    return clean;
  }

  private persistState(nextState: OperationsStoreState = this.state): void {
    const tmpPath = `${this.storePath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  public listBackups(tenantId: string): SovereignBackupRecord[] {
    return this.state.backups
      .filter((b) => b.targetTenantId === tenantId)
      .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
  }

  public listDrills(tenantId: string): RecoveryDrillRecord[] {
    return this.state.drills
      .filter((d) => d.targetTenantId === tenantId)
      .sort((a, b) => Date.parse(b.startedAtIso) - Date.parse(a.startedAtIso));
  }

  private resolveSafeTenantVaultPath(tenantId: string, fileName?: string): string {
    const SAFE_TENANT_ID_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;
    if (!SAFE_TENANT_ID_PATTERN.test(tenantId)) {
      throw new Error(`Invalid tenant identifier '${tenantId}' for backup vault storage.`);
    }
    const vaultRoot = path.resolve(this.vaultDir);
    const tenantDir = path.resolve(vaultRoot, tenantId);
    if (!tenantDir.startsWith(`${vaultRoot}${path.sep}`)) {
      throw new Error('Backup vault tenant directory escaped configured storage root.');
    }
    if (!fileName) {
      return tenantDir;
    }
    const safeFile = path.basename(fileName);
    if (!safeFile || safeFile === '.' || safeFile === '..' || safeFile !== fileName) {
      throw new Error(`Invalid backup vault filename '${fileName}'.`);
    }
    const resolvedFile = path.resolve(tenantDir, safeFile);
    if (!resolvedFile.startsWith(`${tenantDir}${path.sep}`)) {
      throw new Error('Backup vault artifact path escaped tenant directory.');
    }
    return resolvedFile;
  }

  /**
   * Executes a server-authoritative backup lifecycle:
   * REQUESTED -> RUNNING -> STORED -> CHECKSUM_VERIFIED (or FAILED).
   * Writes actual serialized vault artifact bytes and hashes them with SHA-256.
   */
  public createAndVerifyBackup(params: {
    tenantId: string;
    type: BackupScopeType;
    storageTier: StorageTier;
    actorUid: string;
    retentionDays?: number;
  }): SovereignBackupRecord {
    const backupId = `bkp-${crypto.randomUUID().slice(0, 12)}`;
    const jobId = `job-${crypto.randomUUID().slice(0, 10)}`;
    const createdAtIso = new Date().toISOString();
    const rawKeyMaterial = process.env.GOVSHIELD_BACKUP_ENCRYPTION_KEY?.trim();
    if (!rawKeyMaterial && process.env.NODE_ENV === 'production') {
      throw new Error(
        'Production Security Failure: GOVSHIELD_BACKUP_ENCRYPTION_KEY is required for authenticated backup vault encryption.',
      );
    }
    const encKey = this.resolveBackupEncryptionKey();
    const keyVersion = rawKeyMaterial
      ? (process.env.GOVSHIELD_BACKUP_KEY_VERSION?.trim() || 'vault-aes256-gcm-v1')
      : 'ephemeral-dev-aes256-gcm';
    const retentionPolicy = `LOCAL-ENC-${params.retentionDays ?? 365}D`;

    const tenantVaultDir = this.resolveSafeTenantVaultPath(params.tenantId);
    fs.mkdirSync(tenantVaultDir, { recursive: true });
    const objectFileName = `${backupId}.snapshot.enc.json`;
    const objectFullPath = this.resolveSafeTenantVaultPath(params.tenantId, objectFileName);
    const relativeLocation = `vault://${params.tenantId}/${objectFileName}`;

    // Phase 1: REQUESTED -> RUNNING
    const record: SovereignBackupRecord = {
      id: backupId,
      jobId,
      name: SCOPE_LABELS[params.type],
      type: params.type,
      storageTier: params.storageTier,
      objectLocation: relativeLocation,
      encryptionKeyVersion: keyVersion,
      retentionPolicy,
      byteCount: 0,
      sizeMb: 0,
      sha256Checksum: '0'.repeat(64),
      status: 'RUNNING',
      verificationEvidenceRef: null,
      verifierUid: null,
      targetTenantId: params.tenantId,
      createdByUid: params.actorUid,
      createdAtIso,
      provenance: 'REAL',
      source: 'govshield-server-backup-engine',
      environment: this.getEnvironmentLabel(),
    };

    try {
      // Snapshot real server governance/operations artifacts relevant to the tenant
      const snapshotPayload = {
        manifestVersion: '2.0-SOVEREIGN',
        backupId,
        jobId,
        tenantId: params.tenantId,
        scope: params.type,
        storageTier: params.storageTier,
        keyVersion,
        retentionPolicy,
        capturedAtIso: new Date().toISOString(),
        capturedByUid: params.actorUid,
        serverStateSummary: {
          priorBackupsCount: this.state.backups.filter((b) => b.targetTenantId === params.tenantId).length,
          bulletinsCount: this.state.bulletins.filter((b) => b.tenantId === params.tenantId).length,
          drillsCount: this.state.drills.filter((d) => d.targetTenantId === params.tenantId).length,
        },
        tenantBulletins: this.state.bulletins.filter((b) => b.tenantId === params.tenantId),
      };

      const plaintextBytes = Buffer.from(JSON.stringify(snapshotPayload), 'utf8');
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
      cipher.setAAD(Buffer.from(`${params.tenantId}:${backupId}`, 'utf8'));
      const ciphertext = Buffer.concat([cipher.update(plaintextBytes), cipher.final()]);
      const authTag = cipher.getAuthTag();

      const encryptedEnvelope = {
        format: 'GOVSHIELD_AES256_GCM_V1',
        alg: 'aes-256-gcm',
        keyVersion,
        ivHex: iv.toString('hex'),
        authTagHex: authTag.toString('hex'),
        ciphertextB64: ciphertext.toString('base64'),
      };

      const serializedBytes = Buffer.from(JSON.stringify(encryptedEnvelope, null, 2), 'utf8');
      fs.writeFileSync(objectFullPath, serializedBytes, { mode: 0o600 });

      // Phase 2: STORED
      record.status = 'STORED';
      record.storedAtIso = new Date().toISOString();
      record.byteCount = serializedBytes.byteLength;
      record.sizeMb = Math.round((serializedBytes.byteLength / (1024 * 1024)) * 10000) / 10000;

      // Phase 3: Re-read written bytes from disk and verify SHA-256 integrity
      const readBack = fs.readFileSync(objectFullPath);
      const writtenSha = crypto.createHash('sha256').update(serializedBytes).digest('hex');
      const readBackSha = crypto.createHash('sha256').update(readBack).digest('hex');

      if (writtenSha !== readBackSha || readBack.byteLength !== serializedBytes.byteLength) {
        record.status = 'FAILED';
        record.failureReason = 'Disk read-back digest mismatch during backup integrity verification.';
      } else {
        record.sha256Checksum = readBackSha;
        record.status = 'CHECKSUM_VERIFIED';
        record.verifiedAtIso = new Date().toISOString();
        record.verifierUid = `server-verifier:${params.actorUid}`;
        record.verificationEvidenceRef = `evd-sha256-${readBackSha.slice(0, 16)}`;
      }
    } catch (err) {
      record.status = 'FAILED';
      record.failureReason = err instanceof Error ? err.message : 'Backup storage write failed.';
    }

    this.state.backups.unshift(record);
    this.persistState();
    return record;
  }

  /**
   * Executes an isolated disposable archive restore test against a temporary sandbox directory.
   * Never reports success unless checksum, JSON structure, and tenant invariants actually pass.
   */
  public runIsolatedRestoreDrill(params: {
    backupId: string;
    tenantId: string;
    actorUid: string;
  }): RecoveryDrillRecord {
    const startedAtMs = Date.now();
    const startedAtIso = new Date(startedAtMs).toISOString();
    const backup = this.state.backups.find(
      (b) => b.id === params.backupId && b.targetTenantId === params.tenantId,
    );
    if (!backup) {
      throw new Error(`Backup '${params.backupId}' not found for tenant '${params.tenantId}'.`);
    }

    const checks: RecoveryDrillRecord['invariantChecks'] = [];
    const relativeName = backup.objectLocation.replace(`vault://${params.tenantId}/`, '');
    const sourcePath = this.resolveSafeTenantVaultPath(params.tenantId, path.basename(relativeName));
    const disposableDir = fs.mkdtempSync(path.join(this.vaultDir, 'drill-restore-'));

    try {
      const existsOnDisk = fs.existsSync(sourcePath);
      checks.push({
        check: 'vault_object_exists',
        passed: existsOnDisk,
        detail: existsOnDisk ? `Located ${backup.objectLocation}` : 'Vault archive missing from storage',
      });

      if (existsOnDisk) {
        const restoredPath = path.join(disposableDir, 'restored.snapshot.json');
        fs.copyFileSync(sourcePath, restoredPath);
        const restoredBytes = fs.readFileSync(restoredPath);
        const computedSha = crypto.createHash('sha256').update(restoredBytes).digest('hex');
        const digestMatch = computedSha === backup.sha256Checksum && restoredBytes.byteLength === backup.byteCount;
        checks.push({
          check: 'sha256_and_byte_integrity',
          passed: digestMatch,
          detail: digestMatch
            ? `Matched ${backup.byteCount} bytes & SHA-256 ${computedSha.slice(0, 12)}...`
            : `Expected ${backup.sha256Checksum.slice(0, 12)}, got ${computedSha.slice(0, 12)}`,
        });

        let schemaValid = false;
        let tenantMatch = false;
        let decryptOk = false;
        try {
          const envelopeOrPlain = JSON.parse(restoredBytes.toString('utf8')) as {
            format?: string;
            ivHex?: string;
            authTagHex?: string;
            ciphertextB64?: string;
            manifestVersion?: string;
            tenantId?: string;
            backupId?: string;
          };

          let parsed: {
            manifestVersion?: string;
            tenantId?: string;
            backupId?: string;
          };

          if (
            envelopeOrPlain.format === 'GOVSHIELD_AES256_GCM_V1' &&
            envelopeOrPlain.ivHex &&
            envelopeOrPlain.authTagHex &&
            envelopeOrPlain.ciphertextB64
          ) {
            const decipher = crypto.createDecipheriv(
              'aes-256-gcm',
              this.resolveBackupEncryptionKey(),
              Buffer.from(envelopeOrPlain.ivHex, 'hex'),
            );
            decipher.setAAD(Buffer.from(`${params.tenantId}:${backup.id}`, 'utf8'));
            decipher.setAuthTag(Buffer.from(envelopeOrPlain.authTagHex, 'hex'));
            const plainBuf = Buffer.concat([
              decipher.update(Buffer.from(envelopeOrPlain.ciphertextB64, 'base64')),
              decipher.final(),
            ]);
            decryptOk = true;
            parsed = JSON.parse(plainBuf.toString('utf8')) as typeof parsed;
          } else {
            parsed = envelopeOrPlain;
          }

          schemaValid = parsed.manifestVersion === '2.0-SOVEREIGN' && parsed.backupId === backup.id;
          tenantMatch = parsed.tenantId === params.tenantId;
        } catch {
          decryptOk = false;
          schemaValid = false;
          tenantMatch = false;
        }

        checks.push({
          check: 'aes256_gcm_decryption_integrity',
          passed: decryptOk,
          detail: decryptOk
            ? 'AES-256-GCM authenticated decryption succeeded with tenant/backup AAD'
            : 'Backup encryption envelope failed authentication or is unencrypted',
        });
        checks.push({
          check: 'disposable_target_schema_invariant',
          passed: schemaValid,
          detail: schemaValid ? 'Snapshot schema & backupId verified in isolated restore' : 'Invalid snapshot JSON structure',
        });
        checks.push({
          check: 'tenant_boundary_invariant',
          passed: tenantMatch,
          detail: tenantMatch ? `Tenant boundary '${params.tenantId}' preserved` : 'Tenant mismatch in restored payload',
        });
      }
    } finally {
      fs.rmSync(disposableDir, { recursive: true, force: true });
    }

    const completedAtMs = Date.now();
    const allPassed = checks.length > 0 && checks.every((c) => c.passed);
    const measuredRtoMs = Math.max(1, completedAtMs - startedAtMs);
    const measuredRpoSec = Math.max(0, Math.round((completedAtMs - Date.parse(backup.createdAtIso)) / 1000));

    if (allPassed) {
      backup.status = 'RESTORE_TESTED';
      backup.restoreTestedAtIso = new Date(completedAtMs).toISOString();
    }

    const drillId = `drl-${crypto.randomUUID().slice(0, 12)}`;
    const evidencePayload = JSON.stringify({
      drillId,
      backupId: backup.id,
      tenantId: params.tenantId,
      checks,
      measuredRtoMs,
      measuredRpoSec,
      completedAtMs,
    });
    const evidenceDigestSha256 = crypto.createHash('sha256').update(evidencePayload, 'utf8').digest('hex');

    const drillRecord: RecoveryDrillRecord = {
      id: drillId,
      backupId: backup.id,
      targetTenantId: params.tenantId,
      drillMode: 'ISOLATED_ARCHIVE_RESTORE',
      provenance: 'REAL',
      executedByUid: params.actorUid,
      startedAtIso,
      completedAtIso: new Date(completedAtMs).toISOString(),
      measuredRpoSec,
      measuredRtoMs,
      invariantChecks: checks,
      passed: allPassed,
      evidenceDigestSha256,
      summary: allPassed
        ? `Isolated archive restore verified in ${measuredRtoMs}ms (data age RPO: ${measuredRpoSec}s; external PostgreSQL/K8s cluster restore remains Gate 3).`
        : `Isolated restore drill FAILED invariant checks (${checks.filter((c) => !c.passed).map((c) => c.check).join(', ')}).`,
    };

    this.state.drills.unshift(drillRecord);
    this.persistState();
    return drillRecord;
  }

  public listBulletins(tenantId: string): TacticalBulletinRecord[] {
    return this.state.bulletins
      .filter((b) => b.tenantId === tenantId)
      .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
  }

  public createBulletin(params: {
    tenantId: string;
    priority: TacticalBulletinRecord['priority'];
    title: string;
    message: string;
    authorUid: string;
    authorDisplayName: string;
    department?: string;
  }): TacticalBulletinRecord {
    const record: TacticalBulletinRecord = {
      id: `bul-${crypto.randomUUID().slice(0, 10)}`,
      tenantId: params.tenantId,
      priority: params.priority,
      titleEn: params.title.trim(),
      titleBn: params.title.trim(),
      authorUid: params.authorUid,
      authorOfficer: params.authorDisplayName.trim(),
      department: params.department?.trim() || 'National Cyber Command Center (N3C)',
      messageEn: params.message.trim(),
      messageBn: params.message.trim(),
      createdAtIso: new Date().toISOString(),
      acknowledgedByUids: [params.authorUid],
      acknowledgedCount: 1,
      provenance: 'REAL',
      source: 'govshield-server-comms-api',
      environment: this.getEnvironmentLabel(),
    };
    this.state.bulletins.unshift(record);
    this.persistState();
    return record;
  }

  public acknowledgeBulletin(params: {
    bulletinId: string;
    tenantId: string;
    actorUid: string;
  }): TacticalBulletinRecord {
    const bulletin = this.state.bulletins.find(
      (b) => b.id === params.bulletinId && b.tenantId === params.tenantId,
    );
    if (!bulletin) {
      throw new Error(`Tactical bulletin '${params.bulletinId}' not found for tenant '${params.tenantId}'.`);
    }
    if (!bulletin.acknowledgedByUids.includes(params.actorUid)) {
      bulletin.acknowledgedByUids.push(params.actorUid);
      bulletin.acknowledgedCount = bulletin.acknowledgedByUids.length;
      this.persistState();
    }
    return bulletin;
  }
}

export const operationsVault = new OperationsVaultService();
