import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import type { AuthenticatedRequest, VerifiedServerIdentity } from '../authMiddleware.ts';
import { V1_OPENAPI_SPEC } from '../routers/openapiV1Spec.ts';
import { v1Router } from '../v1Router.ts';

function makeIdentity(overrides: Partial<VerifiedServerIdentity> & { uid: string; tenantId: string }): VerifiedServerIdentity {
  const now = Math.floor(Date.now() / 1000);
  const roles = overrides.roles ?? ['ORG_ADMIN'];
  return {
    uid: overrides.uid,
    email: overrides.email ?? `${overrides.uid}@govshield.example`,
    emailVerified: true,
    displayName: overrides.displayName ?? overrides.uid,
    isPlatformAdmin: overrides.isPlatformAdmin ?? false,
    roles,
    tenantRoles: overrides.tenantRoles ?? { [overrides.tenantId]: roles },
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: overrides.mfaVerified ?? true,
    mfaMethod: overrides.mfaMethod ?? 'totp',
    issuedAt: now,
    expiresAt: now + 3600,
  };
}

function uniqueTenant(tag: string): string {
  return `tenant-govsuite-${tag}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
}

test('Track B Enterprise Governance Suite (M1–M7): authz, MFA, read-only lock, PEM rejection, non-cert default, and SHA-256 audit chain', async () => {
  const tenantA = uniqueTenant('a');
  const tenantB = uniqueTenant('b');

  const personas: Record<string, VerifiedServerIdentity> = {
    adminA: makeIdentity({ uid: `admin-${tenantA}`, tenantId: tenantA, roles: ['ORG_ADMIN'], mfaVerified: true }),
    noMfaA: makeIdentity({ uid: `nomfa-${tenantA}`, tenantId: tenantA, roles: ['ORG_ADMIN'], mfaVerified: false, mfaMethod: undefined }),
    auditorA: makeIdentity({ uid: `aud-${tenantA}`, tenantId: tenantA, roles: ['AUDITOR'], mfaVerified: true }),
    adminB: makeIdentity({ uid: `admin-${tenantB}`, tenantId: tenantB, roles: ['ORG_ADMIN'], mfaVerified: true }),
  };

  const app = express();
  app.use((req, _res, next) => {
    const key = String(req.headers['x-test-persona'] || '');
    if (key && personas[key]) {
      (req as AuthenticatedRequest).authIdentity = personas[key];
    }
    (req as AuthenticatedRequest).correlationId = 'GS-govsuite-test';
    next();
  });
  app.use('/api/v1', v1Router);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    // 1. Unauthenticated requests fail closed (401)
    const unauthGet = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantA}&module=m1`);
    assert.equal(unauthGet.status, 401);
    const unauthPost = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: tenantA, module: 'm1', refCode: 'BC-01', title: 'Audit Committee' }),
    });
    assert.equal(unauthPost.status, 401);

    // 2. Invalid query & body return RFC 9457 Problem Details with string detail + field_errors
    const badQuery = await fetch(`${baseUrl}/governance-suite?tenantId=x&module=m9`, {
      headers: { 'x-test-persona': 'adminA' },
    });
    assert.equal(badQuery.status, 400);
    const badQueryJson = (await badQuery.json()) as { detail: unknown; field_errors?: Record<string, string> };
    assert.equal(typeof badQueryJson.detail, 'string');
    assert.ok(badQueryJson.field_errors && Object.keys(badQueryJson.field_errors).length > 0);

    const badBody = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'adminA', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: tenantA, module: 'm1', refCode: 'x', title: 'no' }),
    });
    assert.equal(badBody.status, 400);
    const badBodyJson = (await badBody.json()) as { detail: unknown; field_errors?: Record<string, string> };
    assert.equal(typeof badBodyJson.detail, 'string');
    assert.ok(badBodyJson.field_errors && Object.keys(badBodyJson.field_errors).length > 0);

    // 3. Cross-tenant isolation (403)
    const crossRead = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantB}&module=m1`, {
      headers: { 'x-test-persona': 'adminA' },
    });
    assert.equal(crossRead.status, 403);
    const crossWrite = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'adminA', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: tenantB, module: 'm1', refCode: 'BC-99', title: 'Cross Tenant Test' }),
    });
    assert.equal(crossWrite.status, 403);

    // 4. Missing MFA blocks mutations (403) when strict MFA mode is active (production / GOVSHIELD_MFA_MODE=strict)
    const noMfaWrite = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: {
        'x-test-persona': 'noMfaA',
        'x-govshield-enforce-mfa': 'true',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ tenantId: tenantA, module: 'm1', refCode: 'BC-02', title: 'No MFA Committee' }),
    });
    assert.equal(noMfaWrite.status, 403);

    // 5. Read-only auditor can read (200) but cannot write (403)
    const auditorRead = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantA}&module=m1`, {
      headers: { 'x-test-persona': 'auditorA' },
    });
    assert.equal(auditorRead.status, 200);
    const auditorWrite = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'auditorA', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: tenantA, module: 'm1', refCode: 'BC-03', title: 'Auditor Write Attempt' }),
    });
    assert.equal(auditorWrite.status, 403);

    // 6. Plaintext private key material is rejected (400)
    const keyReject = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'adminA', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: tenantA,
        module: 'm4',
        refCode: 'PQC-KEY',
        title: 'Wave Alpha',
        detail: '-----BEGIN RSA PRIVATE KEY----- redacted-test-marker',
      }),
    });
    assert.equal(keyReject.status, 400);

    // 7. Valid writes chain SHA-256 audit entries and enforce honest defaults
    const r1 = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'adminA', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: tenantA,
        module: 'm1',
        refCode: 'bc-01',
        title: 'Cyber Governance Committee',
        detail: 'Quarterly oversight charter',
      }),
    });
    assert.equal(r1.status, 201);
    const j1 = (await r1.json()) as { auditEntry: { seq: number; prevHash: string; entryHash: string } };
    assert.equal(j1.auditEntry.seq, 1);
    assert.equal(j1.auditEntry.prevHash, '0'.repeat(64));

    const r2 = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'adminA', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: tenantA,
        module: 'm6',
        refCode: 'capa-01',
        title: 'Patch quarterly access review evidence',
        framework: 'ISO27001_2022',
      }),
    });
    assert.equal(r2.status, 201);
    const j2 = (await r2.json()) as { auditEntry: { seq: number; prevHash: string; entryHash: string } };
    assert.equal(j2.auditEntry.seq, 2);
    assert.equal(j2.auditEntry.prevHash, j1.auditEntry.entryHash);
    assert.notEqual(j2.auditEntry.entryHash, j1.auditEntry.entryHash);

    // Verify M6 stays strictly Not Certified by default
    const m6Read = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantA}&module=m6&framework=ISO27001_2022`, {
      headers: { 'x-test-persona': 'adminA' },
    });
    assert.equal(m6Read.status, 200);
    const m6Json = (await m6Read.json()) as {
      data: { isCertified: boolean; openCapas: Array<{ code: string }> };
      auditCount: number;
      latestAuditHash: string;
    };
    assert.equal(m6Json.data.isCertified, false);
    assert.equal(m6Json.data.openCapas.length, 1);
    assert.equal(m6Json.data.openCapas[0].code, 'CAPA-01');
    assert.equal(m6Json.auditCount, 2);
    assert.equal(m6Json.latestAuditHash, j2.auditEntry.entryHash);

    // Verify tenant B sees zero records from tenant A
    const tenantBRead = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantB}&module=m1`, {
      headers: { 'x-test-persona': 'adminB' },
    });
    assert.equal(tenantBRead.status, 200);
    const tenantBJson = (await tenantBRead.json()) as { data: { committees: unknown[] }; auditCount: number };
    assert.equal(tenantBJson.data.committees.length, 0);
    assert.equal(tenantBJson.auditCount, 0);

    // Verify M7 stores minimal clearance status metadata only
    const m7Write = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'adminA', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: tenantA,
        module: 'm7',
        refCode: 'EMP-PSEUDO-101',
        title: 'hris-sync-2027-01',
      }),
    });
    assert.equal(m7Write.status, 201);
    const m7Body = (await m7Write.json()) as { record: Record<string, unknown> };
    assert.equal(m7Body.record.clearanceTier, 'RESTRICTED');
    assert.equal('salary' in m7Body.record, false);
    assert.equal('nid' in m7Body.record, false);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('Track B M1–M7 workflows: overview registers, 4-eyes ratification, DOC-259 claim verification, legal-hold block, crypto expiry scan, escrow SHA-256, CAPA closure, and audit chain verify', async () => {
  const tenantId = uniqueTenant('wf');
  const personas: Record<string, VerifiedServerIdentity> = {
    maker: makeIdentity({ uid: `maker-${tenantId}`, tenantId, roles: ['ORG_ADMIN'], mfaVerified: true }),
    checker: makeIdentity({ uid: `checker-${tenantId}`, tenantId, roles: ['ORG_ADMIN'], mfaVerified: true }),
  };
  const app = express();
  app.use((req, _res, next) => {
    const key = String(req.headers['x-test-persona'] || '');
    if (key && personas[key]) {
      (req as AuthenticatedRequest).authIdentity = personas[key];
    }
    (req as AuthenticatedRequest).correlationId = 'GS-govsuite-wf';
    next();
  });
  app.use('/api/v1', v1Router);
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    // Overview parses real GATE-01..10, LEG-01..08, TBC-GOV-01..32 and 41 roles from disk
    const ovRes = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantId}&module=overview`, {
      headers: { 'x-test-persona': 'maker' },
    });
    assert.equal(ovRes.status, 200);
    const ovJson = (await ovRes.json()) as {
      data: { gates: unknown[]; legalBriefs: unknown[]; tbcCount: number; roleDistribution: { total: number } };
    };
    assert.equal(ovJson.data.gates.length, 10);
    assert.equal(ovJson.data.legalBriefs.length, 8);
    assert.equal(ovJson.data.tbcCount, 32);
    assert.equal(ovJson.data.roleDistribution.total, 41);

    // M1 resolution proposal + 4-eyes self-ratification block (409) + independent ratify (200)
    const propRes = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, module: 'm1', recordType: 'resolution', refCode: 'RES-01', title: 'Approve Security Charter' }),
    });
    assert.equal(propRes.status, 201);
    const propId = ((await propRes.json()) as { record: { id: string } }).record.id;

    const selfRatify = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm1.ratify_resolution', recordId: propId }),
    });
    assert.equal(selfRatify.status, 409);

    const peerRatify = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'checker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm1.ratify_resolution', recordId: propId }),
    });
    assert.equal(peerRatify.status, 200);
    assert.equal(((await peerRatify.json()) as { record: { status: string } }).record.status, 'RATIFIED');

    // M2 DOC-259 claim verification requires independent reviewer & evidence ref
    const claimRes = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, module: 'm2', recordType: 'public_claim', refCode: 'CLM-01', title: 'Supports WORM audit hashing' }),
    });
    const claimId = ((await claimRes.json()) as { record: { id: string } }).record.id;
    const selfVerify = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm2.verify_claim', recordId: claimId, evidenceRef: 'EVD-001' }),
    });
    assert.equal(selfVerify.status, 409);
    const peerVerify = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'checker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm2.verify_claim', recordId: claimId, evidenceRef: 'EVD-001' }),
    });
    assert.equal(peerVerify.status, 200);

    // M3 legal-hold blocks disposal approval (409)
    const dispHold = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, module: 'm3', recordType: 'disposal_approval', refCode: 'DSP-01', title: 'Case Archive A', legalHoldActive: true }),
    });
    const dispId = ((await dispHold.json()) as { record: { id: string } }).record.id;
    const blockDisp = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'checker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm3.approve_disposal', recordId: dispId }),
    });
    assert.equal(blockDisp.status, 409);

    // M4 metadata-only crypto expiry scan raises deduplicated alert
    const soon = new Date(Date.now() + 10 * 86400_000).toISOString();
    await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, module: 'm4', recordType: 'crypto_asset', refCode: 'TLS-01', title: 'api-gateway-mtls', detail: 'RSA-2048', notAfterIso: soon }),
    });
    const scan1 = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm4.scan_crypto_expiry', thresholdDays: 60 }),
    });
    assert.equal(scan1.status, 200);
    assert.equal(((await scan1.json()) as { alertsCreated: number }).alertsCreated, 1);
    const scan2 = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm4.scan_crypto_expiry', thresholdDays: 60 }),
    });
    assert.equal(((await scan2.json()) as { alertsCreated: number }).alertsCreated, 0);

    // M5 escrow deposit rejects bad SHA-256 (400), rejects self-verify (409), verifies with checker (200)
    const depRes = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, module: 'm5', recordType: 'escrow_deposit', refCode: 'ESC-01', title: 'v2.0 release bundle', detail: 'Custodian TBC' }),
    });
    const depId = ((await depRes.json()) as { record: { id: string } }).record.id;
    const validSha = 'a'.repeat(64);
    const badEsc = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'checker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm5.verify_escrow_deposit', recordId: depId, sha256Digest: 'z'.repeat(64) }),
    });
    assert.equal(badEsc.status, 400);
    const selfEsc = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm5.verify_escrow_deposit', recordId: depId, sha256Digest: validSha }),
    });
    assert.equal(selfEsc.status, 409);
    const okEsc = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'checker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm5.verify_escrow_deposit', recordId: depId, sha256Digest: validSha }),
    });
    assert.equal(okEsc.status, 200);

    // M6 cert_scope stays NOT_CERTIFIED; CAPA requires independent closer
    const scopeRes = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, module: 'm6', recordType: 'cert_scope', refCode: 'SCP-01', title: 'SOC Platform Scope', framework: 'ISO27001_2022' }),
    });
    assert.equal(((await scopeRes.json()) as { record: { isCertified: boolean } }).record.isCertified, false);
    const capaRes = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, module: 'm6', recordType: 'capa', refCode: 'CAPA-09', title: 'Access review log', framework: 'ISO27001_2022' }),
    });
    const capaId = ((await capaRes.json()) as { record: { id: string } }).record.id;
    const selfCapa = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'maker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm6.close_capa', recordId: capaId, evidenceRef: 'LOG-09' }),
    });
    assert.equal(selfCapa.status, 409);
    const okCapa = await fetch(`${baseUrl}/governance-suite/actions`, {
      method: 'POST',
      headers: { 'x-test-persona': 'checker', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, action: 'm6.close_capa', recordId: capaId, evidenceRef: 'LOG-09' }),
    });
    assert.equal(okCapa.status, 200);

    // Audit chain verifier validates entire SHA-256 chain from genesis
    const verRes = await fetch(`${baseUrl}/governance-suite/audit/verify?tenantId=${tenantId}`, {
      headers: { 'x-test-persona': 'checker' },
    });
    assert.equal(verRes.status, 200);
    const verJson = (await verRes.json()) as { valid: boolean; checkedCount: number; brokenAtSeq: number | null };
    assert.equal(verJson.valid, true);
    assert.equal(verJson.brokenAtSeq, null);
    assert.ok(verJson.checkedCount >= 12);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('OpenAPI v1 spec registers all Enterprise Governance Suite (M1–M7) endpoints', () => {
  const paths = V1_OPENAPI_SPEC.paths as Record<string, Record<string, unknown>>;
  assert.ok(paths['/governance-suite']?.get, 'Missing GET /governance-suite in OpenAPI v1 spec');
  assert.ok(paths['/governance-suite/records']?.post, 'Missing POST /governance-suite/records in OpenAPI v1 spec');
  assert.ok(paths['/governance-suite/actions']?.post, 'Missing POST /governance-suite/actions in OpenAPI v1 spec');
  assert.ok(paths['/governance-suite/audit/verify']?.get, 'Missing GET /governance-suite/audit/verify in OpenAPI v1 spec');
});

test('Additive migrations 025–031 have guarded, CASCADE-free DOWN rollback scripts matching all created tables', () => {
  const migDir = path.resolve(process.cwd(), 'database/migrations');
  const rollbackDir = path.join(migDir, 'rollbacks');
  const expectedFiles = [
    '025_board_doa_and_decision_registry.sql',
    '026_obligations_claims_and_policy_register.sql',
    '027_privacy_dsar_and_breach_clocks.sql',
    '028_crypto_inventory_and_pqc_roadmap.sql',
    '029_escrow_deposits_and_continuity_vault.sql',
    '030_assurance_cert_evidence_vault.sql',
    '031_finance_hr_integration_stubs_and_ledgers.sql',
  ];

  for (const filename of expectedFiles) {
    const upSql = fs.readFileSync(path.join(migDir, filename), 'utf8');
    const downName = filename.replace(/\.sql$/, '.down.sql');
    const downPath = path.join(rollbackDir, downName);
    assert.ok(fs.existsSync(downPath), `Missing rollback script: ${downName}`);
    const downSql = fs.readFileSync(downPath, 'utf8');

    // Guarded transaction, no reckless CASCADE, ledger cleanup
    assert.match(downSql, /\bBEGIN;/, `${downName} must start a transaction`);
    assert.match(downSql, /\bCOMMIT;/, `${downName} must commit transaction`);
    assert.match(downSql, /govshield\.confirm_rollback/, `${downName} must require explicit rollback guard`);
    assert.equal(/\bCASCADE\b/i.test(downSql), false, `${downName} must not use CASCADE`);
    assert.ok(downSql.includes(`'${filename}'`), `${downName} must delete its own schema_migrations row`);

    // Every table created by UP migration must be dropped by DOWN script
    const createdTables = [...upSql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-zA-Z0-9_.]+)/g)].map((m) => m[1]);
    assert.ok(createdTables.length > 0, `${filename} expected at least one CREATE TABLE`);
    for (const table of createdTables) {
      assert.ok(
        downSql.includes(`DROP TABLE IF EXISTS ${table};`),
        `${downName} missing DROP TABLE IF EXISTS ${table};`,
      );
    }

    // Must never drop historical tables from migrations 001–024
    assert.equal(/DROP TABLE[^;]*\b(tenants|users|forensic_legal_holds|audit_events|assurance_evidence_items)\b/i.test(downSql), false);
  }
});

test('CR-UIUX-03 & CR-UIUX-06: Corporate-vs-Government boundary enforcement and SOC shift handover endpoints', async () => {
  const paths = V1_OPENAPI_SPEC.paths as Record<string, Record<string, unknown>>;
  assert.ok(paths['/siem/shifts']?.get, 'Missing GET /siem/shifts in OpenAPI v1 spec');
  assert.ok(paths['/siem/shifts/handover']?.post, 'Missing POST /siem/shifts/handover in OpenAPI v1 spec');

  const tenantId = uniqueTenant('boundary');
  const personas: Record<string, VerifiedServerIdentity> = {
    vendor: {
      ...makeIdentity({ uid: `vendor-${tenantId}`, tenantId, roles: ['ORG_ADMIN'], mfaVerified: true }),
      roles: ['vendor_app_engineer' as never],
      tenantRoles: { [tenantId]: ['vendor_app_engineer' as never] },
      assignedPortals: ['executive', 'soc'],
      authorizedModules: { executive: ['compliance'], soc: ['soc_siem', 'alerts'] },
    },
    socAnalyst: makeIdentity({ uid: `soc-${tenantId}`, tenantId, roles: ['SOC_ANALYST'], mfaVerified: true }),
  };

  const app = express();
  app.use((req, _res, next) => {
    const key = String(req.headers['x-test-persona'] || '');
    if (key && personas[key]) {
      (req as AuthenticatedRequest).authIdentity = personas[key];
    }
    (req as AuthenticatedRequest).correlationId = 'GS-uiux-cr-test';
    next();
  });
  app.use('/api/v1', v1Router);
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    // M1 returns CORPORATE_ENTITY boundary; M2 returns GOVERNMENT_AGENCY boundary
    const m1 = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantId}&module=m1`, {
      headers: { 'x-test-persona': 'vendor' },
    });
    assert.equal(m1.status, 200);
    assert.equal(((await m1.json()) as { governanceBoundary: string }).governanceBoundary, 'CORPORATE_ENTITY');

    const m2 = await fetch(`${baseUrl}/governance-suite?tenantId=${tenantId}&module=m2`, {
      headers: { 'x-test-persona': 'vendor' },
    });
    assert.equal(m2.status, 200);
    assert.equal(((await m2.json()) as { governanceBoundary: string }).governanceBoundary, 'GOVERNMENT_AGENCY');

    // Vendor role must be blocked (403) from modifying Government statutory module M2
    const vendorGovWrite = await fetch(`${baseUrl}/governance-suite/records`, {
      method: 'POST',
      headers: { 'x-test-persona': 'vendor', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        module: 'm2',
        recordType: 'public_claim',
        refCode: 'CLM-BLOCK-01',
        title: 'Vendor attempting unauthorized gov claim',
      }),
    });
    assert.equal(vendorGovWrite.status, 403);

    // SOC shift handover workflow (POST 201 + GET 200)
    const handoverPost = await fetch(`${baseUrl}/siem/shifts/handover`, {
      method: 'POST',
      headers: { 'x-test-persona': 'socAnalyst', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        shiftCode: 'SHIFT-DAY-01',
        incomingAnalyst: 'analyst-night-02',
        openCriticalCount: 0,
        openHighCount: 2,
        handoverNotes: 'Escalated two DNS anomalies for night shift monitoring.',
      }),
    });
    assert.equal(handoverPost.status, 201);

    const handoverGet = await fetch(`${baseUrl}/siem/shifts?tenantId=${tenantId}`, {
      headers: { 'x-test-persona': 'socAnalyst' },
    });
    assert.equal(handoverGet.status, 200);
    const listBody = (await handoverGet.json()) as { handovers: Array<{ shiftCode: string }> };
    assert.equal(listBody.handovers.length, 1);
    assert.equal(listBody.handovers[0].shiftCode, 'SHIFT-DAY-01');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});
