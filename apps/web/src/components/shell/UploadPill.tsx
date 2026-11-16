import { Link } from '@tanstack/react-router'
import { CloudOff, CloudUpload, RefreshCw, X } from 'lucide-react'
import { useEffect } from 'react'
import { useI18n } from '~/i18n/context'
import { useOutbox } from '~/lib/upload-queue'
import { uploadManager, useUploads } from '~/lib/uploads'

/** Persistent progress pill: "Uploading 2/3…" → "Reading…" (tap → To review). */
export function UploadPill() {
  const { t } = useI18n()
  const jobs = useUploads()
  const waiting = useOutbox()
  const active = jobs.filter((j) => j.state === 'queued' || j.state === 'uploading')
  const failed = jobs.find((j) => j.state === 'error')
  const done = jobs.filter((j) => j.state === 'done')
  useEffect(() => {
    if (!active.length && done.length && !failed) {
      const id = setTimeout(() => uploadManager.clearDone(), 6000)
      return () => clearTimeout(id)
    }
  }, [active.length, done.length, failed])
  if (!jobs.length && !waiting.length) return null
  const total = active.reduce((a, j) => a + j.totalBytes, 0)
  const sent = active.reduce((a, j) => a + j.sentBytes, 0)
  const pct = total ? Math.round((sent / total) * 100) : 0
  const files = active.reduce((a, j) => a + j.files.length, 0)
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+62px)] z-40 flex justify-center px-4 md:left-[88px] lg:top-20 lg:left-60">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex min-h-11 max-w-full items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-bg shadow-float"
      >
        {failed ? (
          <>
            <span>
              {failed.error === 'STORAGE_LIMIT' || failed.error === 'DOCUMENT_LIMIT'
                ? t(`errors.${failed.error}`)
                : t('upload.failed')}
            </span>
            {failed.error === 'DOCUMENT_LIMIT' ? (
              <Link
                to="/app/settings/plan"
                className="press inline-flex min-h-11 items-center underline"
                onClick={() => uploadManager.dismiss(failed.id)}
              >
                {t('limits.ai.upgrade')}
              </Link>
            ) : (
              <button
                type="button"
                className="press inline-flex min-h-11 items-center gap-1 underline"
                onClick={() => uploadManager.retry(failed.id)}
              >
                <RefreshCw size={16} aria-hidden />
                {t('action.retry')}
              </button>
            )}
            <button
              type="button"
              aria-label={t('action.close')}
              className="press inline-flex size-11 items-center justify-center"
              onClick={() => uploadManager.dismiss(failed.id)}
            >
              <X size={16} aria-hidden />
            </button>
          </>
        ) : waiting.length && !active.length ? (
          <>
            <CloudOff size={18} aria-hidden />
            <span data-testid="outbox-pill">{t('offline.waiting', { n: waiting.length })}</span>
          </>
        ) : active.length ? (
          <>
            <CloudUpload size={18} aria-hidden />
            <span>{t('upload.uploading', { n: files, pct })}</span>
          </>
        ) : (
          <Link to="/app/review" className="inline-flex min-h-11 items-center gap-2">
            <CloudUpload size={18} aria-hidden />
            {t('upload.reading')}
          </Link>
        )}
      </div>
    </div>
  )
}
