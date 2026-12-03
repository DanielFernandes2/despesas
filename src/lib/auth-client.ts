import { createAuthClient } from 'better-auth/react'

/**
 * Cliente do Better Auth para o navegador. Login e cadastro passam pelo endpoint HTTP
 * (/api/auth/...) — e não por Server Action — porque é ali que o Better Auth aplica o
 * rate limit e a checagem de origem. Chamadas diretas a `auth.api` no servidor pulam
 * o rate limit (comprovado em teste durante a Fase 3).
 */
export const authClient = createAuthClient()

/** Código de erro do Better Auth, tratando 429 (rate limit) de forma uniforme. */
export function authErrorCode(error: {
  status: number
  code?: string
}): string | undefined {
  return error.status === 429 ? 'TOO_MANY_REQUESTS' : error.code
}
