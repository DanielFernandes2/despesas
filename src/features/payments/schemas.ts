import {
  centsToInputValue,
  MAX_AMOUNT_CENTS,
  parseMoneyToCents,
} from '@/domain/money'
import { err, ok, type Result } from '@/domain/result'
import { amountMessages } from '@/features/expenses/schemas'
import { isValidIsoDate } from '@/lib/today'
import type { PaymentInput } from '@/server/payments/payments'

export const MAX_NOTE_LENGTH = 200

export type PaymentField =
  'fromUserId' | 'toUserId' | 'amount' | 'date' | 'note'
export type PaymentFieldErrors = Partial<Record<PaymentField, string>>

const text = (formData: FormData, name: string) => {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

/** Valida o formulário de pagamento (o serviço ainda confere quem é membro ativo). */
export function parsePaymentForm(
  formData: FormData,
): Result<PaymentInput, PaymentFieldErrors> {
  const errors: PaymentFieldErrors = {}

  const fromUserId = text(formData, 'fromUserId')
  const toUserId = text(formData, 'toUserId')
  if (fromUserId === '') errors.fromUserId = 'Escolha quem pagou.'
  if (toUserId === '') errors.toUserId = 'Escolha quem recebeu.'
  else if (toUserId === fromUserId) {
    errors.toUserId = 'Escolha duas pessoas diferentes.'
  }

  const amount = parseMoneyToCents(text(formData, 'amount'))
  if (!amount.ok) errors.amount = amountMessages[amount.error]

  const date = text(formData, 'date')
  if (!isValidIsoDate(date)) errors.date = 'Escolha uma data válida.'

  const note = text(formData, 'note').trim()
  if (note.length > MAX_NOTE_LENGTH) {
    errors.note = `Use no máximo ${MAX_NOTE_LENGTH} caracteres.`
  }

  if (Object.keys(errors).length > 0 || !amount.ok) return err(errors)
  return ok({
    fromUserId,
    toUserId,
    amountCents: amount.value,
    date,
    note: note === '' ? null : note,
  })
}

type SearchParams = Record<string, string | string[] | undefined>

/**
 * Pré-preenchimento vindo da sugestão de quitação (?de=&para=&valor=centavos).
 * Parâmetros vêm da URL e podem ser adulterados: só passa o que for membro ativo,
 * pessoas diferentes e valor inteiro dentro do limite. O resto é descartado.
 */
export function paymentPrefill(
  params: SearchParams,
  activeMemberIds: readonly string[],
): { fromUserId?: string; toUserId?: string; amount?: string } {
  const single = (value: SearchParams[string]) =>
    typeof value === 'string' ? value : undefined
  const member = (value: SearchParams[string]) => {
    const id = single(value)
    return id && activeMemberIds.includes(id) ? id : undefined
  }

  const result: { fromUserId?: string; toUserId?: string; amount?: string } = {}
  const from = member(params.de)
  const to = member(params.para)
  if (from) result.fromUserId = from
  if (to && to !== from) result.toUserId = to

  const raw = single(params.valor)
  if (raw && /^\d{1,9}$/.test(raw)) {
    const cents = Number(raw)
    if (cents > 0 && cents <= MAX_AMOUNT_CENTS) {
      result.amount = centsToInputValue(cents)
    }
  }
  return result
}
