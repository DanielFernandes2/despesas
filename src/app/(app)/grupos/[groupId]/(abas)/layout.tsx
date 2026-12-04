import { Settings } from 'lucide-react'
import Link from 'next/link'
import { BackLink } from '@/components/back-link'
import { Avatar } from '@/components/ui/avatar'
import { buttonClasses } from '@/components/ui/button'
import { GroupTabs } from '@/features/groups/components/group-tabs'
import { loadGroupForPage } from '@/server/groups/load-group'
import { requireUser } from '@/server/session'

type Props = {
  children: React.ReactNode
  params: Promise<{ groupId: string }>
}

/** Cabeçalho comum às abas Despesas e Saldos. */
export default async function GroupTabsLayout({ children, params }: Props) {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}`)
  const group = await loadGroupForPage(groupId, user.id)

  return (
    <>
      <BackLink href="/">Seus grupos</BackLink>
      <div className="mt-2 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold break-words">
            {group.name}
          </h1>
          <div className="mt-2 flex items-center gap-2">
            <span className="flex -space-x-2" aria-hidden="true">
              {group.members.slice(0, 6).map((member) => (
                <Avatar
                  key={member.id}
                  user={member}
                  size={26}
                  decorative
                  className="ring-papel ring-2"
                />
              ))}
            </span>
            <span className="text-grafite text-sm">
              {group.members.length}{' '}
              {group.members.length === 1 ? 'pessoa' : 'pessoas'} ·{' '}
              {group.currency}
            </span>
          </div>
        </div>
        <Link
          href={`/grupos/${group.id}/configuracoes`}
          className={buttonClasses({ variant: 'secondary', size: 'sm' })}
        >
          <Settings aria-hidden="true" size={18} />
          <span className="sr-only sm:not-sr-only">Configurações</span>
        </Link>
      </div>
      <GroupTabs groupId={group.id} />
      <div className="pt-6">{children}</div>
    </>
  )
}
