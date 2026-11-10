import { cn } from '~/lib/cn'

/** Bump when the artwork changes: icon files keep their names and browsers cache them for a week. */
export const LOGO_VERSION = 2

export type LogoSize = 'sm' | 'md' | 'lg' | 'xl'

const SIZE: Record<LogoSize, { className: string; src: 48 | 96 | 192; w: number; h: number }> = {
  sm: { className: 'h-8 w-auto', src: 48, w: 27, h: 32 },
  md: { className: 'h-9 w-auto', src: 96, w: 30, h: 36 },
  lg: { className: 'h-12 w-auto', src: 96, w: 40, h: 48 },
  xl: { className: 'h-24 w-auto', src: 192, w: 80, h: 96 },
}

/** The Jotno mark, with a light-ink version for the dark theme. Decorative: pair it with the name. */
export function Logo({ size = 'md', className }: { size?: LogoSize; className?: string }) {
  const s = SIZE[size]
  return (
    <>
      <img
        src={`/icons/logo-${s.src}.webp?v=${LOGO_VERSION}`}
        alt=""
        width={s.w}
        height={s.h}
        className={cn(s.className, 'dark:hidden', className)}
      />
      <img
        src={`/icons/logo-dark-${s.src}.webp?v=${LOGO_VERSION}`}
        alt=""
        width={s.w}
        height={s.h}
        className={cn(s.className, 'hidden dark:block', className)}
      />
    </>
  )
}
