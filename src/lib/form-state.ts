import type { ZodError } from 'zod'

/** Estado devolvido por ações de formulário (Server Actions ou ações no cliente). */
export type FormState =
  | { status: 'idle' }
  | { status: 'success'; message?: string }
  | {
      status: 'error'
      /** Erro geral, mostrado no topo do formulário. */
      message?: string
      /** Primeiro erro de cada campo, pelo `name` do input. */
      fieldErrors?: Partial<Record<string, string>>
      /** Valores digitados, para o formulário não "apagar" o que a pessoa escreveu. */
      values?: Record<string, string>
    }

export const idleState: FormState = { status: 'idle' }

/** Primeira mensagem de erro de cada campo. */
export function fieldErrorsOf(
  error: ZodError,
): Partial<Record<string, string>> {
  const result: Partial<Record<string, string>> = {}
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '')
    if (field && !(field in result)) result[field] = issue.message
  }
  return result
}

/** Lê um campo de texto do FormData (ausente → ''). */
export function textField(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}
