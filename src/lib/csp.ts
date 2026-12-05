/**
 * Content-Security-Policy: diz ao navegador de onde o app pode carregar cada coisa.
 *
 * O ponto principal é `script-src` com NONCE: um valor aleatório novo a cada requisição,
 * que o Next.js coloca nos próprios <script>. Um script injetado por XSS não tem o nonce
 * e não roda. `'strict-dynamic'` deixa os scripts confiáveis carregarem os chunks deles.
 *
 * `style-src` usa 'unsafe-inline' (sem nonce, porque com nonce o navegador ignoraria o
 * unsafe-inline): o app usa `style=` para larguras de barras e cores de avatar. Estilo
 * não executa código; o risco aceito é pequeno.
 */
export function buildCsp(
  nonce: string,
  options: { dev: boolean; https: boolean },
): string {
  const directives: string[] = [
    "default-src 'self'",
    // React usa eval só no modo de desenvolvimento (pilhas de erro melhores).
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${options.dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    // Avatares do GitHub/Google passam pelo /_next/image do próprio app.
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ]
  // Em http (dev/E2E local) isso quebraria o carregamento dos arquivos do próprio app.
  if (options.https) directives.push('upgrade-insecure-requests')
  return directives.join('; ')
}

/** Nonce de 128 bits de um gerador criptográfico, em base64. */
export function generateNonce(): string {
  return btoa(crypto.randomUUID())
}
