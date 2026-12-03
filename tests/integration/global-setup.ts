import 'dotenv/config'
import { execFileSync } from 'node:child_process'
import { assertTestDatabase } from './test-db-guard'

/** Roda uma vez antes dos testes de integração: aplica as migrations no banco _test. */
export default function setup() {
  const url = process.env.DATABASE_URL_TEST
  assertTestDatabase(url)

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  })
}
