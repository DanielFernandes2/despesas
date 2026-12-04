import { formatMoney } from '@/lib/format-money'

/** Pedaço de frase; `strong` vira negrito na tela (sem HTML cru). */
export type TextPart = { text: string; strong?: boolean }

export type ActivityLike = {
  type: string
  actorId: string
  payload: unknown
}

// ─── leitura defensiva do payload (JSON gravado no banco, pode ser antigo) ───

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null
const str = (o: Obj, key: string) =>
  typeof o[key] === 'string' ? (o[key] as string) : undefined
const cents = (o: Obj, key: string) =>
  Number.isInteger(o[key]) ? (o[key] as number) : undefined

/**
 * Frase do histórico em linguagem natural. Os nomes vêm de quem a pessoa é HOJE
 * (o payload guarda ids), e quem está vendo aparece como "Você"/"você".
 * Payload inesperado nunca quebra a página: vira uma frase genérica.
 */
export function describeActivity(
  activity: ActivityLike,
  names: ReadonlyMap<string, string>,
  viewerId: string,
): TextPart[] {
  const person = (id: string, capital: boolean) =>
    id === viewerId
      ? capital
        ? 'Você'
        : 'você'
      : (names.get(id) ?? (capital ? 'Alguém' : 'alguém'))
  const actor = person(activity.actorId, true)
  const t = (text: string): TextPart => ({ text })
  const b = (text: string): TextPart => ({ text, strong: true })
  const generic = [t(`${actor} fez uma alteração no grupo`)]

  const p = activity.payload
  switch (activity.type) {
    case 'GROUP_CREATED': {
      const name = isObj(p) ? str(p, 'name') : undefined
      return name ? [t(`${actor} criou o grupo `), b(name)] : generic
    }
    case 'GROUP_UPDATED': {
      const from = isObj(p) ? str(p, 'from') : undefined
      const to = isObj(p) ? str(p, 'to') : undefined
      return from && to
        ? [t(`${actor} renomeou o grupo de `), b(from), t(' para '), b(to)]
        : generic
    }
    case 'MEMBER_JOINED':
      return [t(`${actor} entrou no grupo`)]
    case 'MEMBER_LEFT':
      return [t(`${actor} saiu do grupo`)]
    case 'INVITE_CREATED':
      return [t(`${actor} gerou um link de convite`)]
    case 'INVITE_REVOKED':
      return [t(`${actor} revogou um link de convite`)]

    case 'EXPENSE_CREATED':
    case 'EXPENSE_DELETED': {
      const description = isObj(p) ? str(p, 'description') : undefined
      const amount = isObj(p) ? cents(p, 'amountCents') : undefined
      if (!description || amount === undefined) return generic
      const verb = activity.type === 'EXPENSE_CREATED' ? 'registrou' : 'excluiu'
      return [
        t(`${actor} ${verb} `),
        b(description),
        t(` (${formatMoney(amount)})`),
      ]
    }

    case 'EXPENSE_UPDATED': {
      const before = isObj(p) && isObj(p.before) ? p.before : undefined
      const after = isObj(p) && isObj(p.after) ? p.after : undefined
      const d1 = before && str(before, 'description')
      const d2 = after && str(after, 'description')
      const a1 = before && cents(before, 'amountCents')
      const a2 = after && cents(after, 'amountCents')
      if (!d1 || !d2 || a1 === undefined || a2 === undefined) return generic

      const renamed = d1 !== d2
      const amountChanged = a1 !== a2
      const amounts = t(`: ${formatMoney(a1)} → ${formatMoney(a2)}`)
      if (renamed && amountChanged) {
        return [t(`${actor} editou `), b(d1), t(' → '), b(d2), amounts]
      }
      if (renamed) {
        return [t(`${actor} renomeou a despesa `), b(d1), t(' para '), b(d2)]
      }
      if (amountChanged) return [t(`${actor} editou `), b(d1), amounts]
      return [t(`${actor} editou `), b(d1)]
    }

    case 'PAYMENT_CREATED':
    case 'PAYMENT_DELETED': {
      const fromId = isObj(p) ? str(p, 'fromUserId') : undefined
      const toId = isObj(p) ? str(p, 'toUserId') : undefined
      const amount = isObj(p) ? cents(p, 'amountCents') : undefined
      if (!fromId || !toId || amount === undefined) return generic

      if (activity.type === 'PAYMENT_DELETED') {
        return [
          t(`${actor} desfez o pagamento de `),
          b(formatMoney(amount)),
          t(` de ${person(fromId, false)} para ${person(toId, false)}`),
        ]
      }
      // Quem pagou pode ser diferente de quem registrou no app.
      const parts = [
        t(`${person(fromId, true)} pagou `),
        b(formatMoney(amount)),
        t(` para ${person(toId, false)}`),
      ]
      if (activity.actorId !== fromId) {
        parts.push(t(` (registrado por ${person(activity.actorId, false)})`))
      }
      return parts
    }

    default:
      return generic
  }
}
