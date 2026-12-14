import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.local.e2e.ts',
  workers: 1,
  timeout: 90_000,
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  use: { baseURL: 'http://127.0.0.1:5198/urban-field-diary/', browserName: 'chromium', trace: 'off' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5198 --strictPort',
    url: 'http://127.0.0.1:5198/urban-field-diary/',
    reuseExistingServer: false,
    timeout: 180_000,
    env: { VITE_SUPABASE_URL: 'https://mock-test.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'test-public-key' },
  },
})
