import { describe, expect, it } from 'vitest'
import { signInSchema, signUpSchema } from '@/features/auth/schemas'
import { fieldErrorsOf } from '@/lib/form-state'

describe('signUpSchema', () => {
  const valid = { name: 'Ana', email: 'ana@exemplo.com', password: '12345678' }

  it('normaliza e-mail (espaços e maiúsculas) e nome', () => {
    const result = signUpSchema.parse({
      ...valid,
      name: '  Ana  ',
      email: '  Ana@Exemplo.COM ',
    })
    expect(result.email).toBe('ana@exemplo.com')
    expect(result.name).toBe('Ana')
  })

  it('recusa nome só com espaços', () => {
    const result = signUpSchema.safeParse({ ...valid, name: '   ' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(fieldErrorsOf(result.error).name).toBe('Digite seu nome.')
    }
  })

  it('recusa nome com mais de 60 caracteres', () => {
    expect(
      signUpSchema.safeParse({ ...valid, name: 'a'.repeat(61) }).success,
    ).toBe(false)
  })

  it('recusa senha com menos de 8 caracteres com mensagem clara', () => {
    const result = signUpSchema.safeParse({ ...valid, password: '1234567' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(fieldErrorsOf(result.error).password).toBe(
        'A senha precisa ter pelo menos 8 caracteres.',
      )
    }
  })

  it('recusa e-mail inválido', () => {
    const result = signUpSchema.safeParse({ ...valid, email: 'ana@' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(fieldErrorsOf(result.error).email).toBe('Digite um e-mail válido.')
    }
  })
})

describe('signInSchema', () => {
  it('exige a senha', () => {
    const result = signInSchema.safeParse({
      email: 'ana@exemplo.com',
      password: '',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(fieldErrorsOf(result.error).password).toBe('Digite sua senha.')
    }
  })
})
