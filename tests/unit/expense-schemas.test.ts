import { describe, expect, it } from 'vitest'
import {
  parseExpenseForm,
  splitErrorMessage,
} from '@/features/expenses/schemas'
import { todayInSaoPaulo } from '@/lib/today'

/** O Intl usa espaço inseparável em "R$ 10,00"; normalizamos para comparar. */
const nb = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value).replaceAll('\u00a0', ' ')) as T

function form(fields: Record<string, string | string[]>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      data.append(key, item)
    }
  }
  return data
}

const base = {
  description: '  Jantar  ',
  amount: '90,00',
  paidById: 'ana',
  date: '2026-12-01',
  category: 'FOOD',
}

describe('parseExpenseForm', () => {
  it('divisão igual', () => {
    expect(
      parseExpenseForm(
        form({ ...base, splitMethod: 'EQUAL', participants: ['ana', 'bruno'] }),
      ),
    ).toEqual({
      ok: true,
      value: {
        description: 'Jantar',
        amountCents: 9000,
        paidById: 'ana',
        date: '2026-12-01',
        category: 'FOOD',
        split: { method: 'EQUAL', participantIds: ['ana', 'bruno'] },
      },
    })
  })

  it('valores exatos: campo vazio conta como 0', () => {
    const result = parseExpenseForm(
      form({
        ...base,
        splitMethod: 'EXACT',
        'exact:ana': '60',
        'exact:bruno': '30,00',
        'exact:carla': '',
      }),
    )
    expect(result.ok && result.value.split).toEqual({
      method: 'EXACT',
      shares: [
        { userId: 'ana', cents: 6000 },
        { userId: 'bruno', cents: 3000 },
        { userId: 'carla', cents: 0 },
      ],
    })
  })

  it('percentual', () => {
    const result = parseExpenseForm(
      form({
        ...base,
        splitMethod: 'PERCENT',
        'percent:ana': '33,33',
        'percent:bruno': '66,67',
      }),
    )
    expect(result.ok && result.value.split).toEqual({
      method: 'PERCENT',
      shares: [
        { userId: 'ana', basisPoints: 3333 },
        { userId: 'bruno', basisPoints: 6667 },
      ],
    })
  })

  it('valores exatos que não fecham → erro em "split" dizendo quanto falta', () => {
    const result = parseExpenseForm(
      form({
        ...base,
        splitMethod: 'EXACT',
        'exact:ana': '60',
        'exact:bruno': '20',
      }),
    )
    expect(nb(result)).toEqual({
      ok: false,
      error: { split: 'Faltam R$ 10,00 para fechar o total.' },
    })
  })

  it('junta os erros de todos os campos', () => {
    const result = parseExpenseForm(
      form({
        description: ' ',
        amount: 'abc',
        paidById: '',
        date: '2026-02-30',
        category: 'PIZZA',
        splitMethod: 'EQUAL',
      }),
    )
    expect(result).toEqual({
      ok: false,
      error: {
        description: 'Descreva a despesa.',
        amount: 'Use um valor como 12,50.',
        paidById: 'Escolha quem pagou.',
        date: 'Escolha uma data válida.',
        category: 'Escolha uma categoria.',
        split: 'Escolha pelo menos uma pessoa para dividir.',
      },
    })
  })

  it('valor exato inválido de alguém → erro em "split"', () => {
    const result = parseExpenseForm(
      form({ ...base, splitMethod: 'EXACT', 'exact:ana': '9,999' }),
    )
    expect(result).toEqual({
      ok: false,
      error: { split: 'Confira o valor de cada pessoa (ex.: 12,50).' },
    })
  })

  it('descrição com mais de 120 caracteres', () => {
    const result = parseExpenseForm(
      form({
        ...base,
        description: 'a'.repeat(121),
        splitMethod: 'EQUAL',
        participants: 'ana',
      }),
    )
    expect(result).toEqual({
      ok: false,
      error: { description: 'Use no máximo 120 caracteres.' },
    })
  })

  it('método desconhecido', () => {
    const result = parseExpenseForm(form({ ...base, splitMethod: 'X' }))
    expect(result).toEqual({
      ok: false,
      error: { split: 'Escolha como dividir.' },
    })
  })
})

describe('splitErrorMessage', () => {
  it.each([
    [
      { code: 'EXACT_SUM_MISMATCH', differenceCents: 30 },
      'Faltam R$ 0,30 para fechar o total.',
    ],
    [
      { code: 'EXACT_SUM_MISMATCH', differenceCents: -30 },
      'Sobram R$ 0,30: a soma passou do total.',
    ],
    [
      { code: 'PERCENT_SUM_MISMATCH', differenceBp: 100 },
      'Os percentuais somam 99%; precisam somar 100%.',
    ],
    [
      { code: 'PERCENT_SUM_MISMATCH', differenceBp: -50 },
      'Os percentuais somam 100,5%; precisam somar 100%.',
    ],
    [
      { code: 'NO_PARTICIPANTS' },
      'Escolha pelo menos uma pessoa para dividir.',
    ],
    [
      { code: 'NEGATIVE_VALUE', userId: 'a' },
      'Os valores não podem ser negativos.',
    ],
    [
      { code: 'DUPLICATE_PARTICIPANT', userId: 'a' },
      'Cada pessoa só pode aparecer uma vez na divisão.',
    ],
  ] as const)('%j', (error, message) => {
    expect(nb(splitErrorMessage(error))).toBe(message)
  })
})

describe('todayInSaoPaulo', () => {
  it('usa o fuso de São Paulo, não o UTC', () => {
    // 02:30 UTC de 2 de dezembro ainda é 1º de dezembro em São Paulo (UTC−3).
    expect(todayInSaoPaulo(new Date('2026-12-02T02:30:00Z'))).toBe('2026-12-01')
    expect(todayInSaoPaulo(new Date('2026-12-02T03:30:00Z'))).toBe('2026-12-02')
  })
})
