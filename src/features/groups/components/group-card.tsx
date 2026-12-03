import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import type { GroupSummary } from '@/server/groups/groups'
import { BalanceLine } from './balance-line'

/**
 * Cartão do grupo na home. O rodapé serrilhado (comanda) é a assinatura visual do app.
 * A máscara fica num elemento INTERNO: aplicada no link, ela cortaria o contorno de foco.
 */
export function GroupCard({ group }: { group: GroupSummary }) {
  const extra = group.memberCount - group.members.length

  return (
    <li>
      <Link
        href={`/grupos/${group.id}`}
        className="group block rounded-xl transition-transform hover:-translate-y-0.5"
      >
        <div className="bg-branco borda-comanda rounded-t-xl px-5 pt-5">
          <h2 className="font-display text-xl font-bold group-hover:underline">
            {group.name}
          </h2>
          <div className="mt-3 flex items-center gap-2">
            <span className="flex -space-x-2" aria-hidden="true">
              {group.members.map((member) => (
                <Avatar
                  key={member.id}
                  user={member}
                  size={28}
                  decorative
                  className="ring-branco ring-2"
                />
              ))}
            </span>
            <span className="text-grafite text-sm">
              {group.memberCount}{' '}
              {group.memberCount === 1 ? 'pessoa' : 'pessoas'}
              {extra > 0 && (
                <span className="sr-only">
                  {' '}
                  (mostrando {group.members.length})
                </span>
              )}
            </span>
          </div>
          <div className="border-linha mt-4 border-t border-dashed pt-3">
            <BalanceLine
              cents={group.myBalanceCents}
              currency={group.currency}
            />
          </div>
        </div>
      </Link>
    </li>
  )
}
