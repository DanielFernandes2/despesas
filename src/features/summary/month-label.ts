const short = new Intl.DateTimeFormat('pt-BR', {
  month: 'short',
  timeZone: 'UTC',
})
const long = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const toDate = (month: string) => new Date(`${month}-01T00:00:00Z`)

/** '2026-12' → 'dez' (rótulo curto do eixo). */
export function shortMonth(month: string): string {
  return short.format(toDate(month)).replace('.', '')
}

/** '2026-12' → 'dezembro de 2026' (tooltip, tabela, leitor de tela). */
export function longMonth(month: string): string {
  return long.format(toDate(month))
}
