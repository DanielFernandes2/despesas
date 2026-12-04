import 'server-only'
import type { Prisma } from '@/generated/prisma/client'

/**
 * Trava a linha do grupo até o fim da transação (SELECT … FOR UPDATE).
 *
 * Toda operação que mexe em saldos (criar/editar/excluir despesa, sair do grupo) começa
 * por aqui. Assim elas rodam uma de cada vez por grupo: sem a trava, uma despesa criada
 * no mesmo instante em que alguém sai poderia deixar essa pessoa com saldo ≠ 0 —
 * cada transação veria o estado antigo da outra.
 */
export async function lockGroup(
  tx: Prisma.TransactionClient,
  groupId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM groups WHERE id = ${groupId}::uuid FOR UPDATE`
}
