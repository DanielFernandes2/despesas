import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Junta classes condicionalmente (clsx) e resolve conflitos do Tailwind (twMerge):
 * cn('px-4', 'px-2') → 'px-2'. Permite que quem usa um componente sobrescreva estilos.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
