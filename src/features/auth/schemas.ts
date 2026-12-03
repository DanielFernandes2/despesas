import { z } from 'zod'
import { MAX_NAME_LENGTH } from '@/lib/display-name'

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Digite um e-mail válido.'))

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Digite seu nome.')
  .max(MAX_NAME_LENGTH, `Use no máximo ${MAX_NAME_LENGTH} caracteres.`)

export const signUpSchema = z.object({
  name: nameSchema,
  email,
  password: z
    .string()
    .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
    .max(128, 'A senha pode ter no máximo 128 caracteres.'),
})

export const signInSchema = z.object({
  email,
  password: z
    .string()
    .min(1, 'Digite sua senha.')
    .max(128, 'A senha pode ter no máximo 128 caracteres.'),
})
