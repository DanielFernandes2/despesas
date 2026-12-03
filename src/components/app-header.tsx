import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import { buttonClasses } from '@/components/ui/button'
import { signOutAction } from '@/features/auth/actions'
import type { SessionUser } from '@/server/auth'
import { Logo } from './logo'

export function AppHeader({ user }: { user: SessionUser }) {
  return (
    <header className="border-linha bg-branco border-b">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2">
        <Logo />
        <nav aria-label="Conta" className="flex items-center gap-1">
          <Link
            href="/perfil"
            className={buttonClasses({ variant: 'ghost', size: 'sm' })}
          >
            <Avatar user={user} size={28} decorative />
            <span className="sr-only">Perfil de </span>
            <span className="max-w-[10rem] truncate">{user.name}</span>
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              className={buttonClasses({ variant: 'ghost', size: 'sm' })}
            >
              Sair
            </button>
          </form>
        </nav>
      </div>
    </header>
  )
}
