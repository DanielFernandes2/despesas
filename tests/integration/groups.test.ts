import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '@/server/db'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/errors'
import { getMemberBalanceCents } from '@/server/groups/balance'
import {
  createGroup,
  getGroupDetail,
  leaveGroup,
  listMyGroups,
  renameGroup,
} from '@/server/groups/groups'
import { requireMembership } from '@/server/groups/membership'
import {
  createTestExpense,
  createTestGroup,
  createTestPayment,
  createTestUser,
} from './factories'
import { resetDatabase } from './test-db'

beforeEach(() => resetDatabase(prisma))
afterAll(() => prisma.$disconnect())

describe('createGroup', () => {
  it('cria grupo, dono como OWNER e atividade GROUP_CREATED', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const group = await createGroup(ana.id, { name: 'Viagem a Paraty' })

    expect(group.name).toBe('Viagem a Paraty')
    expect(group.currency).toBe('BRL')
    const member = await prisma.groupMember.findFirstOrThrow({
      where: { groupId: group.id },
    })
    expect(member).toMatchObject({
      userId: ana.id,
      role: 'OWNER',
      leftAt: null,
    })
    const activity = await prisma.activity.findFirstOrThrow({
      where: { groupId: group.id },
    })
    expect(activity).toMatchObject({
      type: 'GROUP_CREATED',
      actorId: ana.id,
      payload: { name: 'Viagem a Paraty' },
    })
  })
})

describe('requireMembership', () => {
  it('não membro → NotFoundError', async () => {
    const ana = await createTestUser()
    const intrusa = await createTestUser()
    const group = await createTestGroup(ana.id)

    await expect(
      requireMembership(group.id, intrusa.id),
    ).rejects.toBeInstanceOf(NotFoundError)
  })

  it('id que não é UUID → NotFoundError (e não erro 500 do banco)', async () => {
    const ana = await createTestUser()
    await expect(requireMembership('abc', ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })

  it('grupo arquivado → NotFoundError', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)
    await prisma.group.update({
      where: { id: group.id },
      data: { archivedAt: new Date() },
    })

    await expect(requireMembership(group.id, ana.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })

  it('membro ativo → devolve grupo e participação', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)
    const result = await requireMembership(group.id, ana.id)
    expect(result.group.id).toBe(group.id)
    expect(result.member.role).toBe('OWNER')
  })
})

describe('listMyGroups e getGroupDetail', () => {
  it('lista só grupos ativos de que participo, com membros e meu saldo', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const bruno = await createTestUser({ name: 'Bruno' })
    const ativo = await createTestGroup(ana.id, {
      name: 'Casa',
      memberIds: [bruno.id],
    })
    const sai = await createTestGroup(ana.id, { name: 'Saí' })
    await prisma.groupMember.updateMany({
      where: { groupId: sai.id, userId: ana.id },
      data: { leftAt: new Date() },
    })
    const arquivado = await createTestGroup(ana.id, { name: 'Arquivado' })
    await prisma.group.update({
      where: { id: arquivado.id },
      data: { archivedAt: new Date() },
    })
    await createTestExpense({
      groupId: ativo.id,
      paidById: ana.id,
      amountCents: 10000,
      shares: { [ana.id]: 5000, [bruno.id]: 5000 },
    })

    const groups = await listMyGroups(ana.id)
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({
      id: ativo.id,
      name: 'Casa',
      memberCount: 2,
      myBalanceCents: 5000,
    })
    expect(groups[0]?.members.map((m) => m.name)).toEqual(['Ana', 'Bruno'])
  })

  it('detalhe traz membros ativos em ordem de entrada, com papel', async () => {
    const ana = await createTestUser({ name: 'Ana' })
    const bruno = await createTestUser({ name: 'Bruno' })
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })

    const detail = await getGroupDetail(group.id, bruno.id)
    expect(detail.members.map((m) => [m.name, m.role])).toEqual([
      ['Ana', 'OWNER'],
      ['Bruno', 'MEMBER'],
    ])
    expect(detail.myRole).toBe('MEMBER')
  })
})

describe('renameGroup', () => {
  it('MEMBER não renomeia → ForbiddenError', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })

    await expect(
      renameGroup(group.id, bruno.id, { name: 'Outro' }),
    ).rejects.toBeInstanceOf(ForbiddenError)
  })

  it('OWNER renomeia e registra GROUP_UPDATED com de/para', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id, { name: 'Casa' })

    await renameGroup(group.id, ana.id, { name: 'Casa nova' })

    expect(
      (await prisma.group.findUniqueOrThrow({ where: { id: group.id } })).name,
    ).toBe('Casa nova')
    const activity = await prisma.activity.findFirstOrThrow({
      where: { groupId: group.id, type: 'GROUP_UPDATED' },
    })
    expect(activity.payload).toEqual({ from: 'Casa', to: 'Casa nova' })
  })
})

describe('getMemberBalanceCents', () => {
  it('soma despesas pagas, partes e pagamentos, ignorando excluídos', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })
    await createTestExpense({
      groupId: group.id,
      paidById: ana.id,
      amountCents: 10000,
      shares: { [ana.id]: 5000, [bruno.id]: 5000 },
    })
    await createTestExpense({
      groupId: group.id,
      paidById: bruno.id,
      amountCents: 99999,
      shares: { [ana.id]: 99999 },
      deleted: true,
    })

    expect(await getMemberBalanceCents(group.id, ana.id)).toBe(5000)
    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(-5000)

    await createTestPayment({
      groupId: group.id,
      fromUserId: bruno.id,
      toUserId: ana.id,
      amountCents: 5000,
    })
    expect(await getMemberBalanceCents(group.id, ana.id)).toBe(0)
    expect(await getMemberBalanceCents(group.id, bruno.id)).toBe(0)
  })
})

describe('leaveGroup', () => {
  it('com saldo diferente de zero → ConflictError NONZERO_BALANCE', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })
    await createTestExpense({
      groupId: group.id,
      paidById: ana.id,
      amountCents: 1000,
      shares: { [bruno.id]: 1000 },
    })

    await expect(leaveGroup(group.id, bruno.id)).rejects.toMatchObject({
      constructor: ConflictError,
      code: 'NONZERO_BALANCE',
    })
  })

  it('com saldo zero → sai, registra MEMBER_LEFT e perde o acesso', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const group = await createTestGroup(ana.id, { memberIds: [bruno.id] })

    await leaveGroup(group.id, bruno.id)

    const member = await prisma.groupMember.findFirstOrThrow({
      where: { groupId: group.id, userId: bruno.id },
    })
    expect(member.leftAt).not.toBeNull()
    expect(
      await prisma.activity.count({
        where: { groupId: group.id, type: 'MEMBER_LEFT', actorId: bruno.id },
      }),
    ).toBe(1)
    await expect(requireMembership(group.id, bruno.id)).rejects.toBeInstanceOf(
      NotFoundError,
    )
  })

  it('último OWNER sai → membro ativo mais antigo vira OWNER', async () => {
    const ana = await createTestUser()
    const bruno = await createTestUser()
    const carla = await createTestUser()
    const group = await createTestGroup(ana.id, {
      memberIds: [bruno.id, carla.id],
    })

    await leaveGroup(group.id, ana.id)

    const roles = await prisma.groupMember.findMany({
      where: { groupId: group.id, leftAt: null },
      orderBy: { joinedAt: 'asc' },
      select: { userId: true, role: true },
    })
    expect(roles).toEqual([
      { userId: bruno.id, role: 'OWNER' },
      { userId: carla.id, role: 'MEMBER' },
    ])
  })

  it('último membro sai → grupo arquivado', async () => {
    const ana = await createTestUser()
    const group = await createTestGroup(ana.id)

    await leaveGroup(group.id, ana.id)

    const stored = await prisma.group.findUniqueOrThrow({
      where: { id: group.id },
    })
    expect(stored.archivedAt).not.toBeNull()
  })
})
