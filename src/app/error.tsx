'use client'

import { Button } from '@/components/ui/button'

/** Erro inesperado no servidor: mensagem neutra (sem detalhes internos) e opção de tentar de novo. */
export default function GlobalError({
  reset,
}: {
  error: Error
  reset: () => void
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-4">
      <h1 className="font-display text-3xl font-bold">Algo deu errado</h1>
      <p className="text-grafite">
        Não foi possível carregar esta página. Tente de novo em instantes.
      </p>
      <Button onClick={reset}>Tentar de novo</Button>
    </main>
  )
}
