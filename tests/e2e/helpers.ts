import { expect, type Page } from '@playwright/test'

export const PASSWORD = 'senha-de-teste-123'

export type Person = { name: string; email: string }

export const ana: Person = { name: 'Ana Souza', email: 'ana@exemplo.com' }
export const bruno: Person = { name: 'Bruno Lima', email: 'bruno@exemplo.com' }
export const carla: Person = { name: 'Carla Dias', email: 'carla@exemplo.com' }

/** Preenche o formulário de cadastro (a página já deve estar aberta). */
export async function fillSignUp(page: Page, person: Person) {
  await page.getByLabel('Nome').fill(person.name)
  await page.getByLabel('E-mail').fill(person.email)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Criar conta' }).click()
}

export async function signIn(page: Page, person: Person, password = PASSWORD) {
  await page.getByLabel('E-mail').fill(person.email)
  await page.getByLabel('Senha').fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible()
}
