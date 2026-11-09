import { cn } from '~/lib/cn'
import { initials, memberColorStyle } from '~/lib/member-color'

export type AvatarSize = 24 | 32 | 40 | 56 | 88

const SIZE: Record<AvatarSize, string> = {
  24: 'size-6 text-[0.8125rem]',
  32: 'size-8 text-[0.8125rem]',
  40: 'size-10 text-sm',
  56: 'size-14 text-lg',
  88: 'size-[88px] text-2xl',
}

export type MemberAvatarProps = {
  name: string
  colorIndex: number
  photoUrl?: string | null
  size?: AvatarSize
  /** Decorative when the name is shown next to it. */
  decorative?: boolean
  className?: string | undefined
}

export function MemberAvatar({
  name,
  colorIndex,
  photoUrl,
  size = 40,
  decorative = true,
  className,
}: MemberAvatarProps) {
  return (
    <span
      style={memberColorStyle(colorIndex)}
      aria-hidden={decorative || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--m-bg)] font-heading font-semibold text-[var(--m-ink)] leading-none',
        SIZE[size],
        className,
      )}
    >
      {photoUrl ? (
        <img src={photoUrl} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
      {decorative ? null : <span className="sr-only">{name}</span>}
    </span>
  )
}
