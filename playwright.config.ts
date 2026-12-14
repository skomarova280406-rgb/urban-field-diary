import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.smoke.ts',
  workers: 1,
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  use: {
    baseURL: process.env.SMOKE_BASE_URL || 'https://skomarova280406-rgb.github.io/urban-field-diary/',
    browserName: 'chromium',
    trace: 'off',
  },
})
