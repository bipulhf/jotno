import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { ChoiceChip } from '~/components/ui/Chip'
import { PinPad } from '~/components/ui/PinPad'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'
import { api } from '~/lib/api'
import {
  biometricAvailable,
  checkPin,
  type LockConfig,
  type LockTimeout,
  readLock,
  registerBiometric,
  removeLock,
  setPin,
  updateLock,
} from '~/lib/app-lock'
import { logout } from '~/lib/logout'
import { useMe } from '~/lib/queries'

const TIMEOUTS: LockTimeout[] = [0, 1, 5, 15]
type Step = null | 'new' | 'confirm' | 'current-change' | 'current-off'

/**
 * Settings → Security → App lock (01 §3.11), in a sheet over settings: PIN, lock timeout,
 * fingerprint/face, change, turn off. PIN entry happens in the same sheet.
 */
export function AppLockSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useI18n()
  const me = useMe()
  const [config, setConfig] = useState<LockConfig | null | undefined>(undefined)
  const [step, setStep] = useState<Step>(null)
  const [length, setLength] = useState<4 | 6>(4)
  const [first, setFirst] = useState('')
  const [errorKey, setErrorKey] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [bioOk, setBioOk] = useState(false)
  const reload = async () => setConfig(await readLock())
  useEffect(() => {
    void readLock().then(setConfig)
    void biometricAvailable().then(setBioOk)
  }, [])

  const flag = (enabled: boolean) => api.put('/me/sessions/current/app-lock', { enabled }).catch(() => {})

  const onPin = async (pin: string) => {
    if (step === 'new') {
      setFirst(pin)
      setMessage(null)
      setStep('confirm')
      return
    }
    if (step === 'confirm') {
      if (pin !== first) {
        setMessage(t('lock.setup.mismatch'))
        setErrorKey((k) => k + 1)
        setStep('new')
        return
      }
      await setPin(pin, config?.timeoutMin ?? 1, config ?? undefined)
      await flag(true)
      toast.success(t(config ? 'lock.setup.changed' : 'lock.setup.on'))
      setStep(null)
      return void reload()
    }
    const r = await checkPin(pin)
    if (r === 'wipe') {
      await removeLock()
      return void (await logout())
    }
    if (r !== 'ok') {
      setMessage(t('lock.setup.wrongCurrent'))
      setErrorKey((k) => k + 1)
      return
    }
    setMessage(null)
    if (step === 'current-change') return setStep('new')
    await removeLock()
    await flag(false)
    toast.success(t('lock.setup.off'))
    setStep(null)
    void reload()
  }

  const close = (o: boolean) => {
    if (!o) {
      setStep(null)
      setMessage(null)
    }
    onOpenChange(o)
  }

  if (step) {
    const title =
      step === 'new'
        ? t('lock.setup.choose', { n: length })
        : step === 'confirm'
          ? t('lock.setup.again')
          : t('lock.setup.current')
    return (
      <Sheet open={open} onOpenChange={close} title={t('lock.setup.title')}>
        <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-2 text-center">
          <div className="space-y-1">
            <h2 className="font-heading text-lg font-semibold">{title}</h2>
            <p className="min-h-6 text-ink-2" aria-live="polite">
              {message ?? (step === 'new' ? t('lock.setup.hint') : '')}
            </p>
          </div>
          {step === 'new' ? (
            <div className="flex gap-2">
              {([4, 6] as const).map((n) => (
                <ChoiceChip key={n} selected={length === n} onClick={() => setLength(n)}>
                  {t('lock.setup.digits', { n })}
                </ChoiceChip>
              ))}
            </div>
          ) : null}
          <PinPad
            key={`${step}-${length}`}
            length={step === 'new' || step === 'confirm' ? length : (config?.length ?? 4)}
            errorKey={errorKey}
            onComplete={(p) => void onPin(p)}
          />
          <Button
            variant="ghost"
            onClick={() => {
              setStep(null)
              setMessage(null)
            }}
          >
            {t('action.cancel')}
          </Button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onOpenChange={close} title={t('lock.setup.title')}>
      <div className="space-y-6">
        <p className="text-ink-2">{t('lock.setup.about')}</p>
        {config === undefined ? null : !config ? (
          <Button block onClick={() => setStep('new')}>
            {t('lock.setup.turnOn')}
          </Button>
        ) : (
          <>
            <fieldset className="min-w-0 space-y-2">
              <legend className="font-medium">{t('lock.setup.after')}</legend>
              <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
                {TIMEOUTS.map((m) => (
                  <ChoiceChip
                    key={m}
                    selected={config.timeoutMin === m}
                    className="justify-center whitespace-nowrap"
                    onClick={async () => {
                      await updateLock({ timeoutMin: m })
                      void reload()
                    }}
                  >
                    {m === 0 ? t('lock.setup.now') : t('lock.setup.minutes', { n: m })}
                  </ChoiceChip>
                ))}
              </div>
            </fieldset>
            {bioOk ? (
              <Checkbox
                label={
                  <span>
                    <span className="block">{t('lock.setup.biometric')}</span>
                    <span className="block text-sm text-ink-2">{t('lock.setup.biometricHint')}</span>
                  </span>
                }
                checked={Boolean(config.credentialId)}
                onChange={async (e) => {
                  try {
                    if (e.target.checked && me.data)
                      await registerBiometric({ id: me.data.user.id, name: me.data.user.name })
                    else await updateLock({ credentialId: null })
                  } catch {
                    toast.error(t('lock.setup.biometricFailed'))
                  }
                  void reload()
                }}
              />
            ) : null}
            <div className="grid gap-2">
              <Button variant="secondary" block onClick={() => setStep('current-change')}>
                {t('lock.setup.change')}
              </Button>
              <Button variant="destructiveOutline" block onClick={() => setStep('current-off')}>
                {t('lock.setup.turnOff')}
              </Button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}
