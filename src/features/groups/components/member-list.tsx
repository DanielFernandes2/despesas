import { Avatar } from '@/components/ui/avatar'
import type { GroupDetail } from '@/server/groups/groups'

export function MemberList({
  members,
  currentUserId,
}: {
  members: GroupDetail['members']
  currentUserId: string
}) {
  return (
    <ul className="divide-linha flex flex-col divide-y">
      {members.map((member) => (
        <li key={member.id} className="flex items-center gap-3 py-3">
          <Avatar user={member} size={36} decorative />
          <span className="min-w-0 flex-1 truncate font-medium">
            {member.name}
            {member.id === currentUserId && (
              <span className="text-grafite font-normal"> (você)</span>
            )}
          </span>
          {member.role === 'OWNER' && (
            <span className="bg-caneta/10 text-caneta rounded-full px-2.5 py-0.5 text-xs font-semibold">
              administra
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
