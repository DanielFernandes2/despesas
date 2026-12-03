import { randomUUID } from 'node:crypto'
import { prisma } from '@/server/db'

/** Usuário fictício direto no banco (sem passar pelo Better Auth). */
export function createTestUser(
  overrides: { name?: string; email?: string } = {},
) {
  const id = randomUUID()
  return prisma.user.create({
    data: {
      id,
      name: overrides.name ?? `Pessoa ${id.slice(0, 4)}`,
      email: overrides.email ?? `${id}@exemplo.com`,
    },
  })
}

/** Grupo com o dono já como OWNER; outros membros entram como MEMBER, em ordem. */
export async function createTestGroup(
  ownerId: string,
  options: { name?: string; memberIds?: string[] } = {},
) {
  const group = await prisma.group.create({
    data: { name: options.name ?? 'Grupo de teste' },
  })
  const base = Date.now()
  await prisma.groupMember.create({
    data: {
      groupId: group.id,
      userId: ownerId,
      role: 'OWNER',
      joinedAt: new Date(base),
    },
  })
  for (const [index, userId] of (options.memberIds ?? []).entries()) {
    await prisma.groupMember.create({
      data: {
        groupId: group.id,
        userId,
        joinedAt: new Date(base + (index + 1) * 1000),
      },
    })
  }
  return group
}

/** Despesa com partes explícitas (centavos). */
export function createTestExpense(input: {
  groupId: string
  paidById: string
  amountCents: number
  shares: Record<string, number>
  deleted?: boolean
}) {
  return prisma.expense.create({
    data: {
      groupId: input.groupId,
      description: 'Despesa de teste',
      amountCents: input.amountCents,
      paidById: input.paidById,
      createdById: input.paidById,
      date: new Date('2026-11-01'),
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

export function createTestPayment(input: {
  groupId: string
  fromUserId: string
  toUserId: string
  amountCents: number
}) {
  return prisma.payment.create({
    data: {
      ...input,
      createdById: input.fromUserId,
      date: new Date('2026-11-02'),
    },
  })
}
