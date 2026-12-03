import 'server-only'
import { prisma } from '../db'
import type { Db } from '../db-types'

/**
 * Saldo de uma pessoa no grupo, em centavos (positivo = tem a receber):
 *   pagou em despesas − sua parte nas despesas + pagamentos enviados − pagamentos recebidos
 * Ignora despesas e pagamentos excluídos. Uma única consulta agregada no banco.
 */
export async function getMemberBalanceCents(
  groupId: string,
  userId: string,
  db: Db = prisma,
): Promise<number> {
  const [row] = await db.$queryRaw<[{ balance: bigint }]>`
    SELECT
        COALESCE((SELECT SUM(e."amountCents") FROM expenses e
                  WHERE e."groupId" = ${groupId}::uuid AND e."paidById" = ${userId}
                    AND e."deletedAt" IS NULL), 0)
      - COALESCE((SELECT SUM(s."shareCents") FROM expense_shares s
                  JOIN expenses e ON e.id = s."expenseId"
                  WHERE e."groupId" = ${groupId}::uuid AND s."userId" = ${userId}
                    AND e."deletedAt" IS NULL), 0)
      + COALESCE((SELECT SUM(p."amountCents") FROM payments p
                  WHERE p."groupId" = ${groupId}::uuid AND p."fromUserId" = ${userId}
                    AND p."deletedAt" IS NULL), 0)
      - COALESCE((SELECT SUM(p."amountCents") FROM payments p
                  WHERE p."groupId" = ${groupId}::uuid AND p."toUserId" = ${userId}
                    AND p."deletedAt" IS NULL), 0)
      AS balance
  `
  // SUM de inteiros volta como BigInt; saldos cabem com folga em Number (< 2^53).
  return Number(row.balance)
}
