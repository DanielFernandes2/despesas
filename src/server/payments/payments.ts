import 'server-only'
import { prisma } from '../db'
import { isUuid } from '../db-types'
import { ConflictError, NotFoundError } from '../errors'
import { activeMemberIds } from '../groups/active-members'
import { lockGroup } from '../groups/lock'
import { requireMembership } from '../groups/membership'

/** Entrada já validada pelo formulário (valor em centavos, data ISO). */
export type PaymentInput = {
  fromUserId: string
  toUserId: string
  amountCents: number
  /** 'YYYY-MM-DD' */
  date: string
  note: string | null
}

export type RecentPayment = {
  id: string
  fromUserId: string
  fromName: string
  toUserId: string
  toName: string
  amountCents: number
  date: string
  note: string | null
  removable: boolean
}

const toDbDate = (isoDate: string) => new Date(`${isoDate}T00:00:00.000Z`)

/**
 * Registra que alguém pagou outra pessoa do grupo. Qualquer membro pode registrar
 * (o histórico mostra quem fez). Pagar mais que a dívida é permitido: a diferença
 * vira crédito, e o grupo continua fechando em zero.
 */
export async function recordPayment(
  groupId: string,
  userId: string,
  input: PaymentInput,
): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    await requireMembership(groupId, userId, tx)
    await lockGroup(tx, groupId)

    if (input.fromUserId === input.toUserId) {
      throw new ConflictError('SAME_PERSON')
    }
    const active = await activeMemberIds(groupId, tx)
    if (!active.has(input.fromUserId) || !active.has(input.toUserId)) {
      throw new ConflictError('INACTIVE_PARTICIPANT')
    }

    const created = await tx.payment.create({
      data: {
        groupId,
        fromUserId: input.fromUserId,
        toUserId: input.toUserId,
        amountCents: input.amountCents,
        date: toDbDate(input.date),
        note: input.note,
        createdById: userId,
      },
    })
    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'PAYMENT_CREATED',
        entityId: created.id,
        payload: {
          fromUserId: input.fromUserId,
          toUserId: input.toUserId,
          amountCents: input.amountCents,
        },
      },
    })
    return { id: created.id }
  })
}

/** Desfaz um pagamento (exclusão lógica). Não vale para quem já saiu do grupo. */
export async function deletePayment(
  groupId: string,
  paymentId: string,
  userId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await requireMembership(groupId, userId, tx)
    await lockGroup(tx, groupId)
    if (!isUuid(paymentId)) throw new NotFoundError()

    const payment = await tx.payment.findFirst({
      where: { id: paymentId, groupId, deletedAt: null },
    })
    if (!payment) throw new NotFoundError()

    const active = await activeMemberIds(groupId, tx)
    if (!active.has(payment.fromUserId) || !active.has(payment.toUserId)) {
      throw new ConflictError('INVOLVES_FORMER_MEMBER')
    }

    await tx.payment.update({
      where: { id: paymentId },
      data: { deletedAt: new Date() },
    })
    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'PAYMENT_DELETED',
        entityId: paymentId,
        payload: {
          fromUserId: payment.fromUserId,
          toUserId: payment.toUserId,
          amountCents: payment.amountCents,
        },
      },
    })
  })
}

export async function listRecentPayments(
  groupId: string,
  userId: string,
  limit = 10,
): Promise<RecentPayment[]> {
  await requireMembership(groupId, userId)

  const [payments, active] = await Promise.all([
    prisma.payment.findMany({
      where: { groupId, deletedAt: null },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      include: {
        fromUser: { select: { name: true } },
        toUser: { select: { name: true } },
      },
    }),
    activeMemberIds(groupId),
  ])

  return payments.map((p) => ({
    id: p.id,
    fromUserId: p.fromUserId,
    fromName: p.fromUser.name,
    toUserId: p.toUserId,
    toName: p.toUser.name,
    amountCents: p.amountCents,
    date: p.date.toISOString().slice(0, 10),
    note: p.note,
    removable: active.has(p.fromUserId) && active.has(p.toUserId),
  }))
}
