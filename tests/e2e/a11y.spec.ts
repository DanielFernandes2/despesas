import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { fillSignUp, testEmail } from './helpers'

// IP simulado próprio (o limite de cadastros é por IP).
test.use({ extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.100' } })

/**
 * Roda o axe-core (regras WCAG 2.1 A e AA) e falha com problemas "serious" ou
 * "critical", mostrando a regra e os elementos para facilitar a correção.
 */
async function expectAccessible(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const serious = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
    )
  expect(serious, `problemas de acessibilidade em ${label}`).toEqual([])
}

test('telas principais sem problemas graves de acessibilidade', async ({
  page,
}, testInfo) => {
  for (const [path, label] of [
    ['/', 'apresentação'],
    ['/entrar', 'entrar'],
    ['/criar-conta', 'criar conta'],
  ] as const) {
    await page.goto(path)
    await expectAccessible(page, label)
  }

  // Conta e grupo com conteúdo, para as telas logadas não ficarem vazias.
  await fillSignUp(page, {
    name: 'Joana Reis',
    email: testEmail(`joana-${testInfo.project.name}`),
  })
  await expect(page.getByRole('heading', { name: 'Seus grupos' })).toBeVisible()
  await expectAccessible(page, 'seus grupos (vazio)')

  await page.getByRole('link', { name: 'Criar grupo' }).first().click()
  await page.getByLabel('Nome do grupo').fill('Acessibilidade')
  await page.getByRole('button', { name: 'Criar grupo' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Acessibilidade' }),
  ).toBeVisible()
  const groupPath = new URL(page.url()).pathname

  await page.getByRole('link', { name: 'Nova despesa' }).first().click()
  await expectAccessible(page, 'nova despesa')
  await page.getByLabel('Descrição').fill('Café')
  await page.getByLabel('Valor total').fill('25,50')
  await page.getByRole('button', { name: 'Salvar despesa' }).click()
  await expect(page).toHaveURL(groupPath)

  for (const [suffix, label] of [
    ['', 'despesas'],
    ['/saldos', 'saldos'],
    ['/historico', 'histórico'],
    ['/resumo', 'resumo'],
    ['/configuracoes', 'configurações'],
    ['/pagamentos/novo', 'registrar pagamento'],
  ] as const) {
    await page.goto(`${groupPath}${suffix}`)
    await expectAccessible(page, label)
  }

  await page.goto('/')
  await expectAccessible(page, 'seus grupos (com grupo)')
})
