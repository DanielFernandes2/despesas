'use client'

import { useActionState } from 'react'
import { Field } from '@/components/ui/field'
import { FormMessage } from '@/components/ui/form-message'
import { SubmitButton } from '@/components/ui/submit-button'
import { idleState } from '@/lib/form-state'
import { useFocusFirstError } from '@/lib/use-focus-first-error'
import { createGroupAction, renameGroupAction } from '../actions'
import { MAX_GROUP_NAME_LENGTH } from '../schemas'

type Props =
  { mode: 'create' } | { mode: 'rename'; groupId: string; currentName: string }

/** Mesmo formulário para criar e renomear: só muda a ação e o texto do botão. */
export function GroupNameForm(props: Props) {
  const action = props.mode === 'create' ? createGroupAction : renameGroupAction
  const [state, formAction] = useActionState(action, idleState)
  const formRef = useFocusFirstError(state)

  const errors = state.status === 'error' ? state.fieldErrors : undefined
  const value =
    state.status === 'error'
      ? state.values?.name
      : props.mode === 'rename'
        ? props.currentName
        : undefined

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormMessage state={state} />
      {props.mode === 'rename' && (
        <input type="hidden" name="groupId" value={props.groupId} />
      )}
      <Field
        label="Nome do grupo"
        name="name"
        required
        maxLength={MAX_GROUP_NAME_LENGTH}
        autoComplete="off"
        placeholder={
          props.mode === 'create' ? 'Ex.: Viagem a Paraty' : undefined
        }
        defaultValue={value}
        error={errors?.name}
      />
      <SubmitButton
        className="self-start"
        pendingLabel={props.mode === 'create' ? 'Criando…' : 'Salvando…'}
      >
        {props.mode === 'create' ? 'Criar grupo' : 'Salvar nome'}
      </SubmitButton>
    </form>
  )
}
