// GovShield AI — Automated Portal Smoke, Responsive & WCAG 2.2 AA Accessibility Verification Suite
// Executed in CI (Stage 12 of DevSecOps Pipeline) using Playwright + @axe-core/playwright.
// @ts-nocheck

import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

interface RouteContract {
  route: string;
  expectedHeading: RegExp;
  expectHeader: boolean;
}

const PORTAL_ROUTES: RouteContract[] = [
  {
    route: '/',
    expectedHeading: /Sovereign Cyber Defense/i,
    expectHeader: true,
  },
  {
    route: '/en',
    expectedHeading: /Sovereign Cyber Defense/i,
    expectHeader: true,
  },
  {
    route: '/bn',
    expectedHeading: /সার্বভৌম সাইবার প্রতিরক্ষা/,
    expectHeader: true,
  },
  {
    route: '/docs',
    expectedHeading: /GovShield AI Knowledge Base|ইউজার ম্যানুয়াল/i,
    expectHeader: true,
  },
  {
    route: '/command',
    expectedHeading: /Verified Operator Sign-In|যাচাইকৃত সেশন সাইন ইন/i,
    expectHeader: true,
  },
  {
    route: '/console',
    expectedHeading: /Verified Operator Sign-In|যাচাইকৃত সেশন সাইন ইন/i,
    expectHeader: true,
  },
];

const THEMES = ['dark', 'light'] as const;

const RESPONSIVE_VIEWPORTS = [
  { name: 'small-phone-320', width: 320, height: 568 },
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'tablet-portrait-768', width: 768, height: 1024 },
  { name: 'tablet-landscape-1024', width: 1024, height: 1366 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

/**
 * Navigates using `domcontentloaded` (never `networkidle`, because `/docs`, `/command`, and
 * `/console` legitimately hold a persistent Firestore WebChannel Listen/channel stream open)
 * and asserts HTTP success, zero runtime errors, required landmarks, and route-specific content.
 */
async function navigateAndAssertRouteReady(page: Page, contract: RouteContract): Promise<void> {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  const onPageError = (err: Error) => pageErrors.push(err.message);
  const onConsole = (msg: { type: () => string; text: () => string }) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  };

  page.on('pageerror', onPageError);
  page.on('console', onConsole);

  try {
    const response = await page.goto(contract.route, { waitUntil: 'domcontentloaded' });
    expect(response, `Expected HTTP response for ${contract.route}`).not.toBeNull();
    expect(
      response!.status(),
      `Expected HTTP < 400 for ${contract.route}, got ${response!.status()}`,
    ).toBeLessThan(400);

    // Wait for lazy-loaded portal chunks & verify landmark + route-specific heading readiness
    const mainLandmark = page.locator('main, [role="main"]').first();
    await expect(mainLandmark, `Missing visible <main> landmark on ${contract.route}`).toBeVisible();

    if (contract.expectHeader) {
      await expect(
        page.locator('header, [role="banner"]').first(),
        `Missing visible <header> landmark on ${contract.route}`,
      ).toBeVisible();
    }

    const heading = page.locator('h1').first();
    await expect(heading, `Missing visible <h1> heading on ${contract.route}`).toBeVisible();
    await expect(heading).toHaveText(contract.expectedHeading);

    expect(pageErrors, `Uncaught pageerror(s) on ${contract.route}: ${pageErrors.join('; ')}`).toEqual([]);
    expect(
      consoleErrors,
      `Browser console.error(s) on ${contract.route}: ${consoleErrors.join('; ')}`,
    ).toEqual([]);
  } finally {
    page.off('pageerror', onPageError);
    page.off('console', onConsole);
  }
}

test.describe('GovShield AI — Portal Smoke, Theme Parity & WCAG 2.2 AA Gate', () => {
  for (const mode of THEMES) {
    for (const contract of PORTAL_ROUTES) {
      test(`renders ${contract.route} (${mode} theme) cleanly with zero Critical/Serious WCAG 2.2 AA violations`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.addInitScript((themeMode) => {
          window.localStorage.setItem('govshield_theme_mode', themeMode);
          window.localStorage.setItem('govshield_command_theme_mode', themeMode);
        }, mode);

        await navigateAndAssertRouteReady(page, contract);

        const activeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
        expect(activeTheme, `Expected data-theme="${mode}" on ${contract.route}`).toBe(mode);

        const a11yScan = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();

        const blockingViolations = a11yScan.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        );
        expect(
          blockingViolations,
          `WCAG 2.2 AA blocking violations on ${contract.route} (${mode}): ${JSON.stringify(blockingViolations, null, 2)}`,
        ).toEqual([]);
      });
    }
  }

  test('fails closed with 401 RFC 9457 Problem Details on unauthenticated privileged APIs', async ({
    request,
  }) => {
    const protectedEndpoints = [
      '/api/v1/siem/alerts',
      '/api/v1/ai/kill-switch/status',
      '/api/v1/governance/policies',
      '/api/v1/governance/risks',
      '/api/v1/devices',
      '/api/v1/assurance/overview',
      '/api/v1/benchmarks/tenant/overview',
      '/api/v1/transpiler/targets',
      '/metrics',
    ];

    for (const endpoint of protectedEndpoints) {
      const res = await request.get(endpoint);
      expect(res.status(), `Expected 401 on ${endpoint}`).toBe(401);
    }
  });
});

test.describe('GovShield AI — Multi-Viewport Responsive Layout, Overflow & Navigation Gate', () => {
  const responsiveRoutes = PORTAL_ROUTES.filter((c) =>
    ['/en', '/bn', '/docs', '/command', '/console'].includes(c.route),
  );

  for (const vp of RESPONSIVE_VIEWPORTS) {
    test(`zero horizontal overflow or header/CTA clipping at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const contract of responsiveRoutes) {
        await navigateAndAssertRouteReady(page, contract);

        const metrics = await page.evaluate(() => {
          const clientWidth = document.documentElement.clientWidth;
          const scrollWidth = document.documentElement.scrollWidth;
          const clippedControls: { tag: string; text: string; right: number; clientWidth: number }[] = [];

          // Detect clipped interactive controls in header/nav/main (excluding scrollable code blocks)
          for (const el of document.querySelectorAll('header a, header button, nav a, nav button')) {
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0 && rect.right > clientWidth + 2) {
              clippedControls.push({
                tag: el.tagName,
                text: (el.textContent || '').trim().slice(0, 40),
                right: Math.round(rect.right),
                clientWidth,
              });
            }
          }

          return { scrollWidth, clientWidth, clippedControls };
        });

        expect(
          metrics.scrollWidth,
          `Horizontal overflow detected on ${contract.route} at ${vp.width}px (scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth})`,
        ).toBeLessThanOrEqual(metrics.clientWidth + 1);

        expect(
          metrics.clippedControls,
          `Header/nav controls clipped past viewport on ${contract.route} at ${vp.width}px: ${JSON.stringify(metrics.clippedControls)}`,
        ).toEqual([]);
      }
    });
  }

  test('mobile drawer opens as aria-modal dialog and closes via Escape key at 375px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await navigateAndAssertRouteReady(page, PORTAL_ROUTES[1]);

    const menuTrigger = page.locator('button[aria-controls="mobile-site-nav"]').first();
    await expect(menuTrigger).toBeVisible();
    await menuTrigger.click();

    const drawer = page.locator('#mobile-site-nav[role="dialog"][aria-modal="true"]');
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
  });
});
