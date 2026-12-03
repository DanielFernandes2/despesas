import { describe, expect, it } from 'vitest'
import { authErrorMessage } from '@/features/auth/auth-error-message'

describe('authErrorMessage', () => {
  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 'E-mail ou senha incorretos.'],
    [
      'USER_ALREADY_EXISTS',
      'Já existe uma conta com este e-mail. Entre com ela.',
    ],
    [
      'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
      'Já existe uma conta com este e-mail. Entre com ela.',
    ],
    [
      'TOO_MANY_REQUESTS',
      'Muitas tentativas. Espere um minuto e tente de novo.',
    ],
    [
      'account_not_linked',
      'Este e-mail já tem conta com senha. Entre com e-mail e senha.',
    ],
  ])('%s', (code, message) => {
    expect(authErrorMessage(code)).toBe(message)
  })

  it('tem mensagem genérica para códigos desconhecidos', () => {
    expect(authErrorMessage('ALGO_NOVO')).toBe(
      'Não foi possível concluir. Tente de novo.',
    )
    expect(authErrorMessage(undefined)).toBe(
      'Não foi possível concluir. Tente de novo.',
    )
  })
})
