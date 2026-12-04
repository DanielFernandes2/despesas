import {
  Car,
  HeartPulse,
  House,
  Lightbulb,
  PartyPopper,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingBasket,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import type { ExpenseCategory } from '@/generated/prisma/enums'

/** Ordem em que as categorias aparecem no formulário. */
export const EXPENSE_CATEGORIES = [
  'FOOD',
  'GROCERIES',
  'TRANSPORT',
  'HOUSING',
  'UTILITIES',
  'ENTERTAINMENT',
  'TRAVEL',
  'SHOPPING',
  'HEALTH',
  'OTHER',
] as const satisfies readonly ExpenseCategory[]

export const CATEGORY_INFO: Record<
  ExpenseCategory,
  { label: string; Icon: LucideIcon }
> = {
  FOOD: { label: 'Alimentação', Icon: Utensils },
  GROCERIES: { label: 'Mercado', Icon: ShoppingBasket },
  TRANSPORT: { label: 'Transporte', Icon: Car },
  HOUSING: { label: 'Moradia', Icon: House },
  UTILITIES: { label: 'Contas', Icon: Lightbulb },
  ENTERTAINMENT: { label: 'Lazer', Icon: PartyPopper },
  TRAVEL: { label: 'Viagem', Icon: Plane },
  SHOPPING: { label: 'Compras', Icon: ShoppingBag },
  HEALTH: { label: 'Saúde', Icon: HeartPulse },
  OTHER: { label: 'Outros', Icon: Receipt },
}

export function isExpenseCategory(value: string): value is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(value)
}
