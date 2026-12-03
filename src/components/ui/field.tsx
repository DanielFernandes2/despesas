import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

type FieldProps = Omit<ComponentProps<'input'>, 'name' | 'id'> & {
  label: string
  name: string
  /** Use quando dois formulários da mesma página têm campos com o mesmo nome. */
  id?: string
  hint?: string
  error?: string
}

/**
 * Campo com rótulo, dica e erro ligados por id:
 * leitores de tela anunciam a dica e o erro ao focar o campo.
 */
export function Field({
  label,
  name,
  id = `campo-${name}`,
  hint,
  error,
  className,
  ...inputProps
}: FieldProps) {
  const hintId = hint ? `${id}-dica` : undefined
  const errorId = error ? `${id}-erro` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'bg-branco min-h-11 rounded-xl border px-3.5 text-base',
          'border-borda-campo placeholder:text-grafite',
          'aria-invalid:border-deve aria-invalid:border-2',
        )}
        {...inputProps}
      />
      {hint && (
        <p id={hintId} className="text-grafite text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-deve text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  )
}
