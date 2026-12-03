import { describe, expect, it } from 'vitest'
import { parseEnv } from '@/server/env-schema'

const minimo = {
  DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5433/despesas_dev',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
}

describe('parseEnv', () => {
  it('aceita o mínimo válido', () => {
    const env = parseEnv(minimo)
    expect(env.DATABASE_URL).toBe(minimo.DATABASE_URL)
    expect(env.social).toEqual({})
  })

  it('rejeita DATABASE_URL ausente', () => {
    expect(() => parseEnv({ ...minimo, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    )
  })

  it('rejeita DATABASE_URL que não é do PostgreSQL', () => {
    expect(() =>
      parseEnv({ ...minimo, DATABASE_URL: 'mysql://u:p@localhost/db' }),
    ).toThrow(/DATABASE_URL/)
  })

  it('rejeita BETTER_AUTH_SECRET com menos de 32 caracteres', () => {
    expect(() => parseEnv({ ...minimo, BETTER_AUTH_SECRET: 'curto' })).toThrow(
      /BETTER_AUTH_SECRET/,
    )
  })

  it('rejeita BETTER_AUTH_URL que não é http(s)', () => {
    expect(() =>
      parseEnv({ ...minimo, BETTER_AUTH_URL: 'javascript:alert(1)' }),
    ).toThrow(/BETTER_AUTH_URL/)
    expect(() =>
      parseEnv({ ...minimo, BETTER_AUTH_URL: 'ftp://x.com' }),
    ).toThrow(/BETTER_AUTH_URL/)
  })

  it('rejeita par OAuth incompleto', () => {
    expect(() => parseEnv({ ...minimo, GITHUB_CLIENT_ID: 'id' })).toThrow(
      /GITHUB_CLIENT_SECRET/,
    )
  })

  it('habilita provider com par completo', () => {
    const env = parseEnv({
      ...minimo,
      GITHUB_CLIENT_ID: 'gh-id',
      GITHUB_CLIENT_SECRET: 'gh-secret',
      GOOGLE_CLIENT_ID: 'g-id',
      GOOGLE_CLIENT_SECRET: 'g-secret',
    })
    expect(env.social.github).toEqual({
      clientId: 'gh-id',
      clientSecret: 'gh-secret',
    })
    expect(env.social.google).toEqual({
      clientId: 'g-id',
      clientSecret: 'g-secret',
    })
  })

  it('trata string vazia como ausente (placeholder do .env.example)', () => {
    const env = parseEnv({
      ...minimo,
      GITHUB_CLIENT_ID: '',
      GITHUB_CLIENT_SECRET: '',
    })
    expect(env.social).toEqual({})
  })

  it('lista todas as variáveis inválidas de uma vez', () => {
    expect(() => parseEnv({})).toThrow(
      /DATABASE_URL[\s\S]*BETTER_AUTH_SECRET[\s\S]*BETTER_AUTH_URL/,
    )
  })
})
