import { ArrowRight, Lock, Plus, UserPlus } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { formatMoney, Money } from '@/components/money'
import { Avatar } from '@/components/ui/avatar'
import { buttonClasses } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { deletePaymentAction } from '@/features/payments/actions'
import { cn } from '@/lib/cn'
import { getGroupBalances } from '@/server/balances/balances'
import { loadGroupForPage } from '@/server/groups/load-group'
import { orNotFound } from '@/server/not-found'
import { listRecentPayments } from '@/server/payments/payments'
import { requireUser } from '@/server/session'

type Props = {
  params: Promise<{ groupId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}/saldos`)
  const group = await loadGroupForPage(groupId, user.id)
  return { title: `Saldos · ${group.name}` }
}

export default async function GroupBalancesPage({
  params,
  searchParams,
}: Props) {
  const { groupId } = await params
  const { erro } = await searchParams
  const user = await requireUser(`/grupos/${groupId}/saldos`)
  const group = await loadGroupForPage(groupId, user.id)
  const { members, transfers } = await orNotFound(
    getGroupBalances(groupId, user.id),
  )
  const payments = await orNotFound(listRecentPayments(groupId, user.id))
  const paymentHref = `/grupos/${group.id}/pagamentos/novo`

  return (
    <div className="flex flex-col gap-5">
      <Card aria-labelledby="titulo-saldos">
        <div className="flex items-center justify-between gap-4">
          <h2 id="titulo-saldos" className="font-display text-xl font-bold">
            Quanto cada pessoa tem a receber ou deve
          </h2>
        </div>
        <ul className="divide-linha mt-2 flex flex-col divide-y">
          {members.map((member) => {
            const isMe = member.id === user.id
            return (
              <li key={member.id} className="flex items-center gap-3 py-3">
                <Avatar user={member} size={36} decorative />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {member.name}
                  {isMe && (
                    <span className="text-grafite font-normal"> (você)</span>
                  )}
                  {!member.active && (
                    <span className="text-grafite font-normal">
                      {' '}
                      (saiu do grupo)
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'shrink-0 text-right text-sm',
                    member.cents > 0 && 'text-recebe',
                    member.cents < 0 && 'text-deve',
                    member.cents === 0 && 'text-grafite',
                  )}
                >
                  {member.cents === 0 ? (
                    'tudo certo'
                  ) : (
                    <>
                      <span className="block">
                        {member.cents > 0 ? 'recebe' : 'deve'}
                      </span>
                      <Money
                        cents={Math.abs(member.cents)}
                        currency={group.currency}
                      />
                    </>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
        <Link
          href={`/grupos/${group.id}/configuracoes#convites`}
          className={buttonClasses({
            variant: 'ghost',
            size: 'sm',
            className: 'mt-2',
          })}
        >
          <UserPlus aria-hidden="true" size={18} />
          Convidar pessoas
        </Link>
      </Card>

      <section aria-labelledby="titulo-quitar">
        <h2 id="titulo-quitar" className="font-display mb-2 text-xl font-bold">
          Como quitar com menos transferências
        </h2>
        {transfers.length === 0 ? (
          <p className="text-grafite">
            Ninguém deve nada. Tudo certo por aqui.
          </p>
        ) : (
          <ul className="bg-branco borda-comanda divide-linha flex flex-col divide-y divide-dashed rounded-t-xl px-5 pt-2">
            {transfers.map((transfer) => (
              <li
                key={`${transfer.fromUserId}-${transfer.toUserId}`}
                className="flex flex-wrap items-center gap-x-2 gap-y-2 py-3"
              >
                <span className="flex flex-1 flex-wrap items-center gap-x-2">
                  <span className="font-semibold">
                    {transfer.fromUserId === user.id
                      ? 'Você'
                      : transfer.fromName}
                  </span>
                  <span className="text-grafite">paga</span>
                  <Money cents={transfer.cents} currency={group.currency} />
                  <ArrowRight
                    aria-hidden="true"
                    size={16}
                    className="text-grafite"
                  />
                  <span className="text-grafite">para</span>
                  <span className="font-semibold">
                    {transfer.toUserId === user.id ? 'você' : transfer.toName}
                  </span>
                </span>
                <Link
                  href={`${paymentHref}?de=${transfer.fromUserId}&para=${transfer.toUserId}&valor=${transfer.cents}`}
                  className={buttonClasses({
                    variant: 'secondary',
                    size: 'sm',
                  })}
                >
                  Registrar pagamento
                  <span className="sr-only">
                    {' '}
                    de {transfer.fromName} para {transfer.toName}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="text-grafite mt-3 text-sm">
          Calculado para que o grupo faça o menor número possível de
          transferências.
        </p>
        <Link
          href={paymentHref}
          className={buttonClasses({
            variant: 'ghost',
            size: 'sm',
            className: 'mt-1',
          })}
        >
          <Plus aria-hidden="true" size={18} />
          Registrar outro pagamento
        </Link>
      </section>

      <section aria-labelledby="titulo-pagamentos">
        <h2
          id="titulo-pagamentos"
          className="font-display mb-2 text-xl font-bold"
        >
          Pagamentos registrados
        </h2>
        {erro === 'pagamento-antigo' && (
          <p
            role="alert"
            className="bg-deve/10 text-deve mb-3 rounded-xl px-4 py-3 font-medium"
          >
            Este pagamento envolve quem já saiu do grupo e não pode ser
            desfeito.
          </p>
        )}
        {payments.length === 0 ? (
          <p className="text-grafite">Nenhum pagamento registrado ainda.</p>
        ) : (
          <ul className="bg-branco border-linha divide-linha flex flex-col divide-y rounded-xl border px-4">
            {payments.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p>
                    <span className="font-semibold">
                      {payment.fromUserId === user.id
                        ? 'Você'
                        : payment.fromName}
                    </span>{' '}
                    pagou{' '}
                    <Money
                      cents={payment.amountCents}
                      currency={group.currency}
                    />{' '}
                    para{' '}
                    <span className="font-semibold">
                      {payment.toUserId === user.id ? 'você' : payment.toName}
                    </span>
                  </p>
                  <p className="text-grafite text-sm">
                    {dayFormat.format(new Date(`${payment.date}T00:00:00Z`))}
                    {payment.note && ` · ${payment.note}`}
                  </p>
                </div>
                {payment.removable ? (
                  <ConfirmDialog
                    triggerLabel="Desfazer"
                    triggerVariant="ghost"
                    title="Desfazer este pagamento?"
                    description={`O pagamento de ${formatMoney(payment.amountCents, group.currency)} de ${payment.fromName} para ${payment.toName} sai dos saldos. O histórico registra que foi desfeito.`}
                    confirmLabel="Desfazer pagamento"
                    pendingLabel="Desfazendo…"
                    action={deletePaymentAction}
                  >
                    <input type="hidden" name="groupId" value={group.id} />
                    <input type="hidden" name="paymentId" value={payment.id} />
                  </ConfirmDialog>
                ) : (
                  <Lock
                    aria-label="não pode ser desfeito: envolve quem saiu do grupo"
                    className="text-grafite"
                    size={16}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
