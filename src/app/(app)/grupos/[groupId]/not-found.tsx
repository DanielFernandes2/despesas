import Link from 'next/link'
import { buttonClasses } from '@/components/ui/button'

export default function GroupNotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-8">
      <h1 className="font-display text-3xl font-bold">Grupo não encontrado</h1>
      <p className="text-grafite">
        Este grupo não existe ou você não participa dele. Se alguém te convidou,
        abra o link de convite de novo.
      </p>
      <Link href="/" className={buttonClasses()}>
        Ir para seus grupos
      </Link>
    </div>
  )
}
