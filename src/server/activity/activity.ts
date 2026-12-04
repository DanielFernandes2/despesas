import 'server-only'
import { describeActivity, type TextPart } from '@/domain/activity-text'
import type { ActivityType } from '@/generated/prisma/client'
import { prisma } from '../db'
import { isUuid } from '../db-types'
import { requireMembership } from '../groups/membership'

export const ACTIVITY_PAGE_SIZE = 20

export type ActivityItem = {
  id: string
  type: ActivityType
  actor: { id: string; name: string; image: string | null }
  createdAt: Date
  parts: TextPart[]
}

/** Ids de pessoas citadas no payload (ex.: quem pagou e quem recebeu). */
function mentionedIds(payload: unknown): string[] {
  if (typeof payload !== 'object' || payload === null) return []
  const p = payload as Record<string, unknown>
  return [p.fromUserId, p.toUserId].filter(
    (v): v is string => typeof v === 'string',
  )
}

/** Histórico do grupo, mais recente primeiro, 20 por página (cursor = id da última). */
export async function listActivity(
  groupId: string,
  userId: string,
  cursor?: string,
): Promise<{ items: ActivityItem[]; nextCursor: string | null }> {
  await requireMembership(groupId, userId)

  const validCursor =
    cursor && isUuid(cursor)
      ? await prisma.activity.findFirst({
          where: { id: cursor, groupId },
          select: { id: true },
        })
      : null

  const rows = await prisma.activity.findMany({
    where: { groupId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: ACTIVITY_PAGE_SIZE + 1,
    ...(validCursor ? { cursor: { id: validCursor.id }, skip: 1 } : {}),
    include: { actor: { select: { id: true, name: true, image: true } } },
  })
  const page = rows.slice(0, ACTIVITY_PAGE_SIZE)

  // Nomes de todos os citados numa consulta só (não uma por atividade).
  const ids = new Set(
    page.flatMap((a) => [a.actorId, ...mentionedIds(a.payload)]),
  )
  const users = await prisma.user.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, name: true },
  })
  const names = new Map(users.map((u) => [u.id, u.name]))

  return {
    items: page.map((activity) => ({
      id: activity.id,
      type: activity.type,
      actor: activity.actor,
      createdAt: activity.createdAt,
      parts: describeActivity(activity, names, userId),
    })),
    nextCursor: rows.length > ACTIVITY_PAGE_SIZE ? page.at(-1)!.id : null,
  }
}
