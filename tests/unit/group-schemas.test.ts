import { describe, expect, it } from 'vitest'
import { groupNameSchema } from '@/features/groups/schemas'

describe('groupNameSchema', () => {
  it('remove espaços nas pontas', () => {
    expect(groupNameSchema.parse('  Casa  ')).toBe('Casa')
  })

  it.each(['', '   ', 'a'.repeat(81)])('recusa %j', (value) => {
    expect(groupNameSchema.safeParse(value).success).toBe(false)
  })

  it('aceita exatamente 80 caracteres', () => {
    expect(groupNameSchema.safeParse('a'.repeat(80)).success).toBe(true)
  })

  it('dá mensagens que dizem o que fazer', () => {
    const vazio = groupNameSchema.safeParse(' ')
    expect(vazio.error?.issues[0]?.message).toBe('Dê um nome ao grupo.')
    const longo = groupNameSchema.safeParse('a'.repeat(81))
    expect(longo.error?.issues[0]?.message).toBe('Use no máximo 80 caracteres.')
  })
})
