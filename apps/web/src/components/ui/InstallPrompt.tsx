import { Download, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useT } from '~/i18n/context'
import { Button } from './Button'
import { Card } from './Card'
import { Sheet } from './Sheet'

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: BeforeInstallPromptEvent | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
  })
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  )
}

/** iOS "Add to Home Screen" illustrated steps. */
export function IosInstallSteps() {
  const t = useT()
  return (
    <ol className="space-y-3">
      {[t('install.iosStep1'), t('install.iosStep2'), t('install.iosStep3')].map((s, i) => (
        <li key={s} className="flex items-start gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-tint font-semibold text-primary">
            {i + 1}
          </span>
          <span className="pt-1">
            {s}
            {i === 0 ? <Share size={18} aria-hidden className="ml-1 inline text-primary" /> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** Install card: Android uses the deferred prompt; iOS opens illustrated steps. Hidden when installed. */
export function InstallPrompt({ forceVisible = false }: { forceVisible?: boolean }) {
  const t = useT()
  const [available, setAvailable] = useState(false)
  const [iosOpen, setIosOpen] = useState(false)
  useEffect(() => {
    setAvailable(forceVisible || (!isStandalone() && (deferred !== null || isIos())))
    const onPrompt = () => setAvailable(!isStandalone())
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [forceVisible])
  if (!available) return null
  return (
    <Card tone="tinted" className="flex flex-col gap-3 p-4">
      <div>
        <h3 className="text-md font-semibold">{t('install.title')}</h3>
        <p className="text-ink-2">{t('install.body')}</p>
      </div>
      <Button
        variant="secondary"
        icon={<Download size={20} aria-hidden />}
        onClick={async () => {
          if (deferred) {
            await deferred.prompt()
            deferred = null
            setAvailable(false)
          } else setIosOpen(true)
        }}
      >
        {t('install.action')}
      </Button>
      <Sheet open={iosOpen} onOpenChange={setIosOpen} title={t('install.iosTitle')}>
        <IosInstallSteps />
      </Sheet>
    </Card>
  )
}
