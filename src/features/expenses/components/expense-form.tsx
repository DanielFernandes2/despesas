'use client'

import {
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/ui/form-message'
import {
  basisPointsToInputValue,
  centsToInputValue,
  parseMoneyToCents,
  parsePercentToBasisPoints,
} from '@/domain/money'
import { computeShares, type SplitMethod } from '@/domain/split'
import type { ExpenseCategory } from '@/generated/prisma/enums'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/format-money'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import type { ExpenseDetail } from '@/server/expenses/expenses'
import {
  createExpenseAction,
  updateExpenseAction,
  type ExpenseFormState,
} from '../actions'
import { CATEGORY_INFO, EXPENSE_CATEGORIES } from '../categories'
import { MAX_DESCRIPTION_LENGTH, splitErrorMessage } from '../schemas'

type Member = { id: string; name: string }

type Props = {
  groupId: string
  members: Member[]
  currentUserId: string
  today: string
  /** Presente na edição. */
  expense?: ExpenseDetail
}

const METHODS: { value: SplitMethod; label: string }[] = [
  { value: 'EQUAL', label: 'Igual' },
  { value: 'EXACT', label: 'Valores' },
  { value: 'PERCENT', label: 'Percentual' },
]

const idle: ExpenseFormState = { status: 'idle' }

const inputClass =
  'bg-branco border-borda-campo min-h-11 rounded-xl border px-3.5 text-base aria-invalid:border-2 aria-invalid:border-deve'

/** Valores iniciais por pessoa a partir da despesa (edição) ou vazios (criação). */
function initialPerPerson(
  members: Member[],
  expense: ExpenseDetail | undefined,
  format: (share: ExpenseDetail['shares'][number]) => string,
) {
  const byUser = new Map(expense?.shares.map((s) => [s.userId, s]))
  return Object.fromEntries(
    members.map((m) => {
      const share = byUser.get(m.id)
      return [m.id, share ? format(share) : '']
    }),
  )
}

export function ExpenseForm({
  groupId,
  members,
  currentUserId,
  today,
  expense,
}: Props) {
  const action = expense ? updateExpenseAction : createExpenseAction
  const [state, formAction, isPending] = useActionState(action, idle)
  const formRef = useRef<HTMLFormElement>(null)

  // Todos os campos são controlados: nada some se o servidor recusar o envio.
  const [description, setDescription] = useState(expense?.description ?? '')
  const [amount, setAmount] = useState(
    expense ? centsToInputValue(expense.amountCents) : '',
  )
  const [paidById, setPaidById] = useState(expense?.paidById ?? currentUserId)
  const [date, setDate] = useState(expense?.date ?? today)
  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? 'OTHER',
  )
  const [method, setMethod] = useState<SplitMethod>(
    expense?.splitMethod ?? 'EQUAL',
  )
  const [participants, setParticipants] = useState<Set<string>>(
    () =>
      new Set(
        expense?.splitMethod === 'EQUAL'
          ? expense.shares.map((s) => s.userId)
          : members.map((m) => m.id),
      ),
  )
  const [exact, setExact] = useState(() =>
    initialPerPerson(
      members,
      expense?.splitMethod === 'EXACT' ? expense : undefined,
      (s) => centsToInputValue(s.shareCents),
    ),
  )
  const [percent, setPercent] = useState(() =>
    initialPerPerson(
      members,
      expense?.splitMethod === 'PERCENT' ? expense : undefined,
      (s) => basisPointsToInputValue(s.percentBp ?? 0),
    ),
  )

  const errors = state.status === 'error' ? state.fieldErrors : undefined

  // Depois de um envio com erro, foco no primeiro campo inválido.
  useEffect(() => {
    if (state.status !== 'error') return
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus()
  }, [state])

  // Prévia ao vivo com as MESMAS funções de domínio que o servidor usa.
  const preview = useMemo(() => {
    const total = parseMoneyToCents(amount)
    if (!total.ok) {
      return {
        status: 'pending' as const,
        message: 'Informe o valor total para ver a divisão.',
      }
    }
    const split =
      method === 'EQUAL'
        ? { method, participantIds: [...participants] }
        : method === 'EXACT'
          ? {
              method,
              shares: members.map((m) => {
                const raw = exact[m.id]?.trim() ?? ''
                const parsed = raw === '' ? null : parseMoneyToCents(raw)
                return {
                  userId: m.id,
                  cents: parsed?.ok ? parsed.value : 0,
                }
              }),
            }
          : {
              method,
              shares: members.map((m) => {
                const raw = percent[m.id]?.trim() ?? ''
                const parsed =
                  raw === '' ? null : parsePercentToBasisPoints(raw)
                return {
                  userId: m.id,
                  basisPoints: parsed?.ok ? parsed.value : 0,
                }
              }),
            }
    const result = computeShares(total.value, split)
    if (!result.ok) {
      return {
        status: 'error' as const,
        message: splitErrorMessage(result.error),
      }
    }
    return {
      status: 'ok' as const,
      message: 'A divisão fecha certinho com o total.',
      shares: new Map(result.value.map((s) => [s.userId, s.shareCents])),
    }
  }, [amount, method, participants, exact, percent, members])

  // O servidor usa as mesmas regras da prévia: se a prévia já fecha, o erro que o
  // servidor devolveu antes é de uma versão antiga dos campos e não deve aparecer.
  const splitError = preview.status === 'ok' ? undefined : errors?.split

  const statusMessage = splitError ?? preview.message
  const announcedStatus = useDebouncedValue(statusMessage, 700)

  function toggleParticipant(id: string) {
    setParticipants((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const shareOf = (id: string) =>
    preview.status === 'ok' ? preview.shares.get(id) : undefined

  return (
    <form
      ref={formRef}
      // Envio manual (e não `action={formAction}`): com action, o React 19 chama
      // form.reset() depois de cada envio, e os campos controlados ficavam diferentes
      // do estado (ex.: rádio "Valores" na tela, "Igual" no DOM) — o reenvio mandava
      // o método errado. Bug encontrado no teste manual da Fase 4.
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startTransition(() => formAction(data))
      }}
      noValidate
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="groupId" value={groupId} />
      {expense && <input type="hidden" name="expenseId" value={expense.id} />}
      <FormMessage
        state={
          state.status === 'error'
            ? { status: 'error', message: state.message }
            : { status: 'idle' }
        }
      />

      <FieldShell id="descricao" label="Descrição" error={errors?.description}>
        <input
          id="descricao"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={MAX_DESCRIPTION_LENGTH}
          autoComplete="off"
          placeholder="Ex.: Jantar no sábado"
          aria-invalid={errors?.description ? true : undefined}
          aria-describedby={errors?.description ? 'descricao-erro' : undefined}
          className={inputClass}
        />
      </FieldShell>

      <div className="grid gap-5 sm:grid-cols-2">
        <FieldShell id="valor" label="Valor total" error={errors?.amount}>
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
              aria-describedby={errors?.amount ? 'valor-erro' : undefined}
              className={cn(inputClass, 'w-full pl-11 font-mono tabular-nums')}
            />
          </div>
        </FieldShell>

        <FieldShell id="pagador" label="Quem pagou" error={errors?.paidById}>
          <select
            id="pagador"
            name="paidById"
            value={paidById}
            onChange={(e) => setPaidById(e.target.value)}
            aria-invalid={errors?.paidById ? true : undefined}
            aria-describedby={errors?.paidById ? 'pagador-erro' : undefined}
            className={inputClass}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === currentUserId ? `${m.name} (você)` : m.name}
              </option>
            ))}
          </select>
        </FieldShell>

        <FieldShell id="data" label="Data" error={errors?.date}>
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
        </FieldShell>

        <FieldShell id="categoria" label="Categoria" error={errors?.category}>
          <select
            id="categoria"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            aria-invalid={errors?.category ? true : undefined}
            aria-describedby={errors?.category ? 'categoria-erro' : undefined}
            className={inputClass}
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_INFO[c].label}
              </option>
            ))}
          </select>
        </FieldShell>
      </div>

      <fieldset
        className="border-linha flex flex-col gap-4 rounded-xl border p-4"
        aria-describedby="divisao-status"
      >
        <legend className="px-1 font-semibold">Como dividir</legend>

        <div className="grid grid-cols-3 gap-2">
          {METHODS.map((m) => (
            <label
              key={m.value}
              className={cn(
                'flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm font-semibold',
                'has-[:focus-visible]:outline-caneta has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
                method === m.value
                  ? 'border-caneta bg-caneta text-branco'
                  : 'border-borda-campo bg-branco',
              )}
            >
              <input
                type="radio"
                name="splitMethod"
                value={m.value}
                checked={method === m.value}
                onChange={() => setMethod(m.value)}
                className="sr-only"
              />
              {m.label}
            </label>
          ))}
        </div>

        <ul className="divide-linha flex flex-col divide-y">
          {members.map((member) => {
            const label =
              member.id === currentUserId
                ? `${member.name} (você)`
                : member.name
            const share = shareOf(member.id)
            return (
              <li
                key={member.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
              >
                {method === 'EQUAL' ? (
                  <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      name="participants"
                      value={member.id}
                      aria-invalid={splitError ? true : undefined}
                      aria-describedby="divisao-status"
                      checked={participants.has(member.id)}
                      onChange={() => toggleParticipant(member.id)}
                      className="accent-caneta size-5"
                    />
                    <span className="flex-1">{label}</span>
                  </label>
                ) : (
                  // No celular o nome ocupa a linha toda; campo e prévia vão para baixo.
                  <label
                    htmlFor={`${method}-${member.id}`}
                    className="basis-full sm:flex-1 sm:basis-0"
                  >
                    {label}
                  </label>
                )}

                <div className="ml-auto flex items-center gap-3">
                  {method === 'EXACT' && (
                    <input
                      id={`EXACT-${member.id}`}
                      name={`exact:${member.id}`}
                      aria-invalid={splitError ? true : undefined}
                      aria-describedby="divisao-status"
                      value={exact[member.id] ?? ''}
                      onChange={(e) =>
                        setExact((c) => ({ ...c, [member.id]: e.target.value }))
                      }
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0,00"
                      className={cn(
                        inputClass,
                        'w-28 text-right font-mono tabular-nums',
                      )}
                    />
                  )}
                  {method === 'PERCENT' && (
                    <div className="flex items-center gap-1.5">
                      <input
                        id={`PERCENT-${member.id}`}
                        name={`percent:${member.id}`}
                        aria-invalid={splitError ? true : undefined}
                        aria-describedby="divisao-status"
                        value={percent[member.id] ?? ''}
                        onChange={(e) =>
                          setPercent((c) => ({
                            ...c,
                            [member.id]: e.target.value,
                          }))
                        }
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        className={cn(
                          inputClass,
                          'w-20 text-right font-mono tabular-nums',
                        )}
                      />
                      <span aria-hidden="true">%</span>
                    </div>
                  )}

                  {method !== 'EXACT' && (
                    <span className="text-grafite w-24 text-right font-mono text-sm tabular-nums">
                      {share !== undefined ? formatMoney(share) : '—'}
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        <p
          id="divisao-status"
          className={cn(
            'rounded-xl px-3 py-2 text-sm font-medium',
            splitError
              ? 'bg-deve/10 text-deve'
              : preview.status === 'ok'
                ? 'bg-recebe/10 text-recebe'
                : preview.status === 'error'
                  ? 'bg-deve/10 text-deve'
                  : 'text-grafite',
          )}
        >
          {statusMessage}
        </p>
        {/* Anunciado ao leitor de tela só depois de uma pausa na digitação (senão a
            cada tecla). O texto visível acima continua atualizando na hora. */}
        <p aria-live="polite" className="sr-only">
          {announcedStatus}
        </p>
      </fieldset>

      <Button
        type="submit"
        disabled={isPending}
        aria-disabled={isPending}
        className="self-start"
      >
        {isPending
          ? 'Salvando…'
          : expense
            ? 'Salvar alterações'
            : 'Salvar despesa'}
      </Button>
    </form>
  )
}

function FieldShell({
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
