const formatters = new Map<string, Intl.NumberFormat>()

/** Formata centavos como moeda em pt-BR (ex.: 123456 → "R$ 1.234,56"). */
export function formatMoney(cents: number, currency = 'BRL'): string {
  let formatter = formatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency })
    formatters.set(currency, formatter)
  }
  return formatter.format(cents / 100)
}

/** Pontos-base como percentual em pt-BR (ex.: 3333 → "33,33%"). */
export function formatPercent(basisPoints: number): string {
  return `${(basisPoints / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}
