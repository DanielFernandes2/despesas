/**
 * Trava do seed: ele só escreve num banco cujo NOME termina em `_dev`, e só apaga
 * dados existentes com `--reset` explícito. Assim um DATABASE_URL errado (teste,
 * produção) nunca é sobrescrito com dados de demonstração.
 */
export function assertSeedTarget(
  databaseUrl: string | undefined,
  options: { reset: boolean; hasData: boolean },
): void {
  let name: string
  try {
    name = decodeURIComponent(new URL(databaseUrl ?? '').pathname.slice(1))
  } catch {
    throw new Error('DATABASE_URL ausente ou inválida.')
  }

  if (!name.endsWith('_dev')) {
    throw new Error(
      `Recusando semear o banco "${name}": o nome precisa terminar em _dev.`,
    )
  }
  if (options.hasData && !options.reset) {
    throw new Error(
      'O banco já tem dados. Rode com --reset para apagar tudo e recriar a demonstração.',
    )
  }
}
