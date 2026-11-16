import type { AdminBugReportDto, BugStatus } from '@jotno/shared/types/feedback'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'

/** Mark a problem report fixed or open it again (Bug reports screen, dashboard inbox). */
export function useBugStatus(id: string): { busy: boolean; setStatus: (status: BugStatus) => Promise<boolean> } {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)

  const setStatus = async (status: BugStatus) => {
    setBusy(true)
    try {
      await api.put(`/admin/bug-reports/${id}`, { status })
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(t(status === 'fixed' ? 'admin.bugs.markedFixed' : 'admin.bugs.reopened'))
      return true
    } catch (e) {
      toast.error(errorMessage(e, t))
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, setStatus }
}

/** Where the report came from: screen, device, the error on screen (if any) and the browser. */
export function bugFacts(r: AdminBugReportDto, t: (key: string) => string): [string, string][] {
  const c = r.context
  return [
    [t('admin.bugs.screen'), c.path],
    [
      t('admin.bugs.device'),
      [
        c.viewport,
        c.locale,
        c.theme,
        c.online ? null : t('admin.bugs.offline'),
        c.standalone ? t('admin.bugs.installed') : null,
      ]
        .filter(Boolean)
        .join(' · '),
    ],
    ...(c.error ? [[t('admin.bugs.error'), c.error] as [string, string]] : []),
    [t('admin.bugs.browser'), c.userAgent],
  ]
}
