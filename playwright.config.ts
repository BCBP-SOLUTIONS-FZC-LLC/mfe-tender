// The real-browser suite (test/browser/README.md): the production standalone build in Chromium,
// Firefox and WebKit. `npm run build && npm run test-browser`. The shell's suite also stands up a
// fake identity provider; this remote has no sign-in of its own, so preview serves dist/.
import { defineConfig, devices } from '@playwright/test'

const CI = !!process.env.CI
const PORT = 5014

export default defineConfig({
  testDir: 'test/browser',
  outputDir: 'test-results',
  fullyParallel: false,
  workers: 1,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: CI ? [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    trace: CI ? 'on-first-retry' : 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: `npx rsbuild preview --port ${PORT}`,
    url: `http://localhost:${PORT}/config/runtime.json`,
    reuseExistingServer: !CI,
    timeout: 60_000,
  },
})
