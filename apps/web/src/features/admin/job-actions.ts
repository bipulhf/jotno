import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'

/**
 * Queue failed jobs again (Jobs screen, dashboard inbox). `busy` is the key of the retry in flight;
 * `retry` resolves true when every job was queued.
 */
export function useRetryJobs(): { busy: string | null; retry: (ids: string[], key: string) => Promise<boolean> } {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)

  const retry = async (ids: string[], key: string) => {
    setBusy(key)
    try {
      for (const id of ids) await api.post(`/admin/jobs/${id}/retry`)
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(ids.length > 1 ? t('admin.jobs.retriedAll', { count: ids.length }) : t('admin.jobs.retried'))
      return true
    } catch (e) {
      toast.error(errorMessage(e, t))
      return false
    } finally {
      setBusy(null)
    }
  }

  return { busy, retry }
}
