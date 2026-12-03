'use client'

import { useId, useRef, type ReactNode } from 'react'
import { Button, type ButtonVariant } from './button'
import { SubmitButton } from './submit-button'

type ConfirmDialogProps = {
  triggerLabel: string
  triggerVariant?: ButtonVariant
  title: string
  description: ReactNode
  confirmLabel: string
  pendingLabel: string
  action: (formData: FormData) => void | Promise<void>
  /** Campos ocultos enviados com a confirmação (ex.: id do grupo). */
  children?: ReactNode
}

/**
 * Confirmação com o <dialog> nativo: showModal() já prende o foco,
 * fecha com Esc e devolve o foco ao botão que abriu.
 */
export function ConfirmDialog({
  triggerLabel,
  triggerVariant = 'danger',
  title,
  description,
  confirmLabel,
  pendingLabel,
  action,
  children,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  return (
    <>
      <Button
        variant={triggerVariant}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        {triggerLabel}
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="bg-branco text-tinta m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl p-6 backdrop:bg-black/40"
      >
        <h2 id={titleId} className="font-display text-xl font-bold">
          {title}
        </h2>
        <div id={descriptionId} className="text-grafite mt-2">
          {description}
        </div>
        <form action={action} className="mt-6 flex flex-wrap justify-end gap-3">
          {children}
          <Button
            variant="secondary"
            onClick={() => dialogRef.current?.close()}
          >
            Cancelar
          </Button>
          <SubmitButton variant={triggerVariant} pendingLabel={pendingLabel}>
            {confirmLabel}
          </SubmitButton>
        </form>
      </dialog>
    </>
  )
}
