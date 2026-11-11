import { Link } from '@tanstack/react-router'
import { FileSearch } from 'lucide-react'
import { buttonClass } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { useT } from '~/i18n/context'
import { fileSrc, useInbox } from '~/lib/record-queries'

/** "3 documents to check" / "Reading 1 document…" card on Home, with a clear "Review now". */
export function ReviewCard({ memberId }: { memberId?: string | null }) {
  const t = useT()
  const inbox = useInbox()
  const allItems = inbox.data?.items ?? []
  const items = memberId ? allItems.filter((i) => i.memberId === memberId) : allItems
  const c = memberId
    ? {
        ready: items.filter((i) => i.status === 'needs_review').length,
        processing: items.filter((i) => i.status === 'processing').length,
        failed: items.filter((i) => i.status === 'failed').length,
      }
    : inbox.data?.counts
  if (!c || c.ready + c.processing + c.failed === 0) return null
  const thumbs = items.filter((i) => i.thumbFileId).slice(0, 3)
  return (
    <Card tone={c.ready ? 'warning' : 'tinted'} className="space-y-3 p-4">
      <div className="flex items-start gap-3">
        <FileSearch size={24} aria-hidden className="mt-0.5 shrink-0 text-primary" />
        <p className="min-w-0 flex-1">
          {c.ready ? <span className="block font-semibold">{t('home.review.ready', { count: c.ready })}</span> : null}
          {c.processing ? (
            <span className="block text-ink-2">{t('home.review.reading', { count: c.processing })}</span>
          ) : null}
          {c.failed ? <span className="block text-ink-2">{t('home.review.failed', { count: c.failed })}</span> : null}
        </p>
        {thumbs.length ? (
          <span className="flex shrink-0 -space-x-2">
            {thumbs.map((i) => (
              <img
                key={i.id}
                src={fileSrc(i.thumbFileId ?? '', 'thumb')}
                alt=""
                className="size-9 rounded-input border-2 border-surface object-cover"
              />
            ))}
          </span>
        ) : null}
      </div>
      <Link to="/app/review" className={buttonClass(c.ready ? 'primary' : 'secondary', 'sm', true)}>
        {t('home.review.open')}
      </Link>
    </Card>
  )
}
