#!/usr/bin/env node
/**
 * GovShield AI — Static Security & Code Hygiene Linter (TS/TSX across all 3 apps)
 *
 * Scans all production .ts/.tsx files across src/, apps/console/src/, and
 * apps/corporate-web/src/ (comment-stripped) to enforce zero XSS sinks, zero
 * dynamic code execution, zero native blocking dialogs, and zero debugger leaks.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_ROOTS = ['src', 'apps/console/src', 'apps/corporate-web/src'];

function walkTs(dir, out = []) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return out;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === '__tests__' || ent.name === 'node_modules' || ent.name === '.next') continue;
      walkTs(rel, out);
    } else if (ent.isFile() && /\.(?:ts|tsx)$/.test(ent.name) && !ent.name.endsWith('.d.ts')) {
      out.push(rel);
    }
  }
  return out;
}

/**
 * Replaces single-line and multi-line comments with whitespace while preserving
 * line counts and string literals so line numbers remain exact.
 */
function stripCommentsPreservingLines(src) {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        out += '\n';
      } else {
        out += ' ';
      }
      i++;
      continue;
    }

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        out += '  ';
        i += 2;
      } else {
        out += ch === '\n' ? '\n' : ' ';
        i++;
      }
      continue;
    }

    if (inSingle) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }

    if (inDouble) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (inTemplate) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '`') inTemplate = false;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      out += '  ';
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      inBlockComment = true;
      out += '  ';
      i += 2;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inTemplate = true;

    out += ch;
    i++;
  }

  return out;
}

function maskStringLiteralsPreservingLines(src) {
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (inSingle) {
      if (ch === '\\' && i + 1 < src.length) {
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingle = false;
        out += "'";
      } else {
        out += ch === '\n' ? '\n' : ' ';
      }
      i++;
      continue;
    }

    if (inDouble) {
      if (ch === '\\' && i + 1 < src.length) {
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '"') {
        inDouble = false;
        out += '"';
      } else {
        out += ch === '\n' ? '\n' : ' ';
      }
      i++;
      continue;
    }

    if (inTemplate) {
      if (ch === '\\' && i + 1 < src.length) {
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '`') {
        inTemplate = false;
        out += '`';
      } else {
        out += ch === '\n' ? '\n' : ' ';
      }
      i++;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inTemplate = true;

    out += ch;
    i++;
  }

  return out;
}

const RULES = [
  {
    id: 'no-debugger',
    re: /(?:^|[^\w$])debugger\s*;/,
    maskStrings: true,
    msg: 'Remove debugger statement from production source.',
  },
  {
    id: 'no-eval',
    re: /(?:^|[^\w$.])eval\s*\(/,
    maskStrings: true,
    msg: 'Direct eval() is forbidden.',
  },
  {
    id: 'no-new-func',
    re: /\bnew\s+Function\s*\(/,
    maskStrings: true,
    msg: 'Dynamic Function() constructor is forbidden.',
  },
  {
    id: 'no-dangerously-set-inner-html',
    re: /\bdangerouslySetInnerHTML\s*=/,
    maskStrings: true,
    msg: 'dangerouslySetInnerHTML is forbidden by GovShield XSS policy.',
  },
  {
    id: 'no-raw-dom-html',
    re: /\.\s*(?:innerHTML|outerHTML)\s*=/,
    maskStrings: true,
    msg: 'Direct .innerHTML/.outerHTML assignment is forbidden.',
  },
  {
    id: 'no-native-dialog',
    re: /\bwindow\.(?:alert|confirm|prompt)\s*\(/,
    maskStrings: true,
    msg: 'Native window.alert/confirm/prompt dialogs are forbidden; use canonical ModalDialog/ConfirmationDialog.',
  },
  {
    id: 'no-script-url',
    re: /\b(?:href|src)\s*=\s*["']\s*javascript:/i,
    maskStrings: false,
    msg: 'javascript: URLs are forbidden in href/src attributes.',
  },
];

// Explicit allowlist for static nonce-protected JSON-LD SEO script blocks (zero untrusted user HTML)
const JSON_LD_ALLOWLIST = new Set([
  'apps/corporate-web/src/app/layout.tsx',
  'apps/corporate-web/src/components/seo/StructuredData.tsx',
]);

const violations = [];
let filesScanned = 0;

for (const root of SCAN_ROOTS) {
  for (const rel of walkTs(root)) {
    filesScanned++;
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const stripped = stripCommentsPreservingLines(raw);
    const codeOnly = maskStringLiteralsPreservingLines(stripped);
    const rawLines = stripped.split('\n');
    const codeLines = codeOnly.split('\n');

    for (let idx = 0; idx < rawLines.length; idx++) {
      for (const rule of RULES) {
        if (
          rule.id === 'no-dangerously-set-inner-html' &&
          JSON_LD_ALLOWLIST.has(rel) &&
          rawLines[idx].includes('safeJsonLd')
        ) {
          continue;
        }
        const target = rule.maskStrings ? codeLines[idx] : rawLines[idx];
        if (rule.re.test(target)) {
          violations.push(`${rel}:${idx + 1} [${rule.id}] ${rule.msg}`);
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error(
    `[lint:ts-security] FAILED — ${violations.length} violation(s) across ${filesScanned} files:`,
  );
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log(
  `[lint:ts-security] PASS — ${filesScanned} TypeScript/TSX files verified across all 3 apps (0 security/hygiene violations).`,
);
