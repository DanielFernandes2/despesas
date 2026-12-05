import Image from 'next/image'
import { avatarBackground, avatarHue, initialsOf } from '@/lib/avatar'
import { cn } from '@/lib/cn'

export type AvatarUser = { id: string; name: string; image: string | null }

type AvatarProps = {
  user: AvatarUser
  size?: number
  /** true quando o nome já aparece ao lado: o avatar fica oculto para leitores de tela. */
  decorative?: boolean
  className?: string
}

/** Foto do GitHub/Google quando existe; senão, iniciais com cor fixa por pessoa. */
export function Avatar({
  user,
  size = 40,
  decorative = false,
  className,
}: AvatarProps) {
  const classes = cn(
    'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full',
    className,
  )

  if (user.image) {
    return (
      <Image
        src={user.image}
        alt={decorative ? '' : user.name}
        width={size}
        height={size}
        className={classes}
      />
    )
  }

  return (
    <span
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : user.name}
      aria-hidden={decorative ? true : undefined}
      className={cn(classes, 'text-branco font-semibold')}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.4),
        backgroundColor: avatarBackground(avatarHue(user.id)),
      }}
    >
      {initialsOf(user.name)}
    </span>
  )
}
