import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '@/server/db'
import { resetDatabase } from './test-db'

function createUser(id: string) {
  return prisma.user.create({
    data: { id, name: `Pessoa ${id}`, email: `${id}@exemplo.com` },
  })
}

describe('schema do banco', () => {
  beforeEach(async () => {
    await resetDatabase(prisma)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('aplica todas as tabelas', async () => {
    const rows = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `
    const tables = rows.map((row) => row.tablename)
    expect(tables).toEqual(
      expect.arrayContaining([
        'users',
        'sessions',
        'accounts',
        'verifications',
        'groups',
        'group_members',
        'invites',
        'expenses',
        'expense_shares',
        'payments',
        'activities',
      ]),
    )
  })

  it('impede membro duplicado no mesmo grupo', async () => {
    const user = await createUser('ana')
    const group = await prisma.group.create({ data: { name: 'Viagem' } })
    await prisma.groupMember.create({
      data: { groupId: group.id, userId: user.id },
    })

    await expect(
      prisma.groupMember.create({
        data: { groupId: group.id, userId: user.id },
      }),
    ).rejects.toMatchObject({ code: 'P2002' })
  })

  it('recusa despesa com valor zero (CHECK no banco)', async () => {
    const user = await createUser('ana')
    const group = await prisma.group.create({ data: { name: 'Casa' } })

    await expect(
      prisma.expense.create({
        data: {
          groupId: group.id,
          description: 'Mercado',
          amountCents: 0,
          paidById: user.id,
          createdById: user.id,
          date: new Date('2026-11-01'),
          splitMethod: 'EQUAL',
        },
      }),
    ).rejects.toThrow(/expenses_amount_cents_range/)
  })

  it('recusa pagamento para si mesmo (CHECK no banco)', async () => {
    const user = await createUser('ana')
    const group = await prisma.group.create({ data: { name: 'Casa' } })

    await expect(
      prisma.payment.create({
        data: {
          groupId: group.id,
          fromUserId: user.id,
          toUserId: user.id,
          amountCents: 1000,
          createdById: user.id,
          date: new Date('2026-11-01'),
        },
      }),
    ).rejects.toThrow(/payments_distinct_users/)
  })
})
