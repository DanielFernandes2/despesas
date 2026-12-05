/** Iniciais para o avatar de quem não tem foto: primeira letra do primeiro e do último nome. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0]
  if (!first) return '?'

  const last = words.length > 1 ? words[words.length - 1] : undefined
  const letter = (word: string) =>
    Array.from(word)[0]?.toLocaleUpperCase('pt-BR') ?? ''
  return letter(first) + (last ? letter(last) : '')
}

/**
 * Matiz (0–359) derivado do id, para cada pessoa ter sempre a mesma cor.
 * Hash FNV-1a de 32 bits: simples, rápido e bem distribuído — não é criptográfico.
 */
export function avatarHue(id: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) % 360
}

/**
 * Fundo do avatar de iniciais (texto branco). Luminosidade de 30%: o pior matiz
 * (≈60°, amarelado) fica em 5,28:1, acima do mínimo WCAG AA de 4,5:1. Com 35% esse
 * matiz caía para 4,08:1 — bug encontrado pelo axe-core na simulação do CI.
 */
export function avatarBackground(hue: number): string {
  return `hsl(${hue} 45% 30%)`
}
