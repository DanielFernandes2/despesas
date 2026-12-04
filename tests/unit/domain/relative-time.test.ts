import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from '@/domain/relative-time'

const now = new Date('2026-12-04T15:00:00Z')
const ago = (ms: number) => new Date(now.getTime() - ms)
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

describe('formatRelativeTime', () => {
  it.each([
    [ago(20_000), 'agora'],
    [ago(MIN), 'há 1 min'],
    [ago(45 * MIN), 'há 45 min'],
    [ago(HOUR), 'há 1 h'],
    [ago(23 * HOUR), 'há 23 h'],
    [ago(30 * HOUR), 'ontem'],
    [ago(3 * DAY), 'há 3 dias'],
    [ago(6 * DAY + 23 * HOUR), 'há 6 dias'],
    [new Date('2026-11-12T15:00:00Z'), '12 de nov.'],
    [new Date('2025-03-02T15:00:00Z'), '2 de mar. de 2025'],
  ])('%s → %s', (date, expected) => {
    expect(formatRelativeTime(date, now)).toBe(expected)
  })

  it('data no futuro (relógio adiantado) conta como "agora"', () => {
    expect(formatRelativeTime(new Date(now.getTime() + 5 * MIN), now)).toBe(
      'agora',
    )
  })
})
