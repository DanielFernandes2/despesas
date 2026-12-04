import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO_USERS, seedDatabase } from '../../prisma/seed-data'
import { auth } from '@/server/auth'
import { getGroupBalances } from '@/server/balances/balances'
import { prisma } from '@/server/db'
import { resetDatabase } from './test-db'

const password = 'senha-de-demonstracao-1'
let result: Awaited<ReturnType<typeof seedDatabase>>

beforeAll(async () => {
  await resetDatabase(prisma)
  result = await seedDatabase(prisma, { today: '2026-12-04', password })
})
afterAll(() => prisma.$disconnect())

describe('seedDatabase', () => {
  it('cria as quantidades esperadas', async () => {
    expect(result.users).toBe(DEMO_USERS.length)
    expect(result.groups).toBe(3)
    expect(result.expenses).toBeGreaterThan(30)
    expect(result.payments).toBeGreaterThan(3)
    expect(await prisma.user.count()).toBe(result.users)
    expect(await prisma.expense.count({ where: { deletedAt: null } })).toBe(
      result.expenses,
    )
  })

  it('toda despesa tem partes que somam exatamente o total', async () => {
    const expenses = await prisma.expense.findMany({
      include: { shares: true },
    })
    for (const expense of expenses) {
      const sum = expense.shares.reduce((s, share) => s + share.shareCents, 0)
      expect(sum, expense.description).toBe(expense.amountCents)
    }
  })

  it('os saldos de cada grupo fecham em zero e há algo a quitar', async () => {
    const groups = await prisma.group.findMany({
      include: { members: { take: 1, where: { role: 'OWNER' } } },
    })
    let pending = 0
    for (const group of groups) {
      const owner = group.members[0]!
      const { members, transfers } = await getGroupBalances(
        group.id,
        owner.userId,
      )
      expect(
        members.reduce((s, m) => s + m.cents, 0),
        group.name,
      ).toBe(0)
      pending += transfers.length
    }
    expect(pending).toBeGreaterThan(0)
  })

  it('todas as pessoas entram com a senha de demonstração', async () => {
    for (const user of DEMO_USERS) {
      const session = await auth.api.signInEmail({
        body: { email: user.email, password },
      })
      expect(session.user.name).toBe(user.name)
    }
  })

  it('o histórico tem os tipos principais de atividade', async () => {
    const types = new Set(
      (await prisma.activity.findMany({ select: { type: true } })).map(
        (a) => a.type,
      ),
    )
    for (const type of [
      'GROUP_CREATED',
      'MEMBER_JOINED',
      'EXPENSE_CREATED',
      'EXPENSE_UPDATED',
      'EXPENSE_DELETED',
      'PAYMENT_CREATED',
    ] as const) {
      expect(types.has(type), type).toBe(true)
    }
  })

  it('há despesas espalhadas por pelo menos 5 meses (para o resumo)', async () => {
    const rows = await prisma.$queryRaw<{ months: bigint }[]>`
      SELECT COUNT(DISTINCT to_char(date, 'YYYY-MM'))::bigint AS months FROM expenses`
    expect(Number(rows[0]!.months)).toBeGreaterThanOrEqual(5)
  })
})
