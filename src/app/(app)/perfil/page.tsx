import type { Metadata } from 'next'
import { Avatar } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { ProfileForm } from '@/features/profile/components/profile-form'
import { requireUser } from '@/server/session'

export const metadata: Metadata = { title: 'Perfil' }

export default async function ProfilePage() {
  const user = await requireUser('/perfil')

  return (
    <>
      <h1 className="font-display text-3xl font-bold">Perfil</h1>
      <Card className="mt-6 flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Avatar user={user} size={64} decorative />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{user.name}</p>
            <p className="text-grafite truncate">{user.email}</p>
          </div>
        </div>
        <p className="text-grafite text-sm">
          {user.image
            ? 'A foto vem da sua conta do GitHub ou Google.'
            : 'Entre com GitHub ou Google para usar a foto dessas contas.'}
        </p>
        <ProfileForm name={user.name} />
      </Card>
    </>
  )
}
