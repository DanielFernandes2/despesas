import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'
import { buildCsp, generateNonce } from '@/lib/csp'

const PROTECTED = [/^\/grupos(\/|$)/, /^\/perfil$/, /^\/convite\//]

/**
 * Roda antes de cada página:
 * 1. Content-Security-Policy com um nonce novo por requisição (o Next.js lê o cabeçalho
 *    da requisição e aplica o nonce aos próprios scripts).
 * 2. Redirecionamento OTIMISTA para o login nas rotas protegidas, sem cookie de sessão.
 *    Não é a checagem de segurança — a real é requireUser/requireMembership no servidor.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (PROTECTED.some((re) => re.test(pathname)) && !getSessionCookie(request)) {
    const login = new URL('/entrar', request.url)
    login.searchParams.set('next', pathname + search)
    return NextResponse.redirect(login)
  }

  const nonce = generateNonce()
  const csp = buildCsp(nonce, {
    dev: process.env.NODE_ENV === 'development',
    https: (process.env.BETTER_AUTH_URL ?? '').startsWith('https://'),
  })

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  // Todas as páginas, exceto arquivos estáticos e a API de autenticação (JSON, sem HTML).
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
      // Pré-carregamentos de rota (prefetch) não precisam de nonce novo.
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
