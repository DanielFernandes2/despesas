/**
 * Trava do seed: ele só escreve num banco cujo NOME termina em `_dev`, e só apaga
 * dados existentes com `--reset` explícito. Assim um DATABASE_URL errado (teste,
 * produção) nunca é sobrescrito com dados de demonstração.
 *
 * Exceção deliberada: a demo pública (banco `neondb`, por exemplo) pode ser semeada
 * se o nome EXATO do banco vier em `allowDatabase` (SEED_ALLOW_DATABASE). Quem roda
 * precisa digitar o nome do banco que quer alterar, como na confirmação de exclusão
 * de repositório do GitHub.
 */
export function assertSeedTarget(
  databaseUrl: string | undefined,
  options: { reset: boolean; hasData: boolean; allowDatabase?: string },
): void {
  let name: string
  try {
    name = decodeURIComponent(new URL(databaseUrl ?? '').pathname.slice(1))
  } catch {
    throw new Error('DATABASE_URL ausente ou inválida.')
  }

  const explicitlyAllowed = name !== '' && options.allowDatabase === name
  if (!name.endsWith('_dev') && !explicitlyAllowed) {
    throw new Error(
      `Recusando semear o banco "${name}": o nome precisa terminar em _dev ` +
        `(ou ser liberado com SEED_ALLOW_DATABASE="${name}").`,
    )
  }
  if (options.hasData && !options.reset) {
    throw new Error(
      'O banco já tem dados. Rode com --reset para apagar tudo e recriar a demonstração.',
    )
  }
}
