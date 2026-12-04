'use server'

import { revalidatePath } from 'next/cache'
import { notFound, redirect } from 'next/navigation'
import { textField } from '@/lib/form-state'
import { ConflictError, NotFoundError } from '@/server/errors'
import { deletePayment, recordPayment } from '@/server/payments/payments'
import { requireUser } from '@/server/session'
import { parsePaymentForm, type PaymentFieldErrors } from './schemas'

export type PaymentFormState =
  | { status: 'idle' }
  | { status: 'error'; message?: string; fieldErrors?: PaymentFieldErrors }

const balancesPath = (groupId: string) => `/grupos/${groupId}/saldos`

export async function recordPaymentAction(
  _prev: PaymentFormState,
  formData: FormData,
): Promise<PaymentFormState> {
  const groupId = textField(formData, 'groupId')
  const user = await requireUser(`/grupos/${groupId}/pagamentos/novo`)

  const parsed = parsePaymentForm(formData)
  if (!parsed.ok) {
    return {
      status: 'error',
      message: 'Confira os campos destacados.',
      fieldErrors: parsed.error,
    }
  }

  try {
    await recordPayment(groupId, user.id, parsed.value)
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    if (error instanceof ConflictError) {
      if (error.code === 'SAME_PERSON') {
        return {
          status: 'error',
          fieldErrors: { toUserId: 'Escolha duas pessoas diferentes.' },
        }
      }
      if (error.code === 'INACTIVE_PARTICIPANT') {
        return {
          status: 'error',
          message:
            'Alguém selecionado não participa mais do grupo. Recarregue a página e tente de novo.',
        }
      }
    }
    throw error
  }

  revalidatePath(`/grupos/${groupId}`, 'layout')
  revalidatePath('/')
  redirect(balancesPath(groupId))
}

export async function deletePaymentAction(formData: FormData): Promise<void> {
  const groupId = textField(formData, 'groupId')
  const paymentId = textField(formData, 'paymentId')
  const user = await requireUser(balancesPath(groupId))

  try {
    await deletePayment(groupId, paymentId, user.id)
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    if (
      error instanceof ConflictError &&
      error.code === 'INVOLVES_FORMER_MEMBER'
    ) {
      redirect(`${balancesPath(groupId)}?erro=pagamento-antigo`)
    }
    throw error
  }

  revalidatePath(`/grupos/${groupId}`, 'layout')
  revalidatePath('/')
  redirect(balancesPath(groupId))
}
