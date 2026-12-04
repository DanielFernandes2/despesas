import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonClasses } from '@/components/ui/button'
import { ActivityFeed } from '@/features/activity/components/activity-feed'
import { listActivity } from '@/server/activity/activity'
import { loadGroupForPage } from '@/server/groups/load-group'
import { orNotFound } from '@/server/not-found'
import { requireUser } from '@/server/session'

type Props = {
  params: Promise<{ groupId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}/historico`)
  const group = await loadGroupForPage(groupId, user.id)
  return { title: `Histórico · ${group.name}` }
}

export default async function GroupHistoryPage({
  params,
  searchParams,
}: Props) {
  const { groupId } = await params
  const { cursor } = await searchParams
  const user = await requireUser(`/grupos/${groupId}/historico`)
  const group = await loadGroupForPage(groupId, user.id)
  const { items, nextCursor } = await orNotFound(
    listActivity(
      groupId,
      user.id,
      typeof cursor === 'string' ? cursor : undefined,
    ),
  )
  const isFirstPage = typeof cursor !== 'string'
  const base = `/grupos/${group.id}/historico`

  return (
    <section aria-labelledby="titulo-historico">
      <h2 id="titulo-historico" className="sr-only">
        Histórico do grupo
      </h2>
      {items.length === 0 ? (
        <p className="text-grafite">Nada aconteceu neste grupo ainda.</p>
      ) : (
        <ActivityFeed items={items} now={new Date()} />
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        {!isFirstPage && (
          <Link href={base} className={buttonClasses({ variant: 'secondary' })}>
            Voltar às mais recentes
          </Link>
        )}
        {nextCursor && (
          <Link
            href={`${base}?cursor=${nextCursor}`}
            className={buttonClasses({ variant: 'secondary' })}
          >
            Ver atividades mais antigas
          </Link>
        )}
      </div>
    </section>
  )
}
