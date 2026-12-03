export const MAX_NAME_LENGTH = 60

/**
 * Normaliza o nome exibido: sem caracteres de controle, espaços colapsados e no máximo
 * 60 caracteres (contando acentos/emoji como um). Nunca lança erro: um nome vindo do
 * GitHub/Google fora do padrão não pode impedir o login — vira o `fallback`.
 */
export function normalizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback

  const cleaned = raw
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const limited = Array.from(cleaned).slice(0, MAX_NAME_LENGTH).join('').trim()
  return limited || fallback
}
