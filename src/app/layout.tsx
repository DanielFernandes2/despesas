import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Racha',
  description: 'Divida despesas em grupo e saiba quem deve para quem.',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-white text-slate-900 antialiased">
        {children}
      </body>
    </html>
  )
}
