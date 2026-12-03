import { expect, test } from '@playwright/test'

test('home carrega sem erros', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')

  await expect(
    page.getByRole('heading', { level: 1, name: 'Racha' }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  expect(errors).toEqual([])
})
