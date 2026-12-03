import 'server-only'
import { createHash, randomBytes } from 'node:crypto'

/**
 * Token do link de convite: 32 bytes de um gerador criptográfico (2^256 possibilidades,
 * impossível de adivinhar), em base64url para caber numa URL sem escapes.
 */
export function generateInviteToken(): string {
  return randomBytes(32).toString('base64url')
}

/**
 * No banco guardamos só o SHA-256 do token. Se o banco vazar, os links continuam
 * inúteis — mesma ideia de não guardar senhas em texto. Como o token já é aleatório
 * e longo, não precisa de salt nem de hash lento (bcrypt/scrypt).
 */
export function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
