/**
 * Dados de demonstração:  npm run db:seed            (banco vazio)
 *                         npm run db:seed -- --reset (APAGA tudo e recria)
 * Só roda em banco cujo nome termina em _dev (ver seed-guard.ts).
 */
import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'
import { todayInSaoPaulo } from '../src/lib/today'
import { DEMO_USERS, seedDatabase } from './seed-data'
import { assertSeedTarget } from './seed-guard'

/** Senha de demonstração (dado fictício, documentado no README e no .env.example). */
const DEFAULT_DEMO_PASSWORD = 'demo-racha-2026'

async function main() {
  const url = process.env.DATABASE_URL
  const reset = process.argv.includes('--reset')

  // Confere o nome do banco ANTES de conectar.
  assertSeedTarget(url, { reset, hasData: false })

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  })
  try {
    const hasData = (await prisma.user.count()) > 0
    assertSeedTarget(url, { reset, hasData })

    if (hasData) {
      const tables = await prisma.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
      const list = tables.map((t) => `"${t.tablename}"`).join(', ')
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} CASCADE`)
      console.log('Dados anteriores apagados (--reset).')
    }

    const password = process.env.SEED_PASSWORD || DEFAULT_DEMO_PASSWORD
    const counts = await seedDatabase(prisma, {
      today: todayInSaoPaulo(),
      password,
    })

    console.log(
      `Pronto: ${counts.users} pessoas, ${counts.groups} grupos, ` +
        `${counts.expenses} despesas, ${counts.payments} pagamentos.`,
    )
    console.log(
      `Entre com ${DEMO_USERS.map((u) => u.email).join(', ')} ` +
        `e a senha de demonstração (SEED_PASSWORD no .env; padrão no README).`,
    )
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
