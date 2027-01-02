import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../..');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function collectFiles(dirRel: string, exts = new Set(['.ts', '.tsx'])): string[] {
  const base = path.join(ROOT, dirRel);
  const results: string[] = [];
  if (!fs.existsSync(base)) return results;

  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === 'dist') continue;
        walk(full);
      } else if (exts.has(path.extname(entry.name))) {
        results.push(path.relative(ROOT, full));
      }
    }
  };
  walk(base);
  return results;
}

const PUBLIC_AND_DOCS_FILES = [
  ...collectFiles('apps/corporate-web/src'),
  ...collectFiles('src/site'),
  ...collectFiles('src/localization'),
  'src/data/masterPlanData.ts',
  'src/components/docs/HelpCenterPortal.tsx',
  'src/components/docs/helpCenterArticles.tsx',
  ...collectFiles('src/components/docs/articles'),
];

const CONSOLE_AUDITED_FILES = [
  'src/components/console/ScadaIcsDefenseView.tsx',
  'src/components/console/SatelliteMaritimeView.tsx',
];

test('Content Honesty 1: Zero dummy hotlines or placeholder domains across Corporate Web and Docs', () => {
  const forbidden = ['+880 2 8181 990', 'example.com', 'lorem ipsum'];
  for (const rel of PUBLIC_AND_DOCS_FILES) {
    const content = readRel(rel).toLowerCase();
    for (const needle of forbidden) {
      assert.equal(
        content.includes(needle.toLowerCase()),
        false,
        `Forbidden placeholder "${needle}" found in ${rel}`,
      );
    }
  }
});

test('Content Honesty 2: Zero fabricated sub-millisecond/microsecond SLA or accuracy claims', () => {
  const forbiddenMetrics = [
    '<50 microseconds',
    '50µs',
    '38 মাইক্রোসেকেন্ড',
    '0.38ms',
    '4.2 milliseconds',
    '০.২ মিলিসেকেন্ড',
    '8 milliseconds',
    '৬০০ মিলি-সেকেন্ড',
    '1.8 seconds',
    '99.2%',
    '94.8/100',
    '420.5 crore',
  ];

  for (const rel of PUBLIC_AND_DOCS_FILES) {
    const content = readRel(rel).toLowerCase();
    for (const metric of forbiddenMetrics) {
      assert.equal(
        content.includes(metric.toLowerCase()),
        false,
        `Fabricated metric "${metric}" found in ${rel}`,
      );
    }
  }
});

test('Content Honesty 3: Zero false legal or compliance certification claims', () => {
  const forbiddenClaims = [
    'certified under cyber security act',
    'legally certified under cyber security act',
    'iso 27001 certified',
    'iso/iec 27001 certified',
    'soc 2 type ii certified',
  ];

  for (const rel of PUBLIC_AND_DOCS_FILES) {
    const content = readRel(rel).toLowerCase();
    for (const claim of forbiddenClaims) {
      assert.equal(
        content.includes(claim),
        false,
        `Unverified certification claim "${claim}" found in ${rel}`,
      );
    }
  }
});

test('Content Honesty 4: Zero autonomous AI or active OT kill-switch contradictions', () => {
  const forbiddenPhrases = [
    'autonomous cyber defense',
    'স্বয়ংক্রিয় প্রতিরক্ষা',
    'স্বয়ংক্রিয় সাইবার প্রতিরক্ষা',
    'scada airgap',
    'isolate-now',
  ];

  for (const rel of PUBLIC_AND_DOCS_FILES) {
    const content = readRel(rel).toLowerCase();
    for (const phrase of forbiddenPhrases) {
      assert.equal(
        content.includes(phrase.toLowerCase()),
        false,
        `Autonomous AI/active-OT contradiction "${phrase}" found in ${rel}`,
      );
    }
  }
});

test('Content Honesty 5: Both Track A and Track B /security pages disclose PQC Readiness and Passive-Only OT Interlock', () => {
  const securityPages = [
    'apps/corporate-web/src/app/[locale]/security/page.tsx',
    'src/site/pages/SecurityCompanyContactPages.tsx',
  ];

  for (const rel of securityPages) {
    const src = readRel(rel);
    assert.ok(src.includes('FIPS 203/204/205'), `Missing PQC NIST FIPS disclosure in ${rel}`);
    assert.ok(src.includes('HNDL'), `Missing HNDL inventory scope disclosure in ${rel}`);
    assert.ok(src.includes('HTTP 403'), `Missing Passive-Only OT HTTP 403 interlock disclosure in ${rel}`);
    assert.ok(src.includes('SPAN'), `Missing Passive-Only SPAN/data-diode disclosure in ${rel}`);
  }
});

test('Content Honesty 6: Audited Console UI views do not leak raw Firestore collection paths or Bangabandhu-1 live command claims', () => {
  const scadaSrc = readRel(CONSOLE_AUDITED_FILES[0]);
  const satSrc = readRel(CONSOLE_AUDITED_FILES[1]);

  assert.equal(scadaSrc.includes('otPassiveObservations'), false, 'Raw Firestore collection leaked in ScadaIcsDefenseView');
  assert.equal(scadaSrc.includes('Firestore'), false, 'Raw Firestore reference leaked in ScadaIcsDefenseView');
  assert.equal(satSrc.includes('Firestore passive telemetry'), false, 'Raw Firestore reference leaked in SatelliteMaritimeView');
  assert.equal(
    satSrc.includes('Bangabandhu-1 Satellite & Maritime Link Telemetry (Live)'),
    false,
    'Overstated live Bangabandhu-1 RF command title still present in SatelliteMaritimeView',
  );
  assert.ok(
    satSrc.includes('Geostationary Orbital Look-Angle & Passive Maritime Telemetry'),
    'SatelliteMaritimeView must use truthful orbital look-angle geometry title',
  );
});

test('Content Honesty 7: Downloadable Architecture Whitepaper PDF exists, is valid 6-page PDF 1.4, and stays synced across Track A and Track B', () => {
  const trackBPdfPath = path.join(ROOT, 'public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf');
  const trackAPdfPath = path.join(
    ROOT,
    'apps/corporate-web/public/whitepapers/GovShield-AI-Architecture-Whitepaper.pdf',
  );

  assert.ok(fs.existsSync(trackBPdfPath), 'Track B Architecture Whitepaper PDF is missing');
  assert.ok(fs.existsSync(trackAPdfPath), 'Track A Architecture Whitepaper PDF is missing');

  const bufB = fs.readFileSync(trackBPdfPath);
  const bufA = fs.readFileSync(trackAPdfPath);
  assert.ok(bufB.length > 10_000, 'Architecture Whitepaper PDF is unexpectedly small');
  assert.equal(Buffer.compare(bufA, bufB), 0, 'Track A and Track B whitepaper PDFs drifted out of sync');

  const raw = bufB.toString('latin1');
  assert.ok(raw.startsWith('%PDF-1.4\n'), 'Whitepaper must start with valid %PDF-1.4 header');
  assert.ok(raw.trimEnd().endsWith('%%EOF'), 'Whitepaper must terminate with valid %%EOF marker');
  assert.ok(raw.includes('/Count 6'), 'Whitepaper must contain all 6 architecture pages');
});
