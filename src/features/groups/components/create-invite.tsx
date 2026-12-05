'use client'

import { useActionState } from 'react'
import { SubmitButton } from '@/components/ui/submit-button'
import { createInviteAction, type InviteState } from '../actions'
import { CopyLinkButton } from './copy-link-button'

const initial: InviteState = { status: 'idle' }
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' })

/** Gera o link e o mostra UMA vez: só o hash fica no banco. */
export function CreateInvite({ groupId }: { groupId: string }) {
  const [state, formAction] = useActionState(createInviteAction, initial)

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction}>
        <input type="hidden" name="groupId" value={groupId} />
        <SubmitButton pendingLabel="Gerando…">
          {state.status === 'created'
            ? 'Gerar outro link'
            : 'Gerar link de convite'}
        </SubmitButton>
      </form>

      <div aria-live="polite">
        {state.status === 'error' && (
          <p className="bg-deve/10 text-deve rounded-xl px-4 py-3 text-sm font-medium">
            {state.message}
          </p>
        )}
        {state.status === 'created' && (
          <div className="bg-papel flex flex-col gap-3 rounded-xl p-4">
            <label htmlFor="link-convite" className="text-sm font-semibold">
              Link de convite
            </label>
            <input
              id="link-convite"
              readOnly
              value={state.inviteUrl}
              aria-describedby="link-convite-aviso"
              className="bg-branco border-borda-campo min-h-11 rounded-xl border px-3 font-mono text-sm"
              onFocus={(event) => event.currentTarget.select()}
            />
            <CopyLinkButton text={state.inviteUrl} inputId="link-convite" />
            <p id="link-convite-aviso" className="text-grafite text-sm">
              Guarde este link agora: por segurança ele não fica salvo. Vale até{' '}
              {dateFormat.format(new Date(state.expiresAt))}.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
