import type { Metadata } from 'next'
import { BackLink } from '@/components/back-link'
import { Card } from '@/components/ui/card'
import { parseMoneyToCents } from '@/domain/money'
import { PaymentForm } from '@/features/payments/components/payment-form'
import { paymentPrefill } from '@/features/payments/schemas'
import { todayInSaoPaulo } from '@/lib/today'
import { loadGroupForPage } from '@/server/groups/load-group'
import { requireUser } from '@/server/session'

type Props = {
  params: Promise<{ groupId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export const metadata: Metadata = { title: 'Registrar pagamento' }

export default async function NewPaymentPage({ params, searchParams }: Props) {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}/pagamentos/novo`)
  const group = await loadGroupForPage(groupId, user.id)
  const members = group.members.map(({ id, name }) => ({ id, name }))

  const prefill = paymentPrefill(
    await searchParams,
    members.map((m) => m.id),
  )
  const suggested = prefill.amount ? parseMoneyToCents(prefill.amount) : null

  return (
    <>
      <BackLink href={`/grupos/${group.id}/saldos`}>Saldos</BackLink>
      <h1 className="font-display mt-2 text-3xl font-bold">
        Registrar pagamento
      </h1>
      <p className="text-grafite mt-1">
        Anote um acerto feito fora do app (Pix, dinheiro…). Pode ser o valor
        todo ou só uma parte.
      </p>
      <Card className="mt-6">
        <PaymentForm
          groupId={group.id}
          members={members}
          currentUserId={user.id}
          today={todayInSaoPaulo()}
          prefill={prefill}
          suggestedCents={suggested?.ok ? suggested.value : undefined}
        />
      </Card>
    </>
  )
}
