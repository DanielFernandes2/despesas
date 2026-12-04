'use server'

import { revalidatePath } from 'next/cache'
import { notFound, redirect } from 'next/navigation'
import { textField } from '@/lib/form-state'
import { ConflictError, NotFoundError } from '@/server/errors'
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from '@/server/expenses/expenses'
import { requireUser } from '@/server/session'
import {
  parseExpenseForm,
  splitErrorMessage,
  type ExpenseFieldErrors,
} from './schemas'

export type ExpenseFormState =
  | { status: 'idle' }
  | { status: 'error'; message?: string; fieldErrors?: ExpenseFieldErrors }

const INACTIVE_MESSAGE =
  'Alguém selecionado não participa mais do grupo. Recarregue a página e tente de novo.'
const FORMER_MEMBER_MESSAGE =
  'Esta despesa envolve quem já saiu do grupo e não pode mais ser alterada.'

/** Traduz erros dos serviços para o estado do formulário (NotFound → 404). */
function toFormState(error: unknown): ExpenseFormState {
  if (error instanceof NotFoundError) notFound()
  if (error instanceof ConflictError) {
    switch (error.code) {
      case 'INVALID_SPLIT':
        return {
          status: 'error',
          fieldErrors: {
            split: error.details
              ? splitErrorMessage(error.details)
              : 'Confira a divisão.',
          },
        }
      case 'INACTIVE_PARTICIPANT':
        return { status: 'error', message: INACTIVE_MESSAGE }
      case 'INVOLVES_FORMER_MEMBER':
        return { status: 'error', message: FORMER_MEMBER_MESSAGE }
      default:
        break
    }
  }
  throw error
}

function groupPath(groupId: string) {
  return `/grupos/${groupId}`
}

function invalid(fieldErrors: ExpenseFieldErrors): ExpenseFormState {
  return {
    status: 'error',
    message: 'Confira os campos destacados.',
    fieldErrors,
  }
}

export async function createExpenseAction(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const groupId = textField(formData, 'groupId')
  const user = await requireUser(`${groupPath(groupId)}/despesas/nova`)

  const parsed = parseExpenseForm(formData)
  if (!parsed.ok) return invalid(parsed.error)

  try {
    await createExpense(groupId, user.id, parsed.value)
  } catch (error) {
    return toFormState(error)
  }

  revalidatePath(groupPath(groupId), 'layout')
  revalidatePath('/')
  redirect(groupPath(groupId))
}

export async function updateExpenseAction(
  _prev: ExpenseFormState,
  formData: FormData,
): Promise<ExpenseFormState> {
  const groupId = textField(formData, 'groupId')
  const expenseId = textField(formData, 'expenseId')
  const user = await requireUser(`${groupPath(groupId)}/despesas/${expenseId}`)

  const parsed = parseExpenseForm(formData)
  if (!parsed.ok) return invalid(parsed.error)

  try {
    await updateExpense(groupId, expenseId, user.id, parsed.value)
  } catch (error) {
    return toFormState(error)
  }

  revalidatePath(groupPath(groupId), 'layout')
  revalidatePath('/')
  redirect(groupPath(groupId))
}

export async function deleteExpenseAction(formData: FormData): Promise<void> {
  const groupId = textField(formData, 'groupId')
  const expenseId = textField(formData, 'expenseId')
  const expensePath = `${groupPath(groupId)}/despesas/${expenseId}`
  const user = await requireUser(expensePath)

  try {
    await deleteExpense(groupId, expenseId, user.id)
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    if (
      error instanceof ConflictError &&
      error.code === 'INVOLVES_FORMER_MEMBER'
    ) {
      redirect(`${expensePath}?erro=antiga`)
    }
    throw error
  }

  revalidatePath(groupPath(groupId), 'layout')
  revalidatePath('/')
  redirect(groupPath(groupId))
}
