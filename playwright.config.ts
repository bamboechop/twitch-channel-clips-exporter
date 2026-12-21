import { defineConfig } from '@playwright/test'
const production = process.env.PLAYWRIGHT_PRODUCTION === '1'
const baseURL = production ? 'http://localhost:5174' : 'http://localhost:5175'
export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-results/runs',
  use: { baseURL, trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    env: {
      VITE_TWITCH_CLIENT_ID: 'phase6-public-test',
      VITE_UMAMI_WEBSITE_ID: '00000000-0000-4000-8000-000000000001',
    },
    command: production
      ? 'node node_modules/vite/bin/vite.js build --outDir test-results/phase6-build && node node_modules/vite/bin/vite.js preview --outDir test-results/phase6-build --port 5174'
      : 'node node_modules/vite/bin/vite.js --mode e2e --port 5175',
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'Chromium', use: { browserName: 'chromium', channel: process.env.CHROMIUM_CHANNEL } },
    {
      name: 'Firefox',
      use: { browserName: 'firefox', launchOptions: { executablePath: process.env.FIREFOX_PATH } },
    },
  ],
})
