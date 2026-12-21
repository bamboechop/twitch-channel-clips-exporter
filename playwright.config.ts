import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  timeout: 85000,
  use: { baseURL: 'http://localhost:5173', trace: 'off' },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
  projects: [
    { name: 'Chrome', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'Edge', use: { browserName: 'chromium', channel: 'msedge' } },
    {
      name: 'Firefox',
      use: { browserName: 'firefox', launchOptions: { executablePath: process.env.FIREFOX_PATH } },
    },
  ],
})
