'use client'

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from 'react'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/ui/form-message'
import { parseMoneyToCents } from '@/domain/money'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/format-money'
import { recordPaymentAction, type PaymentFormState } from '../actions'
import { MAX_NOTE_LENGTH } from '../schemas'

type Member = { id: string; name: string }

type Props = {
  groupId: string
  members: Member[]
  currentUserId: string
  today: string
  prefill: { fromUserId?: string; toUserId?: string; amount?: string }
  /** Valor sugerido pela quitação, para avisar quando o pagamento é parcial. */
  suggestedCents?: number
}

const idle: PaymentFormState = { status: 'idle' }
const inputClass =
  'bg-branco border-borda-campo min-h-11 rounded-xl border px-3.5 text-base aria-invalid:border-2 aria-invalid:border-deve'

export function PaymentForm({
  groupId,
  members,
  currentUserId,
  today,
  prefill,
  suggestedCents,
}: Props) {
  const [state, formAction, isPending] = useActionState(
    recordPaymentAction,
    idle,
  )
  const formRef = useRef<HTMLFormElement>(null)

  const firstOther = members.find((m) => m.id !== currentUserId)?.id ?? ''
  const [fromUserId, setFromUserId] = useState(
    prefill.fromUserId ?? currentUserId,
  )
  const [toUserId, setToUserId] = useState(prefill.toUserId ?? firstOther)
  const [amount, setAmount] = useState(prefill.amount ?? '')
  const [date, setDate] = useState(today)
  const [note, setNote] = useState('')

  const errors = state.status === 'error' ? state.fieldErrors : undefined

  useEffect(() => {
    if (state.status !== 'error') return
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus()
  }, [state])

  // Aviso informativo: parcial, exato ou acima do sugerido.
  const parsed = parseMoneyToCents(amount)
  let hint: string | undefined
  if (suggestedCents !== undefined && parsed.ok) {
    if (parsed.value < suggestedCents) {
      hint = `Pagamento parcial: ainda faltarão ${formatMoney(suggestedCents - parsed.value)} para quitar.`
    } else if (parsed.value > suggestedCents) {
      hint =
        'O valor passa do sugerido: a diferença vira crédito para quem pagou.'
    } else {
      hint = 'Este valor quita a dívida sugerida.'
    }
  }

  const label = (m: Member) =>
    m.id === currentUserId ? `${m.name} (você)` : m.name

  return (
    <form
      ref={formRef}
      // Envio manual: evita o reset automático do React 19 nos campos controlados.
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startTransition(() => formAction(data))
      }}
      noValidate
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="groupId" value={groupId} />
      <FormMessage
        state={
          state.status === 'error'
            ? { status: 'error', message: state.message }
            : { status: 'idle' }
        }
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Shell id="pagou" label="Quem pagou" error={errors?.fromUserId}>
          <select
            id="pagou"
            name="fromUserId"
            value={fromUserId}
            onChange={(e) => setFromUserId(e.target.value)}
            aria-invalid={errors?.fromUserId ? true : undefined}
            aria-describedby={errors?.fromUserId ? 'pagou-erro' : undefined}
            className={inputClass}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {label(m)}
              </option>
            ))}
          </select>
        </Shell>
        <Shell id="recebeu" label="Para quem" error={errors?.toUserId}>
          <select
            id="recebeu"
            name="toUserId"
            value={toUserId}
            onChange={(e) => setToUserId(e.target.value)}
            aria-invalid={errors?.toUserId ? true : undefined}
            aria-describedby={errors?.toUserId ? 'recebeu-erro' : undefined}
            className={inputClass}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {label(m)}
              </option>
            ))}
          </select>
        </Shell>

        <Shell id="valor" label="Valor" error={errors?.amount}>
          <div className="relative">
            <span
              aria-hidden="true"
              className="text-grafite pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono"
            >
              R$
            </span>
            <input
              id="valor"
              name="amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              aria-invalid={errors?.amount ? true : undefined}
              aria-describedby={
                [errors?.amount && 'valor-erro', hint && 'valor-dica']
                  .filter(Boolean)
                  .join(' ') || undefined
              }
              className={cn(inputClass, 'w-full pl-11 font-mono tabular-nums')}
            />
          </div>
          {hint && (
            <p
              id="valor-dica"
              aria-live="polite"
              className="text-grafite text-sm"
            >
              {hint}
            </p>
          )}
        </Shell>

        <Shell id="data" label="Data" error={errors?.date}>
          <input
            id="data"
            name="date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            min="2000-01-01"
            max="2100-12-31"
            aria-invalid={errors?.date ? true : undefined}
            aria-describedby={errors?.date ? 'data-erro' : undefined}
            className={inputClass}
          />
        </Shell>
      </div>

      <Shell id="observacao" label="Observação (opcional)" error={errors?.note}>
        <input
          id="observacao"
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={MAX_NOTE_LENGTH}
          autoComplete="off"
          placeholder="Ex.: Pix"
          aria-invalid={errors?.note ? true : undefined}
          aria-describedby={errors?.note ? 'observacao-erro' : undefined}
          className={inputClass}
        />
      </Shell>

      <Button
        type="submit"
        disabled={isPending}
        aria-disabled={isPending}
        className="self-start"
      >
        {isPending ? 'Registrando…' : 'Registrar pagamento'}
      </Button>
    </form>
  )
}

function Shell({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-erro`} className="text-deve text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  )
}
