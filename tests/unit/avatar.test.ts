import { describe, expect, it } from 'vitest'
import { avatarBackground, avatarHue, initialsOf } from '@/lib/avatar'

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

/** Contraste WCAG entre texto branco e uma cor HSL (s e l em 0–1). */
function contrastWithWhite(hue: number, s: number, l: number): number {
  // HSL → RGB (fórmula padrão)
  const k = (n: number) => (n + hue / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  const linear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  const luminance =
    0.2126 * linear(f(0)) + 0.7152 * linear(f(8)) + 0.0722 * linear(f(4))
  return 1.05 / (luminance + 0.05)
}

describe('avatarBackground', () => {
  it('texto branco tem contraste ≥ 4,5:1 em TODOS os 360 matizes', () => {
    // Bug real achado pelo axe no CI simulado: com 35% de luminosidade, o matiz 60°
    // (amarelado) dava 4,08:1. A cor depende do id, então testamos todos os matizes.
    for (let hue = 0; hue < 360; hue++) {
      const match = /^hsl\((\d+) (\d+)% (\d+)%\)$/.exec(avatarBackground(hue))
      expect(match, avatarBackground(hue)).not.toBeNull()
      const [, h, s, l] = match!.map(Number)
      expect(
        contrastWithWhite(h!, s! / 100, l! / 100),
        `matiz ${hue}`,
      ).toBeGreaterThanOrEqual(4.5)
    }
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
