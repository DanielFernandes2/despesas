import 'server-only'
import { simplifyDebts, type Transfer } from '@/domain/simplify-debts'
import { prisma } from '../db'
import { requireMembership } from '../groups/membership'

export type MemberBalance = {
  id: string
  name: string
  image: string | null
  /** Positivo: tem a receber. Negativo: deve. */
  cents: number
  active: boolean
}

export type NamedTransfer = Transfer & { fromName: string; toName: string }

/**
 * Saldo de cada pessoa no grupo + a menor lista de transferências para quitar tudo.
 *
 * Uma consulta agregada: cada linha do UNION ALL é um "movimento" (+ pagou despesa,
 * − sua parte, + enviou pagamento, − recebeu pagamento); o GROUP BY soma por pessoa.
 * O banco faz a soma; o domínio (simplifyDebts) decide as transferências.
 */
export async function getGroupBalances(
  groupId: string,
  userId: string,
): Promise<{ members: MemberBalance[]; transfers: NamedTransfer[] }> {
  await requireMembership(groupId, userId)

  const rows = await prisma.$queryRaw<{ userId: string; cents: bigint }[]>`
    SELECT movement."userId", SUM(movement.delta)::bigint AS cents
    FROM (
      SELECT e."paidById" AS "userId", e."amountCents" AS delta
        FROM expenses e
       WHERE e."groupId" = ${groupId}::uuid AND e."deletedAt" IS NULL
      UNION ALL
      SELECT s."userId", -s."shareCents"
        FROM expense_shares s JOIN expenses e ON e.id = s."expenseId"
       WHERE e."groupId" = ${groupId}::uuid AND e."deletedAt" IS NULL
      UNION ALL
      SELECT p."fromUserId", p."amountCents"
        FROM payments p
       WHERE p."groupId" = ${groupId}::uuid AND p."deletedAt" IS NULL
      UNION ALL
      SELECT p."toUserId", -p."amountCents"
        FROM payments p
       WHERE p."groupId" = ${groupId}::uuid AND p."deletedAt" IS NULL
    ) AS movement
    GROUP BY movement."userId"
  `
  const balanceOf = new Map(rows.map((row) => [row.userId, Number(row.cents)]))

  const activeMembers = await prisma.groupMember.findMany({
    where: { groupId, leftAt: null },
    include: { user: { select: { id: true, name: true, image: true } } },
  })
  const activeIds = new Set(activeMembers.map((m) => m.userId))

  // Quem saiu só aparece se tiver saldo ≠ 0 — o que as regras impedem; é defensivo.
  const formerIds = [...balanceOf]
    .filter(([id, cents]) => !activeIds.has(id) && cents !== 0)
    .map(([id]) => id)
  const formerUsers = formerIds.length
    ? await prisma.user.findMany({
        where: { id: { in: formerIds } },
        select: { id: true, name: true, image: true },
      })
    : []

  const members: MemberBalance[] = [
    ...activeMembers.map((m) => ({ ...m.user, active: true })),
    ...formerUsers.map((u) => ({ ...u, active: false })),
  ]
    .map((user) => ({ ...user, cents: balanceOf.get(user.id) ?? 0 }))
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name, 'pt-BR'))

  // simplifyDebts lança erro se a soma não fechar em zero: dado inconsistente é bug, não
  // algo para esconder da pessoa com um número errado.
  const names = new Map(members.map((m) => [m.id, m.name]))
  const transfers = simplifyDebts(
    members.map((m) => ({ userId: m.id, cents: m.cents })),
  ).map((t) => ({
    ...t,
    fromName: names.get(t.fromUserId) ?? '',
    toName: names.get(t.toUserId) ?? '',
  }))

  return { members, transfers }
}

/**
 * Saldo da pessoa em cada grupo, numa única consulta (antes era uma por grupo — N+1).
 * Grupos sem movimento não aparecem no mapa (saldo 0).
 */
export async function getMyBalancesByGroup(
  userId: string,
): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<{ groupId: string; cents: bigint }[]>`
    SELECT movement."groupId", SUM(movement.delta)::bigint AS cents
    FROM (
      SELECT e."groupId", e."amountCents" AS delta
        FROM expenses e
       WHERE e."paidById" = ${userId} AND e."deletedAt" IS NULL
      UNION ALL
      SELECT e."groupId", -s."shareCents"
        FROM expense_shares s JOIN expenses e ON e.id = s."expenseId"
       WHERE s."userId" = ${userId} AND e."deletedAt" IS NULL
      UNION ALL
      SELECT p."groupId", p."amountCents"
        FROM payments p
       WHERE p."fromUserId" = ${userId} AND p."deletedAt" IS NULL
      UNION ALL
      SELECT p."groupId", -p."amountCents"
        FROM payments p
       WHERE p."toUserId" = ${userId} AND p."deletedAt" IS NULL
    ) AS movement
    GROUP BY movement."groupId"
  `
  return new Map(rows.map((row) => [row.groupId, Number(row.cents)]))
}
