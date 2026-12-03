'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'

export type SocialProvider = 'github' | 'google'

const labels: Record<SocialProvider, string> = {
  github: 'Continuar com GitHub',
  google: 'Continuar com Google',
}

/** Só recebe os providers configurados no .env; sem nenhum, não renderiza nada. */
export function SocialButtons({
  providers,
  next,
}: {
  providers: SocialProvider[]
  next: string
}) {
  const [pending, setPending] = useState<SocialProvider | null>(null)
  if (providers.length === 0) return null

  async function signIn(provider: SocialProvider) {
    setPending(provider)
    // Redireciona para o GitHub/Google; em caso de erro volta para /entrar?error=...
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: next,
      errorCallbackURL: `/entrar?next=${encodeURIComponent(next)}`,
    })
    if (error) setPending(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className="text-grafite flex items-center gap-3 text-sm"
        aria-hidden="true"
      >
        <span className="bg-linha h-px flex-1" />
        ou
        <span className="bg-linha h-px flex-1" />
      </div>
      {providers.map((provider) => (
        <Button
          key={provider}
          variant="secondary"
          disabled={pending !== null}
          aria-disabled={pending !== null}
          onClick={() => signIn(provider)}
        >
          {pending === provider ? 'Redirecionando…' : labels[provider]}
        </Button>
      ))}
    </div>
  )
}
