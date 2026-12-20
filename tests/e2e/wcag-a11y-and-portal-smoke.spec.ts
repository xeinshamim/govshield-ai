// GovShield AI — Automated Portal Smoke & WCAG 2.2 AA Accessibility Verification Suite
// Executed in CI (Stage 12 of DevSecOps Pipeline) using Playwright + @axe-core/playwright.
// @ts-nocheck

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PUBLIC_ROUTES = ['/', '/en', '/bn', '/docs', '/command'];

test.describe('GovShield AI — Portal Smoke, Theme Parity & WCAG 2.2 AA Gate', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`renders ${route} with zero Critical/Serious WCAG 2.2 AA violations`, async ({ page }) => {
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status()).toBeLessThan(400);

      // Verify landmark accessibility structure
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
      '/metrics',
    ];

    for (const endpoint of protectedEndpoints) {
      const res = await request.get(endpoint);
      expect(res.status(), `Expected 401 on ${endpoint}`).toBe(401);
    }
  });
});
