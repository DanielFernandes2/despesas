import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { allocate } from '@/domain/allocate'

describe('allocate (maior resto)', () => {
  it.each<[number, number[], number[]]>([
    [100, [1, 1, 1], [34, 33, 33]],
    [10000, [3333, 3333, 3334], [3333, 3333, 3334]],
    [1, [1, 1], [1, 0]],
    [0, [1, 2], [0, 0]],
    [7, [0, 1], [0, 7]],
    [10, [1, 2], [3, 7]],
    [5, [1, 1, 1, 1], [2, 1, 1, 1]],
  ])('allocate(%i, %j) = %j', (total, weights, expected) => {
    expect(allocate(total, weights)).toEqual(expected)
  })

  it.each<[number, number[]]>([
    [100, []],
    [100, [0, 0]],
    [100, [-1, 2]],
    [100, [1.5]],
    [-1, [1]],
    [1.5, [1]],
  ])('rejeita entrada inválida: allocate(%i, %j)', (total, weights) => {
    expect(() => allocate(total, weights)).toThrow(RangeError)
  })

  const input = fc.record({
    total: fc.integer({ min: 0, max: 100_000_000 }),
    weights: fc
      .array(fc.integer({ min: 0, max: 10_000 }), {
        minLength: 1,
        maxLength: 30,
      })
      .filter((weights) => weights.some((w) => w > 0)),
  })

  it('propriedade: a soma das partes é exatamente o total', () => {
    fc.assert(
      fc.property(input, ({ total, weights }) => {
        const parts = allocate(total, weights)
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total)
        expect(parts.every(Number.isInteger)).toBe(true)
      }),
    )
  })

  it('propriedade: cada parte fica a menos de 1 centavo do valor ideal', () => {
    fc.assert(
      fc.property(input, ({ total, weights }) => {
        const sum = weights.reduce((a, b) => a + b, 0)
        allocate(total, weights).forEach((part, i) => {
          const ideal = (total * weights[i]!) / sum
          expect(Math.abs(part - ideal)).toBeLessThan(1)
        })
      }),
    )
  })
})
