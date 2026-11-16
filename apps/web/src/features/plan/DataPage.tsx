import { formatBytes, formatDate, formatTime } from '@jotno/shared/format'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { Download, FileArchive, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { buttonClass } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { PageContainer } from '~/components/ui/PageContainer'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { logout } from '~/lib/logout'
import { useFamily, useMe } from '~/lib/queries'
import { exportsKey, useExports } from './queries'

/** Settings → Data (01 §13, §3.9): export my data or the family's, delete my account. */
export function DataPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const me = useMe()
  const ex = useExports()
  const [busy, setBusy] = useState<null | 'self' | 'family'>(null)
  const [del, setDel] = useState(false)
  const isAdmin = me.data?.role === 'owner' || me.data?.role === 'admin'
  const family = useFamily()
  const mustTransfer = me.data?.role === 'owner' && (family.data?.members.length ?? 1) > 1
  const working = ex.data?.some((e) => e.status === 'queued' || e.status === 'building')

  const start = async (scope: 'self' | 'family') => {
    setBusy(scope)
    try {
      await api.post('/exports', { scope })
      await qc.invalidateQueries({ queryKey: exportsKey })
      toast.success(t('data.started'))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <AppBar
        title={t('data.title')}
        onBack={() => (router.history.length > 1 ? router.history.back() : void navigate({ to: '/app/settings' }))}
      />
      <PageContainer className="space-y-6 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-6 lg:space-y-0">
        <section className="space-y-3 rounded-card border border-line bg-surface p-4" aria-labelledby="exp-h">
          <h2 id="exp-h" className="font-heading text-md font-semibold">
            {t('data.exportTitle')}
          </h2>
          <p className="text-ink-2">{t('data.exportBody')}</p>
          <div className="grid gap-2 xl:grid-cols-2">
            <OnlineButton
              block
              icon={<FileArchive size={20} aria-hidden />}
              loading={busy === 'self'}
              disabled={working}
              onClick={() => void start('self')}
            >
              {t('data.exportSelf')}
            </OnlineButton>
            {isAdmin ? (
              <OnlineButton
                variant="secondary"
                block
                icon={<FileArchive size={20} aria-hidden />}
                loading={busy === 'family'}
                disabled={working}
                onClick={() => void start('family')}
              >
                {t('data.exportFamily')}
              </OnlineButton>
            ) : null}
          </div>
          {ex.data?.length ? (
            <ul className="divide-y divide-line rounded-input border border-line">
              {ex.data.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {t(`data.scope.${e.scope}`)} · {formatDate(e.createdAt, locale, 'dayMonth')},{' '}
                      {formatTime(new Date(e.createdAt), locale)}
                    </span>
                    <span className="block text-sm text-ink-2">
                      {e.status === 'ready' && e.expiresAt
                        ? t('data.readyUntil', {
                            size: formatBytes(e.bytes ?? 0, locale),
                            time: formatTime(new Date(e.expiresAt), locale),
                          })
                        : t(`data.status.${e.status}`)}
                    </span>
                  </span>
                  {e.downloadUrl ? (
                    <a href={e.downloadUrl} className={cn(buttonClass('primary', 'sm'), 'gap-2')} download>
                      <Download size={18} aria-hidden />
                      {t('data.download')}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="space-y-3 rounded-card border border-high/40 bg-surface p-4" aria-labelledby="del-h">
          <h2 id="del-h" className="font-heading text-md font-semibold text-high">
            {t('data.deleteTitle')}
          </h2>
          <p className="text-ink-2">{me.data?.role === 'owner' ? t('data.deleteOwnerBody') : t('data.deleteBody')}</p>
          {mustTransfer ? (
            // 01 §3.9: an owner with others in the family hands over first
            <Link to="/app/settings/family" className={buttonClass('secondary', 'md', true)}>
              {t('data.transferFirst')}
            </Link>
          ) : (
            <OnlineButton
              variant="destructiveOutline"
              block
              icon={<Trash2 size={20} aria-hidden />}
              onClick={() => setDel(true)}
            >
              {t('data.deleteAction')}
            </OnlineButton>
          )}
        </section>
      </PageContainer>
      <ConfirmSheet
        open={del}
        onOpenChange={setDel}
        title={t('data.deleteConfirmTitle')}
        body={t('data.deleteConfirmBody')}
        confirmLabel={t('data.deleteAction')}
        destructive
        typedWord={t('data.deleteWord')}
        extra={
          <button
            type="button"
            className="press inline-flex min-h-11 items-center font-semibold text-primary underline"
            onClick={() => {
              setDel(false)
              void start('self')
            }}
          >
            {t('data.exportFirst')}
          </button>
        }
        onConfirm={async () => {
          try {
            await api.post('/me/delete', { confirm: t('data.deleteWord') })
            await logout()
          } catch (e) {
            toast.error(errorMessage(e, t))
          }
        }}
      />
    </>
  )
}
