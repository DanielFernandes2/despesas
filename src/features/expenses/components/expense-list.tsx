import { ChevronRight, Lock } from 'lucide-react'
import Link from 'next/link'
import { Money } from '@/components/money'
import type { ExpenseListItem } from '@/server/expenses/expenses'
import { CATEGORY_INFO } from '../categories'

// Datas de despesa não têm fuso (só dia): formatamos em UTC para o dia não "voltar".
const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

function groupByDate(items: ExpenseListItem[]) {
  const groups = new Map<string, ExpenseListItem[]>()
  for (const item of items) {
    groups.set(item.date, [...(groups.get(item.date) ?? []), item])
  }
  return [...groups]
}

export function ExpenseList({
  groupId,
  items,
  currentUserId,
  currency,
}: {
  groupId: string
  items: ExpenseListItem[]
  currentUserId: string
  currency: string
}) {
  return (
    <div className="flex flex-col gap-6">
      {groupByDate(items).map(([date, expenses]) => (
        <section key={date} aria-labelledby={`dia-${date}`}>
          <h2
            id={`dia-${date}`}
            className="text-grafite mb-2 text-sm font-semibold"
          >
            {dayFormat.format(new Date(`${date}T00:00:00Z`))}
          </h2>
          <ul className="bg-branco border-linha divide-linha divide-y overflow-hidden rounded-xl border">
            {expenses.map((expense) => {
              const { label, Icon } = CATEGORY_INFO[expense.category]
              const paidByMe = expense.paidBy.id === currentUserId
              return (
                <li key={expense.id}>
                  <Link
                    href={`/grupos/${groupId}/despesas/${expense.id}`}
                    className="hover:bg-papel flex items-center gap-3 px-4 py-3"
                  >
                    <span
                      className="bg-caneta/10 text-caneta flex size-10 shrink-0 items-center justify-center rounded-full"
                      title={label}
                    >
                      <Icon aria-hidden="true" size={20} />
                      <span className="sr-only">{label}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {expense.description}
                        {!expense.editable && (
                          <Lock
                            aria-label="não pode mais ser alterada"
                            className="text-grafite ml-1.5 inline"
                            size={14}
                          />
                        )}
                      </span>
                      <span className="text-grafite block text-sm">
                        {paidByMe
                          ? 'Você pagou'
                          : `${expense.paidBy.name} pagou`}{' '}
                        <Money
                          cents={expense.amountCents}
                          currency={currency}
                        />
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-sm">
                      {expense.myShareCents > 0 ? (
                        <>
                          <span className="text-grafite block">sua parte</span>
                          <Money
                            cents={expense.myShareCents}
                            currency={currency}
                          />
                        </>
                      ) : (
                        <span className="text-grafite">você não participa</span>
                      )}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="text-grafite shrink-0"
                      size={18}
                    />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
