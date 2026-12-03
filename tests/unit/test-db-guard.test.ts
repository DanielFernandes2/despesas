import { describe, expect, it } from 'vitest'
import { assertTestDatabase } from '../integration/test-db-guard'

describe('assertTestDatabase', () => {
  it('recusa o banco de desenvolvimento', () => {
    expect(() =>
      assertTestDatabase('postgresql://u:p@127.0.0.1:5433/despesas_dev'),
    ).toThrow(/_test/)
  })

  it('aceita banco cujo nome termina em _test', () => {
    expect(() =>
      assertTestDatabase('postgresql://u:p@127.0.0.1:5433/despesas_test'),
    ).not.toThrow()
  })

  it('ignora parâmetros da URL ao checar o nome', () => {
    expect(() =>
      assertTestDatabase(
        'postgresql://u:p@127.0.0.1:5433/despesas_test?schema=public',
      ),
    ).not.toThrow()
  })

  it('não se engana com _test fora do nome do banco', () => {
    expect(() =>
      assertTestDatabase(
        'postgresql://u:p@127.0.0.1:5433/despesas_dev?x=_test',
      ),
    ).toThrow(/_test/)
  })

  it('recusa URL ausente ou inválida', () => {
    expect(() => assertTestDatabase(undefined)).toThrow()
    expect(() => assertTestDatabase('não é url')).toThrow()
  })
})
