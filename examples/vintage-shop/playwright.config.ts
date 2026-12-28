import { defineConfig } from '@playwright/test';

const PORT = 7108;
const ORIGIN = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.e2e.ts',
  outputDir: './test-results',
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: ORIGIN,
    browserName: 'chromium',
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node dist/src/server.js',
    url: `${ORIGIN}/healthz`,
    reuseExistingServer: false,
    env: { PORT: String(PORT), TENSORPASS_SITE_KEY: 'tpk_e2e_vintage_demo' },
  },
});
