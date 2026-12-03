import 'server-only'

/**
 * Erros de domínio lançados pelos serviços. As Server Actions/páginas traduzem cada um:
 * NotFound → página 404; Forbidden e Conflict → mensagem no formulário.
 */

/** Não existe OU a pessoa não pode saber que existe (não revelamos grupos alheios). */
export class NotFoundError extends Error {
  constructor(message = 'Não encontrado') {
    super(message)
    this.name = 'NotFoundError'
  }
}

/** A pessoa participa, mas o papel dela não permite a ação. */
export class ForbiddenError extends Error {
  constructor(message = 'Sem permissão') {
    super(message)
    this.name = 'ForbiddenError'
  }
}

export type ConflictCode = 'NONZERO_BALANCE'

/** A ação viola uma regra de negócio no estado atual. */
export class ConflictError extends Error {
  constructor(
    readonly code: ConflictCode,
    message: string = code,
  ) {
    super(message)
    this.name = 'ConflictError'
  }
}
