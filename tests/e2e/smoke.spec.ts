import { expect, test, type Page } from '@playwright/test'
import { fillSignUp, testEmail } from './helpers'

// IP simulado próprio (o limite de cadastros é por IP).
test.use({ extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.80' } })

/** Coleta erros de console e da página — inclui qualquer bloqueio da CSP. */
function collectErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

test('home carrega sem erros', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')

  await expect(
    page.getByRole('heading', { level: 1, name: /Racha a conta/ }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  expect(errors).toEqual([])
})

test('páginas públicas e logadas sem erros de console (CSP ativa)', async ({
  page,
}, testInfo) => {
  const errors = collectErrors(page)

  await page.goto('/entrar')
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await page.goto('/criar-conta')
  await fillSignUp(page, {
    name: 'Iris Costa',
    email: testEmail(`iris-${testInfo.project.name}`),
  })
  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()

  // Interação que depende de JavaScript: navegar e abrir um formulário cliente.
  await page.getByRole('link', { name: 'Criar grupo' }).first().click()
  await page.getByLabel('Nome do grupo').fill('Teste de CSP')
  await page.getByRole('button', { name: 'Criar grupo' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Teste de CSP' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Nova despesa' }).first().click()
  await page.getByLabel('Valor total').fill('10')
  await expect(
    page.getByText('A divisão fecha certinho com o total.'),
  ).toBeVisible()

  expect(errors).toEqual([])
})
