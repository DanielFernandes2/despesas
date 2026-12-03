import { cn } from '@/lib/cn'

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

/** Valor em fonte mono com algarismos de largura fixa — como numa notinha. */
export function Money({
  cents,
  currency = 'BRL',
  className,
}: {
  cents: number
  currency?: string
  className?: string
}) {
  return (
    <span className={cn('font-mono font-medium tabular-nums', className)}>
      {formatMoney(cents, currency)}
    </span>
  )
}
