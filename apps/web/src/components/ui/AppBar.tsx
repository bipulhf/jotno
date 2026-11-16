import { ArrowLeft } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useDocumentTitle } from '~/hooks/use-document-title'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { IconButton } from './IconButton'

export type AppBarProps = {
  title: string
  /** Show back button; called on press. */
  onBack?: (() => void) | undefined
  /** At most one icon action. */
  action?: ReactNode
  /** Overflow menu (OverflowMenu). */
  overflow?: ReactNode
  /** Leading slot replacing the back button (e.g. logo on Home). */
  leading?: ReactNode
  /** Hide the visible title (still the page h1 for screen readers). */
  titleHidden?: boolean
  /** Collapse to a compact height when scrolled (long lists). */
  collapseOnScroll?: boolean
  /**
   * App-style large title: the h1 sits big under the bar and scrolls away with the page,
   * and a small copy fades into the bar once it has gone.
   */
  large?: boolean
  /** Small line above the large title (a date, a record type). */
  kicker?: ReactNode
  children?: ReactNode
}

/** 56-px top app bar; the title is the page's single h1. */
export function AppBar({
  title,
  onBack,
  action,
  overflow,
  leading,
  titleHidden,
  collapseOnScroll,
  large,
  kicker,
  children,
}: AppBarProps) {
  const t = useT()
  useDocumentTitle(title)
  const [compact, setCompact] = useState(false)
  // every bar shows its hairline only once the page has scrolled under it
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 4)
      if (collapseOnScroll || large) setCompact(window.scrollY > (large ? 56 : 24))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [collapseOnScroll, large])

  const bar = (
    <header
      className={cn(
        'app-bar pt-safe sticky top-0 z-40 border-b bg-bg/85 backdrop-blur-md transition-colors',
        scrolled && (!large || compact) ? 'border-line' : 'border-transparent',
      )}
    >
      <div
        className={cn(
          'app-bar-toolbar flex w-full items-center gap-1 px-2 transition-[height] duration-300 md:px-6 lg:px-10',
          large ? 'h-14 lg:h-12' : compact ? 'h-12' : 'h-14 lg:h-16',
        )}
      >
        {leading ??
          (onBack ? (
            <IconButton label={t('action.back')} icon={<ArrowLeft size={24} aria-hidden />} onClick={onBack} />
          ) : (
            <span className="w-2" />
          ))}
        {large ? (
          <span
            aria-hidden
            className={cn(
              'min-w-0 flex-1 truncate font-heading text-md font-semibold text-ink transition-opacity duration-200',
              compact ? 'opacity-100' : 'opacity-0',
            )}
          >
            {title}
          </span>
        ) : (
          <h1
            className={cn(
              'min-w-0 flex-1 truncate font-heading font-semibold text-ink',
              compact ? 'text-md' : 'text-lg lg:text-xl',
              titleHidden && 'sr-only',
            )}
          >
            {title}
          </h1>
        )}
        {titleHidden && !leading && !large ? <span className="flex-1" /> : null}
        {action}
        {overflow}
      </div>
      {children}
    </header>
  )
  if (!large) return bar
  return (
    <>
      {bar}
      <div className="app-page-title w-full px-4 pt-1 md:px-6 lg:px-10 lg:pt-2">
        {kicker ? <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-ink-2">{kicker}</div> : null}
        <h1 className="font-heading text-[1.75rem] leading-tight font-bold tracking-[-0.02em] text-heading lg:text-[2.125rem]">
          {title}
        </h1>
      </div>
    </>
  )
}
