/**
 * Data de hoje ('YYYY-MM-DD') no fuso de São Paulo. Usar UTC faria uma despesa lançada
 * às 22h aparecer no dia seguinte. O locale 'en-CA' formata exatamente como YYYY-MM-DD.
 */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Confere se 'YYYY-MM-DD' é uma data de calendário real (2026-02-30 não é). */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  const year = date.getUTCFullYear()
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value) &&
    year >= 2000 &&
    year <= 2100
  )
}
