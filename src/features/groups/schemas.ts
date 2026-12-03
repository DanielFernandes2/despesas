import { z } from 'zod'

export const MAX_GROUP_NAME_LENGTH = 80

export const groupNameSchema = z
  .string()
  .trim()
  .min(1, 'Dê um nome ao grupo.')
  .max(
    MAX_GROUP_NAME_LENGTH,
    `Use no máximo ${MAX_GROUP_NAME_LENGTH} caracteres.`,
  )
