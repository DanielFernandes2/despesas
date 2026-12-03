import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'border-linha bg-branco rounded-xl border p-5 shadow-[0_1px_2px_rgb(23_32_42/0.06)]',
        className,
      )}
      {...props}
    />
  )
}
