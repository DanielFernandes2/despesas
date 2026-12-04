import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '@/server/db'
import { NotFoundError } from '@/server/errors'
import { getSpendingSummary } from '@/server/summary/summary'
import { createTestGroup, createTestUser } from './factories'
import { resetDatabase } from './test-db'

beforeEach(() => resetDatabase(prisma))
afterAll(() => prisma.$disconnect())

async function expense(input: {
  groupId: string
  paidById: string
  amountCents: number
  date: string
  category: 'FOOD' | 'TRAVEL' | 'HOUSING'
  shares: Record<string, number>
  deleted?: boolean
}) {
  await prisma.expense.create({
    data: {
      groupId: input.groupId,
      description: 'x',
      amountCents: input.amountCents,
      paidById: input.paidById,
      createdById: input.paidById,
      date: new Date(`${input.date}T00:00:00Z`),
      category: input.category,
      splitMethod: 'EXACT',
      deletedAt: input.deleted ? new Date() : null,
      shares: {
        create: Object.entries(input.shares).map(([userId, shareCents]) => ({
          userId,
          shareCents,
        })),
      },
    },
  })
}

describe('getSpendingSummary', () => {
  it('total do grupo × minha parte, por categoria e por mês', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })
    const base = { groupId: group.id, paidById: ana.id }

    await expense({
      ...base,
      amountCents: 10000,
      date: '2026-12-01',
      category: 'FOOD',
      shares: { [ana.id]: 5000, [bruno.id]: 5000 },
    })
    await expense({
      ...base,
      amountCents: 30000,
      date: '2026-10-15',
      category: 'TRAVEL',
      shares: { [bruno.id]: 30000 },
    })
    await expense({
      ...base,
      amountCents: 2000,
      date: '2026-10-20',
      category: 'FOOD',
      shares: { [ana.id]: 2000 },
    })
    // Fora da janela (13 meses antes) e excluída: não contam.
    await expense({
      ...base,
      amountCents: 99900,
      date: '2025-11-30',
      category: 'HOUSING',
      shares: { [ana.id]: 99900 },
    })
    await expense({
      ...base,
      amountCents: 77700,
      date: '2026-12-02',
      category: 'HOUSING',
      shares: { [ana.id]: 77700 },
      deleted: true,
    })

    const group_ = await getSpendingSummary(group.id, ana.id, {
      scope: 'group',
      today: '2026-12-04',
    })
    expect(group_.totalCents).toBe(42000)
    expect(group_.byCategory).toEqual([
      { category: 'TRAVEL', cents: 30000 },
      { category: 'FOOD', cents: 12000 },
    ])
    expect(group_.byMonth).toHaveLength(12)
    expect(group_.byMonth.find((m) => m.month === '2026-10')?.cents).toBe(32000)
    expect(group_.byMonth.find((m) => m.month === '2026-11')?.cents).toBe(0)
    expect(group_.byMonth.at(-1)).toEqual({ month: '2026-12', cents: 10000 })

    const mine = await getSpendingSummary(group.id, ana.id, {
      scope: 'mine',
      today: '2026-12-04',
    })
    expect(mine.totalCents).toBe(7000)
    expect(mine.byCategory).toEqual([{ category: 'FOOD', cents: 7000 }])
    expect(mine.byMonth.find((m) => m.month === '2026-10')?.cents).toBe(2000)
  })

  it('sem despesas → tudo zero e nenhuma categoria', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)
    const summary = await getSpendingSummary(group.id, ana.id, {
      scope: 'group',
      today: '2026-12-04',
    })
    expect(summary.totalCents).toBe(0)
    expect(summary.byCategory).toEqual([])
    expect(summary.byMonth.every((m) => m.cents === 0)).toBe(true)
  })

  it('não membro → NotFoundError', async () => {
    const ana = await createTestUser()
    const intrusa = await createTestUser()
    const group = await createTestGroup(ana.id)
    await expect(
      getSpendingSummary(group.id, intrusa.id, {
        scope: 'group',
        today: '2026-12-04',
      }),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})
