import { defineConfig, devices } from '@playwright/test';

// Smoke tests serve the static website exactly as a visitor gets it:
// plain files from ../website, no build step, on the same port as
// docker compose (8124). Override with JIKO_BASE_URL to test a deploy.
const PORT = 8124;
const baseURL = process.env.JIKO_BASE_URL ?? `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  timeout: 90_000, // heavy WebGL page on software GL
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  // Only spin up the local static server when testing localhost.
  webServer: process.env.JIKO_BASE_URL
    ? undefined
    : {
        command: `python3 -m http.server ${PORT} --directory ../website`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 90_000, // heavy WebGL page on software GL
      },
});
