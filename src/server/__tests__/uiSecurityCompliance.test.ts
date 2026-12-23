import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  hasAuthoritativePatchEvidence,
  sha256HexBrowser,
  validatePatchVerificationEvidence,
} from '../../shared/patchVerificationPolicy.ts';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('UI-SEC-01 (P0): PATCH_VERIFIED enforces authoritative verification evidence and rejects free-text closure', async () => {
  // Reject missing evidence
  assert.equal(validatePatchVerificationEvidence(null).valid, false);
  assert.equal(validatePatchVerificationEvidence(undefined).valid, false);

  // Reject short reference
  const shortRef = validatePatchVerificationEvidence({
    verificationMethod: 'LIVE_RESCAN',
    evidenceRef: 'abc',
    evidenceDigestSha256: 'a'.repeat(64),
    verifiedAtIso: '2026-12-22T10:00:00.000Z',
  });
  assert.equal(shortRef.valid, false);

  // Reject non-SHA256 digest
  const badDigest = validatePatchVerificationEvidence({
    verificationMethod: 'LIVE_RESCAN',
    evidenceRef: 'ASM-RESCAN-20261222',
    evidenceDigestSha256: 'not-a-sha256-digest',
    verifiedAtIso: '2026-12-22T10:00:00.000Z',
  });
  assert.equal(badDigest.valid, false);

  // Reject invalid timestamp
  const badDate = validatePatchVerificationEvidence({
    verificationMethod: 'PACKAGE_ADVISORY_RETEST',
    evidenceRef: 'OSV-RETEST-20261222',
    evidenceDigestSha256: 'b'.repeat(64),
    verifiedAtIso: 'invalid-date',
  });
  assert.equal(badDate.valid, false);

  // Accept valid authoritative evidence with computed SHA-256 digest
  const realDigest = await sha256HexBrowser('portal.gov.bd|TLSv1.3|HSTS=true|CSP=true');
  assert.match(realDigest, /^[0-9a-f]{64}$/);
  const validResult = validatePatchVerificationEvidence({
    verificationMethod: 'LIVE_RESCAN',
    evidenceRef: 'ASM-RESCAN-20261222-01',
    evidenceDigestSha256: realDigest,
    verifiedAtIso: '2026-12-22T10:15:00.000Z',
    summaryNotes: 'Verified HSTS and CSP headers active on edge gateway.',
  });
  assert.equal(validResult.valid, true);
  assert.ok(validResult.formattedProof);
  assert.ok(validResult.formattedProof.length <= 500);
  assert.equal(hasAuthoritativePatchEvidence(validResult.formattedProof), true);

  // Free-text notes must never qualify as authoritative PATCH_VERIFIED evidence
  assert.equal(hasAuthoritativePatchEvidence('Verified hardened in ASM Surface Workbench'), false);
  assert.equal(hasAuthoritativePatchEvidence(''), false);

  // Contract checks across store and UI views
  const storeCode = readSrc('src/lib/threatVulnStore.ts');
  assert.match(storeCode, /validatePatchVerificationEvidence/);
  assert.match(storeCode, /vuln\.patch_verified/);

  const asmCode = readSrc('src/components/console/AttackSurfaceView.tsx');
  assert.match(asmCode, /hasAuthoritativePatchEvidence/);
  assert.match(asmCode, /VERIFICATION PENDING/);
  assert.match(asmCode, /Authoritative Patch Verification Gate/);

  const tiCode = readSrc('src/components/intel/ThreatIntelVulnPanel.tsx');
  assert.match(tiCode, /hasAuthoritativePatchEvidence/);
  assert.match(tiCode, /validatePatchVerificationEvidence/);
});

test('UI-SEC-02 (P0): SOAR Playbooks strictly decouple Dry-Run Simulation from Live Execution with ConfirmationDialog', () => {
  const soarCode = readSrc('src/components/console/SoarPlaybooksView.tsx');
  assert.doesNotMatch(soarCode, /handleDryRunAndExecute/);
  assert.match(soarCode, /handleRunDryRunOnly/);
  assert.match(soarCode, /handleRequestLiveExecution/);
  assert.match(soarCode, /handleConfirmLiveExecution/);
  assert.match(soarCode, /SIMULATION ONLY — NO LIVE STATE CHANGED/);
  assert.match(soarCode, /<ConfirmationDialog/);
  assert.match(soarCode, /SIMULATION \(DRY_RUN\)/);
});

test('UI-SEC-03 (P1): LiveAlertsWorkbench enforces AI provenance badges and human analyst review sign-off', () => {
  const alertsCode = readSrc('src/components/console/LiveAlertsWorkbench.tsx');
  assert.match(alertsCode, /reviewAiInvocation/);
  assert.match(alertsCode, /AI GENERATED — UNVERIFIED/);
  assert.match(alertsCode, /ANALYST REVIEWED — APPROVED/);
  assert.match(alertsCode, /ANALYST REVIEWED — REJECTED/);
  assert.match(alertsCode, /brief\.actorUid === currentUid && !isPlatformAdmin/);
  assert.match(alertsCode, /const invocationId = await recordAiInvocation/);
});

test('UI-SEC-04 (P1): AttackSurfaceView and DefacementSimulatorView eliminate google.com defaults and protect third-party targets', () => {
  const asmCode = readSrc('src/components/console/AttackSurfaceView.tsx');
  const fimCode = readSrc('src/components/console/DefacementSimulatorView.tsx');

  assert.doesNotMatch(asmCode, /google\.com/i);
  assert.doesNotMatch(fimCode, /google\.com/i);
  assert.match(asmCode, /externalTargetAuthorized/);
  assert.match(fimCode, /externalTargetAuthorized/);
  assert.match(fimCode, /if \(drifted && matchedAsset\)/);
  assert.match(fimCode, /Web Integrity & Defacement Sentinel/);
});

test('UI-SEC-05 (P1): AiRuleBuilderView displays AI draft provenance and enforces 4-eyes self-approval guard', () => {
  const ruleCode = readSrc('src/components/console/AiRuleBuilderView.tsx');
  assert.match(ruleCode, /AI GENERATED — EXPERIMENTAL DRAFT/);
  assert.match(ruleCode, /r\.createdBy === currentUid && !isPlatformAdmin/);
  assert.match(ruleCode, /4-EYES REVIEW REQUIRED/);
});

test('UI-ARCH-01 (P2): SovereignCliTerminalView discloses restricted governed API dispatcher and default-deny OS shell', () => {
  const cliCode = readSrc('src/components/console/SovereignCliTerminalView.tsx');
  assert.doesNotMatch(cliCode, /REAL API SHELL/);
  assert.match(cliCode, /GOVERNED API DISPATCHER \(RESTRICTED\)/);
  assert.match(cliCode, /default-deny policy/);
});

test('UI-UX-01 & UI-UX-02 (P2): Bengali optical typography, combobox ARIA semantics, and mobile focus-trap hygiene', () => {
  const css = readSrc('src/index.css');
  assert.match(css, /html\[lang="bn"\][\s\S]*\.bn-dense-label/);
  assert.match(css, /font-size:\s*0\.75rem/);

  const paletteCode = readSrc('src/components/console/UnifiedCommandPalette.tsx');
  assert.match(paletteCode, /role="combobox"/);
  assert.match(paletteCode, /role="listbox"/);
  assert.match(paletteCode, /role="option"/);
  assert.match(paletteCode, /aria-activedescendant=/);

  const notifCode = readSrc('src/components/console/NotificationCenterPopover.tsx');
  assert.match(notifCode, /useFocusTrap/);
  assert.match(notifCode, /pointerdown/);
  assert.match(notifCode, /data-autofocus="true"/);
});

test('XSS & Secret Hygiene: remediated console modules avoid raw HTML injection and hardcoded secrets', () => {
  const files = [
    'src/shared/patchVerificationPolicy.ts',
    'src/components/console/AttackSurfaceView.tsx',
    'src/components/console/SoarPlaybooksView.tsx',
    'src/components/console/LiveAlertsWorkbench.tsx',
    'src/components/console/DefacementSimulatorView.tsx',
    'src/components/console/AiRuleBuilderView.tsx',
    'src/components/console/SovereignCliTerminalView.tsx',
    'src/components/console/UnifiedCommandPalette.tsx',
    'src/components/console/NotificationCenterPopover.tsx',
  ];
  for (const rel of files) {
    const code = readSrc(rel);
    assert.doesNotMatch(code, /dangerouslySetInnerHTML/, `${rel} must not use dangerouslySetInnerHTML`);
    assert.doesNotMatch(code, /\.innerHTML\s*=/, `${rel} must not write innerHTML`);
    assert.doesNotMatch(code, /\beval\s*\(/, `${rel} must not invoke eval()`);
    assert.doesNotMatch(code, /AIza[0-9A-Za-z\-_]{30,}/, `${rel} must not hardcode API keys`);
  }
});
