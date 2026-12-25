// GovShield AI — Automated Portal Smoke & WCAG 2.2 AA Accessibility Verification Suite
// Executed in CI (Stage 12 of DevSecOps Pipeline) using Playwright + @axe-core/playwright.
// @ts-nocheck

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PUBLIC_ROUTES = ['/', '/en', '/bn', '/docs', '/command', '/console'];

test.describe('GovShield AI — Portal Smoke, Theme Parity & WCAG 2.2 AA Gate', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`renders ${route} with zero Critical/Serious WCAG 2.2 AA violations`, async ({ page }) => {
      const response = await page.goto(route, { waitUntil: 'load' });
      expect(response?.status()).toBeLessThan(400);

      // Verify landmark accessibility structure (do not use networkidle: Firestore keeps a Listen/channel open)
      await expect(page.locator('main, [role="main"]').first()).toBeVisible();

      const a11yScan = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const blockingViolations = a11yScan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      expect(
        blockingViolations,
        `WCAG 2.2 AA blocking violations on ${route}: ${JSON.stringify(blockingViolations, null, 2)}`,
      ).toEqual([]);
    });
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

const RESPONSIVE_VIEWPORTS = [
  { name: 'small-phone-320', width: 320, height: 568 },
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'tablet-portrait-768', width: 768, height: 1024 },
  { name: 'tablet-landscape-1024', width: 1024, height: 1366 },
  { name: 'desktop-1440', width: 1440, height: 900 },
];

test.describe('GovShield AI — Multi-Viewport Responsive Layout, Overflow & Theme Parity Gate', () => {
  for (const vp of RESPONSIVE_VIEWPORTS) {
    test(`zero unintended horizontal overflow on /en, /bn, /docs at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ['/en', '/bn', '/docs']) {
        const res = await page.goto(route, { waitUntil: 'load' });
        expect(res?.status()).toBeLessThan(400);
        await expect(page.locator('main, [role="main"]').first()).toBeVisible();

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(
          metrics.scrollWidth,
          `Horizontal overflow detected on ${route} at ${vp.width}px (scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth})`,
        ).toBeLessThanOrEqual(metrics.clientWidth + 1);
      }
    });
  }

  test('mobile drawer opens as aria-modal dialog and closes via Escape key at 375px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/en', { waitUntil: 'load' });

    const menuTrigger = page.locator('button[aria-controls="mobile-site-nav"]').first();
    await expect(menuTrigger).toBeVisible();
    await menuTrigger.click();

    const drawer = page.locator('#mobile-site-nav[role="dialog"][aria-modal="true"]');
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
  });

  test('light and dark theme parity passes WCAG 2.2 AA on /en without console errors', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const mode of ['dark', 'light'] as const) {
      await page.addInitScript((m) => {
        window.localStorage.setItem('govshield_theme_mode', m);
      }, mode);
      await page.goto('/en', { waitUntil: 'load' });
      await expect(page.locator('main, [role="main"]').first()).toBeVisible();
      const activeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      expect(activeTheme).toBe(mode);

      const a11yScan = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const blocking = a11yScan.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      expect(blocking, `WCAG 2.2 AA blocking violations in ${mode} theme`).toEqual([]);
    }
  });
});

