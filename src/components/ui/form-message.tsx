import type { FormState } from '@/lib/form-state'
import { cn } from '@/lib/cn'

/**
 * Mensagem geral do formulário numa região aria-live: leitores de tela anunciam
 * o erro (ou o sucesso) assim que ele aparece. A região existe sempre, mesmo vazia.
 */
export function FormMessage({
  state,
  className,
}: {
  state: FormState
  className?: string
}) {
  const message = state.status === 'idle' ? undefined : state.message
  return (
    <div aria-live="polite" className={cn(!message && 'sr-only', className)}>
      {message && (
        <p
          className={cn(
            'rounded-xl px-4 py-3 text-sm font-medium',
            state.status === 'error'
              ? 'bg-deve/10 text-deve'
              : 'bg-recebe/10 text-recebe',
          )}
        >
          {message}
        </p>
      )}
    </div>
  )
}
