import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'
import { env } from './env'

function createPrismaClient() {
  // Prisma 7 conversa com o Postgres pelo driver `pg` (driver adapter).
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL })
  return new PrismaClient({ adapter })
}

// Em desenvolvimento o hot reload reexecuta os módulos; guardar a instância
// no globalThis evita abrir um pool de conexões novo a cada edição.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
