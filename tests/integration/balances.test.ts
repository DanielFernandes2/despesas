import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import {
  getGroupBalances,
  getMyBalancesByGroup,
} from '@/server/balances/balances'
import { prisma } from '@/server/db'
import { NotFoundError } from '@/server/errors'
import { getMemberBalanceCents } from '@/server/groups/balance'
import { listMyGroups } from '@/server/groups/groups'
import {
  createTestExpense,
  createTestGroup,
  createTestPayment,
  createTestUser,
} from './factories'
import { resetDatabase } from './test-db'

beforeEach(() => resetDatabase(prisma))
afterAll(() => prisma.$disconnect())

describe('getGroupBalances', () => {
  it('soma pago, partes e pagamentos; fecha em zero; sugere transferências que zeram', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const bruno = await createTestUser({ name: 'Bruno' })
    const carla = await createTestUser({ name: 'Carla' })
    const group = await createTestGroup(ana.id, {
      memberIds: [bruno.id, carla.id],
    })
    // Ana paga 90 (30 cada); Bruno paga 30 (10 cada); Carla paga 5 a Ana.
    await createTestExpense({
      groupId: group.id,
      paidById: ana.id,
      amountCents: 9000,
      shares: { [ana.id]: 3000, [bruno.id]: 3000, [carla.id]: 3000 },
    })
    await createTestExpense({
      groupId: group.id,
      paidById: bruno.id,
      amountCents: 3000,
      shares: { [ana.id]: 1000, [bruno.id]: 1000, [carla.id]: 1000 },
    })
    await createTestExpense({
      groupId: group.id,
      paidById: carla.id,
      amountCents: 77700,
      shares: { [ana.id]: 77700 },
      deleted: true,
    })
    await createTestPayment({
      groupId: group.id,
      fromUserId: carla.id,
      toUserId: ana.id,
      amountCents: 500,
    })

    const { members, transfers } = await getGroupBalances(group.id, bruno.id)
    const cents = Object.fromEntries(members.map((m) => [m.name, m.cents]))
    expect(cents).toEqual({ Ana: 4500, Bruno: -1000, Carla: -3500 })
    expect(members.map((m) => m.name)).toEqual(['Ana', 'Bruno', 'Carla'])
    expect(members.every((m) => m.active)).toBe(true)

    expect(transfers).toHaveLength(2)
    const final = new Map(members.map((m) => [m.id, m.cents]))
    for (const t of transfers) {
      final.set(t.fromUserId, final.get(t.fromUserId)! + t.cents)
      final.set(t.toUserId, final.get(t.toUserId)! - t.cents)
    }
    expect([...final.values()]).toEqual([0, 0, 0])
    expect(transfers.find((t) => t.fromName === 'Carla')).toMatchObject({
      toName: 'Ana',
      cents: 3500,
    })
  })

  it('membro ativo sem movimento aparece com saldo 0; quem saiu zerado não aparece', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const bruno = await createTestUser({ name: 'Bruno' })
    const ex = await createTestUser({ name: 'Ex' })
    const group = await createTestGroup(ana.id, {
      memberIds: [bruno.id, ex.id],
    })
    await createTestExpense({
      groupId: group.id,
      paidById: ex.id,
      amountCents: 1000,
      shares: { [ex.id]: 1000 },
    })
    await prisma.groupMember.updateMany({
      where: { groupId: group.id, userId: ex.id },
      data: { leftAt: new Date() },
    })

    const { members, transfers } = await getGroupBalances(group.id, ana.id)
    expect(members.map((m) => [m.name, m.cents, m.active])).toEqual([
      ['Ana', 0, true],
      ['Bruno', 0, true],
    ])
    expect(transfers).toEqual([])
  })

  it('não membro → NotFoundError', async () => {
    const ana = await createTestUser()
    const intrusa = await createTestUser()
    const group = await createTestGroup(ana.id)
    await expect(getGroupBalances(group.id, intrusa.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })
})

describe('getMyBalancesByGroup e listMyGroups', () => {
  it('uma consulta para todos os grupos, igual ao saldo calculado um a um', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const bruno = await createTestUser({ name: 'Bruno' })
    const groups = [
      await createTestGroup(ana.id, { name: 'A', memberIds: [bruno.id] }),
      await createTestGroup(ana.id, { name: 'B', memberIds: [bruno.id] }),
      await createTestGroup(ana.id, { name: 'C' }),
    ]
    await createTestExpense({
      groupId: groups[0]!.id,
      paidById: ana.id,
      amountCents: 1000,
      shares: { [ana.id]: 500, [bruno.id]: 500 },
    })
    await createTestExpense({
      groupId: groups[1]!.id,
      paidById: bruno.id,
      amountCents: 3000,
      shares: { [ana.id]: 3000 },
    })
    await createTestPayment({
      groupId: groups[1]!.id,
      fromUserId: ana.id,
      toUserId: bruno.id,
      amountCents: 1000,
    })

    const byGroup = await getMyBalancesByGroup(ana.id)
    for (const group of groups) {
      expect(byGroup.get(group.id) ?? 0).toBe(
        await getMemberBalanceCents(group.id, ana.id),
      )
    }
    expect(byGroup.get(groups[0]!.id)).toBe(500)
    expect(byGroup.get(groups[1]!.id)).toBe(-2000)

    const listed = await listMyGroups(ana.id)
    expect(
      Object.fromEntries(listed.map((g) => [g.name, g.myBalanceCents])),
    ).toEqual({ A: 500, B: -2000, C: 0 })
  })
})
