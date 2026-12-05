import 'dotenv/config'
import { defineConfig, devices } from '@playwright/test'

const PORT = 3100
const baseURL = `http://127.0.0.1:${PORT}`

export default defineConfig({
  testDir: 'tests/e2e',
  // Migra e zera o banco _test antes de tudo (trava contra o banco de dev).
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Tela de celular: o essencial (smoke e acessibilidade) também roda a 412px.
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testMatch: /(smoke|a11y)\.spec\.ts/,
    },
  ],
  webServer: {
    // Build de produção: testa o que de fato vai ao ar, não o modo dev.
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      // O E2E nunca usa o banco de desenvolvimento.
      DATABASE_URL: process.env.DATABASE_URL_TEST ?? '',
      BETTER_AUTH_URL: baseURL,
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
})
