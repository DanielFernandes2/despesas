import 'server-only'
import { cache } from 'react'
import { orNotFound } from '../not-found'
import { getGroupDetail } from './groups'

/**
 * getGroupDetail com cache por requisição: generateMetadata (título da aba) e a página
 * usam o mesmo resultado sem consultar o banco duas vezes. Não membro → 404.
 */
export const loadGroupForPage = cache((groupId: string, userId: string) =>
  orNotFound(getGroupDetail(groupId, userId)),
)
