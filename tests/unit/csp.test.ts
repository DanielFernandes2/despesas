import { describe, expect, it } from 'vitest'
import { buildCsp } from '@/lib/csp'

function directives(csp: string): Map<string, string> {
  return new Map(
    csp
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const [name, ...values] = d.split(/\s+/)
        return [name!, values.join(' ')] as const
      }),
  )
}

describe('buildCsp', () => {
  const prod = directives(buildCsp('abc123', { dev: false, https: true }))

  it('scripts só com o nonce da requisição (strict-dynamic)', () => {
    expect(prod.get('script-src')).toBe(
      "'self' 'nonce-abc123' 'strict-dynamic'",
    )
  })

  it('bloqueia iframe, plugins, <base> e envio de formulário para fora', () => {
    expect(prod.get('frame-ancestors')).toBe("'none'")
    expect(prod.get('object-src')).toBe("'none'")
    expect(prod.get('base-uri')).toBe("'self'")
    expect(prod.get('form-action')).toBe("'self'")
    expect(prod.get('default-src')).toBe("'self'")
  })

  it('em HTTPS força subrecursos em HTTPS; em http (dev/E2E) não', () => {
    expect(prod.has('upgrade-insecure-requests')).toBe(true)
    const local = directives(buildCsp('n', { dev: false, https: false }))
    expect(local.has('upgrade-insecure-requests')).toBe(false)
  })

  it("'unsafe-eval' só no modo de desenvolvimento", () => {
    expect(prod.get('script-src')).not.toContain('unsafe-eval')
    const dev = directives(buildCsp('n', { dev: true, https: false }))
    expect(dev.get('script-src')).toContain("'unsafe-eval'")
  })

  it('nenhuma diretiva libera qualquer origem (*)', () => {
    for (const value of prod.values()) expect(value).not.toMatch(/(^|\s)\*/)
  })
})
