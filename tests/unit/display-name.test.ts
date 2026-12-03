import { describe, expect, it } from 'vitest'
import { MAX_NAME_LENGTH, normalizeDisplayName } from '@/lib/display-name'

describe('normalizeDisplayName', () => {
  it('remove espaços nas pontas e repetidos', () => {
    expect(normalizeDisplayName('  Ana   Souza ', 'x')).toBe('Ana Souza')
  })

  it('remove caracteres de controle', () => {
    expect(normalizeDisplayName('Ana\u0000\u0007 Souza\n', 'x')).toBe(
      'Ana Souza',
    )
  })

  it(`corta em ${MAX_NAME_LENGTH} caracteres sem quebrar acentos/emoji`, () => {
    const name = normalizeDisplayName('é'.repeat(200), 'x')
    expect(Array.from(name)).toHaveLength(MAX_NAME_LENGTH)
    expect(name).toBe('é'.repeat(MAX_NAME_LENGTH))
  })

  it('usa o fallback quando sobra nome vazio ou não é texto', () => {
    expect(normalizeDisplayName('   ', 'ana')).toBe('ana')
    expect(normalizeDisplayName(null, 'ana')).toBe('ana')
    expect(normalizeDisplayName(undefined, 'ana')).toBe('ana')
  })
})
