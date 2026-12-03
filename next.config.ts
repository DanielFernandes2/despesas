import type { NextConfig } from 'next'

const securityHeaders = [
  // Impede que o app seja exibido dentro de <iframe> de outro site (clickjacking).
  { key: 'X-Frame-Options', value: 'DENY' },
  // O navegador não "adivinha" tipos de arquivo diferentes do declarado.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Outros sites recebem só a origem, nunca o caminho (que pode conter ids).
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // O app não usa câmera, microfone nem localização.
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
]

const nextConfig: NextConfig = {
  // Não anuncia o framework no cabeçalho X-Powered-By.
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    // Fotos de perfil vindas do login social.
    remotePatterns: [
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
