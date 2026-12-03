import 'server-only'
import { env } from '@/server/env'
import type { SocialProvider } from './components/social-buttons'

/** Providers com id + secret configurados (os botões só aparecem para estes). */
export function configuredSocialProviders(): SocialProvider[] {
  return (['github', 'google'] as const).filter((p) => env.social[p])
}
