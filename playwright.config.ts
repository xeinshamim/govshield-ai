// Playwright E2E & WCAG 2.2 AA Accessibility Configuration (Executed in CI Gate Stage 12)
// Run in CI via: npx --yes @playwright/test test --config=playwright.config.ts

export default {
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: 1,
  use: {
    baseURL: process.env.GOVSHIELD_E2E_BASE_URL || 'http://127.0.0.1:3099',
    headless: true,
    navigationTimeout: 30_000,
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
};
