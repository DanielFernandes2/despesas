import { describe, expect, it } from 'vitest'
import { safeReturnPath } from '@/lib/safe-return-path'

describe('safeReturnPath', () => {
  it('aceita caminhos internos com query', () => {
    expect(safeReturnPath('/grupos/1?x=2')).toBe('/grupos/1?x=2')
    expect(safeReturnPath('/convite/abc_DEF-123')).toBe('/convite/abc_DEF-123')
  })

  it.each([
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '\\\\evil.com',
    'javascript:alert(1)',
    '/%2F%2Fevil.com',
    '/%5Cevil.com',
    'grupos/1',
    ' /grupos',
    '/\tevil.com',
  ])('recusa %j', (input) => {
    expect(safeReturnPath(input)).toBe('/')
  })

  it.each([undefined, null, 123, '', ['/grupos']])(
    'recusa valor não-texto ou vazio: %j',
    (input) => {
      expect(safeReturnPath(input)).toBe('/')
    },
  )

  it('usa o fallback informado', () => {
    expect(safeReturnPath('//evil.com', '/perfil')).toBe('/perfil')
  })
})
