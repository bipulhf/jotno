import { WifiOff } from 'lucide-react'
import { useOnline } from '~/hooks/use-online'
import { useT } from '~/i18n/context'

/** Slim persistent banner under the app bar while offline. */
export function OfflineBanner({ forceOffline = false }: { forceOffline?: boolean }) {
  const online = useOnline()
  const t = useT()
  if (online && !forceOffline) return null
  return (
    <div role="status" className="flex items-center gap-2 bg-amber-bg px-4 py-2 text-sm font-medium text-amber">
      <WifiOff size={16} aria-hidden className="shrink-0" />
      <span>{t('state.offlineBanner')}</span>
    </div>
  )
}
