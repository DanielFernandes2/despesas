import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { SignInForm } from '@/features/auth/components/sign-in-form'
import { SocialButtons } from '@/features/auth/components/social-buttons'
import { configuredSocialProviders } from '@/features/auth/social-providers'
import { safeReturnPath } from '@/lib/safe-return-path'
import { getCurrentUser } from '@/server/session'

export const metadata: Metadata = { title: 'Entrar' }

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SignInPage({ searchParams }: Props) {
  const params = await searchParams
  const next = safeReturnPath(params.next)

  if (await getCurrentUser()) redirect(next)

  const error = typeof params.error === 'string' ? params.error : undefined
  const signUpHref =
    next === '/'
      ? '/criar-conta'
      : `/criar-conta?next=${encodeURIComponent(next)}`

  return (
    <>
      <h1 className="font-display text-3xl font-bold">Entrar</h1>
      <p className="text-grafite mt-1 mb-6">
        Veja seus grupos e quem deve o quê.
      </p>
      <SignInForm next={next} initialError={error} />
      <div className="mt-4">
        <SocialButtons providers={configuredSocialProviders()} next={next} />
      </div>
      <p className="text-grafite mt-6 text-center text-sm">
        Ainda não tem conta?{' '}
        <Link href={signUpHref} className="text-caneta font-semibold underline">
          Criar conta
        </Link>
      </p>
    </>
  )
}
