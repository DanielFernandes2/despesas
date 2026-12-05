import 'server-only'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '../db'
import { isUuid } from '../db-types'
import { ConflictError, NotFoundError } from '../errors'
import { lockGroup } from '../groups/lock'
import { requireMembership, requireOwner } from '../groups/membership'
import { generateInviteToken, hashInviteToken } from './token'

export const INVITE_TTL_DAYS = 7
/** Evita gerar links em massa: revogue um antigo para gerar outro. */
export const MAX_ACTIVE_INVITES = 10
const DAY_MS = 24 * 60 * 60 * 1000
/** Tokens reais têm 43 caracteres; qualquer coisa muito maior nem é consultada. */
const MAX_TOKEN_LENGTH = 100

export type InvitePreview =
  | {
      status: 'valid'
      groupId: string
      groupName: string
      memberCount: number
      inviterName: string
    }
  | { status: 'invalid' | 'expired' | 'revoked' }

export type ActiveInvite = {
  id: string
  createdAt: Date
  expiresAt: Date
  useCount: number
  createdByName: string
}

/**
 * Cria um link de convite. Qualquer membro pode convidar (como no Splitwise).
 * O token volta UMA vez, para montar o link; no banco fica só o hash.
 */
export async function createInvite(groupId: string, userId: string) {
  const token = generateInviteToken()
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * DAY_MS)

  await prisma.$transaction(async (tx) => {
    await requireMembership(groupId, userId, tx)
    // Trava o grupo para dois cliques simultâneos não passarem do limite juntos.
    await lockGroup(tx, groupId)
    const active = await tx.invite.count({
      where: { groupId, revokedAt: null, expiresAt: { gt: new Date() } },
    })
    if (active >= MAX_ACTIVE_INVITES)
      throw new ConflictError('TOO_MANY_INVITES')

    const invite = await tx.invite.create({
      data: {
        groupId,
        tokenHash: hashInviteToken(token),
        createdById: userId,
        expiresAt,
      },
    })
    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'INVITE_CREATED',
        entityId: invite.id,
        payload: { expiresAt: expiresAt.toISOString() },
      },
    })
  })

  return { token, expiresAt }
}

async function findInvite(token: string) {
  if (!token || token.length > MAX_TOKEN_LENGTH) return null
  return prisma.invite.findUnique({
    where: { tokenHash: hashInviteToken(token) },
    include: { group: true, createdBy: { select: { name: true } } },
  })
}

type FoundInvite = NonNullable<Awaited<ReturnType<typeof findInvite>>>

function inviteStatus(invite: FoundInvite | null): InvitePreview['status'] {
  if (!invite || invite.group.archivedAt) return 'invalid'
  if (invite.revokedAt) return 'revoked'
  if (invite.expiresAt.getTime() <= Date.now()) return 'expired'
  return 'valid'
}

/** O que a página /convite/[token] mostra antes de a pessoa aceitar. */
export async function getInvitePreview(token: string): Promise<InvitePreview> {
  const invite = await findInvite(token)
  const status = inviteStatus(invite)
  if (status !== 'valid' || !invite) return { status } as InvitePreview

  const memberCount = await prisma.groupMember.count({
    where: { groupId: invite.groupId, leftAt: null },
  })
  return {
    status: 'valid',
    groupId: invite.groupId,
    groupName: invite.group.name,
    memberCount,
    inviterName: invite.createdBy.name,
  }
}

/**
 * Aceita o convite. Idempotente: quem já é membro só é levado ao grupo;
 * quem tinha saído volta como MEMBER. Convite inválido → NotFoundError.
 */
export async function acceptInvite(
  token: string,
  userId: string,
): Promise<{ groupId: string }> {
  const invite = await findInvite(token)
  if (inviteStatus(invite) !== 'valid' || !invite) throw new NotFoundError()
  const { groupId } = invite

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.groupMember.findUnique({
        where: { groupId_userId: { groupId, userId } },
      })
      if (existing && !existing.leftAt) return // já é membro: nada a fazer

      if (existing) {
        await tx.groupMember.update({
          where: { id: existing.id },
          data: { leftAt: null, role: 'MEMBER', joinedAt: new Date() },
        })
      } else {
        await tx.groupMember.create({ data: { groupId, userId } })
      }

      await tx.invite.update({
        where: { id: invite.id },
        data: { useCount: { increment: 1 } },
      })
      await tx.activity.create({
        data: {
          groupId,
          actorId: userId,
          type: 'MEMBER_JOINED',
          entityId: invite.id,
          payload: {},
        },
      })
    })
  } catch (error) {
    // Dois cliques simultâneos: o segundo bate na UNIQUE (groupId, userId) — já é membro.
    const alreadyMember =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    if (!alreadyMember) throw error
  }

  return { groupId }
}

export async function listActiveInvites(
  groupId: string,
  userId: string,
): Promise<ActiveInvite[]> {
  await requireMembership(groupId, userId)

  const invites = await prisma.invite.findMany({
    where: { groupId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      createdAt: true,
      expiresAt: true,
      useCount: true,
      createdBy: { select: { name: true } },
    },
  })

  return invites.map(({ createdBy, ...invite }) => ({
    ...invite,
    createdByName: createdBy.name,
  }))
}

/** Só OWNER revoga. Convite de outro grupo (ou inexistente) → NotFoundError. */
export async function revokeInvite(
  groupId: string,
  inviteId: string,
  userId: string,
) {
  await prisma.$transaction(async (tx) => {
    await requireOwner(groupId, userId, tx)
    if (!isUuid(inviteId)) throw new NotFoundError()

    const { count } = await tx.invite.updateMany({
      where: { id: inviteId, groupId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    if (count === 0) throw new NotFoundError()

    await tx.activity.create({
      data: {
        groupId,
        actorId: userId,
        type: 'INVITE_REVOKED',
        entityId: inviteId,
        payload: {},
      },
    })
  })
}
