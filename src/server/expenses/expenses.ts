import 'server-only'
import {
  computeShares,
  type SplitInput,
  type SplitMethod,
} from '@/domain/split'
import type { ExpenseCategory, Prisma } from '@/generated/prisma/client'
import { prisma } from '../db'
import { isUuid } from '../db-types'
import { ConflictError, NotFoundError } from '../errors'
import { lockGroup } from '../groups/lock'
import { requireMembership } from '../groups/membership'

export const EXPENSES_PAGE_SIZE = 30

/** Entrada já validada pela camada de formulário (texto aparado, valor em centavos, data ISO). */
export type ExpenseInput = {
  description: string
  amountCents: number
  paidById: string
  /** 'YYYY-MM-DD' */
  date: string
  category: ExpenseCategory
  split: SplitInput
}

export type ExpenseListItem = {
  id: string
  description: string
  amountCents: number
  /** 'YYYY-MM-DD' */
  date: string
  category: ExpenseCategory
  paidBy: { id: string; name: string }
  /** Parte de quem está vendo (0 se não participa). */
  myShareCents: number
  editable: boolean
}

export type ExpenseDetail = {
  id: string
  description: string
  amountCents: number
  paidById: string
  paidByName: string
  date: string
  category: ExpenseCategory
  splitMethod: SplitMethod
  shares: {
    userId: string
    name: string
    shareCents: number
    percentBp: number | null
  }[]
  editable: boolean
}

type Tx = Prisma.TransactionClient

const toDbDate = (isoDate: string) => new Date(`${isoDate}T00:00:00.000Z`)
const fromDbDate = (date: Date) => date.toISOString().slice(0, 10)

async function activeMemberIds(db: Tx | typeof prisma, groupId: string) {
  const members = await db.groupMember.findMany({
    where: { groupId, leftAt: null },
    select: { userId: true },
  })
  return new Set(members.map((m) => m.userId))
}

function involvedUserIds(split: SplitInput, paidById: string): string[] {
  const ids =
    split.method === 'EQUAL'
      ? split.participantIds
      : split.shares.map((s) => s.userId)
  return [paidById, ...ids]
}

/** Valida pagador/participantes e calcula as partes. Lança ConflictError. */
function resolveShares(input: ExpenseInput, active: Set<string>) {
  if (
    involvedUserIds(input.split, input.paidById).some((id) => !active.has(id))
  ) {
    throw new ConflictError('INACTIVE_PARTICIPANT')
  }
  const result = computeShares(input.amountCents, input.split)
  if (!result.ok) throw new ConflictError('INVALID_SPLIT', result.error)
  return result.value
}

/** Despesa ativa do grupo (ou NotFound) + checagem da regra "envolve quem saiu". */
async function loadEditableExpense(
  tx: Tx,
  groupId: string,
  expenseId: string,
  active: Set<string>,
) {
  if (!isUuid(expenseId)) throw new NotFoundError()
  const expense = await tx.expense.findFirst({
    where: { id: expenseId, groupId, deletedAt: null },
    include: { shares: { select: { userId: true } } },
  })
  if (!expense) throw new NotFoundError()

  const involved = [expense.paidById, ...expense.shares.map((s) => s.userId)]
  if (involved.some((id) => !active.has(id))) {
    throw new ConflictError('INVOLVES_FORMER_MEMBER')
  }
  return expense
}

export async function createExpense(
  groupId: string,
  userId: string,
  input: ExpenseInput,
): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    await requireMembership(groupId, userId, tx)
    await lockGroup(tx, groupId)

    const shares = resolveShares(input, await activeMemberIds(tx, groupId))
    const expense = await tx.expense.create({
      data: {
        groupId,
        description: input.description,
        amountCents: input.amountCents,
        paidById: input.paidById,
        date: toDbDate(input.date),
        category: input.category,
        splitMethod: input.split.method,
        createdById: userId,
        shares: { create: shares },
      },
    })
    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'EXPENSE_CREATED',
        entityId: expense.id,
        payload: {
          description: input.description,
          amountCents: input.amountCents,
        },
      },
    })
    return { id: expense.id }
  })
}

export async function updateExpense(
  groupId: string,
  expenseId: string,
  userId: string,
  input: ExpenseInput,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await requireMembership(groupId, userId, tx)
    await lockGroup(tx, groupId)

    const active = await activeMemberIds(tx, groupId)
    const before = await loadEditableExpense(tx, groupId, expenseId, active)
    const shares = resolveShares(input, active)

    await tx.expense.update({
      where: { id: expenseId },
      data: {
        description: input.description,
        amountCents: input.amountCents,
        paidById: input.paidById,
        date: toDbDate(input.date),
        category: input.category,
        splitMethod: input.split.method,
      },
    })
    // Troca as partes inteiras: nenhuma parte antiga pode sobrar.
    await tx.expenseShare.deleteMany({ where: { expenseId } })
    await tx.expenseShare.createMany({
      data: shares.map((share) => ({ ...share, expenseId })),
    })
    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'EXPENSE_UPDATED',
        entityId: expenseId,
        payload: {
          before: {
            description: before.description,
            amountCents: before.amountCents,
          },
          after: {
            description: input.description,
            amountCents: input.amountCents,
          },
        },
      },
    })
  })
}

/** Exclusão lógica: a despesa some da lista e dos saldos, mas fica no histórico. */
export async function deleteExpense(
  groupId: string,
  expenseId: string,
  userId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await requireMembership(groupId, userId, tx)
    await lockGroup(tx, groupId)

    const active = await activeMemberIds(tx, groupId)
    const expense = await loadEditableExpense(tx, groupId, expenseId, active)

    await tx.expense.update({
      where: { id: expenseId },
      data: { deletedAt: new Date() },
    })
    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'EXPENSE_DELETED',
        entityId: expenseId,
        payload: {
          description: expense.description,
          amountCents: expense.amountCents,
        },
      },
    })
  })
}

export async function getExpense(
  groupId: string,
  expenseId: string,
  userId: string,
): Promise<ExpenseDetail> {
  await requireMembership(groupId, userId)
  if (!isUuid(expenseId)) throw new NotFoundError()

  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, groupId, deletedAt: null },
    include: {
      paidBy: { select: { name: true } },
      shares: {
        select: {
          userId: true,
          shareCents: true,
          percentBp: true,
          user: { select: { name: true } },
        },
      },
    },
  })
  if (!expense) throw new NotFoundError()

  const active = await activeMemberIds(prisma, groupId)
  const involved = [expense.paidById, ...expense.shares.map((s) => s.userId)]

  return {
    id: expense.id,
    description: expense.description,
    amountCents: expense.amountCents,
    paidById: expense.paidById,
    paidByName: expense.paidBy.name,
    date: fromDbDate(expense.date),
    category: expense.category,
    splitMethod: expense.splitMethod,
    shares: expense.shares.map(({ user, ...share }) => ({
      ...share,
      name: user.name,
    })),
    editable: involved.every((id) => active.has(id)),
  }
}

/**
 * Despesas da mais recente para a mais antiga (data, depois criação), 30 por página.
 * O cursor é o id da última despesa recebida; cursor inválido → primeira página.
 */
export async function listExpenses(
  groupId: string,
  userId: string,
  cursor?: string,
): Promise<{ items: ExpenseListItem[]; nextCursor: string | null }> {
  await requireMembership(groupId, userId)

  const where = { groupId, deletedAt: null }
  const validCursor =
    cursor && isUuid(cursor)
      ? await prisma.expense.findFirst({
          where: { ...where, id: cursor },
          select: { id: true },
        })
      : null

  const rows = await prisma.expense.findMany({
    where,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    take: EXPENSES_PAGE_SIZE + 1,
    ...(validCursor ? { cursor: { id: validCursor.id }, skip: 1 } : {}),
    include: {
      paidBy: { select: { id: true, name: true } },
      shares: { select: { userId: true, shareCents: true } },
    },
  })

  const active = await activeMemberIds(prisma, groupId)
  const page = rows.slice(0, EXPENSES_PAGE_SIZE)

  return {
    items: page.map((expense) => ({
      id: expense.id,
      description: expense.description,
      amountCents: expense.amountCents,
      date: fromDbDate(expense.date),
      category: expense.category,
      paidBy: expense.paidBy,
      myShareCents:
        expense.shares.find((s) => s.userId === userId)?.shareCents ?? 0,
      editable: [
        expense.paidById,
        ...expense.shares.map((s) => s.userId),
      ].every((id) => active.has(id)),
    })),
    nextCursor: rows.length > EXPENSES_PAGE_SIZE ? page.at(-1)!.id : null,
  }
}
