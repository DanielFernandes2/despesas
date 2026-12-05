import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Figtree, IBM_Plex_Mono } from 'next/font/google'
import { connection } from 'next/server'
import './globals.css'

// Baixadas no build e servidas pelo próprio app (nenhuma requisição ao Google no navegador).
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
})
const sans = Figtree({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-figtree',
  display: 'swap',
})
const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-plex-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: { default: 'Racha', template: '%s · Racha' },
  description: 'Divida despesas em grupo e saiba quem deve para quem.',
}

export const viewport: Viewport = {
  themeColor: '#f2f4f3',
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Renderização dinâmica em todas as páginas: a CSP usa um nonce novo por requisição,
  // e uma página pré-gerada no build teria scripts sem o nonce (seriam bloqueados).
  await connection()

  return (
    <html
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
    >
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
