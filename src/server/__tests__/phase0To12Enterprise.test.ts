import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  DATA_CLASSIFICATION_MATRIX,
  GovernancePolicyService,
} from '../governancePolicyService.ts';
import { DeviceRegistryService } from '../deviceRegistryService.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Phase 1 & 7 — GovernancePolicyService enforces 24 sovereign policies, L1-L5 classification, Risk Register scoring, separation of duties, and SHA-256 audit chain', () => {
  const dir = makeTempDir('gs-gov-policy-');
  const svc = new GovernancePolicyService(dir);

  try {
    const listed = svc.listPolicies();
    assert.equal(listed.policies.length, 24);
    assert.match(listed.certificationNotice, /does NOT constitute formal regulatory or ISO certification/i);

    assert.equal(DATA_CLASSIFICATION_MATRIX.length, 5);
    assert.equal(DATA_CLASSIFICATION_MATRIX[4].code, 'L5');
    assert.equal(DATA_CLASSIFICATION_MATRIX[4].externalAiAllowed, false);
    assert.equal(DATA_CLASSIFICATION_MATRIX[4].mfaRequiredForExport, true);

    const updated = svc.upsertPolicy({
      code: 'GS-POL-19',
      name: 'AI Governance Policy',
      purpose: 'Enforces 5-level runtime AI kill switch and human verification across all sovereign models.',
      scope: 'All AI gateways and workers',
      owner: 'AI Governance Board',
      approvingAuthority: 'National CISO',
      version: '2.0.0',
      status: 'ACTIVE',
      reviewDateIso: '2027-12-01T00:00:00.000Z',
      enforcementMechanism: 'AiKillSwitchService & CriticalActionAuthService',
      relatedStandards: ['NIST AI RMF', 'NIST AI 600-1'],
      actorUid: 'superadmin-01',
    });
    assert.equal(updated.version, '2.0.0');

    // High residual risk (>=15) requires independent accepting authority
    const highRisk = svc.createRisk({
      tenantId: 'tenant-bb-01',
      title: 'Unpatched Legacy HSM Firmware Exposure',
      description: 'Legacy cryptographic appliance requires firmware patching during maintenance window.',
      affectedSystem: 'National PKI Cluster',
      classification: 'L5_HIGHLY_RESTRICTED',
      likelihood: 5,
      impact: 5,
      residualLikelihood: 4,
      residualImpact: 4,
      existingControls: 'Air-gapped VLAN segmentation',
      treatmentPlan: 'Schedule vendor-signed firmware upgrade',
      ownerUid: 'soc-lead-01',
      targetDateIso: '2027-01-15T00:00:00.000Z',
      actorUid: 'soc-lead-01',
    });
    assert.equal(highRisk.inherentScore, 25);
    assert.equal(highRisk.residualScore, 16);

    // Self-acceptance of high residual risk blocked
    assert.throws(
      () =>
        svc.acceptRisk({
          riskId: highRisk.id,
          tenantId: 'tenant-bb-01',
          isPlatformAdmin: false,
          actorUid: 'soc-lead-01',
          justification: 'Attempting self-acceptance of residual score 16 risk.',
        }),
      /Separation-of-duties violation/,
    );

    // Cross-tenant acceptance blocked
    assert.throws(
      () =>
        svc.acceptRisk({
          riskId: highRisk.id,
          tenantId: 'tenant-other-02',
          isPlatformAdmin: false,
          actorUid: 'ciso-other-02',
          justification: 'Attempting cross-tenant acceptance of another agency risk.',
        }),
      /Tenant isolation violation/,
    );

    // Independent CISO acceptance succeeds
    const accepted = svc.acceptRisk({
      riskId: highRisk.id,
      tenantId: 'tenant-bb-01',
      isPlatformAdmin: false,
      actorUid: 'ciso-bb-01',
      justification: 'Compensating air-gap controls verified until January patch window.',
    });
    assert.equal(accepted.status, 'ACCEPTED');
    assert.equal(accepted.acceptedByUid, 'ciso-bb-01');

    const chain = svc.verifyAuditChain();
    assert.equal(chain.valid, true);
    assert.equal(chain.totalEvents, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 4 & 5 — DeviceRegistryService registers cross-platform devices, enforces tenant isolation, and revokes remotely', () => {
  const dir = makeTempDir('gs-device-reg-');
  const svc = new DeviceRegistryService(dir);

  try {
    const winDevice = svc.registerDevice({
      uid: 'analyst-bb-1',
      tenantId: 'tenant-bb-01',
      deviceName: 'SOC-Workstation-Win11',
      platform: 'WINDOWS',
      osVersion: 'Windows 11 Enterprise 24H2',
      appVersion: '2.0.0',
    });
    assert.equal(winDevice.oidcClientId, 'govshield-desktop');
    assert.equal(winDevice.trustStatus, 'ACTIVE');

    const iosDevice = svc.registerDevice({
      uid: 'ciso-nid-1',
      tenantId: 'tenant-nid-02',
      deviceName: 'CISO-iPad-Pro',
      platform: 'IOS',
      osVersion: 'iPadOS 18.2',
      appVersion: '2.0.0',
    });
    assert.equal(iosDevice.oidcClientId, 'govshield-ios');

    // Tenant A cannot view or revoke Tenant B devices
    const tenantAList = svc.listDevices({ tenantId: 'tenant-bb-01', isPlatformAdmin: false });
    assert.equal(tenantAList.length, 1);
    assert.equal(tenantAList[0].id, winDevice.id);

    assert.throws(
      () =>
        svc.revokeDevice({
          deviceId: iosDevice.id,
          actorUid: 'admin-bb-1',
          actorTenantId: 'tenant-bb-01',
          isPlatformAdmin: false,
          isTenantAdmin: true,
          reason: 'Cross-tenant revoke attempt',
        }),
      /Access denied/,
    );

    // Owner or platform admin can revoke cleanly
    const revoked = svc.revokeDevice({
      deviceId: winDevice.id,
      actorUid: 'analyst-bb-1',
      actorTenantId: 'tenant-bb-01',
      isPlatformAdmin: false,
      isTenantAdmin: false,
      reason: 'Workstation decommissioned after shift rotation',
    });
    assert.equal(revoked.trustStatus, 'REVOKED');
    assert.equal(revoked.revokedByUid, 'analyst-bb-1');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 4, 5, 6 & 12 — Migration 015, Keycloak Native PKCE S256 Clients, ADRs 016–017, and PWA Manifest invariants hold', () => {
  const root = process.cwd();

  // Protected Migrations 001–015 all present; Migration 015 enforces FORCE RLS + WITH CHECK + WORM trigger
  for (let i = 1; i <= 15; i += 1) {
    const prefix = String(i).padStart(3, '0') + '_';
    const files = fs.readdirSync(path.join(root, 'database/migrations'));
    assert.ok(files.some((f) => f.startsWith(prefix)), `Missing protected migration ${prefix}*.sql`);
  }
  const mig015 = fs.readFileSync(
    path.join(root, 'database/migrations/015_governance_kill_switch_and_device_registry.sql'),
    'utf8',
  );
  assert.ok(mig015.includes('BEGIN;') && mig015.includes('COMMIT;'));
  assert.ok(mig015.includes('FORCE ROW LEVEL SECURITY'));
  assert.ok(mig015.includes('WITH CHECK'));
  assert.ok(mig015.includes('trg_immutable_ai_kill_switch_audit'));
  assert.ok(mig015.includes('chk_critical_action_sod'));

  // Keycloak native PKCE S256 clients have publicClient=true, directAccessGrantsEnabled=false, pkce=S256
  const realm = JSON.parse(
    fs.readFileSync(path.join(root, 'infrastructure/keycloak/govshield-realm.json'), 'utf8'),
  ) as {
    clients: Array<{
      clientId: string;
      publicClient: boolean;
      directAccessGrantsEnabled: boolean;
      attributes?: Record<string, string>;
    }>;
  };
  for (const cid of ['govshield-desktop', 'govshield-android', 'govshield-ios']) {
    const client = realm.clients.find((c) => c.clientId === cid);
    assert.ok(client, `Missing native Keycloak OIDC client ${cid}`);
    assert.equal(client.publicClient, true);
    assert.equal(client.directAccessGrantsEnabled, false);
    assert.equal(client.attributes?.['pkce.code.challenge.method'], 'S256');
  }

  // PWA Manifest & PNG icons + iOS apple-touch-icon compliance
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'public/manifest.webmanifest'), 'utf8'),
  ) as {
    id: string;
    short_name: string;
    display: string;
    icons: Array<{ src: string; sizes: string; purpose: string }>;
  };
  assert.equal(manifest.id, '/');
  assert.ok(manifest.short_name.length <= 12);
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  assert.ok(fs.existsSync(path.join(root, 'public/apple-touch-icon.png')));
  assert.ok(fs.existsSync(path.join(root, 'public/pwa-192x192.png')));
  assert.ok(fs.existsSync(path.join(root, 'public/pwa-512x512.png')));
  assert.ok(fs.existsSync(path.join(root, 'public/pwa-maskable-512x512.png')));

  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('href="/manifest.webmanifest"'));
  assert.ok(indexHtml.includes('href="/apple-touch-icon.png"'));

  // ADRs 016 & 017 and Phase 0–12 Master Execution Ledger present
  assert.ok(fs.existsSync(path.join(root, 'docs/adr/ADR-016-cross-platform-clients-and-native-pkce.md')));
  assert.ok(fs.existsSync(path.join(root, 'docs/adr/ADR-017-ai-emergency-kill-switch-and-dual-control.md')));
  assert.ok(fs.existsSync(path.join(root, 'docs/audit/PHASE_0_TO_12_MASTER_EXECUTION_LEDGER.md')));
});
