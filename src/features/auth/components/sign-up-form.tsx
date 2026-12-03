'use client'

import { useRouter } from 'next/navigation'
import { useActionState } from 'react'
import { Field } from '@/components/ui/field'
import { FormMessage } from '@/components/ui/form-message'
import { SubmitButton } from '@/components/ui/submit-button'
import { authClient, authErrorCode } from '@/lib/auth-client'
import {
  fieldErrorsOf,
  idleState,
  textField,
  type FormState,
} from '@/lib/form-state'
import { useFocusFirstError } from '@/lib/use-focus-first-error'
import { authErrorMessage } from '../auth-error-message'
import { signUpSchema } from '../schemas'

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter()

  const [state, formAction] = useActionState(
    async (_prev: FormState, formData: FormData): Promise<FormState> => {
      const values = {
        name: textField(formData, 'name'),
        email: textField(formData, 'email'),
      }
      const parsed = signUpSchema.safeParse({
        ...values,
        password: textField(formData, 'password'),
      })
      if (!parsed.success) {
        return {
          status: 'error',
          fieldErrors: fieldErrorsOf(parsed.error),
          values,
        }
      }

      const { error } = await authClient.signUp.email(parsed.data)
      if (error) {
        return {
          status: 'error',
          message: authErrorMessage(authErrorCode(error)),
          values,
        }
      }

      router.replace(next)
      router.refresh()
      return { status: 'success' }
    },
    idleState,
  )

  const formRef = useFocusFirstError(state)
  const errors = state.status === 'error' ? state.fieldErrors : undefined
  const values = state.status === 'error' ? state.values : undefined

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
        defaultValue={values?.name}
        error={errors?.name}
      />
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={values?.email}
        error={errors?.email}
      />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        hint="Pelo menos 8 caracteres."
        error={errors?.password}
      />
      <SubmitButton pendingLabel="Criando conta…">Criar conta</SubmitButton>
    </form>
  )
}
