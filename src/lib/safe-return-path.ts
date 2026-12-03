const BASE = 'http://racha.invalid'

/**
 * Valida o destino de "?next=" depois do login, impedindo open redirect
 * (mandar a pessoa para um site falso logo após ela entrar).
 * Só aceita caminhos internos como "/grupos/123?aba=saldos".
 */
export function safeReturnPath(input: unknown, fallback = '/'): string {
  if (typeof input !== 'string' || input.length === 0) return fallback

  // Precisa começar com uma única "/". "//x" e "/\x" são tratados como outro host.
  if (!input.startsWith('/') || input.startsWith('//')) return fallback

  // Barras invertidas e caracteres de controle/espaço não aparecem em caminhos legítimos
  // e confundem navegadores ("\" vira "/", tab é ignorado).
  if (/[\\\s]/.test(input)) return fallback

  // Versões codificadas dos mesmos truques: "/%2F%2Fevil.com", "/%5Cevil.com".
  let decoded: string
  try {
    decoded = decodeURIComponent(input)
  } catch {
    return fallback
  }
  if (decoded.startsWith('//') || decoded.includes('\\')) return fallback

  // Última barreira: resolvido contra uma origem fictícia, tem que continuar nela.
  const url = new URL(input, BASE)
  if (url.origin !== BASE) return fallback

  return url.pathname + url.search + url.hash
}
