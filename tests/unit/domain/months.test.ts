import { describe, expect, it } from 'vitest'
import { fillMonths, lastTwelveMonths } from '@/domain/months'

describe('lastTwelveMonths', () => {
  it('termina no mês de hoje e tem 12 meses', () => {
    const months = lastTwelveMonths('2026-12-04')
    expect(months).toHaveLength(12)
    expect(months[0]).toBe('2026-01')
    expect(months.at(-1)).toBe('2026-12')
  })

  it('atravessa a virada do ano', () => {
    expect(lastTwelveMonths('2026-01-15')).toEqual([
      '2025-02',
      '2025-03',
      '2025-04',
      '2025-05',
      '2025-06',
      '2025-07',
      '2025-08',
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
    ])
  })
})

describe('fillMonths', () => {
  it('preenche meses sem linha com zero e ignora meses fora da janela', () => {
    const months = ['2026-01', '2026-02', '2026-03']
    expect(
      fillMonths(months, [
        { month: '2026-03', cents: 500 },
        { month: '2026-01', cents: 100 },
        { month: '2025-12', cents: 999 },
      ]),
    ).toEqual([
      { month: '2026-01', cents: 100 },
      { month: '2026-02', cents: 0 },
      { month: '2026-03', cents: 500 },
    ])
  })
})
