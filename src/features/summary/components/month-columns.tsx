import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/format-money'
import type { SpendingSummary } from '@/server/summary/summary'
import { longMonth, shortMonth } from '../month-label'

const PLOT_HEIGHT = 160 // px

/**
 * Colunas por mês em HTML/CSS (texto com tamanho real no celular, ao contrário de um
 * SVG escalado). Cada coluna é focável: o tooltip aparece ao passar o mouse OU ao
 * navegar pelo teclado, só com CSS. Rótulo de valor só no maior mês (seletivo);
 * os demais valores estão no tooltip e na tabela.
 */
export function MonthColumns({
  data,
  currency,
}: {
  data: SpendingSummary['byMonth']
  currency: string
}) {
  const max = Math.max(...data.map((d) => d.cents), 0)
  const maxIndex = data.findIndex((d) => d.cents === max && max > 0)

  return (
    <div>
      <div className="relative" style={{ height: PLOT_HEIGHT + 24 }}>
        {/* Linha de referência no topo (valor máximo) — fina e discreta. */}
        <div
          aria-hidden="true"
          className="border-linha absolute inset-x-0 border-t"
          style={{ top: 24 }}
        />
        <ol
          className="absolute inset-x-0 bottom-0 flex items-end"
          style={{ height: PLOT_HEIGHT }}
        >
          {data.map((d, i) => {
            const height = max > 0 ? (d.cents / max) * PLOT_HEIGHT : 0
            const value = formatMoney(d.cents, currency)
            return (
              <li
                key={d.month}
                tabIndex={0}
                aria-label={`${longMonth(d.month)}: ${value}`}
                // A faixa inteira é a área de passar o mouse (maior que a barra).
                className="group relative flex h-full flex-1 items-end justify-center rounded-sm focus-visible:outline-offset-0"
              >
                {i === maxIndex && (
                  <span
                    aria-hidden="true"
                    className="text-grafite absolute font-mono text-xs whitespace-nowrap tabular-nums"
                    style={{ bottom: height + 4 }}
                  >
                    {value}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    // ≤ 24px de largura, ponta arredondada (4px), base reta.
                    'bg-caneta w-[min(24px,70%)] rounded-t-[4px] transition-opacity',
                    'group-hover:opacity-80 group-focus-visible:opacity-80',
                  )}
                  style={{ height: d.cents > 0 ? Math.max(height, 2) : 0 }}
                />
                <span
                  role="presentation"
                  className="bg-tinta text-branco pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg px-2 py-1 text-xs whitespace-nowrap shadow group-hover:block group-focus-visible:block"
                >
                  {longMonth(d.month)} · {value}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
      <div aria-hidden="true" className="border-borda-campo flex border-t">
        {data.map((d) => (
          <span
            key={d.month}
            className="text-grafite flex-1 pt-1 text-center text-xs"
          >
            {shortMonth(d.month)}
          </span>
        ))}
      </div>
    </div>
  )
}
