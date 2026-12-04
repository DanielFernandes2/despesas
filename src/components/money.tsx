import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/format-money'

export { formatMoney }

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
