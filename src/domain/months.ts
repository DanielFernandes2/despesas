/** 'YYYY-MM' a partir de ano e mês (1–12). */
function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

/**
 * Os 12 meses que terminam no mês de `todayIso` ('YYYY-MM-DD'), do mais antigo ao atual.
 * Ex.: '2026-01-15' → ['2025-02', …, '2026-01'].
 */
export function lastTwelveMonths(todayIso: string): string[] {
  const year = Number(todayIso.slice(0, 4))
  const month = Number(todayIso.slice(5, 7))
  // Contar meses a partir do ano 0 evita tratar a virada de ano como caso especial.
  const current = year * 12 + (month - 1)
  return Array.from({ length: 12 }, (_, i) => {
    const index = current - 11 + i
    return monthKey(Math.floor(index / 12), (index % 12) + 1)
  })
}

/**
 * Uma linha por mês da janela, na ordem da janela; mês sem dado vira 0 (o gráfico
 * não pode "pular" meses). Linhas fora da janela são ignoradas.
 */
export function fillMonths(
  months: readonly string[],
  rows: readonly { month: string; cents: number }[],
): { month: string; cents: number }[] {
  const byMonth = new Map<string, number>()
  for (const row of rows) {
    byMonth.set(row.month, (byMonth.get(row.month) ?? 0) + row.cents)
  }
  return months.map((month) => ({ month, cents: byMonth.get(month) ?? 0 }))
}
