'use server'

import { revalidatePath } from 'next/cache'
import { notFound, redirect } from 'next/navigation'
import { textField, type FormState } from '@/lib/form-state'
import { env } from '@/server/env'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/errors'
import { createGroup, leaveGroup, renameGroup } from '@/server/groups/groups'
import {
  acceptInvite,
  createInvite,
  revokeInvite,
} from '@/server/invites/invites'
import { requireUser } from '@/server/session'
import { groupNameSchema } from './schemas'

/*
 * Server Actions são endpoints públicos: cada uma revalida a sessão (requireUser),
 * valida a entrada (Zod) e deixa a autorização para o serviço (requireMembership).
 */

const FORBIDDEN_MESSAGE = 'Só quem administra o grupo pode fazer isso.'

function settingsPath(groupId: string) {
  return `/grupos/${groupId}/configuracoes`
}

/** O schema do nome valida um campo só; o erro vai para o campo "name". */
function nameError(
  message: string | undefined,
  values: Record<string, string>,
): FormState {
  return { status: 'error', fieldErrors: { name: message }, values }
}

export async function createGroupAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser('/grupos/novo')

  const values = { name: textField(formData, 'name') }
  const parsed = groupNameSchema.safeParse(values.name)
  if (!parsed.success) {
    return nameError(parsed.error.issues[0]?.message, values)
  }

  const group = await createGroup(user.id, { name: parsed.data })
  revalidatePath('/')
  redirect(`/grupos/${group.id}`)
}

export async function renameGroupAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const groupId = textField(formData, 'groupId')
  const user = await requireUser(settingsPath(groupId))

  const values = { name: textField(formData, 'name') }
  const parsed = groupNameSchema.safeParse(values.name)
  if (!parsed.success) {
    return nameError(parsed.error.issues[0]?.message, values)
  }

  try {
    await renameGroup(groupId, user.id, { name: parsed.data })
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    if (error instanceof ForbiddenError) {
      return { status: 'error', message: FORBIDDEN_MESSAGE, values }
    }
    throw error
  }

  revalidatePath(`/grupos/${groupId}`, 'layout')
  revalidatePath('/')
  return { status: 'success', message: 'Nome do grupo atualizado.' }
}

export type InviteState =
  | { status: 'idle' }
  | { status: 'created'; inviteUrl: string; expiresAt: string }
  | { status: 'error'; message: string }

export async function createInviteAction(
  _prev: InviteState,
  formData: FormData,
): Promise<InviteState> {
  const groupId = textField(formData, 'groupId')
  const user = await requireUser(settingsPath(groupId))

  let invite: Awaited<ReturnType<typeof createInvite>>
  try {
    invite = await createInvite(groupId, user.id)
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    if (error instanceof ConflictError && error.code === 'TOO_MANY_INVITES') {
      return {
        status: 'error',
        message:
          'Este grupo já tem 10 links ativos. Revogue um antes de gerar outro.',
      }
    }
    throw error
  }

  revalidatePath(settingsPath(groupId))
  return {
    status: 'created',
    inviteUrl: new URL(
      `/convite/${invite.token}`,
      env.BETTER_AUTH_URL,
    ).toString(),
    expiresAt: invite.expiresAt.toISOString(),
  }
}

export async function revokeInviteAction(formData: FormData): Promise<void> {
  const groupId = textField(formData, 'groupId')
  const inviteId = textField(formData, 'inviteId')
  const user = await requireUser(settingsPath(groupId))

  try {
    await revokeInvite(groupId, inviteId, user.id)
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    if (error instanceof ForbiddenError) {
      redirect(`${settingsPath(groupId)}?erro=permissao`)
    }
    throw error
  }

  revalidatePath(settingsPath(groupId))
}

export async function leaveGroupAction(formData: FormData): Promise<void> {
  const groupId = textField(formData, 'groupId')
  const user = await requireUser(settingsPath(groupId))

  try {
    await leaveGroup(groupId, user.id)
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    if (error instanceof ConflictError && error.code === 'NONZERO_BALANCE') {
      redirect(`${settingsPath(groupId)}?erro=saldo`)
    }
    throw error
  }

  revalidatePath('/')
  redirect('/')
}

export async function acceptInviteAction(formData: FormData): Promise<void> {
  const token = textField(formData, 'token')
  const invitePath = `/convite/${encodeURIComponent(token)}`
  const user = await requireUser(invitePath)

  let groupId: string
  try {
    ;({ groupId } = await acceptInvite(token, user.id))
  } catch (error) {
    // Convite ficou inválido entre abrir a página e clicar: a página explica o motivo.
    if (error instanceof NotFoundError) redirect(invitePath)
    throw error
  }

  revalidatePath('/')
  redirect(`/grupos/${groupId}`)
}
