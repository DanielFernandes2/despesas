import { describe, expect, it } from 'vitest'
import { generateInviteToken, hashInviteToken } from '@/server/invites/token'

describe('token de convite', () => {
  it('tem 43 caracteres base64url (32 bytes aleatórios)', () => {
    expect(generateInviteToken()).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it('é diferente a cada geração', () => {
    const tokens = new Set(Array.from({ length: 50 }, generateInviteToken))
    expect(tokens.size).toBe(50)
  })

  it('hash é SHA-256 em hex, determinístico e diferente do token', () => {
    const token = generateInviteToken()
    const hash = hashInviteToken(token)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hashInviteToken(token)).toBe(hash)
    expect(hash).not.toBe(token)
  })
})
