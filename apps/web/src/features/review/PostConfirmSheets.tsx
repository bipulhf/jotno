import type { ConfirmResult } from '@jotno/shared/types/review'
import { FolderPlus } from 'lucide-react'
import { Button } from '~/components/ui/Button'
import { Sheet } from '~/components/ui/Sheet'
import { useT } from '~/i18n/context'

/**
 * After confirming: optional reminder suggestions (enabled with reminders in phase 6) and
 * "Group this into an illness?" — each skippable with an equally prominent "Not now".
 */
export function EpisodeSuggestSheet({
  result,
  open,
  onPick,
  onCreate,
  onSkip,
}: {
  result: ConfirmResult | null
  open: boolean
  onPick: (episodeId: string) => void
  onCreate: () => void
  onSkip: () => void
}) {
  const t = useT()
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onSkip()} title={t('review.episodeTitle')}>
      <div className="space-y-3">
        <p className="text-ink-2">{t('review.episodeBody')}</p>
        {result?.episodeSuggestions.map((e) => (
          <Button key={e.id} variant="secondary" block onClick={() => onPick(e.id)}>
            {e.title}
          </Button>
        ))}
        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button variant="secondary" block onClick={onSkip}>
            {t('review.notNow')}
          </Button>
          <Button block icon={<FolderPlus size={18} aria-hidden />} onClick={onCreate}>
            {t('records.episode.new')}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
