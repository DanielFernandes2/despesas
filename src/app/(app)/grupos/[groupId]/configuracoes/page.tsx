import type { Metadata } from 'next'
import { BackLink } from '@/components/back-link'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { leaveGroupAction, revokeInviteAction } from '@/features/groups/actions'
import { CreateInvite } from '@/features/groups/components/create-invite'
import { GroupNameForm } from '@/features/groups/components/group-name-form'
import { loadGroupForPage } from '@/server/groups/load-group'
import { listActiveInvites } from '@/server/invites/invites'
import { orNotFound } from '@/server/not-found'
import { requireUser } from '@/server/session'

type Props = {
  params: Promise<{ groupId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}/configuracoes`)
  const group = await loadGroupForPage(groupId, user.id)
  return { title: `Configurações · ${group.name}` }
}

const errorMessages: Record<string, string> = {
  saldo: 'Quite seu saldo antes de sair do grupo.',
  permissao: 'Só quem administra o grupo pode fazer isso.',
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' })

export default async function GroupSettingsPage({
  params,
  searchParams,
}: Props) {
  const { groupId } = await params
  const { erro } = await searchParams
  const user = await requireUser(`/grupos/${groupId}/configuracoes`)

  const group = await loadGroupForPage(groupId, user.id)
  const invites = await orNotFound(listActiveInvites(groupId, user.id))
  const isOwner = group.myRole === 'OWNER'
  const error = typeof erro === 'string' ? errorMessages[erro] : undefined

  return (
    <>
      <BackLink href={`/grupos/${group.id}`}>{group.name}</BackLink>
      <h1 className="font-display mt-2 text-3xl font-bold">Configurações</h1>

      {error && (
        <p
          role="alert"
          className="bg-deve/10 text-deve mt-4 rounded-xl px-4 py-3 font-medium"
        >
          {error}
        </p>
      )}

      {isOwner && (
        <Card className="mt-6" aria-labelledby="titulo-nome">
          <h2 id="titulo-nome" className="font-display mb-4 text-xl font-bold">
            Nome do grupo
          </h2>
          <GroupNameForm
            mode="rename"
            groupId={group.id}
            currentName={group.name}
          />
        </Card>
      )}

      <Card
        id="convites"
        className="mt-5 scroll-mt-6"
        aria-labelledby="titulo-convites"
      >
        <h2 id="titulo-convites" className="font-display text-xl font-bold">
          Convites
        </h2>
        <p className="text-grafite mt-1 mb-4">
          Quem abrir o link e entrar na conta passa a fazer parte do grupo. Cada
          link vale por 7 dias.
        </p>
        <CreateInvite groupId={group.id} />

        {invites.length > 0 && (
          <div className="mt-6">
            <h3 className="font-semibold">Links ativos</h3>
            <ul className="divide-linha mt-2 flex flex-col divide-y">
              {invites.map((invite) => (
                <li
                  key={invite.id}
                  className="flex flex-wrap items-center gap-3 py-3"
                >
                  <div className="min-w-0 flex-1 text-sm">
                    <p>
                      Criado por {invite.createdByName} em{' '}
                      {dateFormat.format(invite.createdAt)}
                    </p>
                    <p className="text-grafite">
                      Vale até {dateFormat.format(invite.expiresAt)} ·{' '}
                      {invite.useCount === 1
                        ? 'usado 1 vez'
                        : `usado ${invite.useCount} vezes`}
                    </p>
                  </div>
                  {isOwner && (
                    <form action={revokeInviteAction}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input type="hidden" name="inviteId" value={invite.id} />
                      <Button type="submit" variant="ghost" size="sm">
                        Revogar
                      </Button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="titulo-sair">
        <h2 id="titulo-sair" className="font-display text-xl font-bold">
          Sair do grupo
        </h2>
        <p className="text-grafite mt-1 mb-4">
          Você só pode sair com o saldo zerado. As despesas antigas continuam no
          histórico.
        </p>
        <ConfirmDialog
          triggerLabel="Sair do grupo"
          title={`Sair de ${group.name}?`}
          description="Você deixa de ver o grupo. Para voltar, alguém precisa te mandar um novo convite."
          confirmLabel="Sair do grupo"
          pendingLabel="Saindo…"
          action={leaveGroupAction}
        >
          <input type="hidden" name="groupId" value={group.id} />
        </ConfirmDialog>
      </Card>
    </>
  )
}
