import type { ReviewDraft } from '@jotno/shared/types/review'
import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { useI18n } from '~/i18n/context'

/** "Please check these" + warnings (name mismatch, allergy, unread pages, detected type). */
export function ReviewBanners({
  draft,
  memberName,
  labelFor,
  onJump,
  onChangeMember,
  onRevertType,
  nameMatch,
  onUseMember,
  hideMismatch,
}: {
  draft: ReviewDraft
  memberName: string
  labelFor: (path: string) => string
  onJump: (path: string) => void
  onChangeMember: () => void
  onRevertType: () => void
  /** Family member whose name appears in the name on the paper. */
  nameMatch?: { id: string; name: string } | null | undefined
  onUseMember?: ((id: string) => void) | undefined
  /** The chosen member already matches the name on the paper. */
  hideMismatch?: boolean | undefined
}) {
  const { t } = useI18n()
  const w = draft.warnings
  return (
    <div className="space-y-3">
      {w.allergies.length ? (
        <Card tone="danger" className="space-y-1 p-4" role="alert">
          <p className="flex items-start gap-2 font-semibold text-high">
            <TriangleAlert size={20} aria-hidden className="mt-0.5 shrink-0" />
            {t('review.allergyTitle')}
          </p>
          {w.allergies.map((a) => (
            <p key={`${a.allergy}-${a.medicine}`} className="text-ink">
              {t('review.allergyLine', { medicine: a.medicine, allergy: a.allergy, name: memberName })}
            </p>
          ))}
        </Card>
      ) : null}
      {w.nameMismatch && !hideMismatch ? (
        <Card tone="tinted" className="space-y-3 p-4">
          <p className="flex items-start gap-2">
            <Info size={20} aria-hidden className="mt-0.5 shrink-0 text-primary" />
            <span>{t('review.nameMismatch', { docName: w.nameMismatch.docName, member: memberName })}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {nameMatch && onUseMember ? (
              <Button size="sm" onClick={() => onUseMember(nameMatch.id)}>
                {t('review.useMember', { name: nameMatch.name })}
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={onChangeMember}>
              {t('review.changeMember')}
            </Button>
          </div>
        </Card>
      ) : null}
      {draft.typeOverridden ? (
        <Card tone="tinted" className="flex flex-wrap items-center gap-3 p-4">
          <Info size={20} aria-hidden className="shrink-0 text-primary" />
          <span className="flex-1">{t('review.detectedAs', { type: t(`recordType.${draft.type}`) })}</span>
          <Button variant="ghost" size="sm" onClick={onRevertType}>
            {t('review.changeType')}
          </Button>
        </Card>
      ) : null}
      {draft.checks.length ? (
        <Card tone="warning" className="p-4" data-testid="please-check">
          <p className="mb-2 flex items-center gap-2 font-semibold text-amber">
            <CircleAlert size={20} aria-hidden />
            {t('review.pleaseCheck', { n: draft.checks.length })}
          </p>
          <ul className="space-y-1">
            {draft.checks.map((c) => (
              <li key={c.path}>
                <button
                  type="button"
                  onClick={() => onJump(c.path)}
                  className="inline-flex min-h-11 items-center text-left font-medium text-ink underline"
                >
                  {labelFor(c.path)}
                </button>
                <span className="text-ink-2">
                  {' '}
                  — {t(`review.reason.${c.path === 'documentDate' ? 'date' : c.kind}`)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {w.pagesNotRead > 0 ? (
        <p className="text-sm text-ink-2">{t('review.pagesNotRead', { n: w.pagesNotRead })}</p>
      ) : null}
    </div>
  )
}
