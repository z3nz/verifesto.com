import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
const API_PORT = 8788
const E2E_DB = '.wrangler/e2e'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone-360', testIgnore: /fullstack/, use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 } } },
    { name: 'desktop-1440', testIgnore: /fullstack/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // The real Worker (wrangler dev) with a fresh local D1 database
    { name: 'fullstack', testMatch: /fullstack/, use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${API_PORT}` } },
  ],
  // `vite preview` serves index.html for unknown paths, so /api/* answers with
  // HTML, just like production while no API is deployed.
  webServer: [
    {
      // Drafts are included so unpublished write-ups are tested too.
      command: `SHOW_DRAFTS=1 pnpm build && pnpm preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
    },
    {
      // Serves the last build from dist/, so it starts after the build above.
      command: `rm -rf ${E2E_DB} && wrangler d1 migrations apply verifesto --local --persist-to ${E2E_DB} && wrangler dev --port ${API_PORT} --persist-to ${E2E_DB} --var ADMIN_TOKEN:e2e-admin-token`,
      url: `http://localhost:${API_PORT}`,
      reuseExistingServer: false,
      env: { WRANGLER_HIDE_BANNER: 'true', CI: '1' },
      timeout: 120_000,
    },
  ],
})
