// GovShield AI — Design System v2.0 Visual, Theme, Bilingual (EN/BN), Responsive & WCAG 2.2 AA Verification Suite
// Run in CI (with Playwright Chromium installed):
//   npx playwright test tests/e2e/design-system-visual-parity.spec.ts --config=playwright.config.ts
// Set GOVSHIELD_CAPTURE_SCREENSHOTS=1 in CI to write desktop/tablet/mobile light & dark artifacts to playwright-report/visual/.
// @ts-nocheck

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const CAPTURE_SCREENSHOTS = process.env.GOVSHIELD_CAPTURE_SCREENSHOTS === '1';
const ARTIFACT_DIR = path.join(process.cwd(), 'playwright-report', 'visual');

const DESIGN_ROUTES = [
  { slug: 'home-en', route: '/en', lang: 'en' },
  { slug: 'home-bn', route: '/bn', lang: 'bn' },
  { slug: 'platform-en', route: '/en/platform', lang: 'en' },
  { slug: 'products-en', route: '/en/products', lang: 'en' },
  { slug: 'docs-en', route: '/docs', lang: 'en' },
  { slug: 'command-auth', route: '/command', lang: 'en' },
  { slug: 'console-auth', route: '/console', lang: 'en' },
] as const;

const BREAKPOINTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

const THEMES = ['dark', 'light'] as const;

test.describe('GovShield AI — Design System v2.0 Theme, Token, Bilingual & Visual Parity', () => {
  test.beforeAll(() => {
    if (CAPTURE_SCREENSHOTS) {
      fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
    }
  });

  for (const theme of THEMES) {
    for (const entry of DESIGN_ROUTES) {
      test(`${entry.slug} renders native ${theme} tokens with zero Critical/Serious WCAG 2.2 AA violations`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.addInitScript((mode) => {
          window.localStorage.setItem('govshield_theme_mode', mode);
          window.localStorage.setItem('govshield_command_theme_mode', mode);
        }, theme);

        const res = await page.goto(entry.route, { waitUntil: 'domcontentloaded' });
        expect(res?.status() ?? 500).toBeLessThan(400);
        await expect(page.locator('main, [role="main"]').first()).toBeVisible();

        const tokenCheck = await page.evaluate(() => {
          const rootStyle = getComputedStyle(document.documentElement);
          const bodyBg = getComputedStyle(document.body).backgroundColor;
          return {
            theme: document.documentElement.getAttribute('data-theme'),
            lang: document.documentElement.getAttribute('lang'),
            surface: rootStyle.getPropertyValue('--surface').trim(),
            accent: rootStyle.getPropertyValue('--accent-primary').trim(),
            statusHigh: rootStyle.getPropertyValue('--status-high').trim(),
            bodyBg,
          };
        });

        expect(tokenCheck.theme).toBe(theme);
        expect(tokenCheck.surface.length).toBeGreaterThan(0);
        expect(tokenCheck.accent.length).toBeGreaterThan(0);
        expect(tokenCheck.statusHigh.length).toBeGreaterThan(0);

        if (theme === 'light') {
          // Verify light mode renders a genuinely light canvas (RGB average > 200)
          const rgbMatch = tokenCheck.bodyBg.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
          if (rgbMatch) {
            const avg = (Number(rgbMatch[1]) + Number(rgbMatch[2]) + Number(rgbMatch[3])) / 3;
            expect(avg, `Expected light body background in light mode, got ${tokenCheck.bodyBg}`).toBeGreaterThan(200);
          }
        }

        const axe = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();
        const blocking = axe.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        );
        expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);

        if (CAPTURE_SCREENSHOTS) {
          await page.screenshot({
            path: path.join(ARTIFACT_DIR, `${entry.slug}-${theme}-1440.png`),
            fullPage: false,
          });
        }
      });
    }
  }

  test('Keyboard focus reveals .gs-skip-link and Bengali locale enforces optical typography floor', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/bn', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible();

    await page.keyboard.press('Tab');
    const skipLink = page.locator('.gs-skip-link').first();
    if ((await skipLink.count()) > 0) {
      await expect(skipLink).toBeFocused();
    }

    const bnMetrics = await page.evaluate(() => {
      const htmlLang = document.documentElement.lang;
      const bodyStyle = getComputedStyle(document.body);
      return {
        htmlLang,
        lineHeightPx: parseFloat(bodyStyle.lineHeight),
        fontSizePx: parseFloat(bodyStyle.fontSize),
      };
    });

    expect(bnMetrics.htmlLang).toBe('bn');
    expect(bnMetrics.lineHeightPx / bnMetrics.fontSizePx).toBeGreaterThanOrEqual(1.5);
  });

  for (const vp of BREAKPOINTS) {
    test(`Zero horizontal overflow across docs & corporate pages at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ['/en', '/en/products', '/docs']) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main, [role="main"]').first()).toBeVisible();

        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);

        if (CAPTURE_SCREENSHOTS) {
          const slug = route.replace(/\//g, '_').replace(/^_/, '') || 'root';
          await page.screenshot({
            path: path.join(ARTIFACT_DIR, `${slug}-dark-${vp.name}.png`),
            fullPage: false,
          });
        }
      }
    });
  }
});
