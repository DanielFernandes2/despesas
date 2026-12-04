import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { computeShares } from '@/domain/split'

describe('computeShares', () => {
  it('EQUAL: centavo que sobra vai pelo userId, qualquer que seja a ordem', () => {
    const expected = {
      ok: true,
      value: [
        { userId: 'a', shareCents: 3334, percentBp: null },
        { userId: 'b', shareCents: 3333, percentBp: null },
        { userId: 'c', shareCents: 3333, percentBp: null },
      ],
    }
    expect(
      computeShares(10000, {
        method: 'EQUAL',
        participantIds: ['c', 'a', 'b'],
      }),
    ).toEqual(expected)
    expect(
      computeShares(10000, {
        method: 'EQUAL',
        participantIds: ['b', 'c', 'a'],
      }),
    ).toEqual(expected)
  })

  it('EXACT que fecha o total', () => {
    expect(
      computeShares(10000, {
        method: 'EXACT',
        shares: [
          { userId: 'b', cents: 3000 },
          { userId: 'a', cents: 7000 },
        ],
      }),
    ).toEqual({
      ok: true,
      value: [
        { userId: 'a', shareCents: 7000, percentBp: null },
        { userId: 'b', shareCents: 3000, percentBp: null },
      ],
    })
  })

  it('EXACT que não fecha informa quanto falta (positivo) ou sobra (negativo)', () => {
    const falta = computeShares(10000, {
      method: 'EXACT',
      shares: [
        { userId: 'a', cents: 4970 },
        { userId: 'b', cents: 5000 },
      ],
    })
    expect(falta).toEqual({
      ok: false,
      error: { code: 'EXACT_SUM_MISMATCH', differenceCents: 30 },
    })

    const sobra = computeShares(10000, {
      method: 'EXACT',
      shares: [
        { userId: 'a', cents: 5030 },
        { userId: 'b', cents: 5000 },
      ],
    })
    expect(sobra).toEqual({
      ok: false,
      error: { code: 'EXACT_SUM_MISMATCH', differenceCents: -30 },
    })
  })

  it('EXACT: quem fica com 0 não participa', () => {
    const result = computeShares(1000, {
      method: 'EXACT',
      shares: [
        { userId: 'a', cents: 1000 },
        { userId: 'b', cents: 0 },
      ],
    })
    expect(result).toEqual({
      ok: true,
      value: [{ userId: 'a', shareCents: 1000, percentBp: null }],
    })
  })

  it('PERCENT 33,33 / 33,33 / 33,34 de R$ 100,00', () => {
    expect(
      computeShares(10000, {
        method: 'PERCENT',
        shares: [
          { userId: 'a', basisPoints: 3333 },
          { userId: 'b', basisPoints: 3333 },
          { userId: 'c', basisPoints: 3334 },
        ],
      }),
    ).toEqual({
      ok: true,
      value: [
        { userId: 'a', shareCents: 3333, percentBp: 3333 },
        { userId: 'b', shareCents: 3333, percentBp: 3333 },
        { userId: 'c', shareCents: 3334, percentBp: 3334 },
      ],
    })
  })

  it('PERCENT arredonda de forma justa (R$ 0,10 em 3 × 33,33…%)', () => {
    const result = computeShares(10, {
      method: 'PERCENT',
      shares: [
        { userId: 'a', basisPoints: 3334 },
        { userId: 'b', basisPoints: 3333 },
        { userId: 'c', basisPoints: 3333 },
      ],
    })
    expect(result.ok && result.value.map((s) => s.shareCents)).toEqual([
      4, 3, 3,
    ])
  })

  it('PERCENT que não soma 100% informa a diferença', () => {
    expect(
      computeShares(10000, {
        method: 'PERCENT',
        shares: [
          { userId: 'a', basisPoints: 5000 },
          { userId: 'b', basisPoints: 4900 },
        ],
      }),
    ).toEqual({
      ok: false,
      error: { code: 'PERCENT_SUM_MISMATCH', differenceBp: 100 },
    })
  })

  it('erros de entrada', () => {
    expect(computeShares(100, { method: 'EQUAL', participantIds: [] })).toEqual(
      {
        ok: false,
        error: { code: 'NO_PARTICIPANTS' },
      },
    )
    expect(
      computeShares(100, { method: 'EQUAL', participantIds: ['a', 'a'] }),
    ).toEqual({
      ok: false,
      error: { code: 'DUPLICATE_PARTICIPANT', userId: 'a' },
    })
    expect(
      computeShares(100, {
        method: 'EXACT',
        shares: [
          { userId: 'a', cents: 150 },
          { userId: 'b', cents: -50 },
        ],
      }),
    ).toEqual({ ok: false, error: { code: 'NEGATIVE_VALUE', userId: 'b' } })
    expect(
      computeShares(100, {
        method: 'EXACT',
        shares: [{ userId: 'a', cents: 0 }],
      }),
    ).toEqual({ ok: false, error: { code: 'NO_PARTICIPANTS' } })
  })

  it('propriedade: EQUAL soma o total e ninguém difere em mais de 1 centavo', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100_000_000 }),
        fc.uniqueArray(fc.string({ minLength: 1, maxLength: 8 }), {
          minLength: 1,
          maxLength: 25,
        }),
        (amount, ids) => {
          const result = computeShares(amount, {
            method: 'EQUAL',
            participantIds: ids,
          })
          if (!result.ok) throw new Error('esperava sucesso')
          const parts = result.value.map((s) => s.shareCents)
          expect(parts.reduce((a, b) => a + b, 0)).toBe(amount)
          expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1)
        },
      ),
    )
  })
})
