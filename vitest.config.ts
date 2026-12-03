import 'dotenv/config'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url))

// Alias "@/..." igual ao tsconfig, sem plugin extra.
// "server-only" é resolvido pelo Next.js; nos testes vira um módulo vazio.
const alias = {
  '@': fromRoot('./src'),
  'server-only': fromRoot('./tests/stubs/server-only.ts'),
}

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'integration',
          environment: 'node',
          include: ['tests/integration/**/*.test.ts'],
          // Migra o banco de teste uma vez, depois de checar que é mesmo o de teste.
          globalSetup: ['tests/integration/global-setup.ts'],
          // Confere de novo dentro de cada worker, antes de qualquer import do Prisma.
          setupFiles: ['tests/integration/setup.ts'],
          // O código do app lê DATABASE_URL; nos testes ela aponta para o banco _test.
          env: { DATABASE_URL: process.env.DATABASE_URL_TEST ?? '' },
          // Os testes compartilham um banco: arquivos rodam em sequência.
          fileParallelism: false,
        },
      },
    ],
  },
})
