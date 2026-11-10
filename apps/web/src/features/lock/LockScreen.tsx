import type { MeDto } from '@jotno/shared/types/api'
import { useEffect, useRef, useState } from 'react'
import { Logo } from '~/components/ui/Logo'
import { PinPad } from '~/components/ui/PinPad'
import { useDocumentTitle } from '~/hooks/use-document-title'
import { useI18n } from '~/i18n/context'
import { checkPin, type LockConfig, lockState, MAX_FAILURES, readLock, verifyBiometric } from '~/lib/app-lock'
import { logout } from '~/lib/logout'
import { readMe } from '~/lib/offline-store'

/**
 * Lock screen (02 §6.16): nothing of the app renders underneath. Five wrong PINs sign this device out
 * and wipe what it saved; "Forgot PIN?" does the same on purpose.
 */
export function LockScreen() {
  const { t } = useI18n()
  const [config, setConfig] = useState<LockConfig | null>(null)
  const [me, setMe] = useState<MeDto | undefined>()
  const [errorKey, setErrorKey] = useState(0)
  useDocumentTitle(t('lock.enterPin'))
  const [left, setLeft] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const prompted = useRef(false)

  useEffect(() => {
    void readLock().then((c) => {
      if (!c) lockState.set(false)
      setConfig(c)
    })
    void readMe().then(setMe)
  }, [])

  // logout wipes the lock, the offline data and the session, then leaves for /login — still locked meanwhile
  const signOut = () => logout()
  const bio = async () => {
    if (!config?.credentialId) return
    if (await verifyBiometric(config.credentialId)) lockState.set(false)
  }
  // biometric prompts once on its own when the screen shows (02 §6.16)
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per config load
  useEffect(() => {
    if (config?.credentialId && !prompted.current) {
      prompted.current = true
      void bio()
    }
  }, [config])

  const onPin = async (pin: string) => {
    setBusy(true)
    const r = await checkPin(pin)
    setBusy(false)
    if (r === 'ok') return lockState.set(false)
    if (r === 'wipe') return void signOut()
    const c = await readLock()
    setLeft(MAX_FAILURES - (c?.failures ?? 0))
    setErrorKey((k) => k + 1)
  }

  const first = me?.user.name.split(/\s+/)[0] ?? ''
  return (
    <main
      id="main"
      data-testid="lock-screen"
      className="pt-safe flex min-h-dvh flex-col items-center justify-between bg-bg px-6 pb-[max(24px,env(safe-area-inset-bottom))]"
    >
      <div className="flex flex-col items-center gap-3 pt-12 text-center">
        <Logo size="lg" />
        <h1 className="font-heading text-xl font-semibold">
          {first ? t('lock.welcome', { name: first }) : t('lock.welcomeAnon')}
        </h1>
        <p className="text-ink-2" aria-live="polite">
          {left !== null ? t('lock.wrong', { n: left }) : t('lock.enterPin')}
        </p>
      </div>
      {config ? (
        <PinPad
          length={config.length}
          errorKey={errorKey}
          disabled={busy}
          onComplete={(p) => void onPin(p)}
          onBiometric={config.credentialId ? () => void bio() : undefined}
          biometricLabel={t('lock.biometric')}
        />
      ) : (
        <div className="h-[380px]" />
      )}
      <button
        type="button"
        onClick={() => void signOut()}
        className="press inline-flex min-h-12 items-center px-4 font-semibold text-primary"
      >
        {t('lock.forgot')}
      </button>
    </main>
  )
}
