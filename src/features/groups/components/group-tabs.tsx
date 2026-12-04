'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/cn'

/** Abas como links (cada uma é uma URL): funcionam com voltar/avançar e sem JavaScript. */
export function GroupTabs({ groupId }: { groupId: string }) {
  const pathname = usePathname()
  const base = `/grupos/${groupId}`
  const tabs = [
    { href: base, label: 'Despesas' },
    { href: `${base}/saldos`, label: 'Saldos' },
  ]

  return (
    <nav aria-label="Seções do grupo" className="border-linha mt-6 border-b">
      <ul className="-mb-px flex gap-1">
        {tabs.map((tab) => {
          const active = pathname === tab.href
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center border-b-2 px-4 font-semibold',
                  active
                    ? 'border-caneta text-caneta'
                    : 'text-grafite hover:text-tinta border-transparent',
                )}
              >
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
