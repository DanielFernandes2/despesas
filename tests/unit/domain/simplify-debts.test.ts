import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  EXACT_LIMIT,
  greedySettle,
  simplifyDebts,
  type Balance,
  type Transfer,
} from '@/domain/simplify-debts'

function b(entries: Record<string, number>): Balance[] {
  return Object.entries(entries).map(([userId, cents]) => ({ userId, cents }))
}

/** Aplica as transferências e devolve o saldo final de cada pessoa. */
function settle(
  balances: Balance[],
  transfers: Transfer[],
): Map<string, number> {
  const result = new Map(balances.map((x) => [x.userId, x.cents]))
  for (const t of transfers) {
    result.set(t.fromUserId, (result.get(t.fromUserId) ?? 0) + t.cents)
    result.set(t.toUserId, (result.get(t.toUserId) ?? 0) - t.cents)
  }
  return result
}

/**
 * Oráculo independente (força bruta): o mínimo de transferências é n − k, onde k é o
 * maior número de subgrupos disjuntos de soma zero. Calcula k testando recursivamente
 * todos os subgrupos que contêm o primeiro elemento. Só para n pequeno.
 */
function optimalTransferCount(values: number[]): number {
  const nonZero = values.filter((v) => v !== 0)
  function maxGroups(rest: number[]): number {
    if (rest.length === 0) return 0
    const [first, ...others] = rest as [number, ...number[]]
    let best = 0
    const total = 1 << others.length
    for (let mask = 0; mask < total; mask++) {
      let sum = first
      const remaining: number[] = []
      others.forEach((v, i) => {
        if (mask & (1 << i)) sum += v
        else remaining.push(v)
      })
      if (sum === 0) best = Math.max(best, 1 + maxGroups(remaining))
    }
    return best
  }
  return nonZero.length - maxGroups(nonZero)
}

/** Saldos aleatórios que somam zero, com ids únicos. */
const balancesArb = (maxPeople: number) =>
  fc
    .array(fc.integer({ min: -50_000, max: 50_000 }), {
      minLength: 0,
      maxLength: Math.max(0, maxPeople - 1),
    })
    .map((values) => {
      const last = -values.reduce((s, v) => s + v, 0)
      return [...values, last].map((cents, i) => ({
        userId: `u${String(i).padStart(2, '0')}`,
        cents,
      }))
    })

/** Saldos com muitas coincidências (valores pequenos) — onde o ótimo vence o guloso. */
const smallValuesArb = (maxPeople: number) =>
  fc
    .array(fc.integer({ min: -6, max: 6 }), {
      minLength: 1,
      maxLength: maxPeople - 1,
    })
    .map((values) => {
      const last = -values.reduce((s, v) => s + v, 0)
      return [...values, last].map((cents, i) => ({ userId: `p${i}`, cents }))
    })

describe('simplifyDebts — exemplos', () => {
  it('sem saldos ou todos zerados → nenhuma transferência', () => {
    expect(simplifyDebts([])).toEqual([])
    expect(simplifyDebts(b({ a: 0, b: 0 }))).toEqual([])
  })

  it('um devedor e um credor', () => {
    expect(simplifyDebts(b({ a: 100, b: -100 }))).toEqual([
      { fromUserId: 'b', toUserId: 'a', cents: 100 },
    ])
  })

  it('um credor e três devedores → 3 transferências', () => {
    const transfers = simplifyDebts(b({ a: 90, b: -30, c: -30, d: -30 }))
    expect(transfers).toEqual([
      { fromUserId: 'b', toUserId: 'a', cents: 30 },
      { fromUserId: 'c', toUserId: 'a', cents: 30 },
      { fromUserId: 'd', toUserId: 'a', cents: 30 },
    ])
  })

  it('caso em que o exato vence o guloso: 3 transferências contra 4', () => {
    const balances = b({ a: 6, b: 4, c: -3, d: -3, e: -4 })
    expect(simplifyDebts(balances)).toHaveLength(3)
    expect(greedySettle(balances)).toHaveLength(4)
    expect([...settle(balances, simplifyDebts(balances)).values()]).toEqual([
      0, 0, 0, 0, 0,
    ])
  })

  it('soma diferente de zero ou valor não inteiro → RangeError', () => {
    expect(() => simplifyDebts(b({ a: 10, b: -9 }))).toThrow(RangeError)
    expect(() => simplifyDebts(b({ a: 0.5, b: -0.5 }))).toThrow(RangeError)
  })

  it(`acima de ${EXACT_LIMIT} pessoas usa o guloso e ainda zera todos`, () => {
    const balances = Array.from({ length: EXACT_LIMIT + 1 }, (_, i) => ({
      userId: `u${i}`,
      cents: i === 0 ? 100 * EXACT_LIMIT : -100,
    }))
    const transfers = simplifyDebts(balances)
    expect(transfers).toHaveLength(EXACT_LIMIT)
    expect(
      [...settle(balances, transfers).values()].every((v) => v === 0),
    ).toBe(true)
  })
})

describe('simplifyDebts — propriedades', () => {
  it('aplicar as transferências zera todos os saldos', () => {
    fc.assert(
      fc.property(balancesArb(14), (balances) => {
        const final = settle(balances, simplifyDebts(balances))
        expect([...final.values()].every((v) => v === 0)).toBe(true)
      }),
    )
  })

  it('transferências são positivas, de quem deve para quem recebe, nunca para si', () => {
    fc.assert(
      fc.property(balancesArb(14), (balances) => {
        const cents = new Map(balances.map((x) => [x.userId, x.cents]))
        for (const t of simplifyDebts(balances)) {
          expect(Number.isInteger(t.cents) && t.cents > 0).toBe(true)
          expect(t.fromUserId).not.toBe(t.toUserId)
          expect(cents.get(t.fromUserId)!).toBeLessThan(0)
          expect(cents.get(t.toUserId)!).toBeGreaterThan(0)
        }
      }),
    )
  })

  it('no máximo n − 1 transferências e nunca mais que o guloso', () => {
    fc.assert(
      fc.property(balancesArb(14), (balances) => {
        const n = balances.filter((x) => x.cents !== 0).length
        const count = simplifyDebts(balances).length
        expect(count).toBeLessThanOrEqual(Math.max(0, n - 1))
        expect(count).toBeLessThanOrEqual(greedySettle(balances).length)
      }),
    )
  })

  it('até 7 pessoas, é exatamente o ótimo da força bruta', () => {
    fc.assert(
      fc.property(smallValuesArb(7), (balances) => {
        expect(simplifyDebts(balances)).toHaveLength(
          optimalTransferCount(balances.map((x) => x.cents)),
        )
      }),
      { numRuns: 500 },
    )
  })

  it('determinístico: embaralhar a entrada não muda a saída', () => {
    fc.assert(
      fc.property(
        balancesArb(10).chain((balances) =>
          fc.tuple(
            fc.constant(balances),
            fc.shuffledSubarray(balances, {
              minLength: balances.length,
              maxLength: balances.length,
            }),
          ),
        ),
        ([balances, shuffled]) => {
          expect(simplifyDebts(shuffled)).toEqual(simplifyDebts(balances))
        },
      ),
    )
  })
})
