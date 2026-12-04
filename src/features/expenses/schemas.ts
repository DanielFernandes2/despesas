import {
  parseMoneyToCents,
  parsePercentToBasisPoints,
  type MoneyParseError,
} from '@/domain/money'
import { err, ok, type Result } from '@/domain/result'
import { computeShares, type SplitError, type SplitInput } from '@/domain/split'
import { formatMoney, formatPercent } from '@/lib/format-money'
import { isValidIsoDate } from '@/lib/today'
import type { ExpenseInput } from '@/server/expenses/expenses'
import { isExpenseCategory } from './categories'

export const MAX_DESCRIPTION_LENGTH = 120

export type ExpenseField =
  'description' | 'amount' | 'paidById' | 'date' | 'category' | 'split'
export type ExpenseFieldErrors = Partial<Record<ExpenseField, string>>

export const amountMessages: Record<MoneyParseError, string> = {
  EMPTY: 'Informe o valor.',
  INVALID: 'Use um valor como 12,50.',
  TOO_SMALL: 'O valor precisa ser maior que zero.',
  TOO_LARGE: 'O valor máximo é R$ 1.000.000,00.',
}

/** Mensagem para cada erro de divisão do domínio — diz o que fazer. */
export function splitErrorMessage(error: SplitError): string {
  switch (error.code) {
    case 'EXACT_SUM_MISMATCH':
      return error.differenceCents > 0
        ? `Faltam ${formatMoney(error.differenceCents)} para fechar o total.`
        : `Sobram ${formatMoney(-error.differenceCents)}: a soma passou do total.`
    case 'PERCENT_SUM_MISMATCH':
      return `Os percentuais somam ${formatPercent(10_000 - error.differenceBp)}; precisam somar 100%.`
    case 'NO_PARTICIPANTS':
      return 'Escolha pelo menos uma pessoa para dividir.'
    case 'NEGATIVE_VALUE':
      return 'Os valores não podem ser negativos.'
    case 'DUPLICATE_PARTICIPANT':
      return 'Cada pessoa só pode aparecer uma vez na divisão.'
  }
}

const text = (formData: FormData, name: string) => {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

/** Campos "prefixo:<userId>" (valores por pessoa), na ordem em que vieram. */
function perPerson(formData: FormData, prefix: string) {
  const entries: { userId: string; raw: string }[] = []
  for (const [key, value] of formData.entries()) {
    if (key.startsWith(prefix) && typeof value === 'string') {
      entries.push({ userId: key.slice(prefix.length), raw: value.trim() })
    }
  }
  return entries
}

/** Valor por pessoa na divisão exata: vazio ou zero = não participa. */
function parsePersonCents(raw: string): number | null {
  if (raw === '') return 0
  const parsed = parseMoneyToCents(raw)
  if (parsed.ok) return parsed.value
  return parsed.error === 'TOO_SMALL' ? 0 : null
}

function parsePersonBasisPoints(raw: string): number | null {
  if (raw === '') return 0
  const parsed = parsePercentToBasisPoints(raw)
  return parsed.ok ? parsed.value : null
}

/** Lê a divisão do formulário. `null` = algum valor por pessoa ilegível. */
function readSplit(formData: FormData): Result<SplitInput, string> {
  switch (text(formData, 'splitMethod')) {
    case 'EQUAL':
      return ok({
        method: 'EQUAL',
        participantIds: formData
          .getAll('participants')
          .filter((v): v is string => typeof v === 'string' && v !== ''),
      })
    case 'EXACT': {
      const shares = perPerson(formData, 'exact:').map(({ userId, raw }) => ({
        userId,
        cents: parsePersonCents(raw),
      }))
      if (shares.some((s) => s.cents === null)) {
        return err('Confira o valor de cada pessoa (ex.: 12,50).')
      }
      return ok({
        method: 'EXACT',
        shares: shares.map((s) => ({ userId: s.userId, cents: s.cents! })),
      })
    }
    case 'PERCENT': {
      const shares = perPerson(formData, 'percent:').map(({ userId, raw }) => ({
        userId,
        basisPoints: parsePersonBasisPoints(raw),
      }))
      if (shares.some((s) => s.basisPoints === null)) {
        return err('Confira o percentual de cada pessoa (ex.: 33,33).')
      }
      return ok({
        method: 'PERCENT',
        shares: shares.map((s) => ({
          userId: s.userId,
          basisPoints: s.basisPoints!,
        })),
      })
    }
    default:
      return err('Escolha como dividir.')
  }
}

/**
 * Valida o formulário de despesa e devolve a entrada pronta para o serviço, ou o primeiro
 * erro de cada campo. É a mesma validação usada para a prévia ao vivo no navegador;
 * o servidor sempre roda de novo (e o serviço ainda confere quem é membro).
 */
export function parseExpenseForm(
  formData: FormData,
): Result<ExpenseInput, ExpenseFieldErrors> {
  const errors: ExpenseFieldErrors = {}

  const description = text(formData, 'description').trim()
  if (description === '') errors.description = 'Descreva a despesa.'
  else if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Use no máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`
  }

  const amount = parseMoneyToCents(text(formData, 'amount'))
  if (!amount.ok) errors.amount = amountMessages[amount.error]

  const paidById = text(formData, 'paidById')
  if (paidById === '') errors.paidById = 'Escolha quem pagou.'

  const date = text(formData, 'date')
  if (!isValidIsoDate(date)) errors.date = 'Escolha uma data válida.'

  const category = text(formData, 'category')
  if (!isExpenseCategory(category)) errors.category = 'Escolha uma categoria.'

  const split = readSplit(formData)
  if (!split.ok) {
    errors.split = split.error
  } else if (amount.ok) {
    const shares = computeShares(amount.value, split.value)
    if (!shares.ok) errors.split = splitErrorMessage(shares.error)
  } else if (
    split.value.method === 'EQUAL' &&
    split.value.participantIds.length === 0
  ) {
    errors.split = splitErrorMessage({ code: 'NO_PARTICIPANTS' })
  }

  if (Object.keys(errors).length > 0 || !amount.ok || !split.ok) {
    return err(errors)
  }
  return ok({
    description,
    amountCents: amount.value,
    paidById,
    date,
    category: category as ExpenseInput['category'],
    split: split.value,
  })
}
