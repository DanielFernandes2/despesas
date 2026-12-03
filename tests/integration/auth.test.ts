import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { auth } from '@/server/auth'
import { prisma } from '@/server/db'
import { resetDatabase } from './test-db'

const password = 'senha-forte-123'

function signUp(email: string, name = 'Ana Souza') {
  return auth.api.signUpEmail({ body: { name, email, password } })
}

describe('autenticação (Better Auth)', () => {
  beforeEach(async () => {
    await resetDatabase(prisma)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('cadastro grava hash da senha, não a senha', async () => {
    const { user } = await signUp('ana@exemplo.com')

    const account = await prisma.account.findFirstOrThrow({
      where: { userId: user.id },
    })
    expect(account.providerId).toBe('credential')
    expect(account.password).toBeTruthy()
    expect(account.password).not.toContain(password)
  })

  it('e-mail com maiúsculas vira minúsculo e o login funciona', async () => {
    const { user } = await signUp('Ana@Exemplo.com')
    expect(user.email).toBe('ana@exemplo.com')

    const result = await auth.api.signInEmail({
      body: { email: 'ana@exemplo.com', password },
    })
    expect(result.user.id).toBe(user.id)
  })

  it('senha errada é recusada', async () => {
    await signUp('ana@exemplo.com')

    await expect(
      auth.api.signInEmail({
        body: { email: 'ana@exemplo.com', password: 'senha-errada-1' },
      }),
    ).rejects.toMatchObject({ body: { code: 'INVALID_EMAIL_OR_PASSWORD' } })
  })

  it('e-mail repetido é recusado', async () => {
    await signUp('ana@exemplo.com')

    await expect(signUp('ana@exemplo.com', 'Outra Ana')).rejects.toMatchObject({
      body: { code: expect.stringMatching(/^USER_ALREADY_EXISTS/) },
    })
  })

  it('normaliza no servidor o nome enviado direto à API', async () => {
    const longo = await signUp('longo@exemplo.com', `  ${'Á'.repeat(200)}  `)
    expect(Array.from(longo.user.name)).toHaveLength(60)

    const vazio = await signUp('bia@exemplo.com', '   ')
    expect(vazio.user.name).toBe('bia')
  })

  it('normaliza o nome também ao atualizar o perfil', async () => {
    // Usa o cookie de sessão devolvido no cadastro, como o navegador faria.
    const { headers } = await auth.api.signUpEmail({
      body: { name: 'Ana', email: 'ana@exemplo.com', password },
      returnHeaders: true,
    })
    const cookie = (headers.getSetCookie() ?? [])
      .map((line) => line.split(';')[0])
      .join('; ')

    await auth.api.updateUser({
      body: { name: '  Ana    Maria  ' },
      headers: new Headers({ cookie }),
    })

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: 'ana@exemplo.com' },
    })
    expect(user.name).toBe('Ana Maria')
  })

  it('bloqueia a 6ª tentativa de login em 60s do mesmo IP (429)', async () => {
    const attempt = () =>
      auth.handler(
        new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-in/email`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-forwarded-for': '203.0.113.10',
          },
          body: JSON.stringify({
            email: 'ninguem@exemplo.com',
            password: 'qualquer-1',
          }),
        }),
      )

    const statuses: number[] = []
    for (let i = 0; i < 6; i++) statuses.push((await attempt()).status)

    expect(statuses.slice(0, 5)).not.toContain(429)
    expect(statuses[5]).toBe(429)
  })
})
