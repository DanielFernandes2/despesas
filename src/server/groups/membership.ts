import 'server-only'
import { prisma } from '../db'
import { isUuid, type Db } from '../db-types'
import { ForbiddenError, NotFoundError } from '../errors'

/**
 * Porta de entrada de TODA leitura/escrita de grupo: só membros ativos de grupos
 * não arquivados passam. Qualquer outro caso vira NotFound (→ 404), para não revelar
 * a existência de grupos alheios.
 */
export async function requireMembership(
  groupId: string,
  userId: string,
  db: Db = prisma,
) {
  if (!isUuid(groupId)) throw new NotFoundError()

  const member = await db.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    include: { group: true },
  })

  if (!member || member.leftAt || member.group.archivedAt) {
    throw new NotFoundError()
  }

  const { group, ...membership } = member
  return { group, member: membership }
}

/** Como requireMembership, mas exige papel OWNER. */
export async function requireOwner(
  groupId: string,
  userId: string,
  db: Db = prisma,
) {
  const result = await requireMembership(groupId, userId, db)
  if (result.member.role !== 'OWNER') throw new ForbiddenError()
  return result
}
