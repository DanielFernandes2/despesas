import 'server-only'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { safeReturnPath } from '@/lib/safe-return-path'
import { auth, type SessionUser } from './auth'

/**
 * Usuário da sessão atual (ou null). `cache` faz a consulta acontecer uma vez
 * por requisição, mesmo que layout, página e componentes chamem várias vezes.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null

  const { id, name, email, image } = session.user
  return { id, name, email, image: image ?? null }
})

/**
 * Checagem de autenticação de verdade (o proxy.ts é só otimista).
 * Sem sessão → manda para o login e volta para `returnTo` depois.
 */
export async function requireUser(returnTo?: string): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) {
    const next = safeReturnPath(returnTo)
    redirect(
      next === '/' ? '/entrar' : `/entrar?next=${encodeURIComponent(next)}`,
    )
  }
  return user
}
