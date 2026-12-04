import 'server-only'
import { fillMonths, lastTwelveMonths } from '@/domain/months'
import type { ExpenseCategory } from '@/generated/prisma/client'
import { prisma } from '../db'
import { requireMembership } from '../groups/membership'

export type SummaryScope = 'group' | 'mine'

export type SpendingSummary = {
  totalCents: number
  /** Do maior para o menor; categorias sem gasto ficam de fora. */
  byCategory: { category: ExpenseCategory; cents: number }[]
  /** Sempre 12 meses, do mais antigo ao atual, com 0 nos meses vazios. */
  byMonth: { month: string; cents: number }[]
}

type Row = { month: string; category: ExpenseCategory; cents: bigint }

/**
 * Gastos dos últimos 12 meses pela data da despesa. "group" soma o valor das despesas;
 * "mine" soma só a parte de quem está vendo. Pagamentos não são gasto (só acertam
 * contas), então não entram. Uma consulta agregada por mês × categoria.
 */
export async function getSpendingSummary(
  groupId: string,
  userId: string,
  options: { scope: SummaryScope; today: string },
): Promise<SpendingSummary> {
  await requireMembership(groupId, userId)

  const months = lastTwelveMonths(options.today)
  const from = new Date(`${months[0]}-01T00:00:00Z`)
  const lastMonth = new Date(`${months.at(-1)}-01T00:00:00Z`)
  const until = new Date(
    Date.UTC(lastMonth.getUTCFullYear(), lastMonth.getUTCMonth() + 1, 1),
  )

  const rows =
    options.scope === 'group'
      ? await prisma.$queryRaw<Row[]>`
          SELECT to_char(e.date, 'YYYY-MM') AS month, e.category,
                 SUM(e."amountCents")::bigint AS cents
            FROM expenses e
           WHERE e."groupId" = ${groupId}::uuid AND e."deletedAt" IS NULL
             AND e.date >= ${from} AND e.date < ${until}
           GROUP BY 1, 2`
      : await prisma.$queryRaw<Row[]>`
          SELECT to_char(e.date, 'YYYY-MM') AS month, e.category,
                 SUM(s."shareCents")::bigint AS cents
            FROM expenses e
            JOIN expense_shares s ON s."expenseId" = e.id AND s."userId" = ${userId}
           WHERE e."groupId" = ${groupId}::uuid AND e."deletedAt" IS NULL
             AND e.date >= ${from} AND e.date < ${until}
           GROUP BY 1, 2`

  const byCategory = new Map<ExpenseCategory, number>()
  const monthRows: { month: string; cents: number }[] = []
  for (const row of rows) {
    const cents = Number(row.cents)
    byCategory.set(row.category, (byCategory.get(row.category) ?? 0) + cents)
    monthRows.push({ month: row.month, cents })
  }

  return {
    totalCents: monthRows.reduce((sum, row) => sum + row.cents, 0),
    byCategory: [...byCategory]
      .map(([category, cents]) => ({ category, cents }))
      .filter((c) => c.cents > 0)
      .sort(
        (a, b) => b.cents - a.cents || a.category.localeCompare(b.category),
      ),
    byMonth: fillMonths(months, monthRows),
  }
}
