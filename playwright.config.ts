import { defineConfig, devices } from '@playwright/test'

const LOCAL = 'http://localhost:4173'
const site = process.env.SITE_URL ?? LOCAL

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: site, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
  ],
  webServer:
    site === LOCAL
      ? { command: 'pnpm preview', url: LOCAL, reuseExistingServer: !process.env.CI }
      : undefined,
})
