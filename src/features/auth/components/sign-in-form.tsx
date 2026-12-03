'use client'

import { useRouter } from 'next/navigation'
import { useActionState } from 'react'
import { Field } from '@/components/ui/field'
import { FormMessage } from '@/components/ui/form-message'
import { SubmitButton } from '@/components/ui/submit-button'
import { authClient, authErrorCode } from '@/lib/auth-client'
import { fieldErrorsOf, textField, type FormState } from '@/lib/form-state'
import { useFocusFirstError } from '@/lib/use-focus-first-error'
import { authErrorMessage } from '../auth-error-message'
import { signInSchema } from '../schemas'

type SignInFormProps = {
  next: string
  /** Erro vindo do retorno do login social (?error=...). */
  initialError?: string
}

export function SignInForm({ next, initialError }: SignInFormProps) {
  const router = useRouter()

  const initialState: FormState = initialError
    ? { status: 'error', message: authErrorMessage(initialError) }
    : { status: 'idle' }

  const [state, formAction] = useActionState(
    async (_prev: FormState, formData: FormData): Promise<FormState> => {
      const values = { email: textField(formData, 'email') }
      const parsed = signInSchema.safeParse({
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

      const { error } = await authClient.signIn.email(parsed.data)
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
    initialState,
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
        autoComplete="current-password"
        required
        maxLength={128}
        error={errors?.password}
      />
      <SubmitButton pendingLabel="Entrando…">Entrar</SubmitButton>
    </form>
  )
}
