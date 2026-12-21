import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-results/runs',
  use: { baseURL: 'http://localhost:5173', trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'Chromium', use: { browserName: 'chromium', channel: process.env.CHROMIUM_CHANNEL } },
    {
      name: 'Firefox',
      use: { browserName: 'firefox', launchOptions: { executablePath: process.env.FIREFOX_PATH } },
    },
  ],
})
