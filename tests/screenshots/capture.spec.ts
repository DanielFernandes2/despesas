import { expect, test, type Page } from '@playwright/test'

// Conta fictícia do seed (prisma/seed-data.ts); senha de demonstração documentada no README.
const EMAIL = 'ana@exemplo.com'
const PASSWORD = process.env.SEED_PASSWORD || 'demo-racha-2026'
const OUT = 'docs/screenshots'

async function login(page: Page) {
  await page.goto('/entrar')
  await page.getByLabel('E-mail').fill(EMAIL)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()
}

async function openGroup(page: Page, name: string) {
  await page.goto('/')
  await page.getByRole('link', { name: new RegExp(name) }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  return new URL(page.url()).pathname
}

const shot = (page: Page, file: string, fullPage = false) =>
  page.screenshot({
    path: `${OUT}/${file}.png`,
    fullPage,
    animations: 'disabled',
  })

test('prints do desktop', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop')
  await login(page)
  await shot(page, '01-grupos')

  const apto = await openGroup(page, 'Apartamento 302')
  await expect(page.getByRole('link', { name: /Feira/ }).first()).toBeVisible()
  await shot(page, '02-despesas')

  // Formulário com a soma ao vivo mostrando quanto falta.
  await page.goto(`${apto}/despesas/nova`)
  await page.getByLabel('Descrição').fill('Mercado da semana')
  await page.getByLabel('Valor total').fill('180')
  await page.getByLabel('Categoria').selectOption('GROCERIES')
  await page.getByText('Valores', { exact: true }).click()
  const inputs = page.locator('input[name^="exact:"]')
  await inputs.nth(0).fill('80')
  await inputs.nth(1).fill('50')
  await expect(page.getByText(/Faltam R\$/)).toBeVisible()
  await shot(page, '03-nova-despesa', true)

  const viagem = await openGroup(page, 'Viagem a Paraty')
  await page.goto(`${viagem}/saldos`)
  await expect(
    page.getByText('Como quitar com menos transferências'),
  ).toBeVisible()
  await shot(page, '04-saldos', true)

  await page.goto(`${apto}/resumo`)
  await expect(
    page.getByRole('heading', { name: 'Por categoria' }),
  ).toBeVisible()
  await page.getByText('Ver os números em tabela').click()
  await shot(page, '05-resumo', true)

  await page.goto(`${apto}/historico`)
  await expect(
    page
      .getByRole('region', { name: 'Histórico do grupo' })
      .getByRole('listitem')
      .first(),
  ).toBeVisible()
  await shot(page, '06-historico')
})

test('prints do celular', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile')
  await login(page)
  await shot(page, '07-celular-grupos')

  const viagem = await openGroup(page, 'Viagem a Paraty')
  await page.goto(`${viagem}/saldos`)
  await expect(
    page.getByText('Como quitar com menos transferências'),
  ).toBeVisible()
  await shot(page, '08-celular-saldos', true)
})
