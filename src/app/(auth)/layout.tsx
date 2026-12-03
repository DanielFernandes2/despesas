import { Logo } from '@/components/logo'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:py-16">
      <Logo />
      <main className="bg-branco border-linha mt-8 w-full max-w-sm rounded-2xl border p-6 sm:p-8">
        {children}
      </main>
    </div>
  )
}
