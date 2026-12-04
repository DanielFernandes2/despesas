/**
 * "Simplificar dívidas": dado o saldo de cada pessoa (positivo = recebe, negativo = deve,
 * soma zero), encontrar a MENOR lista de transferências que zera todo mundo.
 *
 * Ideia central: se um subgrupo de pessoas tem saldos que somam zero, ele pode ser
 * quitado "por dentro" com (tamanho − 1) transferências. Logo, para n pessoas com saldo
 * diferente de zero, o mínimo é  n − k,  onde k é o MAIOR número de subgrupos disjuntos
 * de soma zero em que dá para dividir as pessoas.
 *
 * Achar esse k é NP-difícil no caso geral (parente do problema da soma de subconjuntos).
 * Por isso:
 *   - até EXACT_LIMIT pessoas: busca exata por programação dinâmica sobre subconjuntos;
 *   - acima disso: guloso (maior devedor paga ao maior credor), que garante ≤ n − 1.
 */

export type Balance = { userId: string; cents: number }
export type Transfer = { fromUserId: string; toUserId: string; cents: number }

/**
 * A reconstrução custa O(3ⁿ): 3¹² ≈ 530 mil passos (milissegundos). Com 15 pessoas
 * seriam ~14 milhões — lento demais para rodar a cada carregamento da página de saldos.
 */
export const EXACT_LIMIT = 12

function byUserId(a: { userId: string }, b: { userId: string }) {
  return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0
}

function sortTransfers(transfers: Transfer[]): Transfer[] {
  return transfers.sort(
    (a, b) =>
      byUserId({ userId: a.fromUserId }, { userId: b.fromUserId }) ||
      byUserId({ userId: a.toUserId }, { userId: b.toUserId }),
  )
}

/**
 * Guloso: a cada passo, quem mais deve paga a quem mais tem a receber o máximo possível.
 * Cada passo zera pelo menos uma pessoa → no máximo n − 1 transferências.
 * Empates são decididos pelo userId, para o resultado ser sempre o mesmo.
 */
export function greedySettle(balances: readonly Balance[]): Transfer[] {
  const creditors = balances.filter((b) => b.cents > 0).map((b) => ({ ...b }))
  const debtors = balances
    .filter((b) => b.cents < 0)
    .map((b) => ({ userId: b.userId, cents: -b.cents }))

  const largest = (list: Balance[]) =>
    list.reduce((best, current) =>
      current.cents > best.cents ||
      (current.cents === best.cents && current.userId < best.userId)
        ? current
        : best,
    )

  const transfers: Transfer[] = []
  while (creditors.length > 0 && debtors.length > 0) {
    const creditor = largest(creditors)
    const debtor = largest(debtors)
    const cents = Math.min(creditor.cents, debtor.cents)

    transfers.push({
      fromUserId: debtor.userId,
      toUserId: creditor.userId,
      cents,
    })
    creditor.cents -= cents
    debtor.cents -= cents
    if (creditor.cents === 0) creditors.splice(creditors.indexOf(creditor), 1)
    if (debtor.cents === 0) debtors.splice(debtors.indexOf(debtor), 1)
  }
  return transfers
}

/**
 * Divide as pessoas no MAIOR número possível de subgrupos de soma zero.
 * Subconjuntos são representados por bitmasks: o bit i ligado = pessoa i no subgrupo.
 */
function zeroSumPartition(people: readonly Balance[]): Balance[][] {
  const n = people.length
  const full = (1 << n) - 1

  // sum[mask] = soma dos saldos do subconjunto, calculada a partir de um subconjunto menor.
  const sum = new Array<number>(1 << n).fill(0)
  for (let mask = 1; mask <= full; mask++) {
    const lowBit = mask & -mask
    const index = 31 - Math.clz32(lowBit)
    sum[mask] = sum[mask ^ lowBit]! + people[index]!.cents
  }

  // best(mask): para um conjunto de soma zero, o máximo de subgrupos de soma zero.
  // Para não contar a mesma divisão várias vezes, o primeiro subgrupo sempre contém a
  // pessoa de menor índice (lowBit); testamos todo submask "S" que a inclui.
  const memo = new Map<number, { count: number; pick: number }>()
  function best(mask: number): number {
    if (mask === 0) return 0
    const cached = memo.get(mask)
    if (cached) return cached.count

    const lowBit = mask & -mask
    const rest = mask ^ lowBit
    let bestCount = 0
    let bestPick = mask // o conjunto inteiro sempre serve (soma zero)

    for (let sub = rest; ; sub = (sub - 1) & rest) {
      const group = sub | lowBit
      if (sum[group] === 0) {
        const count = 1 + best(mask ^ group)
        if (count > bestCount) {
          bestCount = count
          bestPick = group
        }
      }
      if (sub === 0) break
    }

    memo.set(mask, { count: bestCount, pick: bestPick })
    return bestCount
  }

  best(full)

  // Reconstrói os subgrupos seguindo as escolhas guardadas.
  const groups: Balance[][] = []
  for (let mask = full; mask !== 0;) {
    const pick = memo.get(mask)!.pick
    groups.push(people.filter((_, i) => pick & (1 << i)))
    mask ^= pick
  }
  return groups
}

export function simplifyDebts(balances: readonly Balance[]): Transfer[] {
  if (balances.some((b) => !Number.isInteger(b.cents))) {
    throw new RangeError('saldos devem ser inteiros (centavos)')
  }
  if (balances.reduce((total, b) => total + b.cents, 0) !== 0) {
    throw new RangeError('a soma dos saldos precisa ser zero')
  }

  const people = balances.filter((b) => b.cents !== 0).sort(byUserId)
  if (people.length > EXACT_LIMIT) {
    return sortTransfers(greedySettle(people))
  }

  // Cada subgrupo de soma zero é quitado por dentro com (tamanho − 1) transferências.
  return sortTransfers(
    zeroSumPartition(people).flatMap((group) => greedySettle(group)),
  )
}
