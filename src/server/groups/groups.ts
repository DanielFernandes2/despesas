import 'server-only'
import type { GroupRole } from '@/generated/prisma/client'
import { prisma } from '../db'
import { ConflictError } from '../errors'
import { getMyBalancesByGroup } from '../balances/balances'
import { getMemberBalanceCents } from './balance'
import { lockGroup } from './lock'
import { requireMembership, requireOwner } from './membership'

export type MemberPreview = { id: string; name: string; image: string | null }

export type GroupSummary = {
  id: string
  name: string
  currency: string
  memberCount: number
  /** Até 5 membros, em ordem de entrada, para os avatares do cartão. */
  members: MemberPreview[]
  myBalanceCents: number
}

export type GroupDetail = {
  id: string
  name: string
  currency: string
  myRole: GroupRole
  members: (MemberPreview & { role: GroupRole })[]
}

const activeMember = { leftAt: null } as const
const userPreview = { select: { id: true, name: true, image: true } } as const

export async function createGroup(userId: string, input: { name: string }) {
  return prisma.$transaction(async (tx) => {
    const group = await tx.group.create({ data: { name: input.name } })
    await tx.groupMember.create({
      data: { groupId: group.id, userId, role: 'OWNER' },
    })
    await tx.activity.create({
      data: {
        groupId: group.id,
        actorId: userId,
        type: 'GROUP_CREATED',
        payload: { name: group.name },
      },
    })
    return group
  })
}

export async function listMyGroups(userId: string): Promise<GroupSummary[]> {
  const groups = await prisma.group.findMany({
    where: {
      archivedAt: null,
      members: { some: { userId, ...activeMember } },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      members: {
        where: activeMember,
        orderBy: { joinedAt: 'asc' },
        include: { user: userPreview },
      },
    },
  })

  // Saldos de todos os grupos numa única consulta (evita uma consulta por grupo).
  const balances = await getMyBalancesByGroup(userId)

  return groups.map((group) => ({
    id: group.id,
    name: group.name,
    currency: group.currency,
    memberCount: group.members.length,
    members: group.members.slice(0, 5).map((m) => m.user),
    myBalanceCents: balances.get(group.id) ?? 0,
  }))
}

export async function getGroupDetail(
  groupId: string,
  userId: string,
): Promise<GroupDetail> {
  const { group, member } = await requireMembership(groupId, userId)

  const members = await prisma.groupMember.findMany({
    where: { groupId, ...activeMember },
    orderBy: { joinedAt: 'asc' },
    include: { user: userPreview },
  })

  return {
    id: group.id,
    name: group.name,
    currency: group.currency,
    myRole: member.role,
    members: members.map((m) => ({ ...m.user, role: m.role })),
  }
}

export async function renameGroup(
  groupId: string,
  userId: string,
  input: { name: string },
) {
  return prisma.$transaction(async (tx) => {
    const { group } = await requireOwner(groupId, userId, tx)
    if (group.name === input.name) return group

    const updated = await tx.group.update({
      where: { id: groupId },
      data: { name: input.name },
    })
    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'GROUP_UPDATED',
        payload: { from: group.name, to: input.name },
      },
    })
    return updated
  })
}

/**
 * Sair do grupo: só com saldo zero. A participação fica registrada (leftAt), pois
 * despesas antigas apontam para a pessoa. Se sair o último OWNER, o membro mais
 * antigo assume; se não sobrar ninguém, o grupo é arquivado.
 */
export async function leaveGroup(groupId: string, userId: string) {
  await prisma.$transaction(async (tx) => {
    const { member } = await requireMembership(groupId, userId, tx)
    // Mesma trava das despesas: ninguém cria despesa com esta pessoa enquanto ela sai.
    await lockGroup(tx, groupId)

    const balance = await getMemberBalanceCents(groupId, userId, tx)
    if (balance !== 0) {
      throw new ConflictError('NONZERO_BALANCE')
    }

    await tx.groupMember.update({
      where: { id: member.id },
      data: { leftAt: new Date() },
    })

    const remaining = await tx.groupMember.findMany({
      where: { groupId, ...activeMember },
      orderBy: { joinedAt: 'asc' },
    })

    if (remaining.length === 0) {
      await tx.group.update({
        where: { id: groupId },
        data: { archivedAt: new Date() },
      })
    } else if (
      member.role === 'OWNER' &&
      !remaining.some((m) => m.role === 'OWNER')
    ) {
      const [oldest] = remaining
      if (oldest) {
        await tx.groupMember.update({
          where: { id: oldest.id },
          data: { role: 'OWNER' },
        })
      }
    }

    await tx.activity.create({
      data: { groupId, actorId: userId, type: 'MEMBER_LEFT', payload: {} },
    })
  })
}
