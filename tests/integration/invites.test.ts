import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '@/server/db'
import { ForbiddenError, NotFoundError } from '@/server/errors'
import {
  acceptInvite,
  createInvite,
  getInvitePreview,
  INVITE_TTL_DAYS,
  MAX_ACTIVE_INVITES,
  listActiveInvites,
  revokeInvite,
} from '@/server/invites/invites'
import { hashInviteToken } from '@/server/invites/token'
import { createTestGroup, createTestUser } from './factories'
import { resetDatabase } from './test-db'

beforeEach(() => resetDatabase(prisma))
afterAll(() => prisma.$disconnect())

const DAY = 24 * 60 * 60 * 1000

describe('createInvite', () => {
  it('grava só o hash do token, com validade de 7 dias e atividade', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)

    const before = Date.now()
    const { token, expiresAt } = await createInvite(group.id, ana.id)

    const row = await prisma.invite.findFirstOrThrow({
      where: { groupId: group.id },
    })
    expect(row.tokenHash).toBe(hashInviteToken(token))
    expect(JSON.stringify(row)).not.toContain(token)
    expect(expiresAt.getTime() - before).toBeGreaterThanOrEqual(
      INVITE_TTL_DAYS * DAY - 1000,
    )
    expect(expiresAt.getTime() - before).toBeLessThanOrEqual(
      INVITE_TTL_DAYS * DAY + 1000,
    )
    expect(
      await prisma.activity.count({
        where: { groupId: group.id, type: 'INVITE_CREATED' },
      }),
    ).toBe(1)
  })

  it('quem não é membro não cria convite', async () => {
    const ana = await createTestUser()
    const intrusa = await createTestUser()
    const group = await createTestGroup(ana.id)

    await expect(createInvite(group.id, intrusa.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })
})

describe('limite de convites ativos', () => {
  it(`com ${MAX_ACTIVE_INVITES} links ativos o próximo é recusado; revogar um libera`, async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)
    for (let i = 0; i < MAX_ACTIVE_INVITES; i++) {
      await createInvite(group.id, ana.id)
    }

    await expect(createInvite(group.id, ana.id)).rejects.toMatchObject({
      code: 'TOO_MANY_INVITES',
    })

    const [oldest] = await listActiveInvites(group.id, ana.id)
    await revokeInvite(group.id, oldest!.id, ana.id)
    await expect(createInvite(group.id, ana.id)).resolves.toHaveProperty(
      'token',
    )
  })

  it('links vencidos não contam para o limite', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)
    for (let i = 0; i < MAX_ACTIVE_INVITES; i++) {
      await createInvite(group.id, ana.id)
    }
    await prisma.invite.updateMany({
      where: { groupId: group.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    await expect(createInvite(group.id, ana.id)).resolves.toHaveProperty(
      'token',
    )
  })
})

describe('getInvitePreview', () => {
  it('convite válido mostra grupo, quantidade de pessoas e quem convidou', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, {
      name: 'Viagem',
      memberIds: [bruno.id],
    })
    const { token } = await createInvite(group.id, ana.id)

    expect(await getInvitePreview(token)).toEqual({
      status: 'valid',
      groupId: group.id,
      groupName: 'Viagem',
      memberCount: 2,
      inviterName: 'Ana',
    })
  })

  it.each(['', 'xyz', 'a'.repeat(500)])(
    'token inexistente %#→ invalid',
    async (token) => {
      expect(await getInvitePreview(token)).toEqual({ status: 'invalid' })
    },
  )

  it('vencido → expired; revogado → revoked; grupo arquivado → invalid', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)

    const vencido = await createInvite(group.id, ana.id)
    await prisma.invite.updateMany({
      where: { tokenHash: hashInviteToken(vencido.token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    expect(await getInvitePreview(vencido.token)).toEqual({ status: 'expired' })

    const revogado = await createInvite(group.id, ana.id)
    await prisma.invite.updateMany({
      where: { tokenHash: hashInviteToken(revogado.token) },
      data: { revokedAt: new Date() },
    })
    expect(await getInvitePreview(revogado.token)).toEqual({
      status: 'revoked',
    })

    const ativo = await createInvite(group.id, ana.id)
    await prisma.group.update({
      where: { id: group.id },
      data: { archivedAt: new Date() },
    })
    expect(await getInvitePreview(ativo.token)).toEqual({ status: 'invalid' })
  })
})

describe('acceptInvite', () => {
  it('adiciona membro, conta o uso e registra MEMBER_JOINED', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id)
    const { token } = await createInvite(group.id, ana.id)

    expect(await acceptInvite(token, bruno.id)).toEqual({ groupId: group.id })

    const member = await prisma.groupMember.findFirstOrThrow({
      where: { groupId: group.id, userId: bruno.id },
    })
    expect(member).toMatchObject({ role: 'MEMBER', leftAt: null })
    const invite = await prisma.invite.findFirstOrThrow({
      where: { groupId: group.id },
    })
    expect(invite.useCount).toBe(1)
    expect(
      await prisma.activity.count({
        where: { groupId: group.id, type: 'MEMBER_JOINED', actorId: bruno.id },
      }),
    ).toBe(1)
  })

  it('quem já é membro aceita de novo sem duplicar nem contar uso', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })
    const { token } = await createInvite(group.id, ana.id)

    expect(await acceptInvite(token, bruno.id)).toEqual({ groupId: group.id })

    expect(
      await prisma.groupMember.count({
        where: { groupId: group.id, userId: bruno.id },
      }),
    ).toBe(1)
    const invite = await prisma.invite.findFirstOrThrow({
      where: { groupId: group.id },
    })
    expect(invite.useCount).toBe(0)
  })

  it('quem saiu volta a ser membro ativo, como MEMBER', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })
    await prisma.groupMember.updateMany({
      where: { groupId: group.id, userId: bruno.id },
      data: { leftAt: new Date(), role: 'OWNER' },
    })
    const { token } = await createInvite(group.id, ana.id)

    await acceptInvite(token, bruno.id)

    const member = await prisma.groupMember.findFirstOrThrow({
      where: { groupId: group.id, userId: bruno.id },
    })
    expect(member).toMatchObject({ leftAt: null, role: 'MEMBER' })
  })

  it('convite vencido ou revogado não é aceito', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id)
    const { token } = await createInvite(group.id, ana.id)
    await prisma.invite.updateMany({
      where: { groupId: group.id },
      data: { revokedAt: new Date() },
    })

    await expect(acceptInvite(token, bruno.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })
})

describe('listActiveInvites e revokeInvite', () => {
  it('lista só convites ativos, sem expor o token', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const group = await createTestGroup(ana.id)
    await createInvite(group.id, ana.id)
    const revogado = await createInvite(group.id, ana.id)
    await prisma.invite.updateMany({
      where: { tokenHash: hashInviteToken(revogado.token) },
      data: { revokedAt: new Date() },
    })

    const invites = await listActiveInvites(group.id, ana.id)
    expect(invites).toHaveLength(1)
    expect(invites[0]).toMatchObject({ createdByName: 'Ana', useCount: 0 })
    expect(Object.keys(invites[0] ?? {})).not.toContain('tokenHash')
  })

  it('MEMBER não revoga → ForbiddenError; OWNER revoga com atividade', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })
    await createInvite(group.id, bruno.id)
    const [invite] = await listActiveInvites(group.id, ana.id)
    if (!invite) throw new Error('convite esperado')

    await expect(
      revokeInvite(group.id, invite.id, bruno.id),
    ).rejects.toBeInstanceOf(ForbiddenError)

    await revokeInvite(group.id, invite.id, ana.id)
    expect(await listActiveInvites(group.id, ana.id)).toHaveLength(0)
    expect(
      await prisma.activity.count({
        where: { groupId: group.id, type: 'INVITE_REVOKED' },
      }),
    ).toBe(1)
  })

  it('revogar convite de outro grupo → NotFoundError', async () => {
    const ana = await createTestUser()
    const grupoA = await createTestGroup(ana.id)
    const grupoB = await createTestGroup(ana.id)
    await createInvite(grupoB.id, ana.id)
    const [deB] = await listActiveInvites(grupoB.id, ana.id)
    if (!deB) throw new Error('convite esperado')

    await expect(
      revokeInvite(grupoA.id, deB.id, ana.id),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})
