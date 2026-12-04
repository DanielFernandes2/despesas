import { describe, expect, it } from 'vitest'
import { describeActivity, type TextPart } from '@/domain/activity-text'

const names = new Map([
  ['ana', 'Ana'],
  ['bruno', 'Bruno'],
  ['carla', 'Carla'],
])

/** Junta os pedaços marcando negrito com **…** e troca o espaço inseparável do Intl. */
function render(parts: TextPart[]): string {
  return parts
    .map((p) => (p.strong ? `**${p.text}**` : p.text))
    .join('')
    .replaceAll(' ', ' ')
}

function text(
  type: string,
  payload: unknown,
  actorId = 'ana',
  viewerId = 'bruno',
) {
  return render(
    describeActivity(
      { type: type as never, actorId, payload },
      names,
      viewerId,
    ),
  )
}

describe('describeActivity', () => {
  it.each([
    ['GROUP_CREATED', { name: 'Viagem' }, 'Ana criou o grupo **Viagem**'],
    [
      'GROUP_UPDATED',
      { from: 'Casa', to: 'Casa nova' },
      'Ana renomeou o grupo de **Casa** para **Casa nova**',
    ],
    ['MEMBER_JOINED', {}, 'Ana entrou no grupo'],
    ['MEMBER_LEFT', {}, 'Ana saiu do grupo'],
    [
      'INVITE_CREATED',
      { expiresAt: '2026-12-10T00:00:00Z' },
      'Ana gerou um link de convite',
    ],
    ['INVITE_REVOKED', {}, 'Ana revogou um link de convite'],
    [
      'EXPENSE_CREATED',
      { description: 'Jantar', amountCents: 9000 },
      'Ana registrou **Jantar** (R$ 90,00)',
    ],
    [
      'EXPENSE_DELETED',
      { description: 'Uber', amountCents: 3000 },
      'Ana excluiu **Uber** (R$ 30,00)',
    ],
  ])('%s', (type, payload, expected) => {
    expect(text(type, payload)).toBe(expected)
  })

  it('EXPENSE_UPDATED: valor, descrição, ambos ou outro campo', () => {
    const before = { description: 'Jantar', amountCents: 9000 }
    expect(
      text('EXPENSE_UPDATED', {
        before,
        after: { description: 'Jantar', amountCents: 12000 },
      }),
    ).toBe('Ana editou **Jantar**: R$ 90,00 → R$ 120,00')
    expect(
      text('EXPENSE_UPDATED', {
        before,
        after: { description: 'Jantar de sábado', amountCents: 9000 },
      }),
    ).toBe('Ana renomeou a despesa **Jantar** para **Jantar de sábado**')
    expect(
      text('EXPENSE_UPDATED', {
        before,
        after: { description: 'Pizza', amountCents: 5000 },
      }),
    ).toBe('Ana editou **Jantar** → **Pizza**: R$ 90,00 → R$ 50,00')
    expect(text('EXPENSE_UPDATED', { before, after: before })).toBe(
      'Ana editou **Jantar**',
    )
  })

  it('PAYMENT_CREATED fala de quem pagou, e de quem registrou quando é outra pessoa', () => {
    const payload = { fromUserId: 'carla', toUserId: 'ana', amountCents: 5000 }
    expect(text('PAYMENT_CREATED', payload, 'carla')).toBe(
      'Carla pagou **R$ 50,00** para Ana',
    )
    expect(text('PAYMENT_CREATED', payload, 'ana')).toBe(
      'Carla pagou **R$ 50,00** para Ana (registrado por Ana)',
    )
    expect(text('PAYMENT_DELETED', payload, 'ana')).toBe(
      'Ana desfez o pagamento de **R$ 50,00** de Carla para Ana',
    )
  })

  it('quem está vendo vira "Você"/"você"', () => {
    expect(text('MEMBER_JOINED', {}, 'bruno', 'bruno')).toBe(
      'Você entrou no grupo',
    )
    expect(
      text(
        'PAYMENT_CREATED',
        { fromUserId: 'bruno', toUserId: 'ana', amountCents: 100 },
        'bruno',
        'bruno',
      ),
    ).toBe('Você pagou **R$ 1,00** para Ana')
    expect(
      text(
        'PAYMENT_CREATED',
        { fromUserId: 'ana', toUserId: 'bruno', amountCents: 100 },
        'ana',
        'bruno',
      ),
    ).toBe('Ana pagou **R$ 1,00** para você')
  })

  it('nome desconhecido → "Alguém"; payload inválido → frase genérica', () => {
    expect(text('MEMBER_LEFT', {}, 'fantasma')).toBe('Alguém saiu do grupo')
    expect(text('EXPENSE_CREATED', { description: 42 })).toBe(
      'Ana fez uma alteração no grupo',
    )
    expect(text('PAYMENT_CREATED', null)).toBe('Ana fez uma alteração no grupo')
    expect(text('ALGO_NOVO', {})).toBe('Ana fez uma alteração no grupo')
  })
})
