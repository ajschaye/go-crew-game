import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: url },
  // Chromium at iPad mini size. It has no real tilt sensor, so the tests send tilt events themselves.
  projects: [{ name: 'ipad-mini', use: { ...devices['iPad Mini landscape'], browserName: 'chromium' } }],
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url, reuseExistingServer: !process.env.CI },
});
