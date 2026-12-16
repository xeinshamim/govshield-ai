import test from 'node:test';
import assert from 'node:assert/strict';
import { contactSubmissionSchema } from '../src/lib/contactSchema.ts';
import { SlidingWindowRateLimiter } from '../src/lib/rateLimit.ts';
import { isValidLocale, switchLocalePath } from '../src/lib/i18n.ts';
import {
  ADR_DECISIONS,
  APPROVED_STACK_GROUPS,
  ARCHITECTURE_LAYERS,
  CORE_MODULES,
  ENGAGEMENT_MODELS,
  INDUSTRIES_LIST,
  LEADERSHIP_ROLES,
  PERFORMANCE_TARGETS,
  ROUTE_SEO,
  THREAT_LANDSCAPE_ITEMS,
  TRUST_PILLARS,
} from '../src/content/siteContent.ts';

test('contactSubmissionSchema accepts a valid enterprise inquiry', () => {
  const result = contactSubmissionSchema.safeParse({
    fullName: 'Dr. Tanvir Ahmed',
    organization: 'National Clearing Bank Ltd.',
    email: 'tanvir.ahmed@ncbl.com.bd',
    subject: 'Air-gapped PoC architecture briefing',
    message:
      'We would like to review the air-gapped deployment profile and agent overhead budget for 120 Linux servers.',
    engagementTrack: 'pilot_poc',
    locale: 'en',
    companyWebsite: '',
  });

  assert.equal(result.success, true);
});

test('contactSubmissionSchema rejects invalid email and short message', () => {
  const result = contactSubmissionSchema.safeParse({
    fullName: 'A',
    organization: 'X',
    email: 'not-an-email',
    subject: 'Hi',
    message: 'Too short',
  });

  assert.equal(result.success, false);
  if (!result.success) {
    const fields = new Set(result.error.issues.map((i) => String(i.path[0])));
    assert.equal(fields.has('fullName'), true);
    assert.equal(fields.has('email'), true);
    assert.equal(fields.has('message'), true);
  }
});

test('contactSubmissionSchema rejects CR/LF email header injection attempts', () => {
  const result = contactSubmissionSchema.safeParse({
    fullName: 'Analyst\r\nBcc: attacker@evil.example',
    organization: 'Gov Agency',
    email: 'operator@agency.gov',
    subject: 'Briefing\nReply-To: evil@evil.example',
    message: 'Requesting institutional security briefing for deployment review.',
  });

  assert.equal(result.success, false);
  if (!result.success) {
    const fields = new Set(result.error.issues.map((i) => String(i.path[0])));
    assert.equal(fields.has('fullName'), true);
    assert.equal(fields.has('subject'), true);
  }
});

test('SlidingWindowRateLimiter permits 5 requests and blocks the 6th until window expiry', () => {
  const limiter = new SlidingWindowRateLimiter(60_000, 5);
  const start = 1_700_000_000_000;

  for (let i = 0; i < 5; i++) {
    const check = limiter.check('203.0.113.10', start + i * 1000);
    assert.equal(check.allowed, true);
  }

  const blocked = limiter.check('203.0.113.10', start + 5000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 55);

  const afterWindow = limiter.check('203.0.113.10', start + 61_000);
  assert.equal(afterWindow.allowed, true);
});

test('i18n utilities validate locales and preserve subroutes during language switching', () => {
  assert.equal(isValidLocale('bn'), true);
  assert.equal(isValidLocale('en'), true);
  assert.equal(isValidLocale('fr'), false);

  assert.equal(switchLocalePath('/bn', 'en'), '/en');
  assert.equal(switchLocalePath('/bn/platform', 'en'), '/en/platform');
  assert.equal(switchLocalePath('/en/security', 'bn'), '/bn/security');
  assert.equal(switchLocalePath('/', 'bn'), '/bn');
});

test('bilingual dictionary contains complete BN and EN entries across all sections', () => {
  for (const [key, entry] of Object.entries(ROUTE_SEO)) {
    assert.ok(entry.title.bn.length > 5, `Missing BN title for ${key}`);
    assert.ok(entry.title.en.length > 5, `Missing EN title for ${key}`);
    assert.ok(entry.description.bn.length > 15, `Missing BN description for ${key}`);
    assert.ok(entry.description.en.length > 15, `Missing EN description for ${key}`);
  }

  assert.equal(CORE_MODULES.length, 4);
  assert.equal(ARCHITECTURE_LAYERS.length, 5);
  assert.equal(THREAT_LANDSCAPE_ITEMS.length, 4);
  assert.equal(INDUSTRIES_LIST.length, 3);
  assert.equal(TRUST_PILLARS.length, 4);
  assert.equal(ENGAGEMENT_MODELS.length, 3);
  assert.equal(LEADERSHIP_ROLES.length, 3);
  assert.equal(APPROVED_STACK_GROUPS.length, 5);
  assert.equal(ADR_DECISIONS.length, 5);
  assert.equal(PERFORMANCE_TARGETS.length, 6);
});

test('corporate copy contains no fabricated certification claims or lorem ipsum', () => {
  const serialized = JSON.stringify({
    ROUTE_SEO,
    CORE_MODULES,
    TRUST_PILLARS,
    INDUSTRIES_LIST,
    ENGAGEMENT_MODELS,
  }).toLowerCase();

  assert.equal(serialized.includes('lorem ipsum'), false);
  assert.equal(serialized.includes('iso 27001 certified'), false);
  assert.equal(serialized.includes('soc 2 type ii certified'), false);
});

test('MED-07: /api/contact route fails closed with HTTP 503 in production when SMTP is unconfigured', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const routeSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/app/api/contact/route.ts'),
    'utf8',
  );
  assert.ok(routeSrc.includes("process.env.ALLOW_CONTACT_LOG_ONLY === 'true'"));
  assert.ok(routeSrc.includes("process.env.NODE_ENV === 'production' && !allowLogOnly"));
  assert.ok(routeSrc.includes('{ status: 503 }'));
});

test('MED-06: Corporate Web enforces per-request nonce CSP without script-src unsafe-inline', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const middlewareSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/middleware.ts'),
    'utf8',
  );
  const nextConfigSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../next.config.ts'),
    'utf8',
  );
  assert.ok(middlewareSrc.includes("script-src 'self' 'nonce-${nonce}' 'strict-dynamic'"));
  assert.ok(middlewareSrc.includes("object-src 'none'"));
  assert.equal(nextConfigSrc.includes("script-src 'self' 'unsafe-inline'"), false);
});
