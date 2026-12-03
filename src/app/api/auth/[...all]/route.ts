import { toNextJsHandler } from 'better-auth/next-js'
import { auth } from '@/server/auth'

// Endpoints do Better Auth: /api/auth/sign-in/email, /api/auth/callback/github, etc.
export const { GET, POST } = toNextJsHandler(auth)
