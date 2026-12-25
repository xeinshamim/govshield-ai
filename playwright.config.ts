// Playwright E2E & WCAG 2.2 AA Accessibility Configuration (Executed in CI Gate Stage 12)
// Run in CI via: npx playwright test --config=playwright.config.ts

const customExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default {
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: 1,
  use: {
    baseURL: process.env.GOVSHIELD_E2E_BASE_URL || 'http://127.0.0.1:3099',
    headless: true,
    navigationTimeout: 20_000,
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    ...(customExecutable
      ? {
          launchOptions: {
            executablePath: customExecutable,
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
          },
        }
      : {}),
  },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
};
