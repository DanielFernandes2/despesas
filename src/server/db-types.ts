import 'server-only'
import type { Prisma, PrismaClient } from '@/generated/prisma/client'

/** Cliente normal ou de transação: serviços aceitam os dois para poderem ser compostos. */
export type Db = PrismaClient | Prisma.TransactionClient

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Ids do domínio são UUID; qualquer outra coisa vinda da URL é "não encontrado". */
export function isUuid(value: string): boolean {
  return UUID.test(value)
}
