'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { nameSchema } from '@/features/auth/schemas'
import { fieldErrorsOf, textField, type FormState } from '@/lib/form-state'
import { auth } from '@/server/auth'
import { requireUser } from '@/server/session'

const profileSchema = z.object({ name: nameSchema })

export async function updateProfileAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser('/perfil')

  const values = { name: textField(formData, 'name') }
  const parsed = profileSchema.safeParse(values)
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsOf(parsed.error), values }
  }

  await auth.api.updateUser({ body: parsed.data, headers: await headers() })
  revalidatePath('/', 'layout')
  return { status: 'success', message: 'Perfil atualizado.' }
}
