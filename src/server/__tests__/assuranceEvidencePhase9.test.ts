import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import {
  buildCsvDocument,
  buildPdfReport,
  buildZipArchive,
  sanitizeCsvCell,
  sha256HexBuffer,
} from '../assuranceExportBuilder.ts';
import {
  AssuranceError,
  EnterpriseAssuranceService,
  NON_CERTIFICATION_DISCLAIMER,
  enterpriseAssuranceService,
} from '../assuranceService.ts';
import type { AuthenticatedRequest, VerifiedServerIdentity } from '../authMiddleware.ts';
import { WormObjectStoreService } from '../storage/wormObjectStore.ts';
import { v1Router } from '../v1Router.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function uniqueTenant(tag: string): string {
  return `tenant-p9-${tag}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
}

test('Phase 9 export builders: CSV formula-injection neutralization, valid PDF 1.4, valid PKZIP & Zip-Slip rejection', () => {
  // CWE-1236 formula injection neutralization
  assert.equal(sanitizeCsvCell('=CMD|\' /C calc\'!A0'), '\'=CMD|\' /C calc\'!A0');
  assert.equal(sanitizeCsvCell('+1+1'), '\'+1+1');
  assert.equal(sanitizeCsvCell('-2*3'), '\'-2*3');
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), '\'@SUM(A1:A2)');
  assert.equal(sanitizeCsvCell('\tmalicious'), '\'\tmalicious');
  assert.equal(sanitizeCsvCell('plain, "quoted"'), '"plain, ""quoted"""');

  const csv = buildCsvDocument(['Control', 'Note'], [['A.5.1', '=HYPERLINK("https://evil.example")']]);
  assert.ok(csv.includes("'=HYPERLINK"));

  // Valid PDF 1.4 structure
  const pdf = buildPdfReport({
    title: 'GovShield AI Phase 9 Audit Report',
    subtitle: 'ISO/IEC 27001:2022 Evidence Pack',
    metaLines: ['Framework: ISO/IEC 27001:2022', 'Generated: 2026-12-24T00:00:00.000Z'],
    disclaimer: NON_CERTIFICATION_DISCLAIMER,
    sections: [
      {
        heading: 'Summary',
        lines: ['Controls assessed honestly as NOT_ASSESSED initially.', 'All hashes computed server-side (SHA-256).'],
      },
    ],
  });
  const pdfText = pdf.toString('latin1');
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('xref'));
  assert.ok(pdfText.includes('%%EOF'));

  // Valid PKZIP archive with local header (0x04034b50), central dir (0x02014b50), EOCD (0x06054b50)
  const zip = buildZipArchive([
    { name: 'manifest.json', content: Buffer.from('{"ok":true}', 'utf8') },
    { name: 'evidence/A.5.1/proof.txt', content: Buffer.from('evidence-bytes', 'utf8') },
  ]);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.ok(zip.includes(Buffer.from([0x50, 0x4b, 0x01, 0x02])));
  assert.ok(zip.includes(Buffer.from([0x50, 0x4b, 0x05, 0x06])));

  // Zip-Slip path sanitization must throw and reject traversal segments
  assert.throws(
    () => buildZipArchive([{ name: '../../etc/passwd', content: Buffer.from('x', 'utf8') }]),
    /Unsafe ZIP entry name rejected/,
  );
});

test('Phase 9 EnterpriseAssuranceService: honest defaults, WORM hashing, four-eyes SoD, tamper detection, VAPT gate, signed exports & audit chain', () => {
  const tmpDir = makeTempDir('gs-p9-svc-');
  const tenantId = uniqueTenant('svc');
  try {
    const worm = new WormObjectStoreService(tmpDir);
    const svc = new EnterpriseAssuranceService(tmpDir, { wormStore: worm });

    // 1. All controls initialize honestly as NOT_ASSESSED
    const initial = svc.getOverview({ tenantId, framework: 'ISO27001_2022' });
    assert.equal(initial.provenance, 'REAL');
    assert.equal(initial.certificationDisclaimer, NON_CERTIFICATION_DISCLAIMER);
    assert.ok(initial.controls.length >= 10);
    assert.ok(initial.controls.every((c) => c.status === 'NOT_ASSESSED'));
    assert.equal(initial.summary.evidenceReadyControls, 0);

    // 2. Upload original evidence -> WORM storage with server SHA-256
    const originalPayload = Buffer.from('Approved Security Policy v2.4 — signed by CISO', 'utf8');
    const expectedSha = sha256HexBuffer(originalPayload);
    const uploaded = svc.uploadEvidence({
      tenantId,
      framework: 'ISO27001_2022',
      controlCode: 'A.5.1',
      originalFilename: 'security-policy-v2.4.txt',
      mimeType: 'text/plain',
      contentBase64: originalPayload.toString('base64'),
      provenanceDetail: 'Board-approved policy uploaded from document registry',
      actorUid: 'uid-uploader-1',
    });
    assert.equal(uploaded.sha256Digest, expectedSha);
    assert.equal(uploaded.reviewStatus, 'PENDING_REVIEW');

    // 3. Four-eyes Separation of Duties: uploader CANNOT self-approve
    assert.throws(
      () =>
        svc.reviewEvidence({
          tenantId,
          evidenceId: uploaded.id,
          decision: 'APPROVED',
          reviewNotes: 'Self approval attempt',
          reviewerUid: 'uid-uploader-1',
        }),
      (err: unknown) => err instanceof AssuranceError && err.statusCode === 403 && err.typeSlug === 'sod-violation',
    );

    // 4. Independent peer reviewer approves -> control transitions to EVIDENCE_READY
    const approved = svc.reviewEvidence({
      tenantId,
      evidenceId: uploaded.id,
      decision: 'APPROVED',
      reviewNotes: 'Verified signature and effective date',
      reviewerUid: 'uid-reviewer-2',
    });
    assert.equal(approved.reviewStatus, 'APPROVED');
    const afterApproval = svc.getOverview({ tenantId, framework: 'ISO27001_2022' });
    const a51 = afterApproval.controls.find((c) => c.controlCode === 'A.5.1');
    assert.equal(a51?.status, 'EVIDENCE_READY');

    // 5. VAPT closure gate: VERIFIED_CLOSED rejects missing remediationEvidenceId
    const finding = svc.createVaptFinding({
      tenantId,
      assessorReference: 'VAPT-2026-101',
      title: 'Missing HSTS header on staging subdomain',
      severity: 'MEDIUM',
      affectedScope: 'staging.agency.gov.bd',
      actorUid: 'uid-uploader-1',
    });
    assert.throws(
      () =>
        svc.updateVaptFinding({
          tenantId,
          findingId: finding.id,
          status: 'VERIFIED_CLOSED',
          actorUid: 'uid-reviewer-2',
        }),
      (err: unknown) =>
        err instanceof AssuranceError && err.statusCode === 400 && err.typeSlug === 'remediation-evidence-required',
    );

    const closed = svc.updateVaptFinding({
      tenantId,
      findingId: finding.id,
      status: 'VERIFIED_CLOSED',
      remediationEvidenceId: uploaded.id,
      remediationNotes: 'Verified HSTS retest with linked evidence',
      actorUid: 'uid-reviewer-2',
    });
    assert.equal(closed.status, 'VERIFIED_CLOSED');
    assert.equal(closed.remediationEvidenceId, uploaded.id);

    // 6. Export signed ZIP pack containing original evidence file + HMAC manifest
    const exported = svc.generateExportPack({
      tenantId,
      framework: 'ISO27001_2022',
      formats: ['json', 'csv', 'pdf', 'zip'],
      includeOriginalFiles: true,
      requestedByUid: 'uid-reviewer-2',
    });
    assert.equal(exported.manifest.manifestSha256.length, 64);
    assert.equal(exported.manifest.hmacSignature.length, 64);
    assert.equal(exported.primaryMimeType, 'application/zip');
    assert.ok(exported.manifest.includedFiles.some((f) => f.kind === 'ORIGINAL_EVIDENCE'));
    const readBack = svc.readExportPack({ tenantId, exportId: exported.manifest.exportId, actorUid: 'uid-reviewer-2' });
    assert.equal(readBack.content.byteLength, exported.primaryBuffer.byteLength);

    // 7. Tamper detection: corrupt the underlying WORM evidence bytes directly
    const wormFile = path.join(tmpDir, 'worm-objects', tenantId, uploaded.wormObjectKey);
    const located = fs.existsSync(wormFile)
      ? wormFile
      : (() => {
          const stack = [tmpDir];
          while (stack.length > 0) {
            const cur = stack.pop()!;
            for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
              const full = path.join(cur, entry.name);
              if (entry.isDirectory()) stack.push(full);
              else if (entry.name.includes(uploaded.id) && !entry.name.endsWith('.meta.json')) return full;
            }
          }
          return '';
        })();
    assert.ok(located, 'Expected WORM evidence blob on disk');
    fs.writeFileSync(located, Buffer.from('TAMPERED BYTES', 'utf8'));

    assert.throws(
      () => svc.readEvidenceContent({ tenantId, evidenceId: uploaded.id, actorUid: 'uid-reviewer-2' }),
      (err: unknown) =>
        err instanceof AssuranceError && err.statusCode === 409 && err.typeSlug === 'evidence-integrity-failure',
    );

    // 8. Hash-chained audit log stays intact through all actions + tamper alert
    const chain = svc.verifyAuditChain(tenantId);
    assert.equal(chain.valid, true);
    assert.ok(chain.totalEvents >= 6);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 9 HTTP /api/v1/assurance RBAC, read-only external assessor confinement & negative authz', async () => {
  const tenantId = uniqueTenant('http');
  const otherTenant = uniqueTenant('other');

  const execUser: VerifiedServerIdentity = {
    uid: `uid-exec-${tenantId}`,
    email: 'ciso@agency.gov.bd',
    emailVerified: true,
    displayName: 'Agency CISO',
    isPlatformAdmin: false,
    roles: ['CISO_VIEWER'],
    tenantRoles: { [tenantId]: ['CISO_VIEWER'] },
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: true,
    mfaMethod: 'totp',
    issuedAt: Math.floor(Date.now() / 1000),
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  };

  const assessorUser: VerifiedServerIdentity = {
    uid: `uid-ext-${tenantId}`,
    email: 'auditor@independent-cpa.example',
    emailVerified: true,
    displayName: 'External Assessor',
    isPlatformAdmin: false,
    roles: ['READ_ONLY'],
    tenantRoles: {},
    roleSource: 'SERVER_GOVERNANCE_STORE',
    mfaVerified: true,
    mfaMethod: 'totp',
    issuedAt: Math.floor(Date.now() / 1000),
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  };

  const personas: Record<string, VerifiedServerIdentity> = {
    exec: execUser,
    assessor: assessorUser,
  };

  // Seed one evidence item and one read-only external assessor grant scoped ONLY to ISO27001_2022
  const seededEvidence = enterpriseAssuranceService.uploadEvidence({
    tenantId,
    framework: 'ISO27001_2022',
    controlCode: 'A.5.1',
    originalFilename: 'charter.txt',
    mimeType: 'text/plain',
    contentBase64: Buffer.from('Governance Charter', 'utf8').toString('base64'),
    provenanceDetail: 'HTTP authz test seed',
    actorUid: execUser.uid,
  });

  const grant = enterpriseAssuranceService.createAssessorGrant({
    tenantId,
    assessorUid: assessorUser.uid,
    assessorEmail: assessorUser.email,
    assessorOrg: 'Independent CPA Firm',
    allowedFrameworks: ['ISO27001_2022'],
    ttlHours: 4,
    reason: 'ISO 27001 readiness review',
    grantedByUid: 'uid-superadmin-test',
  });

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const key = String(req.headers['x-test-persona'] || '');
    if (key && personas[key]) {
      (req as AuthenticatedRequest).authIdentity = personas[key];
    }
    (req as AuthenticatedRequest).correlationId = 'GS-p9-http';
    next();
  });
  app.use('/api/v1', v1Router);

  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  try {
    // 1. Unauthenticated fails closed (401)
    const unauth = await fetch(`${baseUrl}/assurance/overview?tenantId=${tenantId}&framework=ISO27001_2022`);
    assert.equal(unauth.status, 401);

    // 2. External assessor CAN read allowed framework in readOnlyAssessorMode
    const assessorRead = await fetch(`${baseUrl}/assurance/overview?tenantId=${tenantId}&framework=ISO27001_2022`, {
      headers: { 'x-test-persona': 'assessor' },
    });
    assert.equal(assessorRead.status, 200);
    const readJson = (await assessorRead.json()) as { readOnlyAssessorMode?: boolean; evidence: { id: string }[] };
    assert.equal(readJson.readOnlyAssessorMode, true);
    assert.ok(readJson.evidence.some((e) => e.id === seededEvidence.id));

    // 3. External assessor CAN download original evidence & export allowed framework
    const assessorDl = await fetch(
      `${baseUrl}/assurance/evidence/${seededEvidence.id}/download?tenantId=${tenantId}`,
      { headers: { 'x-test-persona': 'assessor' } },
    );
    assert.equal(assessorDl.status, 200);
    assert.equal(await assessorDl.text(), 'Governance Charter');

    const assessorExport = await fetch(`${baseUrl}/assurance/exports`, {
      method: 'POST',
      headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, framework: 'ISO27001_2022', formats: ['json'] }),
    });
    assert.equal(assessorExport.status, 201);

    // 4. External assessor is BLOCKED (403) on disallowed framework & cross-tenant access
    const wrongFw = await fetch(`${baseUrl}/assurance/overview?tenantId=${tenantId}&framework=SOC2_TYPE_II`, {
      headers: { 'x-test-persona': 'assessor' },
    });
    assert.equal(wrongFw.status, 403);

    const crossTenant = await fetch(`${baseUrl}/assurance/overview?tenantId=${otherTenant}&framework=ISO27001_2022`, {
      headers: { 'x-test-persona': 'assessor' },
    });
    assert.equal(crossTenant.status, 403);

    // 5. External assessor is BLOCKED (403) on ALL mutating routes
    const mutatingChecks = [
      fetch(`${baseUrl}/assurance/windows`, {
        method: 'POST',
        headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          framework: 'ISO27001_2022',
          title: 'Sneaky Window',
          scopeDescription: 'Invalid mutation',
          periodStartIso: '2026-01-01T00:00:00.000Z',
          periodEndIso: '2026-03-31T23:59:59.000Z',
        }),
      }),
      fetch(`${baseUrl}/assurance/controls/A.5.1`, {
        method: 'POST',
        headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, framework: 'ISO27001_2022', status: 'EVIDENCE_READY' }),
      }),
      fetch(`${baseUrl}/assurance/evidence/upload`, {
        method: 'POST',
        headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          framework: 'ISO27001_2022',
          controlCode: 'A.5.1',
          originalFilename: 'evil.txt',
          mimeType: 'text/plain',
          contentBase64: Buffer.from('nope').toString('base64'),
          provenanceDetail: 'Should fail',
        }),
      }),
      fetch(`${baseUrl}/assurance/evidence/collect`, {
        method: 'POST',
        headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, framework: 'ISO27001_2022' }),
      }),
      fetch(`${baseUrl}/assurance/evidence/${seededEvidence.id}/review`, {
        method: 'POST',
        headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, decision: 'APPROVED', reviewNotes: 'Assessor cannot approve' }),
      }),
      fetch(`${baseUrl}/assurance/vapt-findings`, {
        method: 'POST',
        headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          assessorReference: 'X-1',
          title: 'Blocked',
          severity: 'HIGH',
          affectedScope: 'scope',
        }),
      }),
      fetch(`${baseUrl}/assurance/assessor-grants`, {
        method: 'POST',
        headers: { 'x-test-persona': 'assessor', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          assessorUid: 'uid-x',
          assessorEmail: 'x@example.com',
          assessorOrg: 'Org',
          allowedFrameworks: ['ISO27001_2022'],
          ttlHours: 2,
          reason: 'Escalation',
        }),
      }),
    ];
    for (const resPromise of mutatingChecks) {
      const r = await resPromise;
      assert.equal(r.status, 403, `Expected 403 for read-only assessor mutation, got ${r.status}`);
    }

    // 6. Non-admin executive viewer CANNOT create external assessor grants (403)
    const execGrant = await fetch(`${baseUrl}/assurance/assessor-grants`, {
      method: 'POST',
      headers: { 'x-test-persona': 'exec', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        assessorUid: 'uid-x',
        assessorEmail: 'x@example.com',
        assessorOrg: 'Org',
        allowedFrameworks: ['ISO27001_2022'],
        ttlHours: 2,
        reason: 'Unauthorized grant',
      }),
    });
    assert.equal(execGrant.status, 403);

    // 7. After revocation, external assessor immediately loses read access (403)
    enterpriseAssuranceService.revokeAssessorGrant({
      tenantId,
      grantId: grant.id,
      reason: 'Engagement completed',
      revokedByUid: 'uid-superadmin-test',
    });
    const afterRevoke = await fetch(`${baseUrl}/assurance/overview?tenantId=${tenantId}&framework=ISO27001_2022`, {
      headers: { 'x-test-persona': 'assessor' },
    });
    assert.equal(afterRevoke.status, 403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Phase 9 Migration 019 preserves strict RLS, WORM triggers, SoD & read-only assessor constraints', () => {
  const migPath = path.resolve(process.cwd(), 'database/migrations/019_enterprise_assurance_evidence.sql');
  assert.ok(fs.existsSync(migPath), 'Migration 019 must exist');
  const sql = fs.readFileSync(migPath, 'utf8');

  const requiredTokens = [
    'soc.assurance_observation_windows',
    'soc.assurance_controls',
    'soc.assurance_evidence_items',
    'soc.assurance_vapt_findings',
    'soc.assurance_assessor_grants',
    'soc.assurance_export_manifests',
    'soc.assurance_audit_events',
    'FORCE ROW LEVEL SECURITY',
    'WITH CHECK',
    'read_only = TRUE',
    'chk_vapt_verified_requires_evidence',
    'trg_immutable_assurance_export_manifests',
    'trg_immutable_assurance_audit_events',
    'govshield_runtime',
  ];

  for (const token of requiredTokens) {
    assert.ok(sql.includes(token), `Migration 019 missing required security token: ${token}`);
  }
});
