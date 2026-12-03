import Link from 'next/link'
import { Logo } from '@/components/logo'
import { buttonClasses } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 py-10">
      <Logo />
      <main className="flex flex-1 flex-col items-start justify-center gap-4">
        <h1 className="font-display text-3xl font-bold">
          Página não encontrada
        </h1>
        <p className="text-grafite">
          O endereço não existe ou você não tem acesso a ele.
        </p>
        <Link href="/" className={buttonClasses()}>
          Ir para o início
        </Link>
      </main>
    </div>
  )
}
