import { z } from 'zod'

/**
 * Validação das variáveis de ambiente.
 *
 * Função pura (recebe o objeto, não lê process.env) para poder ser testada.
 * O app falha no boot com uma mensagem que nomeia cada variável inválida,
 * em vez de um erro críptico mais tarde (ex.: na primeira query do Prisma).
 */

// "" vira undefined: placeholders vazios do .env.example contam como ausentes.
const optionalText = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional(),
)

const requiredText = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string({ error: 'obrigatória' }),
)

const OAUTH_PROVIDERS = {
  github: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
  google: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
} as const

const rawSchema = z
  .object({
    DATABASE_URL: requiredText.pipe(
      z.string().regex(/^postgres(ql)?:\/\//, 'deve começar com postgresql://'),
    ),
    BETTER_AUTH_SECRET: requiredText.pipe(
      z.string().min(32, 'precisa de pelo menos 32 caracteres'),
    ),
    BETTER_AUTH_URL: requiredText.pipe(
      z.url({
        protocol: /^https?$/,
        error: 'deve ser uma URL http:// ou https://',
      }),
    ),
    GITHUB_CLIENT_ID: optionalText,
    GITHUB_CLIENT_SECRET: optionalText,
    GOOGLE_CLIENT_ID: optionalText,
    GOOGLE_CLIENT_SECRET: optionalText,
  })
  .superRefine((env, ctx) => {
    // Um provider só é válido com o par completo (id + secret).
    for (const [idKey, secretKey] of Object.values(OAUTH_PROVIDERS)) {
      const hasId = env[idKey] !== undefined
      const hasSecret = env[secretKey] !== undefined
      if (hasId !== hasSecret) {
        const missing = hasId ? secretKey : idKey
        const present = hasId ? idKey : secretKey
        ctx.addIssue({
          code: 'custom',
          path: [missing],
          message: `obrigatória quando ${present} está definida`,
        })
      }
    }
  })

type OAuthCredentials = { clientId: string; clientSecret: string }

export type Env = {
  DATABASE_URL: string
  BETTER_AUTH_SECRET: string
  BETTER_AUTH_URL: string
  social: { github?: OAuthCredentials; google?: OAuthCredentials }
}

export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = rawSchema.safeParse(raw)

  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `- ${issue.path.join('.')}: ${issue.message}`,
    )
    throw new Error(`Variáveis de ambiente inválidas:\n${lines.join('\n')}`)
  }

  const env = result.data
  // Depois do superRefine, id e secret de cada provider existem juntos ou faltam juntos.
  const social: Env['social'] = {}
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    social.github = {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    }
  }
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    social.google = {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    }
  }

  return {
    DATABASE_URL: env.DATABASE_URL,
    BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: env.BETTER_AUTH_URL,
    social,
  }
}
