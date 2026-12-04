import { err, ok, type Result } from './result'

/** R$ 1.000.000,00 — o mesmo limite do CHECK no banco. */
export const MAX_AMOUNT_CENTS = 100_000_000

export type MoneyParseError = 'EMPTY' | 'INVALID' | 'TOO_SMALL' | 'TOO_LARGE'

// Formatos aceitos (sempre análise de texto; nunca parseFloat, que gera 0,1 + 0,2 ≠ 0,3):
const COMMA_DECIMAL = /^(\d{1,3}(?:\.\d{3})+|\d+),(\d{1,2})$/ // 1.234,56 · 1234,5
const DOT_THOUSANDS = /^\d{1,3}(?:\.\d{3})+$/ //                   1.234 · 1.000.000
const INTEGER = /^\d+$/ //                                          1234
const DOT_DECIMAL = /^(\d+)\.(\d{1,2})$/ //                         12.50 · 12.5 (teclado com ponto)

/**
 * Converte o texto digitado em centavos. Regra para o ponto: seguido de exatamente 3 dígitos
 * é separador de milhar ("1.234" = mil e duzentos e trinta e quatro reais); seguido de 1–2
 * dígitos no fim é decimal ("12.50"). Qualquer outra coisa ambígua é recusada.
 */
export function parseMoneyToCents(
  input: string,
): Result<number, MoneyParseError> {
  const text = input.trim().replace(/^R\$\s*/i, '')
  if (text === '') return err('EMPTY')

  let integerPart: string
  let decimalPart = ''

  const comma = COMMA_DECIMAL.exec(text)
  const dot = DOT_DECIMAL.exec(text)
  if (comma) {
    integerPart = comma[1]!.replaceAll('.', '')
    decimalPart = comma[2]!
  } else if (DOT_THOUSANDS.test(text)) {
    integerPart = text.replaceAll('.', '')
  } else if (INTEGER.test(text)) {
    integerPart = text
  } else if (dot) {
    integerPart = dot[1]!
    decimalPart = dot[2]!
  } else {
    return err('INVALID')
  }

  // Muitos dígitos estouram muito antes de virar número impreciso.
  if (integerPart.replace(/^0+/, '').length > 7) return err('TOO_LARGE')

  const cents =
    Number(integerPart) * 100 + Number(decimalPart.padEnd(2, '0') || '0')
  if (cents === 0) return err('TOO_SMALL')
  if (cents > MAX_AMOUNT_CENTS) return err('TOO_LARGE')
  return ok(cents)
}

/** Centavos → texto para preencher um campo de valor ("1234,56"). */
export function centsToInputValue(cents: number): string {
  const reais = Math.floor(cents / 100)
  const rest = String(cents % 100).padStart(2, '0')
  return `${reais},${rest}`
}

export type PercentParseError = 'EMPTY' | 'INVALID' | 'OUT_OF_RANGE'

const PERCENT = /^(\d{1,3})(?:[.,](\d{1,2}))?$/

/** "33,33" → 3333 pontos-base (10000 = 100%). Até duas casas decimais. */
export function parsePercentToBasisPoints(
  input: string,
): Result<number, PercentParseError> {
  const text = input.trim().replace(/\s*%$/, '')
  if (text === '') return err('EMPTY')

  const match = PERCENT.exec(text)
  if (!match) return err('INVALID')

  const basisPoints =
    Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  if (basisPoints > 10_000) return err('OUT_OF_RANGE')
  return ok(basisPoints)
}

/** Pontos-base → texto para o campo de percentual ("33,33"). */
export function basisPointsToInputValue(basisPoints: number): string {
  const whole = Math.floor(basisPoints / 100)
  const rest = basisPoints % 100
  return rest === 0
    ? String(whole)
    : `${whole},${String(rest).padStart(2, '0')}`
}
