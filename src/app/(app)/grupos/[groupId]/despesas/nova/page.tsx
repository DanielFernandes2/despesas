import type { Metadata } from 'next'
import { BackLink } from '@/components/back-link'
import { Card } from '@/components/ui/card'
import { ExpenseForm } from '@/features/expenses/components/expense-form'
import { todayInSaoPaulo } from '@/lib/today'
import { loadGroupForPage } from '@/server/groups/load-group'
import { requireUser } from '@/server/session'

type Props = { params: Promise<{ groupId: string }> }

export const metadata: Metadata = { title: 'Nova despesa' }

export default async function NewExpensePage({ params }: Props) {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}/despesas/nova`)
  const group = await loadGroupForPage(groupId, user.id)

  return (
    <>
      <BackLink href={`/grupos/${group.id}`}>{group.name}</BackLink>
      <h1 className="font-display mt-2 text-3xl font-bold">Nova despesa</h1>
      <Card className="mt-6">
        <ExpenseForm
          groupId={group.id}
          members={group.members.map(({ id, name }) => ({ id, name }))}
          currentUserId={user.id}
          today={todayInSaoPaulo()}
        />
      </Card>
    </>
  )
}
