'use client'

import { useActionState } from 'react'
import { Field } from '@/components/ui/field'
import { FormMessage } from '@/components/ui/form-message'
import { SubmitButton } from '@/components/ui/submit-button'
import { idleState } from '@/lib/form-state'
import { useFocusFirstError } from '@/lib/use-focus-first-error'
import { updateProfileAction } from '../actions'

export function ProfileForm({ name }: { name: string }) {
  const [state, formAction] = useActionState(updateProfileAction, idleState)
  const formRef = useFocusFirstError(state)
  const errors = state.status === 'error' ? state.fieldErrors : undefined
  const value = state.status === 'error' ? state.values?.name : name

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormMessage state={state} />
      <Field
        label="Nome"
        name="name"
        autoComplete="name"
        required
        maxLength={60}
        defaultValue={value}
        hint="É assim que você aparece para as pessoas dos seus grupos."
        error={errors?.name}
      />
      <SubmitButton pendingLabel="Salvando…" className="self-start">
        Salvar alterações
      </SubmitButton>
    </form>
  )
}
