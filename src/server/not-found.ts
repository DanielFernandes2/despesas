import 'server-only'
import { notFound } from 'next/navigation'
import { NotFoundError } from './errors'

/** Em páginas: NotFoundError do serviço vira a página 404 do Next.js. */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    throw error
  }
}
