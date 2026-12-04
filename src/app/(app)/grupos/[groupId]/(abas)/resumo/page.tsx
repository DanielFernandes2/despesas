import type { Metadata } from 'next'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { CategoryBars } from '@/features/summary/components/category-bars'
import { MonthColumns } from '@/features/summary/components/month-columns'
import { SummaryTables } from '@/features/summary/components/summary-tables'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/format-money'
import { todayInSaoPaulo } from '@/lib/today'
import { loadGroupForPage } from '@/server/groups/load-group'
import { orNotFound } from '@/server/not-found'
import { requireUser } from '@/server/session'
import { getSpendingSummary } from '@/server/summary/summary'

type Props = {
  params: Promise<{ groupId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  const user = await requireUser(`/grupos/${groupId}/resumo`)
  const group = await loadGroupForPage(groupId, user.id)
  return { title: `Resumo · ${group.name}` }
}

export default async function GroupSummaryPage({
  params,
  searchParams,
}: Props) {
  const { groupId } = await params
  const { visao } = await searchParams
  const scope = visao === 'minha' ? 'mine' : 'group'
  const user = await requireUser(`/grupos/${groupId}/resumo`)
  const group = await loadGroupForPage(groupId, user.id)
  const summary = await orNotFound(
    getSpendingSummary(groupId, user.id, { scope, today: todayInSaoPaulo() }),
  )
  const base = `/grupos/${group.id}/resumo`

  const options = [
    { href: base, label: 'Total do grupo', active: scope === 'group' },
    {
      href: `${base}?visao=minha`,
      label: 'Minha parte',
      active: scope === 'mine',
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      {/* Filtro numa linha acima dos gráficos; links para cada visão ter sua URL. */}
      <nav aria-label="O que somar" className="flex gap-2">
        {options.map((o) => (
          <Link
            key={o.href}
            href={o.href}
            aria-current={o.active ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold',
              o.active
                ? 'border-caneta bg-caneta text-branco'
                : 'border-borda-campo bg-branco',
            )}
          >
            {o.label}
          </Link>
        ))}
      </nav>

      <Card>
        <p className="text-grafite text-sm">
          {scope === 'group'
            ? 'Gastos do grupo nos últimos 12 meses'
            : 'Sua parte nos gastos dos últimos 12 meses'}
        </p>
        <p className="font-display mt-1 text-4xl font-extrabold tabular-nums">
          {formatMoney(summary.totalCents, group.currency)}
        </p>
      </Card>

      {summary.totalCents === 0 ? (
        <p className="text-grafite">Sem despesas nos últimos 12 meses.</p>
      ) : (
        <>
          <Card aria-labelledby="titulo-categorias">
            <h2
              id="titulo-categorias"
              className="font-display mb-4 text-xl font-bold"
            >
              Por categoria
            </h2>
            <CategoryBars data={summary.byCategory} currency={group.currency} />
          </Card>

          <Card aria-labelledby="titulo-meses">
            <h2
              id="titulo-meses"
              className="font-display mb-2 text-xl font-bold"
            >
              Por mês
            </h2>
            <p className="text-grafite mb-3 text-sm">
              Passe o mouse ou use Tab para ver o valor de cada mês.
            </p>
            <MonthColumns data={summary.byMonth} currency={group.currency} />
          </Card>

          <SummaryTables summary={summary} currency={group.currency} />
        </>
      )}
    </div>
  )
}
