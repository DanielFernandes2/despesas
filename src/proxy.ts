import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Redirecionamento OTIMISTA: sem cookie de sessão, nem tenta renderizar a página protegida.
 * Não é a checagem de segurança — o cookie pode existir e estar vencido ou ser falso.
 * A autorização real acontece no servidor (requireUser / requireMembership).
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next()

  const { pathname, search } = request.nextUrl
  const login = new URL('/entrar', request.url)
  login.searchParams.set('next', pathname + search)
  return NextResponse.redirect(login)
}

export const config = {
  matcher: ['/grupos/:path*', '/perfil', '/convite/:path*'],
}
