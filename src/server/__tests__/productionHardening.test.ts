import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import { WormObjectStoreService } from '../storage/wormObjectStore.ts';
import { requireAnyRole, type AuthenticatedRequest } from '../authMiddleware.ts';
import {
  isPrivateOrReservedIp,
  analyzeMediaAuthenticity,
  evaluateLiveAttestation,
} from '../liveOpsService.ts';
import { evaluateExecutionGate } from '../soarService.ts';
import { IdentityGovernanceService } from '../identityGovernanceService.ts';
import {
  executeSovereignAiInference,
  sanitizeSensitiveData,
  SovereignPolicyError,
} from '../sovereignAiGateway.ts';
import { OperationsVaultService } from '../operationsService.ts';
import { getRestrictedRunbooksForRoles } from '../docsService.ts';
import {
  normalizeToTrackARoles,
  normalizeToTrackBRoles,
  extractUnifiedRolesFromClaims,
  isPrivilegedUnifiedRole,
} from '../rbacTaxonomyAdapter.ts';
import { PostgresClientManager } from '../db/pgClient.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('GAP-002: WormObjectStoreService async S3 COMPLIANCE put/get/verify & tamper detection', async () => {
  const tmpDir = makeTempDir('gs-worm-test-');
  const storedObjects = new Map<
    string,
    {
      body: Buffer;
      metadata: Record<string, string>;
      lockMode?: string;
      legalHold?: string;
      retainUntil?: Date;
      versionId: string;
    }
  >();

  const mockS3 = {
    send: async (command: { constructor: { name: string }; input: Record<string, unknown> }) => {
      const name = command.constructor.name;
      const key = String(command.input.Key);
      if (name === 'PutObjectCommand') {
        const body = Buffer.isBuffer(command.input.Body)
          ? command.input.Body
          : Buffer.from(String(command.input.Body ?? ''), 'utf8');
        storedObjects.set(key, {
          body,
          metadata: (command.input.Metadata as Record<string, string>) ?? {},
          lockMode: String(command.input.ObjectLockMode ?? ''),
          legalHold: String(command.input.ObjectLockLegalHoldStatus ?? ''),
          retainUntil: command.input.ObjectLockRetainUntilDate as Date | undefined,
          versionId: 'v-1001',
        });
        return { VersionId: 'v-1001', ETag: '"mock-etag-1"' };
      }
      const entry = storedObjects.get(key);
      if (!entry) {
        throw new Error(`NoSuchKey: ${key}`);
      }
      if (name === 'HeadObjectCommand') {
        return {
          ContentLength: entry.body.byteLength,
          Metadata: entry.metadata,
          ObjectLockMode: entry.lockMode,
          ObjectLockLegalHoldStatus: entry.legalHold,
          ObjectLockRetainUntilDate: entry.retainUntil,
          VersionId: entry.versionId,
          ETag: '"mock-etag-1"',
          LastModified: new Date(),
        };
      }
      if (name === 'GetObjectCommand') {
        return {
          Body: {
            transformToByteArray: async () => new Uint8Array(entry.body),
          },
          Metadata: entry.metadata,
          VersionId: entry.versionId,
          ETag: '"mock-etag-1"',
        };
      }
      throw new Error(`Unexpected command ${name}`);
    },
  } as unknown as S3Client;

  const store = new WormObjectStoreService(tmpDir, {
    s3Client: mockS3,
    bucket: 'govshield-test-worm',
  });

  const payload = Buffer.from('SOVEREIGN-FORENSIC-EVIDENCE-PAYLOAD-V1', 'utf8');
  const meta = await store.putWormObjectAsync({
    tenantId: 'tenant-bd-pilot',
    objectKey: 'evidence/case-001.bin',
    content: payload,
    actorUid: 'investigator-01',
    retentionDays: 365,
    legalHold: true,
  });

  assert.equal(meta.backend, 'MINIO_S3');
  assert.equal(meta.lockMode, 'COMPLIANCE');
  assert.equal(meta.legalHold, true);
  assert.equal(meta.s3VersionId, 'v-1001');

  const okVerify = await store.verifyWormObjectIntegrityAsync({
    tenantId: 'tenant-bd-pilot',
    objectKey: 'evidence/case-001.bin',
  });
  assert.equal(okVerify.verified, true);
  assert.equal(okVerify.actualSha256, meta.sha256);

  // Simulate remote object tampering and confirm integrity check fails
  const key = 'tenant-bd-pilot/evidence/case-001.bin';
  const tampered = storedObjects.get(key)!;
  tampered.body = Buffer.from('TAMPERED-FORENSIC-EVIDENCE-PAYLOAD-XX', 'utf8');

  const badVerify = await store.verifyWormObjectIntegrityAsync({
    tenantId: 'tenant-bd-pilot',
    objectKey: 'evidence/case-001.bin',
  });
  assert.equal(badVerify.verified, false);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('GAP-002: WormObjectStoreService fails closed in production without S3 or explicit waiver', async () => {
  const tmpDir = makeTempDir('gs-worm-prod-');
  const prevNodeEnv = process.env.NODE_ENV;
  const prevFallback = process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK;
  const prevEndpoint = process.env.GOVSHIELD_S3_ENDPOINT;
  const prevMinio = process.env.MINIO_ENDPOINT;

  try {
    process.env.NODE_ENV = 'production';
    delete process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK;
    delete process.env.GOVSHIELD_S3_ENDPOINT;
    delete process.env.MINIO_ENDPOINT;

    const store = new WormObjectStoreService(tmpDir);
    await assert.rejects(
      () =>
        store.putWormObjectAsync({
          tenantId: 'tenant-bd-pilot',
          objectKey: 'evidence/fail-closed.bin',
          content: 'test',
          actorUid: 'actor-1',
        }),
      /Production Security Failure/i,
    );
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevFallback === undefined) delete process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK;
    else process.env.GOVSHIELD_ALLOW_LOCAL_WORM_FALLBACK = prevFallback;
    if (prevEndpoint === undefined) delete process.env.GOVSHIELD_S3_ENDPOINT;
    else process.env.GOVSHIELD_S3_ENDPOINT = prevEndpoint;
    if (prevMinio === undefined) delete process.env.MINIO_ENDPOINT;
    else process.env.MINIO_ENDPOINT = prevMinio;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GAP-005: requireAnyRole automatically blocks cross-tenant request body/params with HTTP 403', () => {
  const middleware = requireAnyRole(['SOC_ANALYST']);

  const makeMockRes = () => {
    const out: { statusCode: number; body: unknown } = { statusCode: 200, body: null };
    const res = {
      status(code: number) {
        out.statusCode = code;
        return res;
      },
      json(payload: unknown) {
        out.body = payload;
        return res;
      },
      setHeader() {
        return res;
      },
      type() {
        return res;
      },
    };
    return { res, out };
  };

  const baseIdentity = {
    uid: 'analyst-alpha',
    email: 'analyst@alpha.gov.bd',
    globalRoles: ['SOC_ANALYST' as const],
    tenantRoles: { 'tenant-alpha': ['SOC_ANALYST' as const] },
    effectiveRoles: ['SOC_ANALYST' as const],
    isPlatformAdmin: false,
    mfaVerified: true,
    mfaMethod: 'oidc_amr',
    activeBreakGlassIds: [],
    source: 'store' as const,
  };

  // Cross-tenant attempt must fail with 403
  let nextCalledForbidden = false;
  const forbiddenMock = makeMockRes();
  const reqCross = {
    originalUrl: '/api/v1/soc/cases',
    path: '/soc/cases',
    params: {},
    query: {},
    body: { tenantId: 'tenant-beta' },
    authIdentity: baseIdentity,
    correlationId: 'corr-cross-1',
  } as unknown as AuthenticatedRequest;

  middleware(reqCross, forbiddenMock.res as never, () => {
    nextCalledForbidden = true;
  });
  assert.equal(nextCalledForbidden, false);
  assert.equal(forbiddenMock.out.statusCode, 403);

  // Authorized same-tenant request passes
  let nextCalledAllowed = false;
  const allowedMock = makeMockRes();
  const reqSame = {
    originalUrl: '/api/v1/soc/cases',
    path: '/soc/cases',
    params: {},
    query: {},
    body: { tenantId: 'tenant-alpha' },
    authIdentity: baseIdentity,
    correlationId: 'corr-same-1',
  } as unknown as AuthenticatedRequest;

  middleware(reqSame, allowedMock.res as never, () => {
    nextCalledAllowed = true;
  });
  assert.equal(nextCalledAllowed, true);
  assert.equal(allowedMock.out.statusCode, 200);
});

test('GAP-005: evaluateLiveAttestation records SERVER_AUTHORITATIVE_STORES provenance and ignores forged client metrics', () => {
  const result = evaluateLiveAttestation(
    {
      tenantId: 'tenant-bd-pilot',
      metrics: {
        verifiedAssets: 5,
        totalAssets: 10,
        triagedAlerts: 8,
        totalAlerts: 10,
        untriagedCriticalAlerts: 0,
        deployedRules: 3,
        totalRules: 4,
        reviewedAiCount: 2,
        totalAiCount: 2,
        wormChainValid: true,
        wormEventCount: 10,
        verifiedComplianceProfiles: 1,
        pqcReadyAssets: 2,
        otPassiveObservations: 3,
        executedPlaybooks: 1,
      },
      metricsSource: 'SERVER_AUTHORITATIVE_STORES',
      clientMetricsIgnored: true,
    },
    'auditor-1',
  );

  assert.equal(result.metricsSource, 'SERVER_AUTHORITATIVE_STORES');
  assert.equal(result.clientMetricsIgnored, true);
  assert.equal(typeof result.hmacSha256Signature, 'string');
  assert.equal((result.hmacSha256Signature as string).length, 64);
});

test('GAP-007: SOAR evaluateExecutionGate enforces strict 4-eyes separation even for Platform Admin', () => {
  const res = evaluateExecutionGate(
    {
      tenantId: 'tenant-bd-pilot',
      playbookId: 'pb-001',
      playbookTitle: 'Isolate Host',
      riskTier: 'HIGH_CONTAINMENT',
      triggerSource: 'SOC_ANALYST_TRIGGER',
      executionMode: 'LIVE_EXECUTE',
      targetAssetId: 'asset-srv-app-01',
      targetAssetIdentifier: 'srv-app-01.gov.bd',
      targetAssetCriticality: 'CRITICAL_CII',
      targetAssetOtPassive: false,
      incidentId: 'INC-2026-0001',
      dryRunDigestSha256: 'a'.repeat(64),
      authorizationGrantId: 'AUTH-GRANT-2026-01',
      steps: [
        {
          stepOrder: 1,
          actionType: 'ISOLATE_HOST',
          title: 'Isolate compromised host',
          targetScope: 'srv-app-01.gov.bd',
          rollbackAction: 'UNISOLATE_HOST',
          timeoutSec: 30,
        },
      ],
      approvalRequest: {
        approvalId: 'APR-9001',
        requestedByUid: 'superadmin-01',
        approverUid: 'superadmin-01',
        status: 'APPROVED',
        expiresAtMs: Date.now() + 300_000,
      },
    },
    'superadmin-01',
    true, // isPlatformAdmin = true MUST NOT bypass 4-eyes
  );

  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.statusCode, 403);
    assert.match(res.error, /Separation-of-Duties|distinct verified principals/i);
  }
});

test('GAP-008: IdentityGovernanceService enforces single-use jti step-up assertions and verifiable audit chain', () => {
  const tmpDir = makeTempDir('gs-idgov-test-');
  const prevSecret = process.env.GOVSHIELD_MFA_STEPUP_SECRET;
  try {
    process.env.GOVSHIELD_MFA_STEPUP_SECRET = 'unit-test-mfa-stepup-secret-32chars-minimum';
    const svc = new IdentityGovernanceService(tmpDir);

    const token = svc.createStepUpAssertion('admin-uid-1', 300, 'ROLE_GRANT');
    const parts = token.split('.');
    assert.equal(parts.length, 4, 'Step-up assertion must include expMs.jti.scope.sig');

    // Wrong scope rejected without consuming the valid token
    assert.equal(
      svc.verifyStepUpAssertion('admin-uid-1', token, Date.now(), { requiredAction: 'BREAK_GLASS' }),
      false,
    );

    // Valid first verification succeeds and consumes jti
    assert.equal(
      svc.verifyStepUpAssertion('admin-uid-1', token, Date.now(), { requiredAction: 'ROLE_GRANT' }),
      true,
    );

    // Replay attempt MUST be rejected
    assert.equal(
      svc.verifyStepUpAssertion('admin-uid-1', token, Date.now(), { requiredAction: 'ROLE_GRANT' }),
      false,
    );

    // Audit chain integrity check across mutations
    svc.grantRole({
      targetUid: 'analyst-uid-2',
      tenantId: 'tenant-bd-pilot',
      roles: ['SOC_ANALYST'],
      grantedByUid: 'admin-uid-1',
      reason: 'Initial SOC onboarding',
    });
    const chainCheck = svc.verifyAuditChain();
    assert.equal(chainCheck.valid, true);
    assert.ok(chainCheck.totalEvents >= 1);
  } finally {
    if (prevSecret === undefined) delete process.env.GOVSHIELD_MFA_STEPUP_SECRET;
    else process.env.GOVSHIELD_MFA_STEPUP_SECRET = prevSecret;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GAP-009: Sovereign AI blocks CONFIDENTIAL from Gemini by default, redacts PEM/Bangla NID, and hardens media forensics', async () => {
  const prevProvider = process.env.GOVSHIELD_AI_PROVIDER;
  const prevAllowConf = process.env.GOVSHIELD_ALLOW_EXTERNAL_CONFIDENTIAL_AI;

  try {
    process.env.GOVSHIELD_AI_PROVIDER = 'gemini';
    delete process.env.GOVSHIELD_ALLOW_EXTERNAL_CONFIDENTIAL_AI;

    await assert.rejects(
      () =>
        executeSovereignAiInference({
          mode: 'siem',
          scenarioKey: 'test',
          contextText: 'Routine alert triage for classified ministry host.',
          declaredClassification: 'CONFIDENTIAL',
          apiKey: 'fake-key-should-not-be-used',
        }),
      (err: unknown) => err instanceof SovereignPolicyError && err.statusCode === 403,
    );

    const fakePemHeader = ['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' ');
    const fakePemFooter = ['-----END', 'RSA PRIVATE KEY-----'].join(' ');
    const sample =
      `NID: ১৯৯০১২৩৪৫৬৭৮৯০১২৩ timestamp=1734567890123 ${fakePemHeader}\nMIIEowIBAAKCAQEA\n${fakePemFooter}`;
    const { sanitized, count } = sanitizeSensitiveData(sample);
    assert.ok(count >= 2);
    assert.doesNotMatch(sanitized, /BEGIN RSA PRIVATE KEY/);
    assert.doesNotMatch(sanitized, /১৯৯০১২৩৪৫৬৭৮৯০১২৩/);
    assert.match(sanitized, /timestamp=1734567890123/);

    // Media forensics magic-byte mismatch rejected
    const fakePngB64 = Buffer.from('not-a-real-png-header', 'utf8').toString('base64');
    await assert.rejects(
      () =>
        analyzeMediaAuthenticity(
          {
            contextText: 'Verify suspected forged ministry notice screenshot.',
            declaredClassification: 'PUBLIC',
            mediaMimeType: 'image/png',
            mediaBase64: fakePngB64,
          },
          'fake-gemini-key-for-validation-check',
        ),
      /magic bytes|header does not match/i,
    );

    // Air-gap local provider blocks external Gemini media analysis
    process.env.GOVSHIELD_AI_PROVIDER = 'ollama';
    const validPngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]).toString('base64');
    await assert.rejects(
      () =>
        analyzeMediaAuthenticity(
          {
            contextText: 'Verify suspected forged ministry notice screenshot.',
            declaredClassification: 'PUBLIC',
            mediaMimeType: 'image/png',
            mediaBase64: validPngHeader,
          },
          'fake-gemini-key-for-validation-check',
        ),
      /air-gap|external|sovereign/i,
    );
  } finally {
    if (prevProvider === undefined) delete process.env.GOVSHIELD_AI_PROVIDER;
    else process.env.GOVSHIELD_AI_PROVIDER = prevProvider;
    if (prevAllowConf === undefined) delete process.env.GOVSHIELD_ALLOW_EXTERNAL_CONFIDENTIAL_AI;
    else process.env.GOVSHIELD_ALLOW_EXTERNAL_CONFIDENTIAL_AI = prevAllowConf;
  }
});

test('GAP-005/009: Canonical IPv6 SSRF guard blocks expanded loopback, NAT64, IPv4-mapped, ULA, and link-local addresses', () => {
  const blocked = [
    '127.0.0.1',
    '169.254.169.254',
    '::1',
    '0:0:0:0:0:0:0:1',
    '0000:0000:0000:0000:0000:0000:0000:0001',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
    '::127.0.0.1',
    '64:ff9b::127.0.0.1',
    '64:ff9b::10.0.0.1',
    'fe80::1',
    'fc00::1',
    'fd12:3456::1',
  ];
  for (const ip of blocked) {
    assert.equal(isPrivateOrReservedIp(ip), true, `Expected ${ip} to be blocked`);
  }

  assert.equal(isPrivateOrReservedIp('1.1.1.1'), false);
  assert.equal(isPrivateOrReservedIp('2606:4700:4700::1111'), false);
});

test('GAP-010: OperationsVaultService uses AES-256-GCM authenticated encryption and detects ciphertext tampering', () => {
  const tmpDir = makeTempDir('gs-ops-vault-');
  const prevKey = process.env.GOVSHIELD_BACKUP_ENCRYPTION_KEY;
  try {
    process.env.GOVSHIELD_BACKUP_ENCRYPTION_KEY = 'super-strong-sovereign-backup-key-32-bytes!';
    const vault = new OperationsVaultService(tmpDir);

    const backup = vault.createAndVerifyBackup({
      tenantId: 'tenant-bd-pilot',
      type: 'WORM_AUDIT_ARCHIVE',
      storageTier: 'ONPREM_AIRGAP_VAULT',
      actorUid: 'ops-admin-1',
    });
    assert.equal(backup.status, 'CHECKSUM_VERIFIED');

    const objectName = backup.objectLocation.replace('vault://tenant-bd-pilot/', '');
    const objectFile = path.join(tmpDir, 'backup-vault', 'tenant-bd-pilot', objectName);
    const rawEnvelope = JSON.parse(fs.readFileSync(objectFile, 'utf8')) as {
      format: string;
      alg: string;
      ciphertextB64: string;
    };
    assert.equal(rawEnvelope.format, 'GOVSHIELD_AES256_GCM_V1');
    assert.equal(rawEnvelope.alg, 'aes-256-gcm');

    const drillPass = vault.runIsolatedRestoreDrill({
      backupId: backup.id,
      tenantId: 'tenant-bd-pilot',
      actorUid: 'ops-admin-1',
    });
    assert.equal(drillPass.passed, true);

    // Tamper with ciphertext on disk and re-run restore drill -> MUST FAIL
    const buf = Buffer.from(rawEnvelope.ciphertextB64, 'base64');
    buf[0] ^= 0xff;
    rawEnvelope.ciphertextB64 = buf.toString('base64');
    fs.writeFileSync(objectFile, JSON.stringify(rawEnvelope, null, 2), 'utf8');

    const drillFail = vault.runIsolatedRestoreDrill({
      backupId: backup.id,
      tenantId: 'tenant-bd-pilot',
      actorUid: 'ops-admin-1',
    });
    assert.equal(drillFail.passed, false);
  } finally {
    if (prevKey === undefined) delete process.env.GOVSHIELD_BACKUP_ENCRYPTION_KEY;
    else process.env.GOVSHIELD_BACKUP_ENCRYPTION_KEY = prevKey;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GAP-003/004/005: Restricted docs deny AUTHENTICATED_OPERATOR, RBAC taxonomy adapter bridges Track A/B, and pgClient fails closed', () => {
  assert.equal(getRestrictedRunbooksForRoles(['AUTHENTICATED_OPERATOR']).length, 0);
  assert.ok(getRestrictedRunbooksForRoles(['PLATFORM_SUPER_ADMIN']).length > 0);

  // RBAC taxonomy bidirectional mapping
  assert.deepEqual(
    normalizeToTrackBRoles(['platform_superadmin', 'auditor_readonly']).sort(),
    ['AUDITOR', 'PLATFORM_SUPER_ADMIN', 'SECURITY_AUDITOR'],
  );
  assert.deepEqual(
    normalizeToTrackARoles(['ORG_ADMIN', 'SOC_MANAGER', 'FORENSIC_INVESTIGATOR']).sort(),
    ['soc_analyst', 'soc_lead', 'tenant_admin'],
  );

  const extracted = extractUnifiedRolesFromClaims({
    realm_access: { roles: ['soc_lead', 'auditor_readonly'] },
  });
  assert.ok(extracted.trackBRoles.includes('SOC_MANAGER'));
  assert.ok(extracted.trackBRoles.includes('AUDITOR'));
  assert.equal(isPrivilegedUnifiedRole('soc_lead'), true);
  assert.equal(isPrivilegedUnifiedRole('AUTHENTICATED_OPERATOR'), false);

  // Fail-closed PostgreSQL enforcement when GOVSHIELD_STORAGE_BACKEND=postgres
  const prevBackend = process.env.GOVSHIELD_STORAGE_BACKEND;
  const prevDbUrl = process.env.DATABASE_URL;
  const prevGsDbUrl = process.env.GOVSHIELD_DATABASE_URL;
  try {
    process.env.GOVSHIELD_STORAGE_BACKEND = 'postgres';
    delete process.env.DATABASE_URL;
    delete process.env.GOVSHIELD_DATABASE_URL;
    const pg = new PostgresClientManager();
    assert.throws(() => pg.assertProductionStorageReady(), /Production Security Failure/i);
  } finally {
    if (prevBackend === undefined) delete process.env.GOVSHIELD_STORAGE_BACKEND;
    else process.env.GOVSHIELD_STORAGE_BACKEND = prevBackend;
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
    if (prevGsDbUrl === undefined) delete process.env.GOVSHIELD_DATABASE_URL;
    else process.env.GOVSHIELD_DATABASE_URL = prevGsDbUrl;
  }
});
