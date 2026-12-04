/**
 * Resultado explícito para erros esperados (entrada inválida do usuário).
 * Quem chama é obrigado pelo TypeScript a tratar `ok: false` — diferente de exceções,
 * que reservamos para erros de programação.
 */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }

export function ok<T>(value: T): { ok: true; value: T } {
  return { ok: true, value }
}

export function err<E>(error: E): { ok: false; error: E } {
  return { ok: false, error }
}
