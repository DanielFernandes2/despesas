import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '@/server/db'
import { ConflictError, NotFoundError } from '@/server/errors'
import {
  createExpense,
  deleteExpense,
  getExpense,
  listExpenses,
  updateExpense,
  type ExpenseInput,
} from '@/server/expenses/expenses'
import { getMemberBalanceCents } from '@/server/groups/balance'
import { createTestGroup, createTestUser } from './factories'
import { resetDatabase } from './test-db'

beforeEach(() => resetDatabase(prisma))
afterAll(() => prisma.$disconnect())

async function setup() {
  const ana = await createTestUser({ name: 'Ana' })
  const bruno = await createTestUser({ name: 'Bruno' })
  const carla = await createTestUser({ name: 'Carla' })
  const group = await createTestGroup(ana.id, {
    memberIds: [bruno.id, carla.id],
  })
  return { ana, bruno, carla, group }
}

function equal(
  paidById: string,
  participantIds: string[],
  overrides: Partial<ExpenseInput> = {},
): ExpenseInput {
  return {
    description: 'Jantar',
    amountCents: 9000,
    paidById,
    date: '2026-12-01',
    category: 'FOOD',
    split: { method: 'EQUAL', participantIds },
    ...overrides,
  }
}

describe('createExpense', () => {
  it('grava despesa, partes que somam o total e EXPENSE_CREATED', async () => {
    const { ana, bruno, carla, group } = await setup()

    const { id } = await createExpense(
      group.id,
      ana.id,
      equal(ana.id, [ana.id, bruno.id, carla.id], { amountCents: 10000 }),
    )

    const expense = await prisma.expense.findUniqueOrThrow({
      where: { id },
      include: { shares: true },
    })
    expect(expense).toMatchObject({
      amountCents: 10000,
      splitMethod: 'EQUAL',
      category: 'FOOD',
      paidById: ana.id,
      createdById: ana.id,
    })
    expect(expense.date.toISOString().slice(0, 10)).toBe('2026-12-01')
    expect(expense.shares.reduce((s, x) => s + x.shareCents, 0)).toBe(10000)
    expect(expense.shares.map((s) => s.shareCents).sort()).toEqual([
      3333, 3333, 3334,
    ])
    const activity = await prisma.activity.findFirstOrThrow({
      where: { groupId: group.id, type: 'EXPENSE_CREATED' },
    })
    expect(activity).toMatchObject({
      actorId: ana.id,
      entityId: id,
      payload: { description: 'Jantar', amountCents: 10000 },
    })
  })

  it('pagador ou participante que não é membro ativo → INACTIVE_PARTICIPANT', async () => {
    const { ana, bruno, group } = await setup()
    const intrusa = await createTestUser()

    await expect(
      createExpense(group.id, ana.id, equal(intrusa.id, [ana.id])),
    ).rejects.toMatchObject({
      constructor: ConflictError,
      code: 'INACTIVE_PARTICIPANT',
    })
    await expect(
      createExpense(group.id, ana.id, equal(ana.id, [ana.id, intrusa.id])),
    ).rejects.toMatchObject({ code: 'INACTIVE_PARTICIPANT' })

    await prisma.groupMember.updateMany({
      where: { groupId: group.id, userId: bruno.id },
      data: { leftAt: new Date() },
    })
    await expect(
      createExpense(group.id, ana.id, equal(ana.id, [ana.id, bruno.id])),
    ).rejects.toMatchObject({ code: 'INACTIVE_PARTICIPANT' })
  })

  it('divisão exata que não fecha → INVALID_SPLIT com o detalhe do domínio', async () => {
    const { ana, bruno, group } = await setup()

    await expect(
      createExpense(group.id, ana.id, {
        ...equal(ana.id, []),
        amountCents: 10000,
        split: {
          method: 'EXACT',
          shares: [
            { userId: ana.id, cents: 4970 },
            { userId: bruno.id, cents: 5000 },
          ],
        },
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_SPLIT',
      details: { code: 'EXACT_SUM_MISMATCH', differenceCents: 30 },
    })
  })

  it('não membro → NotFoundError', async () => {
    const { ana, group } = await setup()
    const intrusa = await createTestUser()
    await expect(
      createExpense(group.id, intrusa.id, equal(ana.id, [ana.id])),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('updateExpense e deleteExpense', () => {
  it('editar troca as partes inteiras e registra antes/depois', async () => {
    const { ana, bruno, carla, group } = await setup()
    const { id } = await createExpense(
      group.id,
      ana.id,
      equal(ana.id, [ana.id, bruno.id, carla.id]),
    )

    await updateExpense(group.id, id, bruno.id, {
      ...equal(bruno.id, [bruno.id, carla.id]),
      description: 'Jantar (corrigido)',
      amountCents: 12000,
    })

    const shares = await prisma.expenseShare.findMany({
      where: { expenseId: id },
    })
    expect(shares.map((s) => [s.userId, s.shareCents]).sort()).toEqual(
      [
        [bruno.id, 6000],
        [carla.id, 6000],
      ].sort(),
    )
    const expense = await prisma.expense.findUniqueOrThrow({ where: { id } })
    expect(expense).toMatchObject({ paidById: bruno.id, amountCents: 12000 })
    const activity = await prisma.activity.findFirstOrThrow({
      where: { type: 'EXPENSE_UPDATED' },
    })
    expect(activity.payload).toEqual({
      before: { description: 'Jantar', amountCents: 9000 },
      after: { description: 'Jantar (corrigido)', amountCents: 12000 },
    })
  })

  it('excluir marca deletedAt, tira do saldo e registra EXPENSE_DELETED', async () => {
    const { ana, bruno, group } = await setup()
    const { id } = await createExpense(
      group.id,
      ana.id,
      equal(ana.id, [ana.id, bruno.id]),
    )
    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(-4500)

    await deleteExpense(group.id, id, bruno.id)

    expect(
      (await prisma.expense.findUniqueOrThrow({ where: { id } })).deletedAt,
    ).not.toBeNull()
    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(0)
    expect((await listExpenses(group.id, ana.id)).items).toHaveLength(0)
    expect(
      await prisma.activity.count({ where: { type: 'EXPENSE_DELETED' } }),
    ).toBe(1)
    await expect(deleteExpense(group.id, id, ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })

  it('despesa de outro grupo ou id inválido → NotFoundError', async () => {
    const { ana, group } = await setup()
    const outro = await createTestGroup(ana.id)
    const { id } = await createExpense(
      outro.id,
      ana.id,
      equal(ana.id, [ana.id]),
    )

    await expect(
      updateExpense(group.id, id, ana.id, equal(ana.id, [ana.id])),
    ).rejects.toBeInstanceOf(NotFoundError)
    await expect(deleteExpense(group.id, 'abc', ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
    await expect(getExpense(group.id, id, ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })

  it('despesa que envolve quem saiu não pode ser editada nem excluída', async () => {
    const { ana, bruno, carla, group } = await setup()
    // Carla participa e quita, então pode sair com saldo zero.
    const { id } = await createExpense(group.id, ana.id, {
      ...equal(ana.id, []),
      amountCents: 1000,
      split: {
        method: 'EXACT',
        shares: [
          { userId: ana.id, cents: 1000 },
          { userId: carla.id, cents: 0 },
        ],
      },
    })
    const comCarla = await createExpense(
      group.id,
      carla.id,
      equal(carla.id, [carla.id, bruno.id], { amountCents: 2000 }),
    )
    await createExpense(
      group.id,
      bruno.id,
      equal(bruno.id, [bruno.id, carla.id], { amountCents: 2000 }),
    )
    await prisma.groupMember.updateMany({
      where: { groupId: group.id, userId: carla.id },
      data: { leftAt: new Date() },
    })

    await expect(
      updateExpense(group.id, comCarla.id, ana.id, equal(ana.id, [ana.id])),
    ).rejects.toMatchObject({ code: 'INVOLVES_FORMER_MEMBER' })
    await expect(
      deleteExpense(group.id, comCarla.id, ana.id),
    ).rejects.toMatchObject({ code: 'INVOLVES_FORMER_MEMBER' })

    const { items } = await listExpenses(group.id, ana.id)
    const byId = new Map(items.map((item) => [item.id, item]))
    expect(byId.get(comCarla.id)?.editable).toBe(false)
    expect(byId.get(id)?.editable).toBe(true)
  })
})

describe('concorrência (trava do grupo)', () => {
  it('sair do grupo e criar despesa com a pessoa ao mesmo tempo: só um vence', async () => {
    for (let round = 0; round < 15; round++) {
      await resetDatabase(prisma)
      const { ana, bruno, group } = await setup()

      const [expense, leave] = await Promise.allSettled([
        createExpense(group.id, ana.id, equal(ana.id, [ana.id, bruno.id])),
        (async () => {
          const { leaveGroup } = await import('@/server/groups/groups')
          await leaveGroup(group.id, bruno.id)
        })(),
      ])

      // Nunca as duas: ou Bruno saiu (e a despesa foi recusada) ou a despesa entrou
      // (e Bruno, agora devendo, não pôde sair).
      const both =
        expense.status === 'fulfilled' && leave.status === 'fulfilled'
      expect(both, `rodada ${round}`).toBe(false)
      const brunoLeft = leave.status === 'fulfilled'
      const balance = await getMemberBalanceCents(group.id, bruno.id)
      expect(brunoLeft ? balance === 0 : true).toBe(true)
    }
  })
})

describe('getExpense e listExpenses', () => {
  it('getExpense devolve os dados para o formulário de edição', async () => {
    const { ana, bruno, group } = await setup()
    const { id } = await createExpense(group.id, ana.id, {
      ...equal(ana.id, []),
      amountCents: 10000,
      category: 'TRAVEL',
      split: {
        method: 'PERCENT',
        shares: [
          { userId: ana.id, basisPoints: 2500 },
          { userId: bruno.id, basisPoints: 7500 },
        ],
      },
    })

    const detail = await getExpense(group.id, id, bruno.id)
    expect(detail).toMatchObject({
      id,
      description: 'Jantar',
      amountCents: 10000,
      paidById: ana.id,
      paidByName: 'Ana',
      date: '2026-12-01',
      category: 'TRAVEL',
      splitMethod: 'PERCENT',
      editable: true,
    })
    expect(detail.shares).toEqual(
      expect.arrayContaining([
        { userId: ana.id, name: 'Ana', shareCents: 2500, percentBp: 2500 },
        { userId: bruno.id, name: 'Bruno', shareCents: 7500, percentBp: 7500 },
      ]),
    )
  })

  it('lista da mais recente para a mais antiga, 30 por página, com minha parte', async () => {
    const { ana, bruno, group } = await setup()
    for (let day = 1; day <= 32; day++) {
      await createExpense(
        group.id,
        ana.id,
        equal(ana.id, [ana.id, bruno.id], {
          description: `Dia ${day}`,
          amountCents: 1000,
          date: `2026-10-${String(day <= 31 ? day : 31).padStart(2, '0')}`,
        }),
      )
    }

    const first = await listExpenses(group.id, bruno.id)
    expect(first.items).toHaveLength(30)
    expect(first.items[0]).toMatchObject({
      description: 'Dia 32',
      date: '2026-10-31',
      myShareCents: 500,
      paidBy: { id: ana.id, name: 'Ana' },
    })
    expect(first.items[1]?.description).toBe('Dia 31')
    expect(first.nextCursor).not.toBeNull()

    const second = await listExpenses(group.id, bruno.id, first.nextCursor!)
    expect(second.items.map((i) => i.description)).toEqual(['Dia 2', 'Dia 1'])
    expect(second.nextCursor).toBeNull()

    // Cursor inválido volta para a primeira página.
    expect(
      (await listExpenses(group.id, bruno.id, 'xyz')).items[0]?.description,
    ).toBe('Dia 32')
  })

  it('quem não participa da despesa vê minha parte = 0', async () => {
    const { ana, bruno, carla, group } = await setup()
    await createExpense(group.id, ana.id, equal(ana.id, [ana.id, bruno.id]))
    const { items } = await listExpenses(group.id, carla.id)
    expect(items[0]?.myShareCents).toBe(0)
  })
})
