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

test('CSP com nonce novo a cada requisição', async ({ request }) => {
  const nonceOf = async () => {
    const csp = (await request.get('/entrar')).headers()[
      'content-security-policy'
    ]
    expect(csp).toContain("'strict-dynamic'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain('unsafe-eval') // build de produção
    return /'nonce-([^']+)'/.exec(csp ?? '')?.[1]
  }

  const first = await nonceOf()
  const second = await nonceOf()
  expect(first).toBeTruthy()
  expect(second).toBeTruthy()
  expect(first).not.toBe(second)
})

test('scripts da página carregam o nonce da resposta', async ({ page }) => {
  const response = await page.goto('/entrar')
  const nonce = /'nonce-([^']+)'/.exec(
    response?.headers()['content-security-policy'] ?? '',
  )?.[1]
  const scriptNonces = await page
    .locator('script[src]')
    .evaluateAll((scripts) =>
      scripts.map((s) => (s as HTMLScriptElement).nonce),
    )
  expect(scriptNonces.length).toBeGreaterThan(0)
  expect(new Set(scriptNonces)).toEqual(new Set([nonce]))
})
