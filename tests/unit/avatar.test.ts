import { describe, expect, it } from 'vitest'
import { avatarHue, initialsOf } from '@/lib/avatar'

describe('initialsOf', () => {
  it('usa a primeira letra do primeiro e do último nome', () => {
    expect(initialsOf('Ana Souza')).toBe('AS')
    expect(initialsOf('Maria da Silva Lima')).toBe('ML')
  })

  it('ignora espaços e usa uma letra para nome único', () => {
    expect(initialsOf('  bruno  ')).toBe('B')
  })

  it('preserva acentos', () => {
    expect(initialsOf('élio')).toBe('É')
  })

  it('devolve "?" para nome vazio', () => {
    expect(initialsOf('')).toBe('?')
    expect(initialsOf('   ')).toBe('?')
  })
})

describe('avatarHue', () => {
  it('é determinístico', () => {
    expect(avatarHue('abc')).toBe(avatarHue('abc'))
  })

  it('fica entre 0 e 359', () => {
    for (const id of ['a', 'b', 'user_123', 'x'.repeat(200)]) {
      const hue = avatarHue(id)
      expect(hue).toBeGreaterThanOrEqual(0)
      expect(hue).toBeLessThan(360)
      expect(Number.isInteger(hue)).toBe(true)
    }
  })

  it('varia entre ids diferentes', () => {
    expect(avatarHue('a')).not.toBe(avatarHue('b'))
  })
})
