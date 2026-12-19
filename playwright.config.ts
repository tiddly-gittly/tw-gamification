import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: './wiki/tiddlers/tests/playwright',
  timeout: 30 * 1000,
  expect: {
    timeout: 10 * 1000,
  },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...(baseURL ? { baseURL } : {}),
    trace: 'on-first-retry',
  },
  // The read-only dev wiki picks a free port. Playwright passes the captured URL to its baseURL fixture.
  webServer: baseURL ? undefined : {
    command: 'tiddlywiki-plugin-dev dev',
    wait: { stdout: /Serving on (?<playwright_test_base_url>http:\/\/127\.0\.0\.1:\d+)/ },
    timeout: 120 * 1000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
