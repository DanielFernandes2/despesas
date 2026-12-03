import { Money } from '@/components/money'
import { cn } from '@/lib/cn'

/** "você recebe R$ X" / "você deve R$ X" / "tudo certo", com cor e texto (nunca só cor). */
export function BalanceLine({
  cents,
  currency,
  className,
}: {
  cents: number
  currency: string
  className?: string
}) {
  if (cents === 0) {
    return (
      <p className={cn('text-grafite', className)}>
        <Money cents={0} currency={currency} /> · tudo certo
      </p>
    )
  }

  const receives = cents > 0
  return (
    <p className={cn(receives ? 'text-recebe' : 'text-deve', className)}>
      {receives ? 'você recebe ' : 'você deve '}
      <Money cents={Math.abs(cents)} currency={currency} />
    </p>
  )
}
