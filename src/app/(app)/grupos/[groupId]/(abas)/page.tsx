import { Plus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonClasses } from '@/components/ui/button'
import { ExpenseList } from '@/features/expenses/components/expense-list'
import { listExpenses } from '@/server/expenses/expenses'
import { loadGroupForPage } from '@/server/groups/load-group'
import { orNotFound } from '@/server/not-found'
import { requireUser } from '@/server/session'

type Props = {
  params: Promise<{ groupId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}`)
  const group = await loadGroupForPage(groupId, user.id)
  return { title: group.name }
}

export default async function GroupExpensesPage({
  params,
  searchParams,
}: Props) {
  const { groupId } = await params
  const { cursor } = await searchParams
  const user = await requireUser(`/grupos/${groupId}`)
  const group = await loadGroupForPage(groupId, user.id)
  const { items, nextCursor } = await orNotFound(
    listExpenses(
      groupId,
      user.id,
      typeof cursor === 'string' ? cursor : undefined,
    ),
  )
  const newHref = `/grupos/${group.id}/despesas/nova`
  const isFirstPage = typeof cursor !== 'string'

  if (items.length === 0 && isFirstPage) {
    return (
      <div className="border-linha flex flex-col items-start gap-4 rounded-xl border border-dashed p-6">
        <p className="text-grafite">
          Nenhuma despesa ainda. Registre a primeira para ver quem deve o quê.
        </p>
        <Link href={newHref} className={buttonClasses()}>
          <Plus aria-hidden="true" size={18} />
          Nova despesa
        </Link>
      </div>
    )
  }

  return (
    <>
      <div className="mb-5 flex justify-end">
        <Link href={newHref} className={buttonClasses()}>
          <Plus aria-hidden="true" size={18} />
          Nova despesa
        </Link>
      </div>
      <ExpenseList
        groupId={group.id}
        items={items}
        currentUserId={user.id}
        currency={group.currency}
      />
      <div className="mt-6 flex flex-wrap gap-3">
        {!isFirstPage && (
          <Link
            href={`/grupos/${group.id}`}
            className={buttonClasses({ variant: 'secondary' })}
          >
            Voltar às mais recentes
          </Link>
        )}
        {nextCursor && (
          <Link
            href={`/grupos/${group.id}?cursor=${nextCursor}`}
            className={buttonClasses({ variant: 'secondary' })}
          >
            Ver despesas mais antigas
          </Link>
        )}
      </div>
    </>
  )
}
