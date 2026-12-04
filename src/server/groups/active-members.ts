import 'server-only'
import { prisma } from '../db'
import type { Db } from '../db-types'

/** Ids dos membros ativos (não saíram) do grupo. */
export async function activeMemberIds(
  groupId: string,
  db: Db = prisma,
): Promise<Set<string>> {
  const members = await db.groupMember.findMany({
    where: { groupId, leftAt: null },
    select: { userId: true },
  })
  return new Set(members.map((m) => m.userId))
}
