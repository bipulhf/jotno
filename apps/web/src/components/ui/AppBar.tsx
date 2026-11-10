import { ArrowLeft } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { useDocumentTitle } from '~/hooks/use-document-title'
import { useHideOnScroll } from '~/hooks/use-hide-on-scroll'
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
  children,
}: AppBarProps) {
  const t = useT()
  useDocumentTitle(title)
  const [compact, setCompact] = useState(false)
  const [focusInside, setFocusInside] = useState(false)
  // out of the way while scrolling down, back as soon as the page scrolls up
  const hidden = useHideOnScroll(!focusInside)
  useEffect(() => {
    if (!collapseOnScroll) return
    const onScroll = () => setCompact(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [collapseOnScroll])

  return (
    <header
      className={cn(
        'pt-safe sticky top-0 z-40 border-b border-line/70 bg-bg/85 backdrop-blur-md transition-transform duration-300 ease-out motion-reduce:transition-none',
        hidden && '-translate-y-full',
      )}
      onFocusCapture={() => setFocusInside(true)}
      onBlurCapture={() => setFocusInside(false)}
    >
      <div
        className={cn(
          'flex w-full items-center gap-1 px-2 transition-[height] duration-300 md:px-6 lg:px-8',
          compact ? 'h-12' : 'h-14 lg:h-16',
        )}
      >
        {leading ??
          (onBack ? (
            <IconButton label={t('action.back')} icon={<ArrowLeft size={24} aria-hidden />} onClick={onBack} />
          ) : (
            <span className="w-2" />
          ))}
        <h1
          className={cn(
            'min-w-0 flex-1 truncate font-heading font-semibold text-ink',
            compact ? 'text-md' : 'text-lg lg:text-xl',
            titleHidden && 'sr-only',
          )}
        >
          {title}
        </h1>
        {titleHidden && !leading ? <span className="flex-1" /> : null}
        {action}
        {overflow}
      </div>
      {children}
    </header>
  )
}
