import { describe, expect, it } from 'vitest'
import { parsePaymentForm, paymentPrefill } from '@/features/payments/schemas'

function form(fields: Record<string, string>) {
  const data = new FormData()
  for (const [k, v] of Object.entries(fields)) data.append(k, v)
  return data
}

describe('parsePaymentForm', () => {
  const base = {
    fromUserId: 'bruno',
    toUserId: 'ana',
    amount: '50,00',
    date: '2026-12-02',
    note: '  Pix  ',
  }

  it('caminho feliz (observação aparada)', () => {
    expect(parsePaymentForm(form(base))).toEqual({
      ok: true,
      value: {
        fromUserId: 'bruno',
        toUserId: 'ana',
        amountCents: 5000,
        date: '2026-12-02',
        note: 'Pix',
      },
    })
  })

  it('observação vazia vira null', () => {
    const result = parsePaymentForm(form({ ...base, note: '   ' }))
    expect(result.ok && result.value.note).toBeNull()
  })

  it('mesma pessoa, valor inválido, data inválida e observação longa', () => {
    expect(
      parsePaymentForm(
        form({
          fromUserId: 'ana',
          toUserId: 'ana',
          amount: '0',
          date: 'ontem',
          note: 'a'.repeat(201),
        }),
      ),
    ).toEqual({
      ok: false,
      error: {
        toUserId: 'Escolha duas pessoas diferentes.',
        amount: 'O valor precisa ser maior que zero.',
        date: 'Escolha uma data válida.',
        note: 'Use no máximo 200 caracteres.',
      },
    })
  })

  it('campos ausentes', () => {
    expect(parsePaymentForm(form({}))).toEqual({
      ok: false,
      error: {
        fromUserId: 'Escolha quem pagou.',
        toUserId: 'Escolha quem recebeu.',
        amount: 'Informe o valor.',
        date: 'Escolha uma data válida.',
      },
    })
  })
})

describe('paymentPrefill', () => {
  const members = ['ana', 'bruno']

  it('aceita a sugestão vinda da aba Saldos', () => {
    expect(
      paymentPrefill({ de: 'bruno', para: 'ana', valor: '3333' }, members),
    ).toEqual({ fromUserId: 'bruno', toUserId: 'ana', amount: '33,33' })
  })

  it.each([
    [
      { de: 'intrusa', para: 'ana', valor: '100' },
      { toUserId: 'ana', amount: '1,00' },
    ],
    [{ de: 'ana', para: 'ana' }, { fromUserId: 'ana' }],
    [{ valor: '-5' }, {}],
    [{ valor: '12.5' }, {}],
    [{ valor: '100000001' }, {}],
    [{ de: ['ana', 'bruno'] }, {}],
    [{}, {}],
  ])('descarta parâmetros adulterados: %j', (params, expected) => {
    expect(paymentPrefill(params, members)).toEqual(expected)
  })
})
