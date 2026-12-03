'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/server/auth'

/** Sair: apaga a sessão no banco (não só o cookie) e volta para o início. */
export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() })
  redirect('/')
}
