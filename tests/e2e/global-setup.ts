import 'dotenv/config'
import { execFileSync } from 'node:child_process'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../src/generated/prisma/client'
import { assertTestDatabase } from '../integration/test-db-guard'
import { resetDatabase } from '../integration/test-db'

/** Antes do E2E: confere que é o banco _test, aplica migrations e zera os dados. */
export default async function globalSetup() {
  const url = process.env.DATABASE_URL_TEST
  assertTestDatabase(url)

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  })

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  })
  try {
    await resetDatabase(prisma)
  } finally {
    await prisma.$disconnect()
  }
}
