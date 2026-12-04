/**
 * Divide `totalCents` proporcionalmente aos pesos, sem perder nem criar centavos.
 *
 * Método do maior resto (Hamilton):
 *   1. cada parte recebe o piso de total × peso ÷ soma dos pesos;
 *   2. os centavos que sobram (sempre menos que a quantidade de partes) vão, um a um,
 *      para as partes com maior resto fracionário; empate → menor índice.
 *
 * Tudo em inteiros: o resto é calculado com `%`, sem frações de ponto flutuante.
 * Quem chama decide a ordem (ex.: participantes ordenados por id) — isso torna o
 * desempate determinístico.
 */
export function allocate(
  totalCents: number,
  weights: readonly number[],
): number[] {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new RangeError('totalCents deve ser um inteiro ≥ 0')
  }
  if (weights.some((w) => !Number.isInteger(w) || w < 0)) {
    throw new RangeError('pesos devem ser inteiros ≥ 0')
  }
  const weightSum = weights.reduce((sum, w) => sum + w, 0)
  if (weightSum === 0) {
    throw new RangeError('ao menos um peso deve ser positivo')
  }

  const parts = weights.map((w) => Math.floor((totalCents * w) / weightSum))
  const remainders = weights.map((w) => (totalCents * w) % weightSum)

  let leftover = totalCents - parts.reduce((sum, p) => sum + p, 0)
  const order = weights
    .map((_, index) => index)
    .sort((a, b) => remainders[b]! - remainders[a]! || a - b)

  for (const index of order) {
    if (leftover === 0) break
    parts[index]! += 1
    leftover -= 1
  }
  return parts
}
