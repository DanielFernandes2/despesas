import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { getGroupBalances } from '@/server/balances/balances'
import { prisma } from '@/server/db'
import { NotFoundError } from '@/server/errors'
import { getMemberBalanceCents } from '@/server/groups/balance'
import {
  deletePayment,
  listRecentPayments,
  recordPayment,
  type PaymentInput,
} from '@/server/payments/payments'
import { createTestExpense, createTestGroup, createTestUser } from './factories'
import { resetDatabase } from './test-db'

beforeEach(() => resetDatabase(prisma))
afterAll(() => prisma.$disconnect())

/** Ana pagou 100, dividido com Bruno: Bruno deve 50. */
async function setup() {
  const ana = await createTestUser({ name: 'Ana' })
  const bruno = await createTestUser({ name: 'Bruno' })
  const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })
  await createTestExpense({
    groupId: group.id,
    paidById: ana.id,
    amountCents: 10000,
    shares: { [ana.id]: 5000, [bruno.id]: 5000 },
  })
  return { ana, bruno, group }
}

function payment(
  fromUserId: string,
  toUserId: string,
  amountCents: number,
): PaymentInput {
  return { fromUserId, toUserId, amountCents, date: '2026-12-02', note: null }
}

describe('recordPayment', () => {
  it('quitação total zera os saldos e registra PAYMENT_CREATED', async () => {
    const { ana, bruno, group } = await setup()

    const { id } = await recordPayment(
      group.id,
      bruno.id,
      payment(bruno.id, ana.id, 5000),
    )

    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(0)
    expect(await getMemberBalanceCents(group.id, ana.id)).toBe(0)
    const activity = await prisma.activity.findFirstOrThrow({
      where: { groupId: group.id, type: 'PAYMENT_CREATED' },
    })
    expect(activity).toMatchObject({
      actorId: bruno.id,
      entityId: id,
      payload: { fromUserId: bruno.id, toUserId: ana.id, amountCents: 5000 },
    })
  })

  it('pagamento parcial reduz a dívida', async () => {
    const { ana, bruno, group } = await setup()
    await recordPayment(group.id, ana.id, payment(bruno.id, ana.id, 2000))
    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(-3000)
  })

  it('pagar mais que a dívida inverte o saldo e o grupo continua fechando em zero', async () => {
    const { ana, bruno, group } = await setup()
    await recordPayment(group.id, bruno.id, payment(bruno.id, ana.id, 8000))

    const { members, transfers } = await getGroupBalances(group.id, ana.id)
    expect(members.reduce((sum, m) => sum + m.cents, 0)).toBe(0)
    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(3000)
    expect(transfers).toEqual([
      expect.objectContaining({
        fromUserId: ana.id,
        toUserId: bruno.id,
        cents: 3000,
      }),
    ])
  })

  it('mesma pessoa → SAME_PERSON; pessoa de fora → INACTIVE_PARTICIPANT', async () => {
    const { ana, group } = await setup()
    const intrusa = await createTestUser()

    await expect(
      recordPayment(group.id, ana.id, payment(ana.id, ana.id, 100)),
    ).rejects.toMatchObject({ code: 'SAME_PERSON' })
    await expect(
      recordPayment(group.id, ana.id, payment(intrusa.id, ana.id, 100)),
    ).rejects.toMatchObject({ code: 'INACTIVE_PARTICIPANT' })
  })

  it('não membro → NotFoundError', async () => {
    const { ana, bruno, group } = await setup()
    const intrusa = await createTestUser()
    await expect(
      recordPayment(group.id, intrusa.id, payment(bruno.id, ana.id, 100)),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('deletePayment e listRecentPayments', () => {
  it('desfazer tira do saldo e da lista e registra PAYMENT_DELETED', async () => {
    const { ana, bruno, group } = await setup()
    const { id } = await recordPayment(
      group.id,
      bruno.id,
      payment(bruno.id, ana.id, 5000),
    )
    expect(await listRecentPayments(group.id, ana.id)).toEqual([
      expect.objectContaining({
        id,
        fromName: 'Bruno',
        toName: 'Ana',
        amountCents: 5000,
        date: '2026-12-02',
        removable: true,
      }),
    ])

    await deletePayment(group.id, id, ana.id)

    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(-5000)
    expect(await listRecentPayments(group.id, ana.id)).toEqual([])
    expect(
      await prisma.activity.count({ where: { type: 'PAYMENT_DELETED' } }),
    ).toBe(1)
    await expect(deletePayment(group.id, id, ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })

  it('pagamento com quem saiu não pode ser desfeito', async () => {
    const { ana, bruno, group } = await setup()
    const { id } = await recordPayment(
      group.id,
      bruno.id,
      payment(bruno.id, ana.id, 5000),
    )
    await prisma.groupMember.updateMany({
      where: { groupId: group.id, userId: bruno.id },
      data: { leftAt: new Date() },
    })

    await expect(deletePayment(group.id, id, ana.id)).rejects.toMatchObject({
      code: 'INVOLVES_FORMER_MEMBER',
    })
    const [listed] = await listRecentPayments(group.id, ana.id)
    expect(listed?.removable).toBe(false)
  })

  it('id de outro grupo ou inválido → NotFoundError', async () => {
    const { ana, bruno, group } = await setup()
    const outro = await createTestGroup(ana.id, { memberIds: [bruno.id] })
    const { id } = await recordPayment(
      outro.id,
      ana.id,
      payment(bruno.id, ana.id, 100),
    )
    await expect(deletePayment(group.id, id, ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
    await expect(deletePayment(group.id, 'abc', ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })
})
