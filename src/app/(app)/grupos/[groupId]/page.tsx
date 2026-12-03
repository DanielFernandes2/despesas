import { Settings, UserPlus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { BackLink } from '@/components/back-link'
import { buttonClasses } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MemberList } from '@/features/groups/components/member-list'
import { loadGroupForPage } from '@/server/groups/load-group'
import { requireUser } from '@/server/session'

type Props = { params: Promise<{ groupId: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}`)
  const group = await loadGroupForPage(groupId, user.id)
  return { title: group.name }
}

export default async function GroupPage({ params }: Props) {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}`)
  const group = await loadGroupForPage(groupId, user.id)
  const settingsHref = `/grupos/${group.id}/configuracoes`

  return (
    <>
      <BackLink href="/">Seus grupos</BackLink>
      <div className="mt-2 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold break-words">
            {group.name}
          </h1>
          <p className="text-grafite mt-1">
            {group.members.length}{' '}
            {group.members.length === 1 ? 'pessoa' : 'pessoas'} ·{' '}
            {group.currency}
          </p>
        </div>
        <Link
          href={settingsHref}
          className={buttonClasses({ variant: 'secondary', size: 'sm' })}
        >
          <Settings aria-hidden="true" size={18} />
          Configurações
        </Link>
      </div>

      <Card className="mt-6" aria-labelledby="titulo-pessoas">
        <div className="flex items-center justify-between gap-4">
          <h2 id="titulo-pessoas" className="font-display text-xl font-bold">
            Pessoas
          </h2>
          <Link
            href={`${settingsHref}#convites`}
            className={buttonClasses({ variant: 'ghost', size: 'sm' })}
          >
            <UserPlus aria-hidden="true" size={18} />
            Convidar pessoas
          </Link>
        </div>
        <MemberList members={group.members} currentUserId={user.id} />
      </Card>

      <Card className="mt-5" aria-labelledby="titulo-despesas">
        <h2 id="titulo-despesas" className="font-display text-xl font-bold">
          Despesas
        </h2>
        <p className="text-grafite mt-2">Nenhuma despesa registrada ainda.</p>
      </Card>
    </>
  )
}
