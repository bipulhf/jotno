import { Link } from '@tanstack/react-router'
import { FileSearch } from 'lucide-react'
import { Card } from '~/components/ui/Card'
import { useT } from '~/i18n/context'
import { fileSrc, useInbox } from '~/lib/record-queries'

/** "3 documents ready to check" / "Reading 1 document…" card on Home. */
export function ReviewCard() {
  const t = useT()
  const inbox = useInbox()
  const c = inbox.data?.counts
  if (!c || c.ready + c.processing + c.failed === 0) return null
  const thumbs = (inbox.data?.items ?? []).filter((i) => i.thumbFileId).slice(0, 3)
  return (
    <Card tone={c.ready ? 'warning' : 'tinted'} className="p-4">
      <Link to="/app/review" className="flex items-center gap-3">
        <FileSearch size={24} aria-hidden className="shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          {c.ready ? <span className="block font-semibold">{t('home.review.ready', { count: c.ready })}</span> : null}
          {c.processing ? (
            <span className="block text-ink-2">{t('home.review.reading', { count: c.processing })}</span>
          ) : null}
          {c.failed ? <span className="block text-ink-2">{t('home.review.failed', { count: c.failed })}</span> : null}
        </span>
        <span className="flex -space-x-3">
          {thumbs.map((i) => (
            <img
              key={i.id}
              src={fileSrc(i.thumbFileId ?? '', 'thumb')}
              alt=""
              className="size-11 rounded-input border-2 border-surface object-cover"
            />
          ))}
        </span>
      </Link>
    </Card>
  )
}
