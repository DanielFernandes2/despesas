import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { SignUpForm } from '@/features/auth/components/sign-up-form'
import { SocialButtons } from '@/features/auth/components/social-buttons'
import { configuredSocialProviders } from '@/features/auth/social-providers'
import { safeReturnPath } from '@/lib/safe-return-path'
import { getCurrentUser } from '@/server/session'

export const metadata: Metadata = { title: 'Criar conta' }

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SignUpPage({ searchParams }: Props) {
  const params = await searchParams
  const next = safeReturnPath(params.next)

  if (await getCurrentUser()) redirect(next)

  const signInHref =
    next === '/' ? '/entrar' : `/entrar?next=${encodeURIComponent(next)}`

  return (
    <>
      <h1 className="font-display text-3xl font-bold">Criar conta</h1>
      <p className="text-grafite mt-1 mb-6">
        Divida despesas com amigos sem planilha.
      </p>
      <SignUpForm next={next} />
      <div className="mt-4">
        <SocialButtons providers={configuredSocialProviders()} next={next} />
      </div>
      <p className="text-grafite mt-6 text-center text-sm">
        Já tem conta?{' '}
        <Link href={signInHref} className="text-caneta font-semibold underline">
          Entrar
        </Link>
      </p>
    </>
  )
}
