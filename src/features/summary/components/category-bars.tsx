import { formatMoney } from '@/lib/format-money'
import { CATEGORY_INFO } from '@/features/expenses/categories'
import type { SpendingSummary } from '@/server/summary/summary'

/**
 * Barras horizontais por categoria (uma série → sem legenda; o título diz o que é).
 * Comprimento proporcional ao maior valor; valor em texto na ponta. A barra é
 * decorativa para leitores de tela: o texto da linha já diz categoria e valor.
 */
export function CategoryBars({
  data,
  currency,
}: {
  data: SpendingSummary['byCategory']
  currency: string
}) {
  const max = Math.max(...data.map((d) => d.cents), 1)

  return (
    <ul className="flex flex-col gap-3">
      {data.map(({ category, cents }) => {
        const { label, Icon } = CATEGORY_INFO[category]
        return (
          <li
            key={category}
            className="grid grid-cols-[minmax(6.5rem,auto)_1fr] items-center gap-x-3"
          >
            <span className="flex items-center gap-2 text-sm">
              <Icon aria-hidden="true" size={16} className="text-grafite" />
              {label}
            </span>
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                // ≤ 24px de espessura; ponta arredondada (4px), base reta.
                className="bg-caneta h-3.5 rounded-r-[4px]"
                style={{ width: `${Math.max((cents / max) * 100, 1)}%` }}
              />
              <span className="font-mono text-sm whitespace-nowrap tabular-nums">
                {formatMoney(cents, currency)}
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
