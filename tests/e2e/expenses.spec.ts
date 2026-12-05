import { expect, test, type Page } from '@playwright/test'
import { fillSignUp, signIn, signOut, type Person, testEmail } from './helpers'

// Este arquivo simula outro IP: o limite de cadastros é por IP e o arquivo de
// autenticação também cria contas. Pessoas diferentes, redes diferentes.
test.use({ extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.40' } })
test.describe.configure({ mode: 'serial' })

const dana: Person = { name: 'Dana Rocha', email: testEmail('dana') }
const edu: Person = { name: 'Edu Alves', email: testEmail('edu') }
const fabi: Person = { name: 'Fabi Melo', email: testEmail('fabi') }

let groupPath = ''

async function login(page: Page, person: Person) {
  await page.goto('/entrar')
  await signIn(page, person)
  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()
}

async function newExpense(page: Page) {
  await page.goto(groupPath)
  await page.getByRole('link', { name: 'Nova despesa' }).first().click()
  await expect(
    page.getByRole('heading', { name: 'Nova despesa' }),
  ).toBeVisible()
}

/** Linha de uma pessoa na aba Saldos. */
function balanceRow(page: Page, name: string) {
  return page
    .getByRole('region', { name: 'Quanto cada pessoa tem a receber ou deve' })
    .getByRole('listitem')
    .filter({ hasText: name })
}

test('grupo com três pessoas', async ({ page }) => {
  await page.goto('/criar-conta')
  await fillSignUp(page, dana)
  await page.getByRole('link', { name: 'Criar grupo' }).first().click()
  await page.getByLabel('Nome do grupo').fill('Casa da praia')
  await page.getByRole('button', { name: 'Criar grupo' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Casa da praia' }),
  ).toBeVisible()
  groupPath = new URL(page.url()).pathname

  await page.goto(`${groupPath}/configuracoes`)
  await page.getByRole('button', { name: 'Gerar link de convite' }).click()
  const invitePath = new URL(
    await page.getByLabel('Link de convite').inputValue(),
  ).pathname
  await signOut(page)

  for (const person of [edu, fabi]) {
    await page.goto(invitePath)
    await page.getByRole('link', { name: 'Criar conta' }).click()
    await fillSignUp(page, person)
    await page.getByRole('button', { name: 'Entrar no grupo' }).click()
    await expect(page).toHaveURL(groupPath)
    await signOut(page)
  }
})

test('Dana registra um jantar dividido igualmente', async ({ page }) => {
  await login(page, dana)
  await newExpense(page)

  await page.getByLabel('Descrição').fill('Jantar')
  await page.getByLabel('Valor total').fill('90')
  await page.getByLabel('Categoria').selectOption('FOOD')
  await expect(
    page.getByText('A divisão fecha certinho com o total.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Salvar despesa' }).click()

  await expect(page).toHaveURL(groupPath)
  const item = page.getByRole('link', { name: /Jantar/ })
  await expect(item).toContainText('Você pagou R$ 90,00')
  await expect(item).toContainText('sua parte')
  await expect(item).toContainText('R$ 30,00')
  await signOut(page)
})

test('Edu registra Uber por valores e é avisado quando a soma não fecha', async ({
  page,
}) => {
  await login(page, edu)
  await newExpense(page)

  await page.getByLabel('Descrição').fill('Uber')
  await page.getByLabel('Valor total').fill('30')
  await page.getByText('Valores', { exact: true }).click()
  await page.getByRole('textbox', { name: /^Dana Rocha/ }).fill('10')
  await page.getByRole('textbox', { name: /^Edu Alves/ }).fill('10')
  await expect(
    page.getByText('Faltam R$ 10,00 para fechar o total.'),
  ).toBeVisible()

  // O servidor também recusa — e nada do que foi digitado se perde.
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page.getByText('Confira os campos destacados.')).toBeVisible()
  await expect(page.getByLabel('Descrição')).toHaveValue('Uber')
  await expect(page.getByRole('textbox', { name: /^Dana Rocha/ })).toHaveValue(
    '10',
  )

  await page.getByRole('textbox', { name: /^Fabi Melo/ }).fill('10')
  await expect(
    page.getByText('A divisão fecha certinho com o total.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page).toHaveURL(groupPath)
  await expect(page.getByRole('link', { name: /Uber/ })).toBeVisible()

  await page.getByRole('link', { name: 'Saldos' }).click()
  await expect(balanceRow(page, 'Dana Rocha')).toContainText('recebe')
  await expect(balanceRow(page, 'Dana Rocha')).toContainText('R$ 50,00')
  await expect(balanceRow(page, 'Edu Alves')).toContainText('deve')
  await expect(balanceRow(page, 'Edu Alves')).toContainText('R$ 10,00')
  await expect(balanceRow(page, 'Fabi Melo')).toContainText('R$ 40,00')
  await expect(
    page
      .getByRole('region', { name: 'Como quitar com menos transferências' })
      .getByRole('listitem'),
  ).toHaveCount(2)
  await signOut(page)
})

test('Dana edita o jantar e exclui o Uber', async ({ page }) => {
  await login(page, dana)
  await page.goto(groupPath)

  await page.getByRole('link', { name: /Jantar/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Editar despesa' }),
  ).toBeVisible()
  await page.getByLabel('Valor total').fill('120')
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page).toHaveURL(groupPath)
  await expect(page.getByRole('link', { name: /Jantar/ })).toContainText(
    'R$ 120,00',
  )

  await page.getByRole('link', { name: /Uber/ }).click()
  await page.getByRole('button', { name: 'Excluir despesa' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Excluir despesa' })
    .click()
  await expect(page).toHaveURL(groupPath)
  await expect(page.getByRole('link', { name: /Uber/ })).toHaveCount(0)

  // Jantar 120 dividido por 3 = 40 cada; Dana pagou: recebe 80.
  await page.getByRole('link', { name: 'Saldos' }).click()
  await expect(balanceRow(page, 'Dana Rocha')).toContainText('R$ 80,00')
  await expect(balanceRow(page, 'Edu Alves')).toContainText('R$ 40,00')
  await expect(balanceRow(page, 'Fabi Melo')).toContainText('R$ 40,00')
})
