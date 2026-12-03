import 'server-only'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { nextCookies } from 'better-auth/next-js'
import { normalizeDisplayName } from '@/lib/display-name'
import { prisma } from './db'
import { env } from './env'

const DAY = 60 * 60 * 24

export const auth = betterAuth({
  appName: 'Racha',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },

  // Só os providers com id + secret no .env (validado em env-schema.ts).
  socialProviders: env.social,

  session: {
    expiresIn: 30 * DAY,
    // Renova a validade no máximo uma vez por dia (evita escrita a cada request).
    updateAge: DAY,
  },

  account: {
    accountLinking: {
      // Padrões mantidos de propósito: o vínculo automático de um login social a uma conta
      // existente só acontece se o e-mail LOCAL estiver verificado. Como o cadastro por senha
      // não verifica e-mail, isso impede que alguém crie uma conta com o e-mail de outra
      // pessoa e "herde" o login Google/GitHub dela (sequestro de conta pré-cadastrada).
      enabled: true,
    },
  },

  rateLimit: {
    // Ligado também em desenvolvimento/teste para o comportamento ser o mesmo da produção.
    enabled: true,
    // No banco: funciona com várias instâncias (memória seria por processo).
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 5 },
    },
  },

  // Validação do nome no servidor, valha o que valer no formulário: o endpoint HTTP
  // pode ser chamado direto. Não lança erro (nome estranho do GitHub não bloqueia login).
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: {
            ...user,
            name: normalizeDisplayName(
              user.name,
              user.email.split('@')[0] ?? 'Sem nome',
            ),
          },
        }),
      },
      update: {
        before: async (data) => {
          if (data.name === undefined) return
          return {
            data: {
              ...data,
              name: normalizeDisplayName(data.name, 'Sem nome'),
            },
          }
        },
      },
    },
  },

  telemetry: { enabled: false },

  // Precisa ser o último: grava os cookies de sessão quando o login acontece numa Server Action.
  plugins: [nextCookies()],
})

/** Dados do usuário logado que o app usa (nada de tokens ou campos internos). */
export type SessionUser = {
  id: string
  name: string
  email: string
  image: string | null
}
