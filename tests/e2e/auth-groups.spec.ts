import { expect, test } from '@playwright/test'
import { ana, bruno, carla, fillSignUp, signIn, signOut } from './helpers'

// Os testes contam uma história em sequência (Ana cria, Bruno entra, Carla é barrada).
test.describe.configure({ mode: 'serial' })

let groupPath = ''
let invitePath = ''

test('cadastro, criar grupo e gerar convite', async ({ page }) => {
  await page.goto('/criar-conta')
  await fillSignUp(page, ana)

  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()
  await expect(page.getByText('Você ainda não tem grupos.')).toBeVisible()

  await page.getByRole('link', { name: 'Criar grupo' }).click()
  await page.getByLabel('Nome do grupo').fill('Viagem a Paraty')
  await page.getByRole('button', { name: 'Criar grupo' }).click()

  await expect(
    page.getByRole('heading', { level: 1, name: 'Viagem a Paraty' }),
  ).toBeVisible()
  await expect(page).toHaveTitle(/Viagem a Paraty/)
  groupPath = new URL(page.url()).pathname

  await page.getByRole('link', { name: 'Configurações' }).click()
  await page.getByRole('button', { name: 'Gerar link de convite' }).click()
  const link = page.getByLabel('Link de convite')
  await expect(link).toHaveValue(/\/convite\/[A-Za-z0-9_-]{43}$/)
  invitePath = new URL(await link.inputValue()).pathname

  await signOut(page)
})

test('convidado entra pelo link depois de criar conta', async ({ page }) => {
  await page.goto(invitePath)
  await expect(page).toHaveURL(/\/entrar\?next=/)

  await page.getByRole('link', { name: 'Criar conta' }).click()
  await fillSignUp(page, bruno)

  await expect(
    page.getByRole('heading', { name: /Ana Souza convidou você para/ }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Entrar no grupo' }).click()

  await expect(page).toHaveURL(groupPath)
  await expect(page.getByText('2 pessoas')).toBeVisible()
  // A lista de pessoas fica na aba Saldos (desde a Fase 4).
  await page.getByRole('link', { name: 'Saldos' }).click()
  await expect(page.getByText('Bruno Lima (você)')).toBeVisible()

  await signOut(page)
})

test('quem não participa recebe "Grupo não encontrado"', async ({ page }) => {
  await page.goto('/criar-conta')
  await fillSignUp(page, carla)
  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()

  await page.goto(groupPath)
  await expect(
    page.getByRole('heading', { name: 'Grupo não encontrado' }),
  ).toBeVisible()

  await page.goto('/grupos/abc')
  await expect(
    page.getByRole('heading', { name: 'Grupo não encontrado' }),
  ).toBeVisible()

  await signOut(page)
})

test('senha errada mostra mensagem e mantém o e-mail', async ({ page }) => {
  await page.goto('/entrar')
  await signIn(page, ana, 'senha-errada-000')

  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible()
  await expect(page.getByLabel('E-mail')).toHaveValue(ana.email)
  await expect(page.getByLabel('Senha')).toHaveValue('')
})

test('next malicioso após login fica no app', async ({ page, baseURL }) => {
  await page.goto('/entrar?next=//evil.com')
  await signIn(page, ana)

  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()
  expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? '').origin)
  expect(new URL(page.url()).pathname).toBe('/')
})
