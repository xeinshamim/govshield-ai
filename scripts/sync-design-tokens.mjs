#!/usr/bin/env node
/**
 * GovShield AI — Single-Source Design Token Sync & Drift Verifier
 *
 * Usage:
 *   node scripts/sync-design-tokens.mjs --check   # Fails non-zero on any drift
 *   node scripts/sync-design-tokens.mjs --write   # Syncs token values across all 3 stylesheets
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, 'design-tokens', 'tokens.v2.json');
const mode = process.argv.includes('--write') ? 'write' : 'check';

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

function extractThemeBlockRange(css, selectorRegex) {
  const match = selectorRegex.exec(css);
  if (!match) return null;
  const openBrace = css.indexOf('{', match.index);
  if (openBrace === -1) return null;
  let depth = 0;
  for (let i = openBrace; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) {
        return { start: openBrace + 1, end: i };
      }
    }
  }
  return null;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function auditOrSyncBlock(css, range, tokens, themeLabel, relPath, drifts) {
  let block = css.slice(range.start, range.end);
  let mutated = false;

  for (const [tokenName, expectedVal] of Object.entries(tokens)) {
    const tokenRe = new RegExp(`(${escapeRegExp(tokenName)}\\s*:\\s*)([^;]+)(;)`);
    const found = block.match(tokenRe);
    if (!found) {
      drifts.push(`${relPath} [${themeLabel}] missing token ${tokenName}`);
      if (mode === 'write') {
        block = block.replace(/(\s*color-scheme\s*:)/, `\n  ${tokenName}: ${expectedVal};$1`);
        mutated = true;
      }
      continue;
    }
    const actualVal = found[2].trim();
    if (actualVal.toLowerCase() !== expectedVal.toLowerCase()) {
      drifts.push(
        `${relPath} [${themeLabel}] ${tokenName}: expected "${expectedVal}", found "${actualVal}"`,
      );
      if (mode === 'write') {
        block = block.replace(tokenRe, `$1${expectedVal}$3`);
        mutated = true;
      }
    }
  }

  if (!mutated) return css;
  return css.slice(0, range.start) + block + css.slice(range.end);
}

const allDrifts = [];
let filesUpdated = 0;

for (const relPath of manifest.targets) {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    allDrifts.push(`Missing target stylesheet: ${relPath}`);
    continue;
  }

  let css = fs.readFileSync(absPath, 'utf8');
  const original = css;

  const darkRange = extractThemeBlockRange(css, /:root\s*,\s*\[data-theme="dark"\]/);
  if (!darkRange) {
    allDrifts.push(`${relPath} missing ":root, [data-theme=\"dark\"]" block`);
    continue;
  }
  css = auditOrSyncBlock(css, darkRange, manifest.dark, 'dark', relPath, allDrifts);

  const lightRange = extractThemeBlockRange(css, /\[data-theme="light"\]/);
  if (!lightRange) {
    allDrifts.push(`${relPath} missing "[data-theme=\"light\"]" block`);
    continue;
  }
  css = auditOrSyncBlock(css, lightRange, manifest.light, 'light', relPath, allDrifts);

  if (mode === 'write' && css !== original) {
    fs.writeFileSync(absPath, css, 'utf8');
    filesUpdated++;
  }
}

if (mode === 'write') {
  console.log(
    `[tokens:sync] Synchronized ${manifest.targets.length} stylesheets (${filesUpdated} updated, ${allDrifts.length} token drifts repaired).`,
  );
  process.exit(0);
}

if (allDrifts.length > 0) {
  console.error(`[tokens:check] FAILED — ${allDrifts.length} design token drift(s) detected:`);
  for (const d of allDrifts) console.error(`  - ${d}`);
  console.error('Run `node scripts/sync-design-tokens.mjs --write` to resync all targets.');
  process.exit(1);
}

const totalChecked =
  manifest.targets.length *
  (Object.keys(manifest.dark).length + Object.keys(manifest.light).length);
console.log(
  `[tokens:check] PASS — ${totalChecked} canonical token values verified across ${manifest.targets.length} stylesheets (v${manifest.version}).`,
);
