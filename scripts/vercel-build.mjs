/**
 * Build na Vercel (a Vercel roda o script `vercel-build` no lugar de `build`).
 *
 * Em produção, aplica as migrations pendentes ANTES do build: se uma migration
 * falhar, o deploy falha e a versão anterior continua no ar.
 *
 * - Usa a conexão DIRETA (DATABASE_URL_UNPOOLED, criada pela integração do Neon):
 *   migrations não funcionam bem através do pooler (PgBouncer em modo transação).
 * - O motor de migrations do Prisma é baixado aqui de forma explícita, porque o
 *   .npmrc bloqueia scripts de instalação (ver docs/dependencias.md).
 * - Fora de produção (preview) não mexe no banco.
 */
import { execFileSync } from 'node:child_process'

function run(command, args, env = process.env) {
  execFileSync(command, args, { stdio: 'inherit', env })
}

if (process.env.VERCEL_ENV === 'production') {
  const directUrl =
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
  if (!directUrl) {
    throw new Error('DATABASE_URL_UNPOOLED (ou DATABASE_URL) não definida.')
  }
  run('npm', ['run', 'prisma:engines'])
  run('npx', ['prisma', 'migrate', 'deploy'], {
    ...process.env,
    DATABASE_URL: directUrl,
  })
} else {
  console.log(
    `VERCEL_ENV=${process.env.VERCEL_ENV ?? '(vazio)'}: migrations não aplicadas.`,
  )
}

run('npm', ['run', 'build'])
