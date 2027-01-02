import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractAbacClaims,
  NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A,
  normalizeToTrackARoles,
  normalizeToTrackBRoles,
} from '../rbacTaxonomyAdapter';
import { parseJwtDisplayClaims } from '../../../apps/console/src/lib/contracts';

function mintUnsignedJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

test('CCR-01: Track B taxonomy adapter maps all 41 national governance roles to Track A and Track B', () => {
  const keys = Object.keys(NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A);
  const slugKeys = keys.filter((k) => !k.startsWith('rl-') && !k.startsWith('RL-'));
  const idKeys = keys.filter((k) => k.startsWith('rl-') || k.startsWith('RL-'));
  assert.equal(slugKeys.length, 41, 'Expected all 41 national governance role slugs');
  assert.equal(idKeys.length, 41, 'Expected all 41 RL-* national governance role IDs');

  assert.deepEqual(normalizeToTrackARoles(['gov_nca_commander']), ['platform_superadmin']);
  assert.deepEqual(normalizeToTrackARoles(['RL-N02']), ['platform_superadmin']);
  assert.deepEqual(normalizeToTrackARoles(['agency_ciso']), ['tenant_admin']);
  assert.deepEqual(normalizeToTrackARoles(['nsoc_director']), ['soc_lead']);
  assert.deepEqual(normalizeToTrackARoles(['ind_vapt_assessor']), ['auditor_readonly']);
  assert.deepEqual(normalizeToTrackARoles(['vendor_devsecops']), ['soc_analyst']);

  const trackBRoles = normalizeToTrackBRoles(['gov_nca_commander', 'ind_vapt_assessor']);
  assert.ok(trackBRoles.includes('PLATFORM_SUPER_ADMIN'));
  assert.ok(trackBRoles.includes('AUDITOR'));
});

test('CCR-02: Track B extractAbacClaims and Console parseJwtDisplayClaims enforce vendor superadmin prohibition', () => {
  const abac = extractAbacClaims({
    governance_role: 'gov_nca_commander',
    org_type: 'government',
    clearance_tier: 'TOP_SECRET',
    sovereign_enclave: 'BD-NDC-PRIMARY',
  });
  assert.equal(abac.governanceRole, 'gov_nca_commander');
  assert.equal(abac.orgType, 'government');
  assert.equal(abac.clearanceTier, 'TOP_SECRET');
  assert.equal(abac.sovereignEnclave, 'BD-NDC-PRIMARY');

  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  const validToken = mintUnsignedJwt({
    sub: 'nca-cmd-1',
    tenant_id: 'national-command',
    exp: futureExp,
    realm_access: { roles: ['gov_nca_commander'] },
    org_type: 'government',
    clearance_tier: 'TOP_SECRET',
    sovereign_enclave: 'BD-NDC-PRIMARY',
    amr: ['pwd', 'totp'],
  });
  const parsed = parseJwtDisplayClaims(validToken);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.claims.role, 'platform_superadmin');
    assert.equal(parsed.claims.governanceRole, 'gov_nca_commander');
    assert.equal(parsed.claims.orgType, 'government');
    assert.equal(parsed.claims.clearanceTier, 'TOP_SECRET');
  }

  // Vendor claiming platform_superadmin MUST fail closed (ok: false)
  const vendorSuperadminToken = mintUnsignedJwt({
    sub: 'vendor-rogue-1',
    tenant_id: 'national-command',
    exp: futureExp,
    realm_access: { roles: ['platform_superadmin'] },
    org_type: 'vendor',
    amr: ['pwd', 'totp'],
  });
  const vendorResult = parseJwtDisplayClaims(vendorSuperadminToken);
  assert.equal(vendorResult.ok, false);
});

test('CCR-01 & CCR-02: Keycloak govshield-realm.json declares all 41 governance roles and 4 ABAC mappers', () => {
  const realmPath = path.resolve(process.cwd(), 'infrastructure/keycloak/govshield-realm.json');
  const realm = JSON.parse(fs.readFileSync(realmPath, 'utf8'));
  const roleNames = new Set((realm.roles?.realm || []).map((r: { name: string }) => r.name));

  for (const canonical of [
    'platform_superadmin',
    'tenant_admin',
    'soc_lead',
    'soc_analyst',
    'auditor_readonly',
    'agent_ingestor',
  ]) {
    assert.ok(roleNames.has(canonical), `Missing canonical Keycloak role: ${canonical}`);
  }
  const slugKeys = Object.keys(NATIONAL_GOVERNANCE_ROLE_TO_TRACK_A).filter(
    (k) => !k.startsWith('rl-') && !k.startsWith('RL-'),
  );
  for (const slug of slugKeys) {
    assert.ok(roleNames.has(slug), `Missing national governance Keycloak role: ${slug}`);
  }

  const consoleClient = (realm.clients || []).find((c: { clientId: string }) => c.clientId === 'govshield-console');
  assert.ok(consoleClient, 'govshield-console client missing in realm');
  const mapperNames = new Set((consoleClient.protocolMappers || []).map((m: { name: string }) => m.name));
  for (const mapper of [
    'governance-role-mapper',
    'org-type-abac-mapper',
    'clearance-tier-abac-mapper',
    'sovereign-enclave-abac-mapper',
  ]) {
    assert.ok(mapperNames.has(mapper), `Missing ABAC protocol mapper: ${mapper}`);
  }
});

test('CCR-03 & CCR-04: Additive SQL migrations 023 and 024 enforce FORCE RLS, WITH CHECK, and WORM triggers', () => {
  const mig023 = fs.readFileSync(
    path.resolve(process.cwd(), 'database/migrations/023_cross_agency_grants.sql'),
    'utf8',
  );
  const mig024 = fs.readFileSync(
    path.resolve(process.cwd(), 'database/migrations/024_forensic_legal_holds.sql'),
    'utf8',
  );
  const checksums = fs.readFileSync(
    path.resolve(process.cwd(), 'database/migrations/CHECKSUMS_ADDITIVE.sha256'),
    'utf8',
  );

  assert.match(mig023, /FORCE ROW LEVEL SECURITY/);
  assert.match(mig023, /WITH CHECK \(/);
  assert.match(mig023, /approved_by_sub <> requested_by_sub/);
  assert.match(mig023, /prevent_immutable_record_mutation/);

  assert.match(mig024, /FORCE ROW LEVEL SECURITY/);
  assert.match(mig024, /WITH CHECK \(/);
  assert.match(mig024, /legal_hold_active BOOLEAN NOT NULL DEFAULT TRUE/);
  assert.match(mig024, /lifted_by_sub <> placed_by_sub/);
  assert.match(mig024, /assert_no_active_legal_hold/);
  assert.match(mig024, /prevent_immutable_record_mutation/);

  assert.match(checksums, /023_cross_agency_grants\.sql/);
  assert.match(checksums, /024_forensic_legal_holds\.sql/);
});
