import { allocate } from './allocate'
import { err, ok, type Result } from './result'

export type SplitMethod = 'EQUAL' | 'EXACT' | 'PERCENT'

export type SplitInput =
  | { method: 'EQUAL'; participantIds: string[] }
  | { method: 'EXACT'; shares: { userId: string; cents: number }[] }
  | { method: 'PERCENT'; shares: { userId: string; basisPoints: number }[] }

export type Share = {
  userId: string
  shareCents: number
  percentBp: number | null
}

export type SplitError =
  | { code: 'NO_PARTICIPANTS' }
  | { code: 'DUPLICATE_PARTICIPANT'; userId: string }
  | { code: 'NEGATIVE_VALUE'; userId: string }
  /** differenceCents > 0: falta; < 0: sobra. */
  | { code: 'EXACT_SUM_MISMATCH'; differenceCents: number }
  /** differenceBp > 0: falta; < 0: sobra. */
  | { code: 'PERCENT_SUM_MISMATCH'; differenceBp: number }

const FULL_PERCENT_BP = 10_000

/** Ordem estável e independente de idioma (não usa localeCompare). */
function byUserId(a: { userId: string }, b: { userId: string }) {
  return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0
}

function findDuplicate(ids: string[]): string | undefined {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) return id
    seen.add(id)
  }
  return undefined
}

/**
 * Calcula a parte de cada pessoa em centavos. A soma das partes é SEMPRE igual ao total
 * (invariante gravado no banco). Saída ordenada por userId; quem fica com 0 não participa.
 */
export function computeShares(
  amountCents: number,
  split: SplitInput,
): Result<Share[], SplitError> {
  const ids =
    split.method === 'EQUAL'
      ? split.participantIds
      : split.shares.map((s) => s.userId)

  const duplicate = findDuplicate(ids)
  if (duplicate !== undefined) {
    return err({ code: 'DUPLICATE_PARTICIPANT', userId: duplicate })
  }

  switch (split.method) {
    case 'EQUAL': {
      if (ids.length === 0) return err({ code: 'NO_PARTICIPANTS' })
      const sorted = [...ids].sort()
      const parts = allocate(
        amountCents,
        sorted.map(() => 1),
      )
      return ok(
        sorted.map((userId, i) => ({
          userId,
          shareCents: parts[i]!,
          percentBp: null,
        })),
      )
    }

    case 'EXACT': {
      const negative = split.shares.find((s) => s.cents < 0)
      if (negative)
        return err({ code: 'NEGATIVE_VALUE', userId: negative.userId })

      const participating = split.shares.filter((s) => s.cents > 0)
      if (participating.length === 0) return err({ code: 'NO_PARTICIPANTS' })

      const sum = participating.reduce((total, s) => total + s.cents, 0)
      if (sum !== amountCents) {
        return err({
          code: 'EXACT_SUM_MISMATCH',
          differenceCents: amountCents - sum,
        })
      }
      return ok(
        participating
          .map((s) => ({
            userId: s.userId,
            shareCents: s.cents,
            percentBp: null,
          }))
          .sort(byUserId),
      )
    }

    case 'PERCENT': {
      const negative = split.shares.find((s) => s.basisPoints < 0)
      if (negative)
        return err({ code: 'NEGATIVE_VALUE', userId: negative.userId })

      const sum = split.shares.reduce((total, s) => total + s.basisPoints, 0)
      if (sum !== FULL_PERCENT_BP) {
        return err({
          code: 'PERCENT_SUM_MISMATCH',
          differenceBp: FULL_PERCENT_BP - sum,
        })
      }

      const participating = split.shares
        .filter((s) => s.basisPoints > 0)
        .sort(byUserId)
      const parts = allocate(
        amountCents,
        participating.map((s) => s.basisPoints),
      )
      return ok(
        participating.map((s, i) => ({
          userId: s.userId,
          shareCents: parts[i]!,
          percentBp: s.basisPoints,
        })),
      )
    }
  }
}
