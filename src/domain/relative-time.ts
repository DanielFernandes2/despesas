const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const sameYear = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'America/Sao_Paulo',
})
const otherYear = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'America/Sao_Paulo',
})

/**
 * "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias" e, depois de uma semana, a data
 * ("12 de nov."). Escrito à mão em vez de Intl.RelativeTimeFormat para ter textos
 * curtos e iguais em qualquer ambiente; `now` é parâmetro para ser testável.
 */
export function formatRelativeTime(date: Date, now: Date): string {
  const elapsed = now.getTime() - date.getTime()
  if (elapsed < MINUTE) return 'agora'
  if (elapsed < HOUR) return `há ${Math.floor(elapsed / MINUTE)} min`
  if (elapsed < DAY) return `há ${Math.floor(elapsed / HOUR)} h`
  if (elapsed < 2 * DAY) return 'ontem'
  if (elapsed < 7 * DAY) return `há ${Math.floor(elapsed / DAY)} dias`

  const format =
    date.getUTCFullYear() === now.getUTCFullYear() ? sameYear : otherYear
  return format.format(date)
}
