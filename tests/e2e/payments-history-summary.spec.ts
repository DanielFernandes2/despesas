import { expect, test, type Page } from '@playwright/test'
import { fillSignUp, signIn, signOut, type Person, testEmail } from './helpers'

// IP simulado próprio (o limite de cadastros é por IP).
test.use({ extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.60' } })
test.describe.configure({ mode: 'serial' })

const gabi: Person = { name: 'Gabi Nunes', email: testEmail('gabi') }
const hugo: Person = { name: 'Hugo Prado', email: testEmail('hugo') }

let groupPath = ''

/** Cada teste começa sem sessão: entra como Hugo (dono da despesa). */
async function loginAsHugo(page: Page) {
  await page.goto('/entrar')
  await signIn(page, hugo)
  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()
}

function suggestions(page: Page) {
  return page.getByRole('region', {
    name: 'Como quitar com menos transferências',
  })
}

test('grupo com uma despesa de R$ 80,00 dividida em dois', async ({ page }) => {
  await page.goto('/criar-conta')
  await fillSignUp(page, gabi)
  await page.getByRole('link', { name: 'Criar grupo' }).first().click()
  await page.getByLabel('Nome do grupo').fill('Feira da semana')
  await page.getByRole('button', { name: 'Criar grupo' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Feira da semana' }),
  ).toBeVisible()
  groupPath = new URL(page.url()).pathname

  await page.goto(`${groupPath}/configuracoes`)
  await page.getByRole('button', { name: 'Gerar link de convite' }).click()
  const invitePath = new URL(
    await page.getByLabel('Link de convite').inputValue(),
  ).pathname
  await signOut(page)

  await page.goto(invitePath)
  await page.getByRole('link', { name: 'Criar conta' }).click()
  await fillSignUp(page, hugo)
  await page.getByRole('button', { name: 'Entrar no grupo' }).click()
  await expect(page).toHaveURL(groupPath)

  // Hugo paga a feira; Gabi fica devendo R$ 40,00.
  await page.getByRole('link', { name: 'Nova despesa' }).first().click()
  await page.getByLabel('Descrição').fill('Feira')
  await page.getByLabel('Valor total').fill('80')
  await page.getByLabel('Categoria').selectOption('GROCERIES')
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page).toHaveURL(groupPath)
})

test('pagamento parcial e depois o restante quitam a dívida', async ({
  page,
}) => {
  await loginAsHugo(page)
  await page.goto(`${groupPath}/saldos`)
  await expect(suggestions(page)).toContainText('Gabi Nunes')
  await expect(suggestions(page)).toContainText('R$ 40,00')

  // Parcial: R$ 15,00 de R$ 40,00.
  await suggestions(page)
    .getByRole('link', { name: /Registrar pagamento/ })
    .click()
  await expect(page.getByLabel('Valor')).toHaveValue('40,00')
  await expect(
    page.getByText('Este valor quita a dívida sugerida.'),
  ).toBeVisible()
  await page.getByLabel('Valor').fill('15')
  await expect(
    page.getByText('Pagamento parcial: ainda faltarão R$ 25,00 para quitar.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Registrar pagamento' }).click()

  await expect(page).toHaveURL(`${groupPath}/saldos`)
  await expect(suggestions(page)).toContainText('R$ 25,00')

  // O restante, direto pela sugestão.
  await suggestions(page)
    .getByRole('link', { name: /Registrar pagamento/ })
    .click()
  await expect(page.getByLabel('Valor')).toHaveValue('25,00')
  await page.getByRole('button', { name: 'Registrar pagamento' }).click()
  await expect(
    page.getByText('Ninguém deve nada. Tudo certo por aqui.'),
  ).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Pagamentos registrados' })
      .getByRole('listitem'),
  ).toHaveCount(2)
})

test('histórico conta o que aconteceu', async ({ page }) => {
  await loginAsHugo(page)
  await page.goto(`${groupPath}/historico`)
  const feed = page.getByRole('region', { name: 'Histórico do grupo' })
  await expect(feed).toContainText(
    'Gabi Nunes pagou R$ 25,00 para você (registrado por você)',
  )
  await expect(feed).toContainText('Você registrou Feira (R$ 80,00)')
  await expect(feed).toContainText('Gabi Nunes criou o grupo Feira da semana')
})

test('resumo mostra o total, a categoria e a tabela; "Minha parte" muda o total', async ({
  page,
}) => {
  await loginAsHugo(page)
  await page.goto(`${groupPath}/resumo`)
  await expect(page.getByText('R$ 80,00').first()).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Por categoria' }),
  ).toContainText('Mercado')

  await page.getByText('Ver os números em tabela').click()
  await expect(
    page.getByRole('table', { name: 'Por categoria' }),
  ).toContainText('R$ 80,00')

  await page.getByRole('link', { name: 'Minha parte' }).click()
  await expect(page).toHaveURL(/visao=minha/)
  await expect(
    page.getByText('Sua parte nos gastos dos últimos 12 meses'),
  ).toBeVisible()
  await expect(page.locator('.text-4xl')).toHaveText(/R\$\s40,00/)
})
