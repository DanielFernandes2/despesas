import 'dotenv/config'
import { defineConfig, devices } from '@playwright/test'

/**
 * Prints do README (não faz parte do `npm run test:e2e`).
 * Usa o build de produção contra o banco de DESENVOLVIMENTO com os dados fictícios do
 * seed (`npm run db:seed`). Saída em docs/screenshots/.
 */
const PORT = 3200
const baseURL = `http://127.0.0.1:${PORT}`

export default defineConfig({
  testDir: 'tests/screenshots',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  // Navegador em português e no fuso de São Paulo (datas e campos como o público verá).
  use: { baseURL, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { BETTER_AUTH_URL: baseURL, NEXT_TELEMETRY_DISABLED: '1' },
  },
})
