import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { TextPart } from '@/domain/activity-text'
import { listActivity } from '@/server/activity/activity'
import { prisma } from '@/server/db'
import { NotFoundError } from '@/server/errors'
import { createExpense } from '@/server/expenses/expenses'
import { createGroup } from '@/server/groups/groups'
import { recordPayment } from '@/server/payments/payments'
import { createTestUser } from './factories'
import { resetDatabase } from './test-db'

beforeEach(() => resetDatabase(prisma))
afterAll(() => prisma.$disconnect())

const plain = (parts: TextPart[]) =>
  parts
    .map((p) => p.text)
    .join('')
    .replaceAll(' ', ' ')

describe('listActivity', () => {
  it('mostra as atividades mais recentes primeiro, com textos prontos', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const bruno = await createTestUser({ name: 'Bruno' })
    const group = await createGroup(ana.id, { name: 'Casa' })
    await prisma.groupMember.create({
      data: { groupId: group.id, userId: bruno.id },
    })
    await createExpense(group.id, ana.id, {
      description: 'Mercado',
      amountCents: 10000,
      paidById: ana.id,
      date: '2026-12-01',
      category: 'GROCERIES',
      split: { method: 'EQUAL', participantIds: [ana.id, bruno.id] },
    })
    await recordPayment(group.id, bruno.id, {
      fromUserId: bruno.id,
      toUserId: ana.id,
      amountCents: 5000,
      date: '2026-12-02',
      note: null,
    })

    const { items, nextCursor } = await listActivity(group.id, bruno.id)
    expect(items.map((i) => plain(i.parts))).toEqual([
      'Você pagou R$ 50,00 para Ana',
      'Ana registrou Mercado (R$ 100,00)',
      'Ana criou o grupo Casa',
    ])
    expect(items[0]?.actor).toMatchObject({ id: bruno.id, name: 'Bruno' })
    expect(items[0]?.createdAt).toBeInstanceOf(Date)
    expect(nextCursor).toBeNull()
  })

  it('pagina de 20 em 20', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const group = await createGroup(ana.id, { name: 'Casa' })
    // Depois da criação do grupo, para "criou o grupo" ser a atividade mais antiga.
    const base = Date.now() + 1000
    for (let i = 0; i < 24; i++) {
      await prisma.activity.create({
        data: {
          groupId: group.id,
          actorId: ana.id,
          type: 'INVITE_CREATED',
          payload: {},
          createdAt: new Date(base + i * 1000),
        },
      })
    }

    const first = await listActivity(group.id, ana.id)
    expect(first.items).toHaveLength(20)
    const second = await listActivity(group.id, ana.id, first.nextCursor!)
    expect(second.items).toHaveLength(5) // 4 convites + "criou o grupo"
    expect(plain(second.items.at(-1)!.parts)).toBe('Você criou o grupo Casa')
    expect(second.nextCursor).toBeNull()
    expect((await listActivity(group.id, ana.id, 'xyz')).items).toHaveLength(20)
  })

  it('não membro → NotFoundError', async () => {
    const ana = await createTestUser()
    const intrusa = await createTestUser()
    const group = await createGroup(ana.id, { name: 'Casa' })
    await expect(listActivity(group.id, intrusa.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })
})
