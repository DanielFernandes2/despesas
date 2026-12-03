import { expect, test } from '@playwright/test'

test('respostas trazem cabeçalhos de segurança', async ({ request }) => {
  const response = await request.get('/')
  const headers = response.headers()

  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(headers['permissions-policy']).toContain('camera=()')
  expect(headers['x-powered-by']).toBeUndefined()
})
