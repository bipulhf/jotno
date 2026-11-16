import { useQueryClient } from '@tanstack/react-query'
import { Bot } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Skeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { useAdmin } from './queries'

type Effort = 'low' | 'medium' | 'high'
type AiSettings = { chatModel: string; chatEffort: Effort }

const SUGGESTED = ['gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-5.4-mini', 'claude-sonnet-5-5', 'claude-haiku-5-5']

/** Which model answers Ask, and how hard it thinks. Applies within half a minute, no restart. */
export function ChatModelSettings() {
  const { t } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<AiSettings>('/ai-settings')
  const [s, setS] = useState<AiSettings | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (q.data) setS(q.data)
  }, [q.data])
  const save = async () => {
    if (!s) return
    setBusy(true)
    try {
      await api.put('/admin/ai-settings', s)
      await qc.invalidateQueries({ queryKey: ['admin', '/ai-settings'] })
      toast.success(t('admin.ai.chatSaved'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section
      aria-labelledby="chat-model"
      className="space-y-3 rounded-card border border-line bg-surface p-4 shadow-soft"
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-lilac text-on-accent">
          <Bot size={20} aria-hidden />
        </span>
        <div>
          <h2 id="chat-model" className="font-heading text-md font-semibold">
            {t('admin.ai.chatTitle')}
          </h2>
          <p className="text-sm text-ink-2">{t('admin.ai.chatBody')}</p>
        </div>
      </div>
      {!s ? (
        <Skeleton className="h-28 w-full" />
      ) : (
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <div className="space-y-2">
            <TextField
              label={t('admin.ai.chatModel')}
              hint={t('admin.ai.chatModelHint')}
              list="chat-models"
              value={s.chatModel}
              onChange={(e) => setS({ ...s, chatModel: e.target.value.trim() })}
            />
            <datalist id="chat-models">
              {SUGGESTED.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setS({ ...s, chatModel: m })}
                  className={
                    s.chatModel === m
                      ? 'press min-h-11 rounded-full border border-primary bg-tint px-3.5 text-sm font-semibold text-primary'
                      : 'press min-h-11 rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-ink-2 hover:border-primary hover:text-ink'
                  }
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">{t('admin.ai.chatEffort')}</p>
            <SegmentedControl<Effort>
              label={t('admin.ai.chatEffort')}
              size="sm"
              value={s.chatEffort}
              onChange={(v) => setS({ ...s, chatEffort: v })}
              segments={[
                { value: 'low', label: t('admin.ai.effort.low') },
                { value: 'medium', label: t('admin.ai.effort.medium') },
                { value: 'high', label: t('admin.ai.effort.high') },
              ]}
            />
            <Button block loading={busy} loadingLabel={t('action.saving')} onClick={() => void save()}>
              {t('action.save')}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
