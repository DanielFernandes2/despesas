/**
 * Trava de segurança: testes de integração apagam dados (TRUNCATE).
 * Só aceitamos rodar contra um banco cujo NOME termine em `_test`.
 */
export function assertTestDatabase(url: string | undefined): void {
  if (!url) {
    throw new Error('DATABASE_URL_TEST não definida (veja .env.example).')
  }

  let databaseName: string
  try {
    // pathname = "/nome_do_banco"; parâmetros (?schema=...) ficam fora.
    databaseName = decodeURIComponent(new URL(url).pathname.slice(1))
  } catch {
    throw new Error('DATABASE_URL_TEST não é uma URL válida.')
  }

  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Recusando rodar testes no banco "${databaseName}": o nome precisa terminar em _test.`,
    )
  }
}
