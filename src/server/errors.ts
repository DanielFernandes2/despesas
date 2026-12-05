import 'server-only'
import type { SplitError } from '@/domain/split'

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

export type ConflictCode =
  | 'NONZERO_BALANCE'
  /** Divisão que não fecha (detalhe em `details`). */
  | 'INVALID_SPLIT'
  /** Pagador ou participante não é membro ativo do grupo. */
  | 'INACTIVE_PARTICIPANT'
  /** Despesa envolve quem já saiu do grupo: alterá-la mudaria o saldo de quem não está mais lá. */
  | 'INVOLVES_FORMER_MEMBER'
  /** Pagamento de uma pessoa para ela mesma. */
  | 'SAME_PERSON'
  /** Grupo já tem o máximo de links de convite ativos. */
  | 'TOO_MANY_INVITES'

/** A ação viola uma regra de negócio no estado atual. */
export class ConflictError extends Error {
  constructor(
    readonly code: ConflictCode,
    /** Detalhe do domínio (ex.: quanto falta na divisão), para a UI montar a mensagem. */
    readonly details?: SplitError,
  ) {
    super(code)
    this.name = 'ConflictError'
  }
}
