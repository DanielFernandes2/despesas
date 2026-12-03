/** Esqueleto exibido enquanto os dados do grupo carregam. */
export default function GroupLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Carregando grupo…</span>
      <div className="bg-linha h-5 w-28 rounded" />
      <div className="bg-linha mt-4 h-9 w-2/3 rounded" />
      <div className="bg-linha mt-2 h-5 w-32 rounded" />
      <div className="bg-branco border-linha mt-6 h-48 rounded-xl border" />
    </div>
  )
}
