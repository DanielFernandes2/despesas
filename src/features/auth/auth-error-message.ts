const ALREADY_EXISTS = 'Já existe uma conta com este e-mail. Entre com ela.'

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
  USER_ALREADY_EXISTS: ALREADY_EXISTS,
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: ALREADY_EXISTS,
  TOO_MANY_REQUESTS: 'Muitas tentativas. Espere um minuto e tente de novo.',
  // Vem do login social quando o e-mail já tem conta com senha (vínculo bloqueado de propósito).
  account_not_linked:
    'Este e-mail já tem conta com senha. Entre com e-mail e senha.',
}

/** Traduz códigos de erro do Better Auth em mensagens que dizem o que fazer. */
export function authErrorMessage(code: string | undefined): string {
  return (code && messages[code]) || 'Não foi possível concluir. Tente de novo.'
}
