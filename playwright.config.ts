import { defineConfig } from '@playwright/test'
const production = process.env.PLAYWRIGHT_PRODUCTION === '1'
const baseURL = production ? 'http://localhost:5174' : 'http://localhost:5173'
export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-results/runs',
  use: { baseURL, trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: production
      ? 'node node_modules/vite/bin/vite.js preview --port 5174'
      : 'node node_modules/vite/bin/vite.js',
    url: baseURL,
    reuseExistingServer: !production,
  },
  projects: [
    { name: 'Chromium', use: { browserName: 'chromium', channel: process.env.CHROMIUM_CHANNEL } },
    {
      name: 'Firefox',
      use: { browserName: 'firefox', launchOptions: { executablePath: process.env.FIREFOX_PATH } },
    },
  ],
})
