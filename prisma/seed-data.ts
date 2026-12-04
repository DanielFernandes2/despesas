import { randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { computeShares, type SplitInput } from '../src/domain/split'
import type {
  ActivityType,
  ExpenseCategory,
  PrismaClient,
} from '../src/generated/prisma/client'

/** Pessoas fictícias da demonstração (e-mails no domínio reservado exemplo.com). */
export const DEMO_USERS = [
  { key: 'ana', name: 'Ana Souza', email: 'ana@exemplo.com' },
  { key: 'bruno', name: 'Bruno Lima', email: 'bruno@exemplo.com' },
  { key: 'carla', name: 'Carla Dias', email: 'carla@exemplo.com' },
  { key: 'davi', name: 'Davi Rocha', email: 'davi@exemplo.com' },
  { key: 'elis', name: 'Elis Martins', email: 'elis@exemplo.com' },
] as const

type Key = (typeof DEMO_USERS)[number]['key']

/**
 * Cria a demonstração: 3 grupos, ~6 meses de despesas, pagamentos e histórico.
 * As partes vêm de `computeShares` (as mesmas regras do app), então todo invariante
 * vale: partes somam o total e os saldos de cada grupo fecham em zero.
 * Datas são relativas a `today` ('YYYY-MM-DD') para o resumo sempre ter dados recentes.
 */
export async function seedDatabase(
  prisma: PrismaClient,
  options: { today: string; password: string },
) {
  const todayMs = Date.parse(`${options.today}T00:00:00Z`)
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  const daysAgo = (n: number) => iso(todayMs - n * 86_400_000)
  /** Dia `day` do mês de `monthsAgo` meses atrás (ou null se ainda não chegou). */
  const monthDay = (monthsAgo: number, day: number) => {
    const t = new Date(todayMs)
    const date = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - monthsAgo, day)
    return date > todayMs ? null : iso(date)
  }
  // Horário de cada evento: noite do dia (Brasília), alguns segundos de diferença para
  // o histórico ter uma ordem estável.
  let tick = 0
  const at = (isoDate: string) =>
    new Date(Date.parse(`${isoDate}T20:00:00-03:00`) + tick++ * 1000)

  const counts = { users: 0, groups: 0, expenses: 0, payments: 0 }
  const ids = {} as Record<Key, string>

  // ─── pessoas (senha com o mesmo hash do Better Auth) ─────────────────────
  const passwordHash = await hashPassword(options.password)
  for (const person of DEMO_USERS) {
    const id = randomUUID()
    ids[person.key] = id
    await prisma.user.create({
      data: {
        id,
        name: person.name,
        email: person.email,
        accounts: {
          create: {
            id: randomUUID(),
            accountId: id,
            providerId: 'credential',
            password: passwordHash,
          },
        },
      },
    })
    counts.users++
  }

  const activity = (
    groupId: string,
    actor: Key,
    type: ActivityType,
    when: Date,
    payload: object,
    entityId?: string,
  ) =>
    prisma.activity.create({
      data: {
        groupId,
        actorId: ids[actor],
        type,
        entityId,
        payload,
        createdAt: when,
      },
    })

  async function group(
    name: string,
    owner: Key,
    members: Key[],
    createdOn: string,
  ) {
    const created = at(createdOn)
    const g = await prisma.group.create({ data: { name, createdAt: created } })
    await prisma.groupMember.create({
      data: {
        groupId: g.id,
        userId: ids[owner],
        role: 'OWNER',
        joinedAt: created,
      },
    })
    await activity(g.id, owner, 'GROUP_CREATED', created, { name })
    for (const member of members) {
      const joined = at(createdOn)
      await prisma.groupMember.create({
        data: { groupId: g.id, userId: ids[member], joinedAt: joined },
      })
      await activity(g.id, member, 'MEMBER_JOINED', joined, {})
    }
    counts.groups++
    return g.id
  }

  const equal = (...keys: Key[]): SplitInput => ({
    method: 'EQUAL',
    participantIds: keys.map((k) => ids[k]),
  })
  const exact = (shares: Partial<Record<Key, number>>): SplitInput => ({
    method: 'EXACT',
    shares: Object.entries(shares).map(([k, cents]) => ({
      userId: ids[k as Key],
      cents: cents!,
    })),
  })
  const percent = (shares: Partial<Record<Key, number>>): SplitInput => ({
    method: 'PERCENT',
    shares: Object.entries(shares).map(([k, basisPoints]) => ({
      userId: ids[k as Key],
      basisPoints: basisPoints!,
    })),
  })

  async function expense(
    groupId: string,
    input: {
      description: string
      cents: number
      paidBy: Key
      date: string | null
      category: ExpenseCategory
      split: SplitInput
      /** Simula uma edição: o valor original registrado antes de corrigir. */
      editedFromCents?: number
      deleted?: boolean
    },
  ) {
    if (!input.date) return // dia ainda não chegou neste mês
    const shares = computeShares(input.cents, input.split)
    if (!shares.ok) {
      throw new Error(
        `Seed inválido em "${input.description}": ${shares.error.code}`,
      )
    }
    const when = at(input.date)
    const created = await prisma.expense.create({
      data: {
        groupId,
        description: input.description,
        amountCents: input.cents,
        paidById: ids[input.paidBy],
        createdById: ids[input.paidBy],
        date: new Date(`${input.date}T00:00:00Z`),
        category: input.category,
        splitMethod: input.split.method,
        createdAt: when,
        deletedAt: input.deleted ? at(input.date) : null,
        shares: { create: shares.value },
      },
    })
    const first = input.editedFromCents ?? input.cents
    await activity(
      groupId,
      input.paidBy,
      'EXPENSE_CREATED',
      when,
      {
        description: input.description,
        amountCents: first,
      },
      created.id,
    )
    if (input.editedFromCents !== undefined) {
      await activity(
        groupId,
        input.paidBy,
        'EXPENSE_UPDATED',
        at(input.date),
        {
          before: { description: input.description, amountCents: first },
          after: { description: input.description, amountCents: input.cents },
        },
        created.id,
      )
    }
    if (input.deleted) {
      await activity(
        groupId,
        input.paidBy,
        'EXPENSE_DELETED',
        at(input.date),
        {
          description: input.description,
          amountCents: input.cents,
        },
        created.id,
      )
    } else {
      counts.expenses++
    }
  }

  async function payment(
    groupId: string,
    from: Key,
    to: Key,
    cents: number,
    date: string | null,
    note: string | null = null,
  ) {
    if (!date) return
    const when = at(date)
    const created = await prisma.payment.create({
      data: {
        groupId,
        fromUserId: ids[from],
        toUserId: ids[to],
        amountCents: cents,
        date: new Date(`${date}T00:00:00Z`),
        note,
        createdById: ids[from],
        createdAt: when,
      },
    })
    await activity(
      groupId,
      from,
      'PAYMENT_CREATED',
      when,
      {
        fromUserId: ids[from],
        toUserId: ids[to],
        amountCents: cents,
      },
      created.id,
    )
    counts.payments++
  }

  // ─── Apartamento 302: aluguel, contas e mercado de ~6 meses ──────────────
  const apto = await group(
    'Apartamento 302',
    'ana',
    ['bruno', 'carla'],
    daysAgo(185),
  )
  await activity(apto, 'ana', 'INVITE_CREATED', at(daysAgo(185)), {})
  const luz = [21890, 24310, 19870, 26540, 23120, 20950]
  const mercado = [38750, 41220, 35610, 44980, 39330, 42760]
  for (let m = 5; m >= 0; m--) {
    const casa = equal('ana', 'bruno', 'carla')
    await expense(apto, {
      description: 'Aluguel',
      cents: 360000,
      paidBy: 'ana',
      date: monthDay(m, 5),
      category: 'HOUSING',
      split: casa,
    })
    await expense(apto, {
      description: 'Mercado do mês',
      cents: mercado[m]!,
      paidBy: m % 2 ? 'carla' : 'ana',
      date: monthDay(m, 8),
      category: 'GROCERIES',
      split: casa,
    })
    await expense(apto, {
      description: 'Conta de luz',
      cents: luz[m]!,
      paidBy: 'bruno',
      date: monthDay(m, 10),
      category: 'UTILITIES',
      split: casa,
    })
    await expense(apto, {
      description: 'Internet',
      cents: 11990,
      paidBy: 'carla',
      date: monthDay(m, 12),
      category: 'UTILITIES',
      split: casa,
    })
    await expense(apto, {
      description: 'Feira',
      cents: 9000 + m * 735,
      paidBy: 'bruno',
      date: monthDay(m, 22),
      category: 'GROCERIES',
      split: casa,
    })
    // Bruno e Carla acertam a parte do aluguel com a Ana; no mês mais recente a Carla ainda não pagou.
    await payment(
      apto,
      'bruno',
      'ana',
      120000,
      monthDay(m, 6),
      'Pix do aluguel',
    )
    if (m >= 2)
      await payment(
        apto,
        'carla',
        'ana',
        120000,
        monthDay(m, 7),
        'Pix do aluguel',
      )
  }
  await expense(apto, {
    description: 'Faxina',
    cents: 18000,
    paidBy: 'ana',
    date: monthDay(2, 15),
    category: 'HOUSING',
    split: exact({ ana: 9000, bruno: 4500, carla: 4500 }),
  })
  await expense(apto, {
    description: 'Conserto do chuveiro',
    cents: 18500,
    editedFromCents: 15000,
    paidBy: 'carla',
    date: monthDay(3, 18),
    category: 'HOUSING',
    split: equal('ana', 'bruno', 'carla'),
  })
  await expense(apto, {
    description: 'Pizza (lançada duas vezes)',
    cents: 8990,
    deleted: true,
    paidBy: 'bruno',
    date: monthDay(1, 20),
    category: 'FOOD',
    split: equal('ana', 'bruno', 'carla'),
  })

  // ─── Viagem a Paraty: um fim de semana há ~2 meses ───────────────────────
  const viagem = await group(
    'Viagem a Paraty',
    'davi',
    ['ana', 'bruno', 'elis'],
    daysAgo(70),
  )
  const todos = equal('davi', 'ana', 'bruno', 'elis')
  await expense(viagem, {
    description: 'Pousada (2 noites)',
    cents: 240000,
    paidBy: 'davi',
    date: daysAgo(60),
    category: 'TRAVEL',
    split: todos,
  })
  await expense(viagem, {
    description: 'Gasolina e pedágio',
    cents: 38000,
    paidBy: 'elis',
    date: daysAgo(60),
    category: 'TRANSPORT',
    split: todos,
  })
  await expense(viagem, {
    description: 'Jantar no centro histórico',
    cents: 41230,
    paidBy: 'bruno',
    date: daysAgo(59),
    category: 'FOOD',
    split: todos,
  })
  await expense(viagem, {
    description: 'Passeio de barco',
    cents: 60000,
    paidBy: 'davi',
    date: daysAgo(58),
    category: 'ENTERTAINMENT',
    split: percent({ davi: 4000, ana: 2000, bruno: 2000, elis: 2000 }),
  })
  await expense(viagem, {
    description: 'Mercado da pousada',
    cents: 21075,
    paidBy: 'ana',
    date: daysAgo(58),
    category: 'GROCERIES',
    split: exact({ ana: 5000, bruno: 5025, davi: 5025, elis: 6025 }),
  })
  await payment(viagem, 'elis', 'davi', 50000, daysAgo(50))
  await payment(viagem, 'ana', 'davi', 30000, daysAgo(45), 'Parte da pousada')

  // ─── Futebol de quinta: quadra toda semana ───────────────────────────────
  const futebol = await group(
    'Futebol de quinta',
    'carla',
    ['davi', 'elis', 'bruno'],
    daysAgo(70),
  )
  const time = equal('carla', 'davi', 'elis', 'bruno')
  for (let week = 9; week >= 0; week--) {
    await expense(futebol, {
      description: 'Aluguel da quadra',
      cents: 24000,
      paidBy: 'carla',
      date: daysAgo(week * 7 + 1),
      category: 'ENTERTAINMENT',
      split: time,
    })
    if (week % 3 === 0) {
      await expense(futebol, {
        description: 'Isotônicos',
        cents: 4590,
        paidBy: 'davi',
        date: daysAgo(week * 7 + 1),
        category: 'FOOD',
        split: time,
      })
    }
  }
  await payment(futebol, 'davi', 'carla', 18000, daysAgo(30))
  await payment(futebol, 'elis', 'carla', 12000, daysAgo(15))

  return counts
}
