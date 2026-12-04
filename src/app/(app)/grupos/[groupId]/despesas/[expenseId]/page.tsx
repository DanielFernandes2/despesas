import { Lock } from 'lucide-react'
import type { Metadata } from 'next'
import { BackLink } from '@/components/back-link'
import { Money } from '@/components/money'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { deleteExpenseAction } from '@/features/expenses/actions'
import { CATEGORY_INFO } from '@/features/expenses/categories'
import { ExpenseForm } from '@/features/expenses/components/expense-form'
import { todayInSaoPaulo } from '@/lib/today'
import { getExpense, type ExpenseDetail } from '@/server/expenses/expenses'
import { loadGroupForPage } from '@/server/groups/load-group'
import { orNotFound } from '@/server/not-found'
import { requireUser } from '@/server/session'

type Props = {
  params: Promise<{ groupId: string; expenseId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export const metadata: Metadata = { title: 'Despesa' }

const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

export default async function ExpensePage({ params, searchParams }: Props) {
  const { groupId, expenseId } = await params
  const { erro } = await searchParams
  const user = await requireUser(`/grupos/${groupId}/despesas/${expenseId}`)
  const group = await loadGroupForPage(groupId, user.id)
  const expense = await orNotFound(getExpense(groupId, expenseId, user.id))

  return (
    <>
      <BackLink href={`/grupos/${group.id}`}>{group.name}</BackLink>
      <h1 className="font-display mt-2 text-3xl font-bold break-words">
        {expense.editable ? 'Editar despesa' : expense.description}
      </h1>

      {(erro === 'antiga' || !expense.editable) && (
        <p
          role={erro === 'antiga' ? 'alert' : undefined}
          className="bg-papel border-linha mt-4 flex gap-2 rounded-xl border px-4 py-3"
        >
          <Lock aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
          Esta despesa envolve quem já saiu do grupo e não pode mais ser
          alterada.
        </p>
      )}

      {expense.editable ? (
        <>
          <Card className="mt-6">
            <ExpenseForm
              groupId={group.id}
              members={group.members.map(({ id, name }) => ({ id, name }))}
              currentUserId={user.id}
              today={todayInSaoPaulo()}
              expense={expense}
            />
          </Card>
          <div className="mt-6">
            <ConfirmDialog
              triggerLabel="Excluir despesa"
              title={`Excluir "${expense.description}"?`}
              description="Ela sai da lista e dos saldos de todo o grupo. O histórico registra a exclusão."
              confirmLabel="Excluir despesa"
              pendingLabel="Excluindo…"
              action={deleteExpenseAction}
            >
              <input type="hidden" name="groupId" value={group.id} />
              <input type="hidden" name="expenseId" value={expense.id} />
            </ConfirmDialog>
          </div>
        </>
      ) : (
        <ReadOnlyExpense expense={expense} currency={group.currency} />
      )}
    </>
  )
}

/** Visão só de leitura: quem participou já saiu, mas os dados continuam visíveis. */
function ReadOnlyExpense({
  expense,
  currency,
}: {
  expense: ExpenseDetail
  currency: string
}) {
  return (
    <Card className="mt-6">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-grafite">Valor</dt>
        <dd>
          <Money cents={expense.amountCents} currency={currency} />
        </dd>
        <dt className="text-grafite">Pago por</dt>
        <dd>{expense.paidByName}</dd>
        <dt className="text-grafite">Data</dt>
        <dd>{dayFormat.format(new Date(`${expense.date}T00:00:00Z`))}</dd>
        <dt className="text-grafite">Categoria</dt>
        <dd>{CATEGORY_INFO[expense.category].label}</dd>
      </dl>
      <h2 className="mt-5 font-semibold">Divisão</h2>
      <ul className="divide-linha mt-1 flex flex-col divide-y">
        {expense.shares.map((share) => (
          <li key={share.userId} className="flex justify-between py-2">
            <span>{share.name}</span>
            <Money cents={share.shareCents} currency={currency} />
          </li>
        ))}
      </ul>
    </Card>
  )
}
