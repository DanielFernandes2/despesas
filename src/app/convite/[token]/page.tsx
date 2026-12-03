import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { buttonClasses } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { SubmitButton } from '@/components/ui/submit-button'
import { acceptInviteAction } from '@/features/groups/actions'
import { requireMembership } from '@/server/groups/membership'
import { getInvitePreview } from '@/server/invites/invites'
import { requireUser } from '@/server/session'

type Props = { params: Promise<{ token: string }> }

export const metadata: Metadata = { title: 'Convite' }

const problems = {
  invalid: {
    title: 'Convite inválido',
    text: 'Este link não existe ou o grupo foi encerrado. Confira se copiou o link inteiro.',
  },
  expired: {
    title: 'Convite vencido',
    text: 'Este link passou da validade. Peça um link novo para quem te convidou.',
  },
  revoked: {
    title: 'Convite cancelado',
    text: 'Quem administra o grupo cancelou este link. Peça um link novo.',
  },
} as const

/**
 * Fica fora do layout (app) de propósito: exige login aqui mesmo, passando o caminho
 * do convite como destino — assim a pessoa volta para cá depois de entrar.
 */
export default async function InvitePage({ params }: Props) {
  const { token } = await params
  const user = await requireUser(`/convite/${token}`)
  const preview = await getInvitePreview(token)

  if (preview.status === 'valid') {
    const alreadyMember = await requireMembership(
      preview.groupId,
      user.id,
    ).then(
      () => true,
      () => false,
    )
    if (alreadyMember) redirect(`/grupos/${preview.groupId}`)
  }

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-md px-4 py-10">
        {preview.status === 'valid' ? (
          <Card className="flex flex-col gap-5">
            <h1 className="font-display text-2xl font-bold">
              {preview.inviterName} convidou você para{' '}
              <span className="text-caneta">{preview.groupName}</span>
            </h1>
            <p className="text-grafite">
              {preview.memberCount}{' '}
              {preview.memberCount === 1
                ? 'pessoa já participa'
                : 'pessoas já participam'}
              . Ao entrar, você vê as despesas e os saldos do grupo.
            </p>
            <form action={acceptInviteAction}>
              <input type="hidden" name="token" value={token} />
              <SubmitButton pendingLabel="Entrando…" className="w-full">
                Entrar no grupo
              </SubmitButton>
            </form>
          </Card>
        ) : (
          <Card className="flex flex-col items-start gap-4">
            <h1 className="font-display text-2xl font-bold">
              {problems[preview.status].title}
            </h1>
            <p className="text-grafite">{problems[preview.status].text}</p>
            <Link href="/" className={buttonClasses({ variant: 'secondary' })}>
              Ir para seus grupos
            </Link>
          </Card>
        )}
      </main>
    </>
  )
}
