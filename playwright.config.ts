import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.smoke.ts',
  workers: 1,
  use: {
    baseURL: process.env.SMOKE_BASE_URL || 'https://skomarova280406-rgb.github.io/urban-field-diary/',
    browserName: 'chromium',
    trace: 'retain-on-failure',
  },
})
