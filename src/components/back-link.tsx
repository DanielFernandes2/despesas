import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export function BackLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="text-caneta inline-flex min-h-11 items-center gap-1.5 font-semibold hover:underline"
    >
      <ArrowLeft aria-hidden="true" size={18} />
      {children}
    </Link>
  )
}
