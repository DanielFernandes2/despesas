import { AppHeader } from '@/components/app-header'
import { requireUser } from '@/server/session'

/** Área logada: perfil, grupos e convites. */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await requireUser()
  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-3xl px-4 py-8">{children}</main>
    </>
  )
}
