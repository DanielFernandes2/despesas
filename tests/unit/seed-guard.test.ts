import { describe, expect, it } from 'vitest'
import { assertSeedTarget } from '../../prisma/seed-guard'

const dev = 'postgresql://u:p@127.0.0.1:5433/despesas_dev'

describe('assertSeedTarget', () => {
  it('banco de dev vazio: pode semear', () => {
    expect(() =>
      assertSeedTarget(dev, { reset: false, hasData: false }),
    ).not.toThrow()
  })

  it('banco de dev com dados e sem --reset: recusa', () => {
    expect(() =>
      assertSeedTarget(dev, { reset: false, hasData: true }),
    ).toThrow(/--reset/)
  })

  it('banco de dev com dados e --reset: pode apagar e semear', () => {
    expect(() =>
      assertSeedTarget(dev, { reset: true, hasData: true }),
    ).not.toThrow()
  })

  it.each([
    'postgresql://u:p@127.0.0.1:5433/despesas_test',
    'postgresql://u:p@db.exemplo.com:5432/racha',
    'postgresql://u:p@127.0.0.1:5433/despesas_dev_backup',
    undefined,
    'não é url',
  ])('recusa qualquer banco que não termine em _dev: %j', (url) => {
    expect(() =>
      assertSeedTarget(url, { reset: true, hasData: false }),
    ).toThrow()
  })

  describe('liberação explícita (demo em produção)', () => {
    const neon =
      'postgresql://u:p@ep-x.sa-east-1.aws.neon.tech/neondb?sslmode=require'

    it('aceita outro banco quando o nome EXATO foi liberado', () => {
      expect(() =>
        assertSeedTarget(neon, {
          reset: false,
          hasData: false,
          allowDatabase: 'neondb',
        }),
      ).not.toThrow()
    })

    it.each(['neon', 'neondb2', 'NEONDB', '*', ''])(
      'recusa quando a liberação não bate com o nome: %j',
      (allowDatabase) => {
        expect(() =>
          assertSeedTarget(neon, {
            reset: false,
            hasData: false,
            allowDatabase,
          }),
        ).toThrow(/_dev/)
      },
    )

    it('liberado, mas com dados e sem --reset: continua recusando', () => {
      expect(() =>
        assertSeedTarget(neon, {
          reset: false,
          hasData: true,
          allowDatabase: 'neondb',
        }),
      ).toThrow(/--reset/)
    })
  })
})
