import { defineConfig } from '@playwright/test'
import config from './playwright.config'

const baseURL = 'http://127.0.0.1:4189/urban-field-diary/'

export default defineConfig({
  ...config,
  testMatch: '**/*.{smoke,browser}.ts',
  use: { ...config.use, baseURL },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4189 --strictPort',
    url: baseURL,
  },
})
