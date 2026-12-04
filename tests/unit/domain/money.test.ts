import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  MAX_AMOUNT_CENTS,
  basisPointsToInputValue,
  centsToInputValue,
  parseMoneyToCents,
  parsePercentToBasisPoints,
} from '@/domain/money'

describe('parseMoneyToCents', () => {
  it.each([
    ['1.234,56', 123456],
    ['12,5', 1250],
    ['12', 1200],
    ['0,01', 1],
    [' 10 ', 1000],
    ['R$ 10,00', 1000],
    ['R$10', 1000],
    ['12.50', 1250],
    ['12.5', 1250],
    ['1.234', 123400],
    ['1234,56', 123456],
    ['1.000.000,00', 100000000],
  ])('%j → %i centavos', (input, cents) => {
    expect(parseMoneyToCents(input)).toEqual({ ok: true, value: cents })
  })

  it.each(['', '   '])('%j → EMPTY', (input) => {
    expect(parseMoneyToCents(input)).toEqual({ ok: false, error: 'EMPTY' })
  })

  it.each([
    'abc',
    '12,345',
    '1.2.3',
    '1.23.456,00',
    '-5',
    '12,',
    '1e3',
    ',50',
    '12,34,56',
    '1.234.5',
  ])('%j → INVALID', (input) => {
    expect(parseMoneyToCents(input)).toEqual({ ok: false, error: 'INVALID' })
  })

  it.each(['0', '0,00'])('%j → TOO_SMALL', (input) => {
    expect(parseMoneyToCents(input)).toEqual({ ok: false, error: 'TOO_SMALL' })
  })

  it('acima de R$ 1.000.000,00 → TOO_LARGE', () => {
    expect(parseMoneyToCents('1.000.000,01')).toEqual({
      ok: false,
      error: 'TOO_LARGE',
    })
    expect(parseMoneyToCents('99999999999999999999')).toEqual({
      ok: false,
      error: 'TOO_LARGE',
    })
  })

  it('ida e volta: centsToInputValue → parseMoneyToCents devolve o mesmo valor', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: MAX_AMOUNT_CENTS }), (cents) => {
        expect(parseMoneyToCents(centsToInputValue(cents))).toEqual({
          ok: true,
          value: cents,
        })
      }),
    )
  })
})

describe('centsToInputValue', () => {
  it('usa vírgula e sempre duas casas, sem separador de milhar', () => {
    expect(centsToInputValue(123456)).toBe('1234,56')
    expect(centsToInputValue(5)).toBe('0,05')
    expect(centsToInputValue(1000)).toBe('10,00')
  })
})

describe('parsePercentToBasisPoints', () => {
  it.each([
    ['33,33', 3333],
    ['50', 5000],
    ['100', 10000],
    ['0', 0],
    ['12,5', 1250],
    ['12.5', 1250],
    [' 25 % ', 2500],
  ])('%j → %i pontos-base', (input, bp) => {
    expect(parsePercentToBasisPoints(input)).toEqual({ ok: true, value: bp })
  })

  it.each(['33,333', 'abc', '-1', '1.000'])('%j → INVALID', (input) => {
    expect(parsePercentToBasisPoints(input)).toEqual({
      ok: false,
      error: 'INVALID',
    })
  })

  it('ida e volta com basisPointsToInputValue para todo valor de 0 a 100%', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000 }), (bp) => {
        expect(parsePercentToBasisPoints(basisPointsToInputValue(bp))).toEqual({
          ok: true,
          value: bp,
        })
      }),
    )
    expect(basisPointsToInputValue(3333)).toBe('33,33')
    expect(basisPointsToInputValue(5000)).toBe('50')
    expect(basisPointsToInputValue(1205)).toBe('12,05')
  })

  it('vazio → EMPTY; acima de 100% → OUT_OF_RANGE', () => {
    expect(parsePercentToBasisPoints(' ')).toEqual({
      ok: false,
      error: 'EMPTY',
    })
    expect(parsePercentToBasisPoints('100,01')).toEqual({
      ok: false,
      error: 'OUT_OF_RANGE',
    })
  })
})
