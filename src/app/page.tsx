import { Plus } from 'lucide-react'
import Link from 'next/link'
import { AppHeader } from '@/components/app-header'
import { Logo } from '@/components/logo'
import { buttonClasses } from '@/components/ui/button'
import { GroupCard } from '@/features/groups/components/group-card'
import { listMyGroups } from '@/server/groups/groups'
import { getCurrentUser } from '@/server/session'

export default async function HomePage() {
  const user = await getCurrentUser()
  if (!user) return <Landing />

  const groups = await listMyGroups(user.id)

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-bold">Seus grupos</h1>
          {groups.length > 0 && (
            <Link href="/grupos/novo" className={buttonClasses({ size: 'sm' })}>
              <Plus aria-hidden="true" size={18} />
              Criar grupo
            </Link>
          )}
        </div>

        {groups.length === 0 ? (
          <div className="border-linha mt-8 flex flex-col items-start gap-4 rounded-xl border border-dashed p-6">
            <p className="text-grafite">
              Você ainda não tem grupos. Crie um para começar a dividir despesas
              — ou abra o link de convite que alguém te mandou.
            </p>
            <Link href="/grupos/novo" className={buttonClasses()}>
              <Plus aria-hidden="true" size={18} />
              Criar grupo
            </Link>
          </div>
        ) : (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2">
            {groups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </ul>
        )}
      </main>
    </>
  )
}

function Landing() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-10">
      <Logo />
      <main className="flex flex-1 flex-col justify-center gap-6 py-16">
        <h1 className="font-display text-5xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
          Racha a conta sem racha na amizade.
        </h1>
        <p className="text-grafite max-w-prose text-lg">
          Anote as despesas do grupo, veja quanto cada pessoa deve e quite tudo
          com o menor número de transferências.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/criar-conta" className={buttonClasses()}>
            Criar conta
          </Link>
          <Link
            href="/entrar"
            className={buttonClasses({ variant: 'secondary' })}
          >
            Entrar
          </Link>
        </div>
      </main>
    </div>
  )
}
