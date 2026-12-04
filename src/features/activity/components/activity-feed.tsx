import { Avatar } from '@/components/ui/avatar'
import { formatRelativeTime } from '@/domain/relative-time'
import type { ActivityItem } from '@/server/activity/activity'

const fullDate = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})

export function ActivityFeed({
  items,
  now,
}: {
  items: ActivityItem[]
  now: Date
}) {
  return (
    <ol className="bg-branco border-linha divide-linha flex flex-col divide-y rounded-xl border">
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3 px-4 py-3">
          <Avatar user={item.actor} size={32} decorative className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="break-words">
              {item.parts.map((part, i) =>
                part.strong ? (
                  <strong key={i} className="font-semibold">
                    {part.text}
                  </strong>
                ) : (
                  <span key={i}>{part.text}</span>
                ),
              )}
            </p>
            <time
              dateTime={item.createdAt.toISOString()}
              title={fullDate.format(item.createdAt)}
              className="text-grafite text-sm"
            >
              {formatRelativeTime(item.createdAt, now)}
            </time>
          </div>
        </li>
      ))}
    </ol>
  )
}
