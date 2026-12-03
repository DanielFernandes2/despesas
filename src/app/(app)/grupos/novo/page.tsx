import type { Metadata } from 'next'
import { Card } from '@/components/ui/card'
import { GroupNameForm } from '@/features/groups/components/group-name-form'
import { BackLink } from '@/components/back-link'

export const metadata: Metadata = { title: 'Criar grupo' }

export default function NewGroupPage() {
  return (
    <>
      <BackLink href="/">Seus grupos</BackLink>
      <h1 className="font-display mt-2 text-3xl font-bold">Criar grupo</h1>
      <p className="text-grafite mt-1">
        Você poderá convidar as pessoas por link em seguida.
      </p>
      <Card className="mt-6">
        <GroupNameForm mode="create" />
      </Card>
    </>
  )
}
