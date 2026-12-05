import { CATEGORY_INFO } from '@/features/expenses/categories'
import { formatMoney } from '@/lib/format-money'
import type { SpendingSummary } from '@/server/summary/summary'
import { longMonth } from '../month-label'

/** Os mesmos números dos gráficos, em tabela (leitor de tela, impressão, conferência). */
export function SummaryTables({
  summary,
  currency,
}: {
  summary: SpendingSummary
  currency: string
}) {
  const cell = 'border-linha border-b py-1.5'
  return (
    <details className="group">
      <summary className="text-caneta inline-flex min-h-11 cursor-pointer items-center font-semibold">
        Ver os números em tabela
      </summary>
      <div className="mt-3 grid items-start gap-6 sm:grid-cols-2">
        <table className="w-full text-sm">
          <caption className="mb-1 text-left font-semibold">
            Por categoria
          </caption>
          <thead>
            <tr>
              <th scope="col" className={`${cell} text-left`}>
                Categoria
              </th>
              <th scope="col" className={`${cell} text-right`}>
                Valor
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.byCategory.map((c) => (
              <tr key={c.category}>
                <th scope="row" className={`${cell} text-left font-normal`}>
                  {CATEGORY_INFO[c.category].label}
                </th>
                <td className={`${cell} text-right font-mono tabular-nums`}>
                  {formatMoney(c.cents, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="w-full text-sm">
          <caption className="mb-1 text-left font-semibold">Por mês</caption>
          <thead>
            <tr>
              <th scope="col" className={`${cell} text-left`}>
                Mês
              </th>
              <th scope="col" className={`${cell} text-right`}>
                Valor
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.byMonth.map((m) => (
              <tr key={m.month}>
                <th scope="row" className={`${cell} text-left font-normal`}>
                  {longMonth(m.month)}
                </th>
                <td className={`${cell} text-right font-mono tabular-nums`}>
                  {formatMoney(m.cents, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
