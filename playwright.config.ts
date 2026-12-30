import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: url,
    launchOptions: process.env.CREW_BROWSER ? { executablePath: process.env.CREW_BROWSER, args: ['--enable-unsafe-swiftshader'] } : {},
  },
  // Chromium at iPad mini size. It has no real tilt sensor, so the tests send tilt events themselves. Drawing at normal
  // resolution keeps the frame rate up on machines without a graphics chip.
  projects: process.env.CREW_WEBKIT
    ? [{ name: 'webkit', use: { ...devices['iPad Mini landscape'], browserName: 'webkit', deviceScaleFactor: 1 } }]
    : [{ name: 'ipad-mini', use: { ...devices['iPad Mini landscape'], browserName: 'chromium', deviceScaleFactor: 1 } }],
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url, reuseExistingServer: !process.env.CI },
});
